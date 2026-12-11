// ---------- Game: main loop, match flow, cameras ----------
class Game {
  constructor() {
    this.settings = Settings.load();
    this.cfg = Object.assign({ ac: 'f15', loadout: 0, mode: 'bvr', map: 'desert', difficulty: 1, size: 4, respawn: true, time: 15 }, Settings.loadCfg() || {});
    if (![...BLUE_ROSTER, ...RED_ROSTER].includes(this.cfg.ac)) this.cfg.ac = 'f15';
    if (!MODES[this.cfg.mode]) this.cfg.mode = 'bvr'; if (!MAPS[this.cfg.map]) this.cfg.map = 'desert';
    if (!AIRCRAFT[this.cfg.ac].loadouts[this.cfg.loadout]) this.cfg.loadout = 0;
    const cv = el('gl');
    this.renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, logarithmicDepthBuffer: true, powerPreference: 'high-performance' });
    this.renderer.outputEncoding = THREE.sRGBEncoding; this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 0.9;
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.3, 260000);
    this.state = 'boot'; this.time = 0; this.aircraft = []; this.ground = []; this.camMode = 'chase'; this.hudOn = true;
    this.input = new Input(this); this.hud = new HUD(this);
    this.look = { yaw: 0, pitch: 0 }; this.camDist = 1; this.zoom = 1; this.aimDir = new V3(0, 0, -1); this.camQ = new QT();
    this.lib = { WEAPONS, AIRCRAFT, AIPilot, Sensors, V3, predictImpact, GroundUnit, MODES };
    this.applySettings();
    addEventListener('resize', () => this.resize()); this.resize();
    this.last = performance.now();
  }
  units() { return this.hud.units(); }
  resize() { this.renderer.setSize(innerWidth, innerHeight, false); this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); if (this.menuCam) { this.menuCam.aspect = innerWidth / innerHeight; this.menuCam.updateProjectionMatrix(); } }
  applySettings() {
    const s = this.settings; FUEL.k = { real: 1, normal: 0.75, off: 0 }[s.fuelUse] ?? 0.75;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2) * s.resScale);
    this.resize();
    AUDIO.setVolumes({ master: s.master, engine: s.engine, sfx: s.sfx, warn: s.warn });
    if (this.world) this.world.sun.castShadow = s.shadows && s.quality !== 'low';
    if (this.ui) this.ui.buildHelp();
  }
  async boot() {
    const bar = el('lbar').firstElementChild, txt = el('ltext');
    const prog = (f, t) => { bar.style.width = Math.round(f * 100) + '%'; if (t) txt.textContent = t; };
    prog(0.05, 'Generating desert theatre');
    await sleep(30);
    for (const [i, id] of ['desert', 'mountains'].entries()) {
      prog(0.05 + i * 0.4, 'Generating ' + MAPS[id].name.toLowerCase() + ' terrain');
      const t = new Terrain(MAPS[id]); await t.generate((f) => prog(0.05 + i * 0.4 + f * 0.4)); World.cache[id] = t;
    }
    prog(0.88, 'Assembling aircraft'); await sleep(20);
    this.buildMenuScene();
    for (const id of [...BLUE_ROSTER, ...RED_ROSTER]) this.thumb(id);
    prog(1, 'Ready'); await sleep(150);
    this.ui = new UI(this);
    el('loading').style.display = 'none';
    this.state = 'menu'; this.ui.show('menu');
    const unlock = () => { AUDIO.init(); removeEventListener('pointerdown', unlock); removeEventListener('keydown', unlock); };
    addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);
    requestAnimationFrame((t) => this.frame(t));
  }
  // ---------- menu scene / previews ----------
  buildMenuScene() {
    const s = (this.menuScene = new THREE.Scene());
    s.background = new THREE.Color(0x0a141c);
    const envScene = new THREE.Scene(); envScene.add(new Sky(MAPS.desert, true).mesh);
    const pm = new THREE.PMREMGenerator(this.renderer); s.environment = pm.fromScene(envScene, 0.02).texture; pm.dispose();
    const sun = new THREE.DirectionalLight(0xfff1dc, 1.35); sun.position.set(-20, 30, 15); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 100 }); s.add(sun);
    s.add(new THREE.HemisphereLight(0x9fc4e8, 0x2a2420, 0.45)); this.menuFloor = [];
    const fl = new THREE.Mesh(new THREE.CircleGeometry(40, 64), new THREE.MeshStandardMaterial({ color: 0x1c2328, roughness: 0.55, metalness: 0.3 })); fl.rotation.x = -Math.PI / 2; fl.position.y = -2.15; fl.receiveShadow = true; s.add(fl); this.menuFloor.push(fl);
    const grid = new THREE.GridHelper(80, 40, 0x2e5a75, 0x1a2f3d); grid.position.y = -2.12; grid.material.transparent = true; grid.material.opacity = 0.35; s.add(grid); this.menuFloor.push(grid);
    const back = new THREE.Mesh(new THREE.SphereGeometry(90, 32, 16), new THREE.MeshBasicMaterial({ color: 0x0b1620, side: THREE.BackSide })); s.add(back); this.menuFloor.push(back);
    this.menuCam = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.5, 500);
    this.menuFake = { scene: s, camera: this.menuCam, time: 0 };
    this.menuT = 0; this.setPreview(this.cfg.ac);
  }
  makePreview(id, custom) {
    const a = new Aircraft(this.menuFake, id, AIRCRAFT[id].team, { custom });
    a.spawn(new V3(0, 0, 0), 0, 0, 0); a.gear = a.gearA = 1; a.syncVisual(0.016);
    a.model.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    for (const f of a.flames) f.visible = false;
    a.vapor.visible = false;
    return a;
  }
  setPreview(id) {
    if (this.preview) this.menuScene.remove(this.preview.root);
    this.preview = this.makePreview(id, this.playerLoadout(id));
    const len = AIRCRAFT[id].len; this.previewDist = len * 2.3;
  }
  thumb(id) {
    if (this.thumbs && this.thumbs[id]) return this.thumbs[id];
    this.thumbs = this.thumbs || {};
    const W = 320, H = 150, rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 });
    const a = this.makePreview(id, presetLoadout(AIRCRAFT[id], 0)); const prev = this.preview; if (prev) prev.root.visible = false;
    const cam = new THREE.PerspectiveCamera(28, W / H, 0.5, 500); const L = AIRCRAFT[id].len;
    cam.position.set(L * 0.78, L * 0.38, L * 0.95); cam.lookAt(0, -0.25, 0); for (const o of this.menuFloor) o.visible = false; const amb = new THREE.AmbientLight(0xdfe8f0, 0.9); this.menuScene.add(amb);
    const bg = this.menuScene.background; this.menuScene.background = null;
    this.renderer.setRenderTarget(rt); this.renderer.setClearColor(0x000000, 0); this.renderer.clear(); this.renderer.render(this.menuScene, cam);
    const buf = new Uint8Array(W * H * 4); this.renderer.readRenderTargetPixels(rt, 0, 0, W, H, buf); this.renderer.setRenderTarget(null);
    this.menuScene.background = bg; this.menuScene.remove(a.root); if (prev) prev.root.visible = true; rt.dispose(); this.menuScene.remove(amb); for (const o of this.menuFloor) o.visible = true;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); const img = g.createImageData(W, H);
    for (let y = 0; y < H; y++) img.data.set(buf.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
    g.putImageData(img, 0, 0);
    return (this.thumbs[id] = c.toDataURL());
  }
  onScreen(id) { this.menuView = id; }
  renderMenu(dt) {
    this.menuT += dt; const p = this.preview; if (!p) return;
    const d = this.previewDist, view = this.menuView, lo = view === 'loadout';
    const open = lo ? 1 : 0; p.bayAnim.main = p.bayAnim.side = open; p.syncVisual(0.016);
    for (const st of p.stations) if (st.hp.kind === 'bay') st.mesh.visible = lo;
    if (lo) { this.loIdle = (this.loIdle || 0) + dt; if (this.loIdle > 4) this.loYaw = (this.loYaw ?? 2.3) + dt * 0.12; p.root.rotation.y = this.loYaw ?? 2.3; p.root.position.y = 0; }
    else { p.root.rotation.y = this.menuT * 0.25; p.root.position.y = Math.sin(this.menuT * 0.8) * 0.12; }
    for (const f of p.flames) f.visible = false;
    if (lo) {
      this.menuCam.position.set(0, d * 0.2, d * 0.98); this.menuCam.lookAt(0, -d * 0.03, 0);
      this.menuCam.setViewOffset(innerWidth, innerHeight, 0, -innerHeight * 0.02, innerWidth, innerHeight);
      this.renderer.render(this.menuScene, this.menuCam); this.ui.placeMarks(); return;
    }
    const off = view === 'menu' ? new V3(d * 0.25, d * 0.22, d * 0.95) : new V3(d * 0.62, d * 0.34, d * 0.82);
    this.menuCam.position.copy(off);
    this.menuCam.lookAt(view === 'menu' ? -d * 0.18 : 0, view === 'aircraft' ? -d * 0.08 : 0, 0);
    this.menuCam.setViewOffset(innerWidth, innerHeight, 0, view === 'aircraft' ? innerHeight * 0.14 : 0, innerWidth, innerHeight);
    this.renderer.render(this.menuScene, this.menuCam);
  }
  // ---------- match lifecycle ----------
  async startMatch() {
    AUDIO.init(); AUDIO.silence(); AUDIO.stopEngine();
    Settings.saveCfg(this.cfg);
    this.ui.show(null); this.state = 'loading';
    const L = el('loading'); L.style.display = 'flex'; const bar = el('lbar').firstElementChild, txt = el('ltext');
    txt.textContent = 'Preparing ' + MAPS[this.cfg.map].title; bar.style.width = '5%';
    await sleep(30);
    this.cleanup();
    this.scene = new THREE.Scene();
    this.world = new World(this.renderer, this.scene, this.cfg.map, this.settings.quality);
    await this.world.build((f) => { bar.style.width = Math.round(5 + f * 80) + '%'; });
    this.world.sun.castShadow = this.settings.shadows && this.settings.quality !== 'low';
    txt.textContent = 'Spawning aircraft'; bar.style.width = '90%'; await sleep(20);
    this.fx = new Effects(this.scene, this.world.def); this.weapons = new Weapons(this);
    this.time = 0; this.matchTime = 0; this.aircraft = []; this.ground = []; this.groundKills = 0; this.teamKills = { blue: 0, red: 0 }; this.picture = null;
    this.mode = this.cfg.mode; this.M = MODES[this.mode]; this.awacs = this.M.awacs ? { blue: true, red: true } : null;
    this.objectives = null; this.base = null; this.center = null; this.doneAt = undefined; this.convoyHit = false; this.vip = null; this.outOfBounds = 0; this.ended = false; this.weaponsFree = false; this.ff = false;
    this.hud.feed = []; this.hud.msgs = []; this.drops = [];
    const def = AIRCRAFT[this.cfg.ac];
    this.player = new Aircraft(this, this.cfg.ac, def.team, { player: true, custom: this.playerLoadout(), callsign: this.settings.callsign });
    this.aircraft.push(this.player); this.pilots = [this.player];
    this.M.setup(this);
    this.cockpit = new Cockpit(this.player);
    this.mouseSteer = new AIPilot(this.player, 2);
    this.initAim(); this.camMode = 'chase'; this.cockpit.setVisible(false);
    this.camQ.copy(this.player.quat); this.look.yaw = this.look.pitch = 0;
    // warm-up render to compile shaders
    this.updateCamera(0.016); this.world.update(0.016, this.camera, this.player.pos);
    this.renderer.compile(this.scene, this.camera);
    bar.style.width = '100%'; await sleep(60);
    L.style.display = 'none';
    this.state = 'playing'; this.running = true;
    AUDIO.startEngine(def.snd);
    this.briefing();
  }
  briefing() {
    el('brM').textContent = this.M.name.toUpperCase(); el('brO').textContent = this.M.brief + '   •   ' + MAPS[this.cfg.map].title;
    el('briefing').classList.add('on'); clearTimeout(this.brT); this.brT = setTimeout(() => el('briefing').classList.remove('on'), 5000);
    setTimeout(() => { this.weaponsFree = true; }, 2500);
  }
  cleanup() {
    if (this.weapons) this.weapons.clear();
    for (const a of this.aircraft) a.remove();
    for (const u of this.ground) u.remove();
    this.aircraft = []; this.ground = [];
    if (this.fx) this.fx.clear();
    if (this.world) this.world.dispose();
    this.world = null; this.scene = null; this.player = null; this.running = false;
  }
  spawnTeams() {
    const n = this.cfg.size, pt = this.player.team;
    for (const team of ['blue', 'red']) {
      for (let i = 0; i < n; i++) {
        const sp = this.M.spawnPoint(this, team, i, n);
        if (team === pt && i === 0) { this.player.spawn(sp.pos, sp.heading, sp.speed); this.player.spawnIdx = 0; continue; }
        const id = i === 0 || Math.random() < 0.35 ? pick(roster(team)) : roster(team)[(i + randi(0, 3)) % 4];
        const a = this.addAI(team, id, sp); a.spawnIdx = i;
      }
    }
  }
  addAI(team, id, sp, opts = {}) {
    const def = AIRCRAFT[id];
    const used = this.aircraft.filter((a) => a.team === team).length;
    const cs = opts.callsign || CALLSIGNS[team][used % 12] + ' ' + (1 + Math.floor(used / 12));
    const okL = def.loadouts.map((l, i) => i).filter((i) => !def.loadouts[i].ag), ld = Math.random() < 0.5 ? 0 : pick(okL);
    const a = new Aircraft(this, id, team, { callsign: cs, loadout: ld, noRespawn: opts.noRespawn });
    a.ai = new AIPilot(a, opts.difficulty ?? this.cfg.difficulty);
    a.ai.patrol = opts.patrol || (this.M.patrol ? this.M.patrol(this, team) : new V3());
    a.spawn(sp.pos, sp.heading, sp.speed);
    this.aircraft.push(a); this.pilots.push(a);
    return a;
  }
  quitToMenu() {
    this.state = 'menu'; this.running = false; AUDIO.silence(); AUDIO.stopEngine();
    if (AUDIO.ctx && AUDIO.ctx.state === 'suspended') AUDIO.ctx.resume();
    if (document.pointerLockElement) document.exitPointerLock();
    this.cleanup(); this.hud.clear(); el('briefing').classList.remove('on');
    this.ui.show('menu');
  }
  togglePause() {
    if (this.input.rebind) return;
    if (this.state === 'playing') {
      this.state = 'paused'; this.ui.show('pause'); AUDIO.silence(); if (AUDIO.ctx) AUDIO.ctx.suspend();
      if (document.pointerLockElement) document.exitPointerLock();
    } else if (this.state === 'paused') {
      if (this.ui.cur === 'settings') { this.ui.show('pause'); this.applySettings(); return; }
      this.state = 'playing'; this.ui.show(null); if (AUDIO.ctx) AUDIO.ctx.resume(); this.last = performance.now();
    } else if (this.state === 'menu' && this.ui.cur !== 'menu') { this.ui.show('menu'); }
  }
  clock() { const t = Math.ceil(Math.max(0, this.cfg.time * 60 - this.matchTime)); return Math.floor(t / 60) + ':' + pad(t % 60, 2); }
  modeHUD() { return this.M.hud(this); }
  respawnText() {
    const p = this.player;
    if (this.M.noPlayerRespawn) return 'Shot down — mission over';
    if (!(this.M.respawn ?? this.cfg.respawn) || p.noRespawn) return 'No respawns — spectating teammates (C to cycle)';
    return 'Respawning in ' + Math.max(0, Math.ceil(7 - p.deadT)) + 's';
  }
  standardCheck() {
    const pt = this.player.team, ot = other(pt);
    const win = (w, sub) => ({ win: w === pt ? true : w ? false : null, title: w === pt ? 'VICTORY' : w ? 'DEFEAT' : 'DRAW', sub });
    if (this.teamKills.blue >= this.killLimit || this.teamKills.red >= this.killLimit) { const w = this.teamKills.blue >= this.killLimit ? 'blue' : 'red'; return win(w, `${w.toUpperCase()} reached ${this.killLimit} kills`); }
    if (!(this.M.respawn ?? this.cfg.respawn)) {
      const alive = (t) => this.aircraft.some((a) => a.team === t && a.alive && a.def.ai.style !== 'transport');
      if (!alive(ot)) return win(pt, 'Enemy flight eliminated');
      if (!alive(pt)) return win(ot, 'Your flight was eliminated');
    }
    if (this.matchTime > this.cfg.time * 60) { const b = this.teamKills.blue, r = this.teamKills.red; return win(b > r ? 'blue' : r > b ? 'red' : null, `Time limit — ${b} : ${r}`); }
    return null;
  }
  endMatch(r) {
    if (this.ended) return; this.ended = true;
    setTimeout(() => {
      if (this.state !== 'playing' && this.state !== 'paused') return;
      this.state = 'results'; AUDIO.silence(); AUDIO.stopEngine(); if (document.pointerLockElement) document.exitPointerLock();
      const pilots = this.pilots.filter((a) => a.def.ai.style !== 'transport' && !a.raid && a.exitT === undefined || a.isPlayer).sort((a, b) => (a.team === b.team ? b.stats.score - a.stats.score : a.team === 'blue' ? -1 : 1));
      let extra = '';
      if (this.M.extra) extra = `<div style="text-align:center;font-size:20px;letter-spacing:.2em;margin-bottom:16px">${this.M.extra(this)}</div>`;
      this.ui.results({ ...r, pilots, extra });
    }, 2500);
    this.hud.message(r.title, r.win ? '#8fe08a' : r.win === false ? '#ff8a80' : '#fff', 3, true);
  }
  // ---------- events ----------
  onMissileLaunch(m) {
    const o = m.owner;
    if (!o.isPlayer) return;
    const w = m.w, msg = w.type === 'ag' ? { bomb: 'PICKLE', lgb: 'PICKLE — LASER ON', gps: 'PICKLE — JDAM AWAY', agm: 'RIFLE', arm: 'MAGNUM', rkt: 'ROCKETS' }[w.ag] : w.type === 'ir' ? 'FOX 2' : w.type === 'sarh' ? 'FOX 1' : 'FOX 3';
    if (w.ag === 'rkt' && this.time - (this.rktMsgT || -9) < 1) return; this.rktMsgT = this.time;
    this.hud.message(msg, this.hud.col || '#7dffa1', 1.2);
  }
  onKill(victim, killer, kind) {
    if (!killer && victim.lastAttacker && this.time - (victim.lastHitT || -99) < 15) killer = victim.lastAttacker;
    let weapon = kind === 'terrain' ? (killer ? 'forced crash' : 'crashed') : victim.lastHitWeapon || kind;
    victim.deadT = 0; victim.killedBy = killer && killer !== victim ? killer : null;
    if (killer && killer !== victim && killer.team !== victim.team) {
      killer.stats.kills++; killer.stats.score += 100; this.teamKills[killer.team]++;
      if (victim.raid && !victim.striker) { this.raidKills = (this.raidKills || 0) + 1; killer.stats.score += 50; }
      for (const [a, d] of victim.damagers) if (a !== killer && a.team !== victim.team && d > 20) { a.stats.assists++; a.stats.score += 50; if (a.isPlayer) this.hud.message('ASSIST +50', '#cfe3ef', 2); }
      if (killer.isPlayer) { this.hud.message((victim.raid && !victim.striker ? 'RAIDER' : victim.def.id === 'bomber' ? 'BOMBER' : victim.def.id === 'transport' ? 'TRANSPORT' : 'TARGET') + ' DESTROYED  +' + (victim.raid ? 150 : 100), '#ffd070', 2.5, true); AUDIO.tone(1200, 0.08, 0.1, 'sine', null, 0.0); AUDIO.tone(1600, 0.12, 0.1, 'sine', null, 0.1); }
    } else if (killer && killer.team === victim.team && killer !== victim) { killer.stats.score -= 100; }
    this.hud.kill(victim.killedBy, victim, weapon);
    if (victim === this.vip) this.hud.message(this.mode === 'awacs' ? 'AWACS DESTROYED' : 'VIP TRANSPORT DESTROYED', '#ff6a5a', 4, true);
    if (victim.striker && !victim.done) this.hud.message(victim.callsign.toUpperCase() + ' IS DOWN', '#ff6a5a', 3, true);
    if (victim.isPlayer) { AUDIO.silence(); this.deathPos = victim.pos.clone(); this.deathCamT = 0; }
  }
  onGroundKill(u, killer, weapon) {
    if (killer && killer.team !== u.team) {
      killer.stats.score += u.def.value; killer.stats.gkills = (killer.stats.gkills || 0) + 1; this.groundKills++;
      if (killer.isPlayer) { this.hud.message(u.def.name.toUpperCase() + ' DESTROYED  +' + u.def.value, '#ffd070', 2.2, u.isObjective); AUDIO.tone(1000, 0.08, 0.08, 'sine'); }
    }
    this.hud.kill(killer && killer !== u ? killer : null, u, weapon || 'destroyed');
    if (this.M.onGround) this.M.onGround(this, u, killer);
  }
  updateGround(dt) {
    if (!this.ground.length) return;
    for (const u of this.ground) u.update(dt);
    this.spotT = (this.spotT || 0) - dt;
    const p = this.player;
    if (this.spotT <= 0 && p.alive) {
      this.spotT = 0.5; const T = this.world.terrain;
      for (const u of this.ground) {
        if (!u.alive) { u.seen = false; continue; }
        const d = u.pos.distanceTo(p.pos);
        u.seen = (d < 18000 && !Sensors.terrainMasked(T, p.pos, _v2.copy(u.pos).setY(u.pos.y + 4))) || (u.emitting && d < 70000 && p.rwr && p.rwr.has(u)) || (u.isObjective && d < 25000);
      }
      if (p.gLock && !p.gLock.alive) { p.gLock = null; if (p.selected === 4) p.cycleGroundLock(true); }
    }
  }
  // ---------- controls ----------
  initAim() { this.aimDir.copy(this.player.fwd); }
  zoomWheel(dy) { this.camDist = clamp(this.camDist * (dy > 0 ? 1.1 : 0.9), 0.5, 4); }
  playerInput(dt) {
    const p = this.player, I = this.input, s = this.settings, c = p.ctl;
    if (I.take('camera')) {
      const list = ['chase', 'cockpit', 'target'];
      this.camMode = list[(list.indexOf(this.camMode) + 1) % list.length]; this.cockpit.setVisible(this.camMode === 'cockpit' && p.alive);
      this.look.yaw = this.look.pitch = 0; this.hud.message(this.camMode === 'chase' ? 'CHASE VIEW' : this.camMode === 'cockpit' ? 'COCKPIT VIEW' : 'TARGET VIEW', '#cfe3ef', 1);
      if (!p.alive) this.specIdx = (this.specIdx || 0) + 1;
    }
    if (I.take('hud')) this.hudOn = !this.hudOn;
    if (!p.alive) { c.gun = false; for (const a of ['wpn1', 'wpn2', 'wpn3', 'wpn4', 'lock', 'cm', 'missile']) I.take(a); return; }
    let kp = (I.held('pitchUp') ? 1 : 0) - (I.held('pitchDown') ? 1 : 0); if (s.invertPitch) kp = -kp;
    const kr = (I.held('rollRight') ? 1 : 0) - (I.held('rollLeft') ? 1 : 0), ky = (I.held('yawRight') ? 1 : 0) - (I.held('yawLeft') ? 1 : 0);
    if (s.mouseFlight && this.camMode !== 'target') {
      if (!I.mouse.rmb) {
        const sens = 0.0021 * s.mouseSens * (this.zoom < 1 ? 0.5 : 1);
        let yaw = Math.atan2(this.aimDir.x, -this.aimDir.z), pit = Math.asin(clamp(this.aimDir.y, -1, 1));
        yaw += I.mouse.dx * sens; pit = clamp(pit - I.mouse.dy * sens, -1.45, 1.45);
        this.aimDir.set(Math.sin(yaw) * Math.cos(pit), Math.sin(pit), -Math.cos(yaw) * Math.cos(pit));
      }
      const off = Math.acos(clamp(this.aimDir.dot(p.fwd), -1, 1));
      this.mouseSteer.steer(this.aimDir, 1, off < 6 * DEG);
      if (kp) c.pitch = kp; if (kr) c.roll = kr; if (ky) c.yaw = ky;
      if (kp || kr) { this.aimDir.lerp(p.fwd, 1 - Math.exp(-6 * dt)).normalize(); }
    } else {
      c.pitch = damp(c.pitch, kp, kp ? 5 : 9, dt); c.roll = damp(c.roll, kr, kr ? 7 : 12, dt); c.yaw = damp(c.yaw, ky, 6, dt);
    }
    // throttle
    if (I.held('thrUp')) c.thr = Math.min(1, c.thr + dt * 0.6);
    if (I.held('thrDown')) c.thr = Math.max(0, c.thr - dt * 0.6);
    c.gun = I.held('gun') && this.weaponsFree;
    p.brake = damp(p.brake, I.held('brake') ? 1 : 0, 4, dt);
    for (const k of [1, 2, 3, 4]) if (I.take('wpn' + k)) {
      if (!p.slots[k].length) { AUDIO.tone(220, 0.15, 0.1, 'square'); if (k === 4) this.hud.message('NO AIR-TO-GROUND STORES', '#ffb43c', 1); continue; }
      if (k === 4 && p.selected === 4) p.cycleAG();
      p.selected = k; AUDIO.click(); this.hud.message(p.slotName(k) + ' SELECTED', '#cfe3ef', 1);
      if (k === 4) { const w = WEAPONS[p.agSel]; if (!p.gLock || (w.ag === 'arm' && !p.gLock.emitting)) p.cycleGroundLock(true); }
    }
    if (I.take('lock')) { if (p.selected === 4) p.cycleGroundLock(); else p.cycleLock(); }
    if (I.take('unlock')) { if (p.selected === 4) p.gLock = null; else p.lockTarget(null); }
    if (I.take('radarRange')) p.radar.rangeIdx = (p.radar.rangeIdx + 1) % 5;
    if (I.take('radarPower')) { p.radarOn = !p.radarOn; this.hud.message(p.radarOn ? 'RADAR ON' : 'RADAR SILENT', '#cfe3ef', 1.2); }
    if (I.take('cm')) p.dropCM();
    if (I.take('jettison') && !p.jettison()) this.hud.message('NO TANKS TO JETTISON', '#cfe3ef', 1);
    if (I.take('gear')) { p.gear = p.gear ? 0 : 1; this.hud.message(p.gear ? 'GEAR DOWN' : 'GEAR UP', '#cfe3ef', 1); }
    if (I.take('flaps')) { p.flaps = p.flaps ? 0 : 1; if (p.flaps && p.ias > 190) { p.flaps = 0; this.hud.message('FLAPS: OVERSPEED', '#ffb43c', 1.2); } else this.hud.message(p.flaps ? 'FLAPS DOWN' : 'FLAPS UP', '#cfe3ef', 1); }
    if (I.take('sweep') && p.fm.sweepDef) { p.sweepMode = { auto: 'aft', aft: 'fwd', fwd: 'auto' }[p.sweepMode]; this.hud.message('WING SWEEP ' + p.sweepMode.toUpperCase(), '#cfe3ef', 1.2); }
    if (I.take('missile') && this.weaponsFree) this.playerFire();
  }
  playerFire() {
    const p = this.player, sl = p.selected;
    if (!p.slotCount(sl)) { AUDIO.tone(220, 0.15, 0.1, 'square'); this.hud.message('NO ' + (p.slots[sl].length ? p.slotName(sl) : 'MISSILES') + ' REMAINING', '#ffb43c', 1.2); return; }
    const st = p.slotList(sl).find((s) => !s.fired), w = st.w;
    let target = null;
    if (w.type === 'ag') {
      const no = (t) => { this.hud.message(t, '#ffb43c', 1.2); AUDIO.tone(220, 0.12, 0.1, 'square'); };
      let L = p.gLock && p.gLock.alive ? p.gLock : null;
      if (w.ag === 'arm') { if (!L || !L.emitting) { p.cycleGroundLock(true); L = p.gLock; } if (!L || !L.emitting) return no('NO EMITTER IN SEEKER FOV'); if (L.pos.distanceTo(p.pos) > w.range) return no('ARM OUT OF RANGE'); target = L; }
      else if (w.ag === 'agm') { if (!L) return no('NO GROUND DESIGNATION'); const d = L.pos.distanceTo(p.pos), off = Math.acos(clamp(_v1.copy(L.pos).sub(p.pos).normalize().dot(p.fwd), -1, 1)); if (d > w.range) return no('AGM OUT OF RANGE'); if (off > w.gimbal * DEG) return no('TARGET OUTSIDE SEEKER FOV'); target = L; }
      else if (w.ag === 'gps') { if (!L) return no('NO TARGET COORDINATES'); target = L; }
      else if (w.ag === 'lgb') { target = L; if (!L) this.hud.message('NO DESIGNATION — BALLISTIC', '#ffb43c', 1.2); }
      p.fireMissile(target); return;
    }
    if (w.type === 'ir') {
      target = p.seeker.locked ? p.seeker.target : null;
      if (!target) { this.hud.message('NO IR LOCK', '#ffb43c', 1); AUDIO.tone(220, 0.12, 0.1, 'square'); return; }
    } else {
      const L = p.radar.lock;
      if (L && L.alive && p.radar.lockQ > 0.35) target = L;
      else if (w.type === 'sarh') { this.hud.message('NO RADAR LOCK', '#ffb43c', 1); AUDIO.tone(220, 0.12, 0.1, 'square'); return; }
      else this.hud.message('MADDOG', '#ffb43c', 1);
    }
    p.fireMissile(target);
  }
  // ---------- camera ----------
  updateCamera(dt) {
    const p = this.player, cam = this.camera, I = this.input, s = this.settings;
    // free look (RMB) / look back
    if (I.mouse.rmb) { this.look.yaw = clamp(this.look.yaw - I.mouse.dx * 0.004, -Math.PI, Math.PI); this.look.pitch = clamp(this.look.pitch - I.mouse.dy * 0.004, -1.3, 1.4); }
    else if (!s.mouseFlight || this.camMode === 'cockpit') { const lb = I.held('lookBack'); this.look.yaw = damp(this.look.yaw, lb ? Math.PI * 0.98 : 0, lb ? 8 : 4, dt); this.look.pitch = damp(this.look.pitch, lb ? 0.15 : 0, 4, dt); }
    else { this.look.yaw = damp(this.look.yaw, 0, 4, dt); this.look.pitch = damp(this.look.pitch, 0, 4, dt); }
    this.zoom = damp(this.zoom, I.held('zoom') ? 0.45 : 1, 6, dt);
    let fov = s.fov * this.zoom, near = 0.6;
    let shake = 0;
    if (p.alive) {
      if (p.gun && p.gun.firing && s.camShake) shake += 0.0025;
      if (s.camShake) shake += smooth(0.6, 1.0, Math.abs(p.alpha) / (p.fm.stall)) * 0.004 + smooth(0.95, 1.05, p.mach) * 0.002 * (1 - smooth(1.05, 1.15, p.mach));
    }
    if (!p.alive) {
      this.deathCamT = (this.deathCamT || 0) + dt;
      const k = p.killedBy;
      let focus = p.crashed ? this.deathPos : p.pos;
      if (!p.crashed) this.deathPos.copy(p.pos);
      if (this.deathCamT < 3.5 && k && k.alive) focus = k.pos;
      if ((!(this.M.respawn ?? this.cfg.respawn) || this.M.noPlayerRespawn || p.noRespawn) && this.deathCamT > 6) {
        const mates = this.aircraft.filter((a) => a.team === p.team && a.alive && a !== p);
        if (mates.length) focus = mates[(this.specIdx || 0) % mates.length].pos;
      }
      const ang = this.deathCamT * 0.25, R = 60;
      const tp = _v1.set(focus.x + Math.cos(ang) * R, focus.y + 18, focus.z + Math.sin(ang) * R);
      const gh = this.world.terrain.height(tp.x, tp.z) + 5; if (tp.y < gh) tp.y = gh;
      cam.position.lerp(tp, 1 - Math.exp(-dt * 3)); cam.up.set(0, 1, 0); cam.lookAt(focus);
      this.cockpit.setVisible(false);
    } else if (this.camMode === 'cockpit') {
      near = 0.05;
      cam.position.copy(p.toWorld(_v1.copy(this.cockpit.eye)));
      cam.quaternion.copy(p.quat).multiply(_q1.setFromEuler(new THREE.Euler(this.look.pitch - 0.04, this.look.yaw, 0, 'YXZ')));
      // head G-sag
      cam.position.addScaledVector(_v2.set(0, -1, 0).applyQuaternion(p.quat), clamp((p.G - 1) * 0.006, -0.03, 0.05));
    } else if (this.camMode === 'target' && p.radar.lock && p.radar.lock.alive) {
      const t = p.radar.lock; const dir = _v1.copy(t.pos).sub(p.pos).normalize();
      const dist = (p.def.len * 1.3 + 10) * this.camDist;
      const tp = _v2.copy(p.pos).addScaledVector(dir, -dist).addScaledVector(UP, p.def.len * 0.28 + 3);
      cam.position.lerp(tp, 1 - Math.exp(-dt * 8)); cam.up.lerp(_v3.set(0, 1, 0).applyQuaternion(p.quat), 1 - Math.exp(-dt * 2)).normalize();
      cam.lookAt(t.pos);
    } else {
      // chase
      const dist = (p.def.len * 1.15 + 9) * this.camDist;
      if (s.mouseFlight) {
        const ad = this.aimDir;
        const qq = new QT().setFromRotationMatrix(new THREE.Matrix4().lookAt(new V3(0, 0, 0), ad, _v2.set(0, 1, 0)));
        this.camQ.slerp(qq, 1 - Math.exp(-dt * 12));
      } else this.camQ.slerp(p.quat, 1 - Math.exp(-dt * 5.5));
      const lq = _q1.copy(this.camQ).multiply(new QT().setFromEuler(new THREE.Euler(this.look.pitch, this.look.yaw, 0, 'YXZ')));
      const off = _v1.set(0, p.def.len * 0.2 + 2.2, dist).applyQuaternion(lq);
      cam.position.copy(p.pos).add(off);
      cam.quaternion.copy(lq).multiply(_q2.setFromAxisAngle(_v2.set(1, 0, 0), -0.05));
      const gh = this.world.terrain.height(cam.position.x, cam.position.z) + 2; if (cam.position.y < gh) cam.position.y = gh;
    }
    if (shake > 0) cam.quaternion.multiply(_q1.setFromEuler(new THREE.Euler(rand(-1, 1) * shake, rand(-1, 1) * shake, 0)));
    if (Math.abs(cam.fov - fov) > 0.01 || cam.near !== near) { cam.fov = fov; cam.near = near; cam.updateProjectionMatrix(); }
  }
  // ---------- per-frame ----------
  update(dt) {
    const p = this.player;
    this.time += dt; this.matchTime += dt;
    this.playerInput(dt);
    for (const a of this.aircraft) if (a.ai && !a.removed) a.ai.update(dt);
    this.dlT = (this.dlT || 0) - dt; if (this.dlT <= 0) { this.dlT = 0.5; Sensors.datalink(this); }
    for (const a of this.aircraft) { if (a.removed) continue; a.updateSensors(dt); a.update(dt); a.updateWarnings(dt); }
    this.weapons.update(dt);
    this.updateGround(dt);
    this.updateDrops(dt);
    if (this.M.update) this.M.update(this, dt);
    this.updateRespawns(dt);
    this.boundary(dt);
    this.aircraft = this.aircraft.filter((a) => !a.removed || a.isPlayer);
    // G-effects
    if (p.alive) {
      const over = p.G - (this.camMode === 'cockpit' ? 7 : 7.5);
      this.gLoad = clamp((this.gLoad || 0) + (over > 0 ? over * 0.22 : -0.5) * dt, 0, 1);
      this.redOut = clamp((this.redOut || 0) + (p.G < -2.5 ? 0.4 : -0.8) * dt, 0, 1);
      if (this.gLoad > 0.85) p.ctl.pitch *= 0.4;
    } else { this.gLoad = damp(this.gLoad || 0, 0, 2, dt); this.redOut = 0; }
    this.updateCamera(dt);
    this.cloudWhite = damp(this.cloudWhite || 0, this.world.clouds ? smooth(0.05, 0.6, this.world.clouds.density(this.camera.position)) : 0, 4, dt);
    this.fx.update(dt, this.time);
    this.world.update(dt, this.camera, p.alive ? p.pos : this.camera.position);
    if (this.camMode === 'cockpit' && p.alive) this.cockpit.update(dt);
    this.updateAudio(dt);
    // win check
    if (!this.ended) { const r = this.M.check(this); if (r) this.endMatch(r); }
  }
  playerLoadout(id = this.cfg.ac) {
    const def = AIRCRAFT[id], l = this.cfg.loads && this.cfg.loads[id];
    if (l && l.st) { const st = {}; for (const k in l.st) if (def.stations[k] && def.stations[k][1].includes(l.st[k])) st[k] = l.st[k]; return { name: l.name || 'Custom', st, fuel: clamp(l.fuel ?? 1, 0.25, 1) }; }
    return presetLoadout(def, this.cfg.loadout);
  }
  updateDrops(dt) {
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i]; d.t += dt;
      d.vel.y -= G0 * dt; d.vel.multiplyScalar(1 - 0.08 * dt); d.mesh.position.addScaledVector(d.vel, dt);
      d.mesh.rotateX(d.spin.x * dt); d.mesh.rotateZ(d.spin.z * dt); d.spin.x += 0.3 * dt;
      if (d.t > 25 || d.mesh.position.y < this.world.terrain.height(d.mesh.position.x, d.mesh.position.z)) { this.scene.remove(d.mesh); this.drops.splice(i, 1); }
    }
  }
  updateRespawns(dt) {
    for (const a of this.aircraft) {
      if (a.alive || a.removed || a.noRespawn) continue;
      a.deadT = (a.deadT || 0) + dt;
      const can = (this.M.respawn ?? this.cfg.respawn) && !this.ended && !(this.M.noAIRespawn && !a.isPlayer) && !(this.M.noPlayerRespawn && a.isPlayer);
      if (!can) { if (!a.isPlayer && a.crashed && a.deadT > 15) a.remove(); continue; }
      if (a.deadT > (a.isPlayer ? 7 : 14) && (a.crashed || a.deadT > 10)) {
        const n = this.cfg.size; const sp = this.M.spawnPoint(this, a.team, a.spawnIdx || 0, n);
        a.spawn(sp.pos, sp.heading, sp.speed); a.deadT = 0; a.killedBy = null;
        if (a.isPlayer) { this.initAim(); this.camQ.copy(a.quat); this.cockpit.setVisible(this.camMode === 'cockpit'); AUDIO.startEngine(a.def.snd); this.hud.message('BACK IN THE FIGHT', '#cfe3ef', 2); }
      }
    }
  }
  boundary(dt) {
    const p = this.player, A = this.M.area; if (!p.alive || !A) { this.outOfBounds = 0; return; }
    const c = this.center || (this.base ? this.base.pos : null) || new V3();
    const d = Math.hypot(p.pos.x - c.x, p.pos.z - c.z);
    if (d > A.r) { this.outOfBounds = (this.outOfBounds || 10) - dt; if (this.outOfBounds <= 0) { this.outOfBounds = 0; p.destroy(null, 'blast'); } }
    else this.outOfBounds = 0;
    // AI boundary handled by ai map edge; keep dogfight AI inside
    if (this.M.close) for (const a of this.aircraft) if (a.ai && a.alive && Math.hypot(a.pos.x, a.pos.z) > A.r * 0.8) a.ai.patrol = new V3(0, 4500, 0), a.ai.forceHome = true;
  }
  updateAudio(dt) {
    const p = this.player; if (!AUDIO.ctx) return;
    AUDIO.engine(p.rpm, p.ab, p.speed, p.mach, this.camMode === 'cockpit', p.alive);
    AUDIO.gun(!!(p.alive && p.gun && p.gun.firing), p.gun ? p.gun.w.snd : 'vulcan');
    if (!p.alive) { AUDIO.setLoop('growl', false); AUDIO.setLoop('rwr', false); AUDIO.setLoop('msl', false); return; }
    const sk = p.seeker;
    AUDIO.setLoop('growl', p.selected === 1 && !!sk.w, sk.locked ? 1650 : sk.target ? 900 + Math.sin(this.time * 30) * 60 : 420, sk.locked ? 0.12 : sk.target ? 0.08 : 0.04);
    AUDIO.setLoop('msl', p.warn.missile, 1250, 0.22, 12);
    AUDIO.setLoop('rwr', p.warn.lock && !p.warn.missile, 950, 0.14, 4);
    // new search radars: short chirp
    const ns = p.warn.searchers.length; if (ns > (this.lastSearch || 0)) AUDIO.tone(1500, 0.05, 0.06, 'square'); this.lastSearch = ns;
    // flybys & nearby enemy guns
    this.flyT = (this.flyT || 0) - dt;
    for (const a of this.aircraft) {
      if (a === p || !a.alive) continue;
      const d = a.pos.distanceTo(this.camera.position);
      if (d < 150 && this.flyT <= 0) { const rv = _v1.copy(a.vel).sub(p.vel).length(); if (rv > 120) { AUDIO.flyby(clamp(rv / 400, 0.3, 1)); this.flyT = 2; } }
      if (a.gun && a.gun.firing && d < 2500) { a.gunSndT = (a.gunSndT || 0) - dt; if (a.gunSndT <= 0) { a.gunSndT = 0.18; AUDIO.burst({ type: 'bandpass', f0: a.gun.w.caliber > 25 ? 500 : 900, f1: 300, q: 1, dur: 0.16, vol: 0.5 / (1 + d / 250) }); } }
    }
  }
  frame(t) {
    requestAnimationFrame((tt) => this.frame(tt));
    const dt = Math.min((t - this.last) / 1000, 0.05); this.last = t;
    if (this.state === 'playing') {
      this.update(dt);
      this.renderer.render(this.scene, this.camera);
      this.hud.draw(dt);
      this.input.endFrame();
    } else if (this.state === 'paused' || this.state === 'results') {
      if (this.scene) { if (this.state === 'results') { this.time += dt; this.fx.update(dt, this.time); this.world.update(dt, this.camera, this.camera.position); } this.renderer.render(this.scene, this.camera); }
      this.input.endFrame();
    } else if (this.state === 'menu') {
      this.renderMenu(dt); this.input.endFrame();
    }
  }
}

// ---------- boot ----------
(function start() {
  const go = () => { const g = new Game(); window.__game = g; g.boot().catch((e) => { el('ltext').textContent = 'Error: ' + e.message; console.error(e); }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
