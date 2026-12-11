// ---------- Settings, input, menus ----------
const KEY_ACTIONS = [
  ['pitchDown', 'Pitch down (nose down)', 'KeyW'], ['pitchUp', 'Pitch up (nose up)', 'KeyS'], ['rollLeft', 'Roll left', 'KeyA'], ['rollRight', 'Roll right', 'KeyD'],
  ['yawLeft', 'Yaw left', 'KeyQ'], ['yawRight', 'Yaw right', 'KeyE'], ['thrUp', 'Throttle up', 'ShiftLeft'], ['thrDown', 'Throttle down', 'ControlLeft'],
  ['gun', 'Fire cannon', 'Space'], ['missile', 'Fire missile (also LMB)', 'Enter'], ['wpn1', 'Select IR missiles', 'Digit1'], ['wpn2', 'Select medium-range radar missiles', 'Digit2'],
  ['wpn3', 'Select long-range radar missiles', 'Digit3'], ['wpn4', 'Select air-to-ground (again = next type)', 'Digit4'], ['lock', 'Radar lock / cycle target', 'KeyR'], ['unlock', 'Break lock', 'KeyU'], ['radarRange', 'Radar range scale', 'KeyT'],
  ['radarPower', 'Radar on / off (emissions)', 'KeyY'], ['cm', 'Countermeasures (flare + chaff)', 'KeyX'], ['camera', 'Cycle camera', 'KeyC'], ['gear', 'Landing gear', 'KeyG'],
  ['flaps', 'Flaps', 'KeyF'], ['brake', 'Airbrake (hold)', 'KeyB'], ['sweep', 'Wing sweep mode (F-14)', 'KeyV'], ['zoom', 'Zoom (hold)', 'KeyZ'],
  ['hud', 'Toggle HUD', 'KeyH'], ['lookBack', 'Look back (hold)', 'KeyL'], ['jettison', 'Jettison drop tanks', 'KeyJ'],
];
const DEFAULT_SETTINGS = {
  quality: 'medium', resScale: 1, fov: 70, shadows: true,
  master: 0.8, engine: 0.75, sfx: 0.85, warn: 0.7, music: 0,
  units: 'imperial', fuelUse: 'normal', hudColor: '#7dffa1', mouseFlight: false, mouseSens: 1, invertPitch: false, callsign: 'Phoenix', camShake: true,
  keys: Object.fromEntries(KEY_ACTIONS.map((k) => [k[0], k[2]])),
};
const Settings = {
  load() {
    let s = {}; try { s = JSON.parse(localStorage.getItem('steelskies.settings') || '{}'); } catch (e) { s = {}; }
    const out = { ...DEFAULT_SETTINGS, ...s }; out.keys = { ...DEFAULT_SETTINGS.keys, ...(s.keys || {}) }; return out;
  },
  save(s) { try { localStorage.setItem('steelskies.settings', JSON.stringify(s)); } catch (e) { /* storage unavailable */ } },
  loadCfg() { try { return JSON.parse(localStorage.getItem('steelskies.config') || 'null'); } catch (e) { return null; } },
  saveCfg(c) { try { localStorage.setItem('steelskies.config', JSON.stringify(c)); } catch (e) { /* ignore */ } },
};
const keyName = (c) => (c || '—').replace(/^Key/, '').replace(/^Digit/, '').replace('Left', ' L').replace('Right', ' R').replace('Control', 'Ctrl').replace('Arrow', '');

class Input {
  constructor(game) {
    this.game = game; this.down = new Set(); this.mouse = { dx: 0, dy: 0, lmb: false, rmb: false, x: 0, y: 0 };
    this.rebind = null; this.pressed = new Set();
    addEventListener('keydown', (e) => this.onKey(e, true));
    addEventListener('keyup', (e) => this.onKey(e, false));
    addEventListener('blur', () => { this.down.clear(); this.mouse.lmb = this.mouse.rmb = false; });
    const cv = el('gl');
    cv.addEventListener('mousedown', (e) => {
      if (this.game.state !== 'playing') return;
      if (e.button === 0) { this.mouse.lmb = true; this.pressed.add('missile'); if (this.game.settings.mouseFlight && document.pointerLockElement !== cv) cv.requestPointerLock && cv.requestPointerLock(); }
      if (e.button === 2) this.mouse.rmb = true;
    });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.mouse.lmb = false; if (e.button === 2) this.mouse.rmb = false; });
    addEventListener('mousemove', (e) => { this.mouse.dx += e.movementX || 0; this.mouse.dy += e.movementY || 0; this.mouse.x = e.clientX; this.mouse.y = e.clientY; });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('wheel', (e) => { if (this.game.state === 'playing') this.game.zoomWheel(e.deltaY); }, { passive: true });
    addEventListener('beforeunload', (e) => { if (this.game.state === 'playing' || this.game.state === 'paused') { e.preventDefault(); e.returnValue = ''; } });
  }
  onKey(e, on) {
    const G = this.game;
    if (this.rebind && on) {
      e.preventDefault();
      if (e.code !== 'Escape') { G.settings.keys[this.rebind.action] = e.code; Settings.save(G.settings); }
      const b = this.rebind.btn; b.classList.remove('wait'); b.textContent = keyName(G.settings.keys[this.rebind.action]); this.rebind = null; return;
    }
    if (G.state === 'playing' || G.state === 'paused') {
      if (e.ctrlKey && ['KeyW', 'KeyS', 'KeyD', 'KeyR', 'KeyF', 'KeyQ', 'KeyE', 'KeyT', 'KeyN', 'KeyH', 'KeyG', 'KeyB', 'KeyL', 'KeyU', 'KeyY', 'KeyZ', 'KeyX', 'KeyC'].includes(e.code)) e.preventDefault();
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'Backquote'].includes(e.code) || e.code.startsWith('F') && e.code.length <= 3 && e.code !== 'F11' && e.code !== 'F12' && e.code !== 'F5') e.preventDefault();
    }
    if (on && e.code === 'Escape') { G.togglePause(); return; }
    if (on) { if (!this.down.has(e.code)) this.pressed.add(this.actionOf(e.code)); this.down.add(e.code); } else this.down.delete(e.code);
  }
  actionOf(code) { const k = this.game.settings.keys; for (const a in k) if (k[a] === code) return a; return null; }
  held(a) { const c = this.game.settings.keys[a]; return c && this.down.has(c); }
  take(a) { const r = this.pressed.has(a); this.pressed.delete(a); return r; }
  endFrame() { this.pressed.clear(); this.mouse.dx = this.mouse.dy = 0; }
}

// ---------------- Menus ----------------
class UI {
  constructor(game) {
    this.game = game; this.thumbs = {}; this.prevScreen = 'menu';
    document.querySelectorAll('[data-act]').forEach((b) => {
      b.addEventListener('click', () => { AUDIO.init(); AUDIO.click(); this.act(b.dataset.act); });
      b.addEventListener('mouseenter', () => AUDIO.hover());
    });
    el('setBack').addEventListener('click', () => { AUDIO.click(); this.show(this.prevScreen); if (this.prevScreen === 'pause') this.game.applySettings(); });
    this.buildHelp();
  }
  show(id) {
    document.querySelectorAll('.screen').forEach((s) => s.classList.remove('on'));
    const map = { menu: 'menu', aircraft: 'aircraftScreen', mode: 'modeScreen', loadout: 'loadoutScreen', map: 'mapScreen', settings: 'settingsScreen', pause: 'pauseScreen', results: 'resultsScreen' };
    if (id && map[id]) el(map[id]).classList.add('on');
    this.cur = id;
    if (id === 'menu') this.summary();
    if (id === 'aircraft') this.buildAircraft();
    if (id === 'mode') this.buildModes();
    if (id === 'loadout') { this.loSel = null; this.buildLoadout(); }
    if (id === 'map') this.buildMaps();
    if (id === 'settings') this.buildSettings();
    this.game.onScreen(id);
  }
  act(a) {
    const G = this.game;
    switch (a) {
      case 'play': if (this.cur === 'loadout') G.startMatch(); else this.show('mode'); break;
      case 'loadout': Settings.saveCfg(G.cfg); this.show('loadout'); break;
      case 'menu': this.show('menu'); Settings.saveCfg(G.cfg); break;
      case 'aircraft': case 'mode': case 'map': this.show(a); break;
      case 'settings': this.prevScreen = 'menu'; this.show('settings'); break;
      case 'psettings': this.prevScreen = 'pause'; this.show('settings'); break;
      case 'resume': G.togglePause(); break;
      case 'restart': G.startMatch(); break;
      case 'quit': G.quitToMenu(); break;
      case 'again': G.startMatch(); break;
    }
  }
  summary() {
    const c = this.game.cfg, d = AIRCRAFT[c.ac];
    el('summary').innerHTML = `<div class="k" style="margin-bottom:8px">Mission Setup</div>
      <div class="row"><span class="k">Aircraft</span><b>${d.name}</b></div>
      <div class="row"><span class="k">Team</span><span class="teamtag ${d.team}">${d.team.toUpperCase()}</span></div>
      <div class="row"><span class="k">Loadout</span><b>${this.game.playerLoadout().name}</b></div>
      <div class="row"><span class="k">Mode</span><b>${MODES[c.mode].name}</b></div>
      <div class="row"><span class="k">Map</span><b>${MAPS[c.map].name}</b></div>
      <div class="row"><span class="k">Difficulty</span><b>${AI_SKILL[c.difficulty].name}</b></div>
      <div class="row"><span class="k">Teams</span><b>${c.size} vs ${c.size}</b></div>`;
  }
  buildAircraft() {
    const G = this.game, c = G.cfg;
    for (const [team, ids] of [['blue', BLUE_ROSTER], ['red', RED_ROSTER]]) {
      const box = el(team + 'Cards'); box.innerHTML = '';
      for (const id of ids) {
        const d = AIRCRAFT[id];
        const card = document.createElement('div'); card.className = 'card' + (c.ac === id ? ' sel' : '');
        card.innerHTML = `<img src="${G.thumb(id)}" alt=""><div class="nm">${d.name}</div><div class="rl">${d.role}</div>`;
        card.onclick = () => { AUDIO.click(); if (c.ac !== id) { c.ac = id; c.loadout = 0; } this.buildAircraft(); G.setPreview(id); };
        card.onmouseenter = () => AUDIO.hover();
        box.appendChild(card);
      }
    }
    const d = AIRCRAFT[c.ac];
    const bar = (lbl, v) => `<div class="stat"><span>${lbl}</span><div class="bar"><i style="width:${v * 10}%"></i></div></div>`;
    const ld = G.playerLoadout();
    const wl = {}; let gun = WEAPONS[d.gun]; for (const k in ld.st) { const w = ld.st[k]; if (WEAPONS[w].type === 'gunpod') { gun = WEAPONS[WEAPONS[w].gun]; continue; } wl[w] = (wl[w] || 0) + 1; }
    el('acInfo').innerHTML = `<div class="t"><h2>${d.name}</h2><span class="teamtag ${d.team}">${d.team.toUpperCase()} • ${d.country}</span></div>
      <div class="meta">${d.role} • Top speed M${d.fm.vmax.toFixed(1)} • ${d.fm.gLim}G • ${d.cockpit.style} cockpit</div>
      <div class="desc">${d.desc}</div>
      <div class="stats">${bar('Speed', d.ratings.speed)}${bar('Maneuver', d.ratings.maneuver)}${bar('Radar', d.ratings.radar)}${bar('Weapons', d.ratings.weapons)}</div>
      <div class="loads">${d.loadouts.map((l, i) => `<button class="sbtn ${ld.name === l.name ? 'sel' : ''}" data-l="${i}">${l.name}</button>`).join('')}</div>
      <div class="ldesc">${Object.entries(wl).map(([w, n]) => `${n}× ${WEAPONS[w].name} <span style="color:#6f8899">(${WEAPONS[w].type === 'tank' ? Math.round(WEAPONS[w].fuel) + ' kg fuel' : WEAPONS[w].type === 'ag' ? 'A/G ' + AG_LABEL[WEAPONS[w].ag] : WEAPONS[w].type.toUpperCase() + ', ' + Math.round(WEAPONS[w].range / 1000) + ' km'})</span>`).join(' &nbsp;•&nbsp; ')}${gun ? ' &nbsp;•&nbsp; ' + gun.name + ' ×' + gun.ammo : ''} &nbsp;•&nbsp; ${d.cms} CM</div>`;
    el('acInfo').querySelectorAll('[data-l]').forEach((b) => (b.onclick = () => { AUDIO.click(); c.loadout = +b.dataset.l; c.loads = c.loads || {}; c.loads[c.ac] = presetLoadout(d, c.loadout); this.buildAircraft(); G.setPreview(c.ac); }));
  }
  buildModes() {
    const G = this.game, c = G.cfg, list = el('mList'); list.innerHTML = '';
    if (!MODES[c.mode]) c.mode = 'bvr';
    for (const id of MISSION_ORDER) {
      const m = MODES[id], it = document.createElement('div'); it.className = 'mitem' + (c.mode === id ? ' sel' : '');
      const cv = document.createElement('canvas'); cv.width = 360; cv.height = 190; m.art(cv.getContext('2d'), 360, 190); it.appendChild(cv);
      it.insertAdjacentHTML('beforeend', `<div><b>${m.name}${m.solo ? ' <em class="solo">SOLO</em>' : ''}${m.ag ? ' <em class="solo ag">A/G</em>' : ''}</b><span>${m.brief}</span></div>`);
      it.onclick = () => { AUDIO.click(); c.mode = id; this.buildModes(); }; it.onmouseenter = () => AUDIO.hover();
      list.appendChild(it);
    }
    const m = MODES[c.mode], B = el('mBrief');
    const grp = (lbl, key, opts, note) => `<span class="lbl">${lbl}</span><span class="ctl">${opts.map(([v, t]) => `<button class="sbtn ${c[key] === v ? 'sel' : ''}" data-k="${key}" data-v="${v}">${t}</button>`).join('')}${note ? `<span class="note" style="margin:0 0 0 8px">${note}</span>` : ''}</span>`;
    B.innerHTML = `<div class="top"><canvas class="art" width="360" height="190"></canvas><div><h3>${m.name}</h3><p>${m.desc}</p><ul>${m.feat.map((f) => `<li>${f}</li>`).join('')}</ul></div></div>
      <div class="advice"><b>LOADOUT ADVICE</b> — ${m.rec}</div>
      <div class="sec">Theatre</div><div class="maps" id="mMaps"></div>
      <div class="sec">Options</div><div class="optgrid">${grp('Difficulty', 'difficulty', [[0, 'Rookie'], [1, 'Veteran'], [2, 'Ace']], c.mode === 'duel' ? 'Duel is always Ace' : c.mode === 'survival' ? 'Survival escalates on its own' : '')}${grp('Team size', 'size', [[2, '2v2'], [4, '4v4'], [6, '6v6']], c.mode === 'duel' || c.mode === 'survival' || m.solo ? 'Not used in this mission' : '')}${grp('Respawn', 'respawn', [[true, 'On'], [false, 'Off']], c.mode === 'duel' ? 'Always on' : c.mode === 'survival' || m.solo ? 'One life' : '')}${grp('Time', 'time', [[8, '8 min'], [15, '15 min'], [25, '25 min']])}</div>`;
    m.art(B.querySelector('canvas').getContext('2d'), 360, 190);
    const mm = el('mMaps');
    for (const id of ['desert', 'mountains']) {
      const md = MAPS[id], d = document.createElement('div'); d.className = 'mapc' + (c.map === id ? ' sel' : '');
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 110; const t = World.cache[id];
      if (t) { const tc = document.createElement('canvas'); tc.width = tc.height = 256; t.thumbnail(tc); cv.getContext('2d').drawImage(tc, 0, 73, 256, 110, 0, 0, 256, 110); }
      d.appendChild(cv); d.insertAdjacentHTML('beforeend', `<div>${md.name}</div>`);
      d.onclick = () => { AUDIO.click(); c.map = id; this.buildModes(); }; mm.appendChild(d);
    }
    B.querySelectorAll('[data-k]').forEach((b) => (b.onclick = () => { AUDIO.click(); const v = b.dataset.v; c[b.dataset.k] = v === 'true' ? true : v === 'false' ? false : +v; this.buildModes(); }));
  }
  // ---------- loadout / hangar ----------
  loState() {
    const G = this.game, c = G.cfg, def = AIRCRAFT[c.ac]; c.loads = c.loads || {};
    if (!c.loads[c.ac]) c.loads[c.ac] = G.playerLoadout();
    return { G, c, def, lo: c.loads[c.ac] };
  }
  stationInfo() {
    const G = this.game, p = G.preview, def = AIRCRAFT[G.cfg.ac]; if (!p) return [];
    const hard = p.model.hard, list = hard.map((h, k) => ({ k, h, sd: def.stations[k] })).filter((o) => o.sd);
    const order = list.slice().sort((a, b) => a.h.pos.x - b.h.pos.x || a.h.pos.z - b.h.pos.z);
    order.forEach((o, i) => (o.num = i + 1));
    for (const o of list) o.mirror = list.find((q) => q !== o && Math.abs(q.h.pos.x + o.h.pos.x) < 0.05 && Math.abs(q.h.pos.z - o.h.pos.z) < 0.05 && Math.abs(q.h.pos.y - o.h.pos.y) < 0.05 && q.sd[0] === o.sd[0]);
    return order;
  }
  setStore(o, wid) {
    const { lo } = this.loState();
    const apply = (q) => { if (!q) return; if (wid) lo.st[q.k] = wid; else delete lo.st[q.k]; };
    apply(o); if (this.mirror && o.mirror) apply(o.mirror);
    lo.name = 'Custom'; this.refreshLoadout();
  }
  refreshLoadout() { const { G, c } = this.loState(); G.setPreview(c.ac); Settings.saveCfg(c); this.buildLoadout(true); }
  buildLoadout(keepPreview) {
    let { G, c, def, lo } = this.loState(); if (this.mirror === undefined) this.mirror = true;
    const M = MODES[c.mode] || MODES.bvr; let auto = '';
    if (!keepPreview && M.ag && !Object.values(lo.st).some((id) => WEAPONS[id] && WEAPONS[id].type === 'ag')) {
      const i = def.loadouts.findIndex((l) => l.ag); if (i >= 0) { c.loads[c.ac] = { ...presetLoadout(def, i), fuel: lo.fuel ?? 1 }; c.loadout = i; lo = c.loads[c.ac]; auto = ` <span style="color:#ffd27a">• "${def.loadouts[i].name}" preset loaded for this strike mission.</span>`; }
    }
    if (!keepPreview) G.setPreview(c.ac);
    el('loStep').textContent = 'Step 2 of 2 — ' + M.name + ' • ' + MAPS[c.map].name;
    el('loAdvice').innerHTML = `<b>${M.name.toUpperCase()}</b> — ${M.rec}${auto}`;
    // aircraft strip
    const strip = el('loAc'); strip.innerHTML = '';
    for (const id of [...BLUE_ROSTER, ...RED_ROSTER]) {
      const d = AIRCRAFT[id], b = document.createElement('div'); b.className = `acs ${d.team}` + (id === c.ac ? ' sel' : '');
      b.innerHTML = `<img src="${G.thumb(id)}" alt=""><div>${d.name.split(' ')[0]}</div>`; b.title = d.name;
      b.onclick = () => { AUDIO.click(); c.ac = id; this.loSel = null; this.buildLoadout(); }; b.onmouseenter = () => AUDIO.hover(); strip.appendChild(b);
    }
    // stations
    const info = this.stationInfo(); this.info = info;
    if (this.loSel === null || !info.find((o) => o.k === this.loSel)) this.loSel = info.length ? info[0].k : null;
    const sel = info.find((o) => o.k === this.loSel);
    const side = (h) => (h.pos.x > 0.05 ? 'R ' : h.pos.x < -0.05 ? 'L ' : '');
    const wn = (id) => (id ? WEAPONS[id].name : 'Empty');
    const tag = (w) => `<span class="tag ${w.type}">${w.type === 'ag' ? AG_LABEL[w.ag] : { ir: 'IR', sarh: 'SARH', arh: 'ARH', tank: 'TANK', gunpod: 'GUN' }[w.type]}</span>`;
    const agDesc = (w) => ({ bomb: `unguided • ${w.dmg} dmg, ${w.blast} m blast • CCIP release`, lgb: `laser-guided • glides ~${Math.round(w.range / 1000)} km • keep target in view until impact`, gps: `GPS-guided • ~${Math.round(w.range / 1000)} km • fire & forget on fixed targets`, agm: `TV/IR missile • ${Math.round(w.range / 1000)} km • fire & forget on designated target`, arm: `anti-radiation • ${Math.round(w.range / 1000)} km • homes on SAM/AAA radars`, rkt: `${w.rockets} rockets • ${w.rocket ? WEAPONS[w.rocket].dmg : 0} dmg each • CCIP salvos of 4` })[w.ag];
    const desc = (w) => w.type === 'ag' ? agDesc(w) : w.type === 'tank' ? `${w.fuel} kg fuel • ${w.mass} kg empty • drag & RCS penalty` : w.type === 'gunpod' ? `${WEAPONS[w.gun].name} • ${WEAPONS[w.gun].ammo} rds • replaces internal gun` : `${Math.round(w.range / 1000)} km • ${w.maxG}G • ${w.type === 'ir' ? (w.aspect === 'all' ? 'all-aspect' : 'rear-aspect') + ', ' + w.gimbal + '° seeker' : w.type === 'arh' ? 'active at ' + Math.round(w.active / 1000) + ' km, fire & forget' : 'needs radar lock to impact'}`;
    let h = `<h4>Presets</h4><div class="presets">${def.loadouts.map((l, i) => `<button class="sbtn ${lo.name === l.name ? 'sel' : ''}" data-p="${i}">${l.name}</button>`).join('')}<button class="sbtn" data-p="clear">Clear</button></div>`;
    h += `<h4>Internal fuel</h4><div class="frow"><input type="range" id="loFuel" min="25" max="100" step="5" value="${Math.round((lo.fuel ?? 1) * 100)}"><b id="loFuelV">${Math.round((lo.fuel ?? 1) * 100)}%</b></div>`;
    h += `<h4 style="display:flex;justify-content:space-between">Stations <label style="letter-spacing:.1em;cursor:pointer"><input type="checkbox" id="loMirror" ${this.mirror ? 'checked' : ''}> mirror pairs</label></h4>`;
    for (const o of info) {
      const w = lo.st[o.k];
      h += `<div class="stn ${o.k === this.loSel ? 'sel' : ''} ${w ? 'full' : ''}" data-s="${o.k}"><span class="n">${o.num}</span><span class="l">${side(o.h)}${o.sd[0]}${o.sd[2] ? ' ▣' : ''}</span><span class="w ${w ? '' : 'e'}">${wn(w)}</span></div>`;
      if (o.k === this.loSel) {
        h += `<div class="pick">${['', ...o.sd[1]].map((id) => { const ww = WEAPONS[id]; return `<div class="opt ${(lo.st[o.k] || '') === id ? 'sel' : ''}" data-w="${id}"><span>${ww ? ww.name : 'Empty'}</span><span>${ww ? tag(ww) + ' ' + ww.mass + ' kg' : ''}</span>${ww ? `<small>${desc(ww)}</small>` : ''}</div>`; }).join('')}</div>`;
      }
    }
    el('loLeft').innerHTML = h;
    el('loLeft').querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => { AUDIO.click(); const v = b.dataset.p; c.loads[c.ac] = v === 'clear' ? { name: 'Custom', st: {}, fuel: lo.fuel ?? 1 } : { ...presetLoadout(def, +v), fuel: lo.fuel ?? 1 }; if (v !== 'clear') c.loadout = +v; this.refreshLoadout(); }));
    el('loLeft').querySelectorAll('[data-s]').forEach((b) => (b.onclick = () => { AUDIO.click(); this.loSel = +b.dataset.s; this.buildLoadout(true); }));
    el('loLeft').querySelectorAll('[data-w]').forEach((b) => (b.onclick = () => { AUDIO.click(); this.setStore(sel, b.dataset.w); }));
    el('loMirror').onchange = (e) => { this.mirror = e.target.checked; };
    const fu = el('loFuel'); fu.oninput = () => { lo.fuel = +fu.value / 100; el('loFuelV').textContent = fu.value + '%'; this.buildStats(); }; fu.onchange = () => Settings.saveCfg(c);
    // markers
    const mk = el('loMarks'); mk.innerHTML = ''; this.marks = [];
    for (const o of info) {
      const d = document.createElement('div'); d.className = 'mk' + (lo.st[o.k] ? ' full' : '') + (o.k === this.loSel ? ' sel' : ''); d.textContent = o.num;
      d.title = `${side(o.h)}${o.sd[0]}: ${wn(lo.st[o.k])}`;
      d.onclick = (e) => { e.stopPropagation(); AUDIO.click(); this.loSel = o.k; this.buildLoadout(true); };
      mk.appendChild(d); this.marks.push({ el: d, hp: o.h });
    }
    this.buildStats();
    if (!this.dragBound) {
      this.dragBound = true; const scr = el('loadoutScreen'); let drag = null;
      scr.addEventListener('pointerdown', (e) => { if (e.target === scr || e.target === el('loMarks')) { drag = e.clientX; G.loIdle = 0; } });
      addEventListener('pointermove', (e) => { if (drag !== null) { G.loYaw = (G.loYaw || 0) + (e.clientX - drag) * 0.008; drag = e.clientX; G.loIdle = 0; } });
      addEventListener('pointerup', () => { drag = null; });
    }
  }
  buildStats() {
    const { G, c, def, lo } = this.loState(), S = loadoutStats(def, lo, lo.fuel ?? 1), met = G.settings.units === 'metric';
    const kg = (v) => (met ? Math.round(v).toLocaleString() + ' kg' : Math.round(v * 2.20462).toLocaleString() + ' lb');
    const clean = loadoutStats(def, { st: {} }, lo.fuel ?? 1);
    const bar = (f, warn) => `<div class="sbar"><i class="${warn ? 'w' : ''}" style="width:${clamp(f, 0.02, 1) * 100}%"></i></div>`;
    const row = (k, v, cls = '') => `<div class="sr"><span>${k}</span><b class="${cls}">${v}</b></div>`;
    const tot = S.fuelInt + S.fuelExt, gun = S.gun;
    let h = `<h4>${def.name}</h4>`;
    h += row('Gross weight', kg(S.mass)) + bar(S.mass / (def.fm.mass * 1.6), S.mass > def.fm.mass * 1.25);
    h += row('Stores weight', kg(S.stores));
    h += row('Thrust / weight', S.tw.toFixed(2), S.tw >= 1 ? 'good' : S.tw < 0.8 ? 'warn' : '') + bar(S.tw / 1.6, S.tw < 0.8);
    h += row('Wing loading', Math.round(met ? S.wl : S.wl * 0.2048) + (met ? ' kg/m²' : ' lb/ft²')) + bar(S.wl / 900, S.wl > clean.wl * 1.15);
    h += row('G limit', S.gLim.toFixed(1) + ' G', S.tanks ? 'warn' : '');
    h += `<h4 style="margin-top:14px">Fuel</h4>`;
    h += row('Internal', kg(S.fuelInt)) + row('External', S.fuelExt ? kg(S.fuelExt) + ` (${S.tanks} tank${S.tanks > 1 ? 's' : ''})` : '—') + bar(tot / (def.fuel * 1.8));
    const mins = (v) => (isFinite(v) ? '~' + Math.round(v) + ' min' : 'unlimited');
    h += row('Full AB at 9 km', mins(S.abMin), S.abMin < 10 ? 'warn' : '') + row('Cruise at 9 km', mins(S.cruiseMin));
    h += `<h4 style="margin-top:14px">Signature &amp; drag</h4>`;
    const rf = clamp((Math.log10(S.rcs) + 2) / 3, 0, 1);
    h += row('Radar cross-section', S.rcs < 1 ? S.rcs.toFixed(2) + ' m²' : S.rcs.toFixed(1) + ' m²', S.rcs > def.radar.rcs * 1.5 ? 'warn' : '') + bar(rf, S.rcs > def.radar.rcs * 1.5);
    h += row('Detected by a typical radar at', '~' + Math.round(S.detect / 1000) + ' km');
    h += row('Drag increase', '+' + Math.round(S.dragPct) + '%', S.dragPct > 25 ? 'warn' : '') + bar(S.dragPct / 80, S.dragPct > 25);
    h += `<h4 style="margin-top:14px">Weapons</h4>`;
    h += row('[1] IR missiles', S.msl[1]) + row('[2] Medium-range', S.msl[2]) + row('[3] Long-range', S.msl[3]) + row('[4] Air-to-ground', S.msl[4]) + row('Gun', gun ? `${gun.name} • ${gun.ammo} rds` : '—') + row('Countermeasures', def.cms + ' flares / chaff');
    el('loRight').innerHTML = h;
  }
  placeMarks() {
    const G = this.game, p = G.preview; if (!p || !this.marks || this.cur !== 'loadout') return;
    p.model.root.updateMatrixWorld(true); const v = _v1, W = innerWidth, H = innerHeight;
    for (const m of this.marks) { v.copy(m.hp.pos); p.model.root.localToWorld(v); v.project(G.menuCam); m.el.style.transform = `translate(${((v.x * 0.5 + 0.5) * W).toFixed(1)}px,${((-v.y * 0.5 + 0.5) * H).toFixed(1)}px)`; }
  }
  buildMaps() {
    const G = this.game, c = G.cfg, box = el('mapCards'); box.innerHTML = '';
    for (const id of ['desert', 'mountains']) {
      const m = MAPS[id];
      const card = document.createElement('div'); card.className = 'bigcard' + (c.map === id ? ' sel' : '');
      const cv = document.createElement('canvas'); cv.width = 360; cv.height = 190;
      const t = World.cache[id]; if (t) { const tc = document.createElement('canvas'); tc.width = tc.height = 256; t.thumbnail(tc); const g = cv.getContext('2d'); g.drawImage(tc, 0, 33, 256, 124, 0, 0, 360, 190); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 150, 360, 40); g.fillStyle = '#fff'; g.font = 'bold 14px sans-serif'; g.fillText(m.title, 12, 176); }
      card.appendChild(cv);
      card.insertAdjacentHTML('beforeend', `<h3>${m.name}</h3><p>${m.desc}</p><ul>${m.feat.map((f) => `<li>${f}</li>`).join('')}</ul>`);
      card.onclick = () => { AUDIO.click(); c.map = id; this.buildMaps(); };
      box.appendChild(card);
    }
  }
  buildSettings(tab) {
    const G = this.game, s = G.settings; this.setTab = tab || this.setTab || 'graphics';
    const tabs = [['graphics', 'Graphics'], ['controls', 'Controls'], ['audio', 'Audio'], ['gameplay', 'Gameplay']];
    el('setTabs').innerHTML = tabs.map(([k, t]) => `<button class="sbtn ${k === this.setTab ? 'sel' : ''}" data-t="${k}">${t}</button>`).join('');
    el('setTabs').querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => { AUDIO.click(); this.buildSettings(b.dataset.t); }));
    const B = el('setBody'); let h = '';
    const choice = (lbl, key, opts) => `<div class="srow"><span>${lbl}</span><span class="ctl">${opts.map(([v, t]) => `<button class="sbtn ${s[key] === v ? 'sel' : ''}" data-c="${key}" data-v="${v}">${t}</button>`).join('')}</span></div>`;
    const slider = (lbl, key, min, max, step) => `<div class="srow"><span>${lbl}</span><span class="ctl"><input type="range" min="${min}" max="${max}" step="${step}" value="${s[key]}" data-s="${key}"><span id="sv_${key}" style="width:44px;text-align:right">${s[key]}</span></span></div>`;
    if (this.setTab === 'graphics') {
      h += choice('Quality preset', 'quality', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']]);
      h += slider('Resolution scale', 'resScale', 0.5, 1, 0.05) + slider('Field of view', 'fov', 55, 95, 1);
      h += choice('Shadows', 'shadows', [[true, 'On'], [false, 'Off']]) + choice('Camera shake', 'camShake', [[true, 'On'], [false, 'Off']]);
      h += '<div class="note">Quality affects terrain detail, cloud count, trees and shadow resolution. Changes to quality apply at the next match.</div>';
    } else if (this.setTab === 'controls') {
      h += choice('Mouse flight (mouse-aim)', 'mouseFlight', [[false, 'Off'], [true, 'On']]) + slider('Mouse sensitivity', 'mouseSens', 0.3, 2.5, 0.1) + choice('Invert pitch keys', 'invertPitch', [[false, 'No'], [true, 'Yes']]);
      for (const [a, lbl] of KEY_ACTIONS) h += `<div class="srow"><span>${lbl}</span><span class="ctl"><button class="sbtn kb" data-kb="${a}">${keyName(s.keys[a])}</button></span></div>`;
      h += '<div class="srow"><span>Reset key bindings</span><span class="ctl"><button class="sbtn" id="kbReset">Reset</button></span></div>';
      h += '<div class="note">Click a binding, then press the new key (Esc cancels). Mouse: LMB fires the selected missile, RMB drag = free look, wheel = zoom. With mouse flight on, the aircraft follows the mouse aim point; keyboard input overrides it.</div>';
    } else if (this.setTab === 'audio') {
      h += slider('Master volume', 'master', 0, 1, 0.05) + slider('Engine volume', 'engine', 0, 1, 0.05) + slider('Effects volume', 'sfx', 0, 1, 0.05) + slider('Warnings / RWR volume', 'warn', 0, 1, 0.05);
    } else {
      h += choice('Units', 'units', [['imperial', 'Knots / Feet'], ['metric', 'km/h / Metres']]);
      h += choice('Fuel consumption', 'fuelUse', [['real', 'Realistic'], ['normal', 'Reduced'], ['off', 'Unlimited']]);
      h += choice('HUD colour', 'hudColor', [['#7dffa1', 'Green'], ['#ffb050', 'Amber'], ['#7fd4ff', 'Cyan'], ['#ffffff', 'White']]);
      h += `<div class="srow"><span>Callsign</span><span class="ctl"><input id="csIn" maxlength="10" value="${s.callsign}" style="background:#0b1822;border:1px solid var(--line);color:#fff;padding:6px 10px;font:inherit;width:160px"></span></div>`;
    }
    B.innerHTML = h;
    B.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => { AUDIO.click(); const v = b.dataset.v; s[b.dataset.c] = v === 'true' ? true : v === 'false' ? false : v; Settings.save(s); G.applySettings(); this.buildSettings(); }));
    B.querySelectorAll('[data-s]').forEach((r) => (r.oninput = () => { s[r.dataset.s] = +r.value; el('sv_' + r.dataset.s).textContent = r.value; Settings.save(s); G.applySettings(); }));
    B.querySelectorAll('[data-kb]').forEach((b) => (b.onclick = () => { if (G.input.rebind) G.input.rebind.btn.classList.remove('wait'); b.classList.add('wait'); b.textContent = 'press key…'; G.input.rebind = { action: b.dataset.kb, btn: b }; }));
    const rs = el('kbReset'); if (rs) rs.onclick = () => { s.keys = { ...DEFAULT_SETTINGS.keys }; Settings.save(s); this.buildSettings(); };
    const cs = el('csIn'); if (cs) cs.oninput = () => { s.callsign = cs.value.trim() || 'Phoenix'; Settings.save(s); };
  }
  buildHelp() {
    const k = this.game.settings.keys;
    const rows = [['Pitch', keyName(k.pitchDown) + ' / ' + keyName(k.pitchUp)], ['Roll', keyName(k.rollLeft) + ' / ' + keyName(k.rollRight)], ['Yaw', keyName(k.yawLeft) + ' / ' + keyName(k.yawRight)], ['Throttle', keyName(k.thrUp) + ' / ' + keyName(k.thrDown)],
      ['Cannon', keyName(k.gun)], ['Missile', 'LMB / ' + keyName(k.missile)], ['Weapon select (A/A)', keyName(k.wpn1) + ' / ' + keyName(k.wpn2) + ' / ' + keyName(k.wpn3)], ['Air-to-ground / next type', keyName(k.wpn4)], ['Designate ground target', keyName(k.lock) + ' (in A/G)'], ['Lock / cycle target', keyName(k.lock)], ['Countermeasures', keyName(k.cm)], ['Jettison tanks', keyName(k.jettison)], ['Camera', keyName(k.camera) + ' • RMB look'],
      ['Gear / Flaps / Brake', keyName(k.gear) + ' / ' + keyName(k.flaps) + ' / ' + keyName(k.brake)], ['Radar range / power', keyName(k.radarRange) + ' / ' + keyName(k.radarPower)], ['Wing sweep (F-14)', keyName(k.sweep)]];
    el('helpGrid').innerHTML = rows.map(([a, b]) => `<span>${a}</span><b>${b}</b>`).join('');
  }
  results(r) {
    const G = this.game;
    const rows = r.pilots.map((a) => `<tr class="${a === G.player ? 'me' : ''}"><td><span class="teamtag ${a.team}">${a.team === 'blue' ? 'B' : 'R'}</span> ${a.callsign}</td><td>${a.def.name}</td><td>${a.stats.kills}</td><td>${a.stats.assists}</td><td>${a.stats.deaths}</td><td>${Math.round(a.stats.score)}</td></tr>`).join('');
    const p = G.player.stats;
    const acc = p.shots ? Math.round((p.hits / p.shots) * 100) : 0;
    el('resultsBody').innerHTML = `<div class="big ${r.win === true ? 'win' : r.win === false ? 'lose' : ''}">${r.title}</div>
      <div style="text-align:center;color:#9fb6c4;letter-spacing:.2em;margin-bottom:14px">${r.sub}</div>
      <table class="res"><tr><th>Pilot</th><th>Aircraft</th><th>Kills</th><th>Assists</th><th>Deaths</th><th>Score</th></tr>${rows}</table>
      <table class="res"><tr><th>Your sortie</th><th>Rounds fired</th><th>Gun accuracy</th><th>Missiles fired</th><th>Missile hits</th><th>Damage dealt</th><th>Flight time</th></tr>
      <tr class="me"><td>${G.settings.callsign}</td><td>${p.shots}</td><td>${acc}%</td><td>${p.missiles}</td><td>${p.mhits}</td><td>${Math.round(p.dmg)}</td><td>${Math.floor(G.matchTime / 60)}:${pad(Math.floor(G.matchTime % 60), 2)}</td></tr></table>
      ${r.extra || ''}
      <div style="display:flex;gap:12px;justify-content:center"><button class="sbtn" id="rAgain">Fly again</button><button class="sbtn" id="rLo">Change loadout</button><button class="sbtn" id="rMenu">Main menu</button></div>`;
    el('rLo').onclick = () => { AUDIO.click(); G.quitToMenu(); this.show('loadout'); };
    el('rAgain').onclick = () => { AUDIO.click(); G.startMatch(); };
    el('rMenu').onclick = () => { AUDIO.click(); G.quitToMenu(); };
    this.show('results');
  }
}
