// ---------- Game modes ----------
const CALLSIGNS = { blue: ['Saber', 'Ghost', 'Hawk', 'Reaper', 'Talon', 'Viking', 'Lancer', 'Raven', 'Cobra', 'Rapier', 'Spectre', 'Kodiak'], red: ['Volk', 'Sokol', 'Berkut', 'Grom', 'Strizh', 'Kobra', 'Vityaz', 'Burya', 'Yastreb', 'Molniya', 'Rys', 'Orel'] };
const other = (t) => (t === 'blue' ? 'red' : 'blue');
const roster = (t) => (t === 'blue' ? BLUE_ROSTER : RED_ROSTER);

function modeArt(kind) {
  return (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, kind === 'dogfight' ? '#3a2a1e' : kind === 'intercept' ? '#1a2a3a' : '#0e2238'); gr.addColorStop(1, '#06101a'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(127,212,255,.15)'; for (let x = 0; x < w; x += 24) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += 24) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    const jet = (x, y, a, c) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.beginPath(); g.moveTo(10, 0); g.lineTo(-7, -7); g.lineTo(-3, 0); g.lineTo(-7, 7); g.closePath(); g.fill(); g.restore(); };
    if (kind === 'bvr') {
      for (let i = 0; i < 3; i++) jet(50, 60 + i * 35, 0, '#5aa8ff'); for (let i = 0; i < 3; i++) jet(310, 60 + i * 35, Math.PI, '#ff6a5a');
      g.strokeStyle = '#fff'; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(64, 95); g.bezierCurveTo(150, 40, 220, 60, 295, 92); g.stroke(); g.setLineDash([]);
      g.strokeStyle = 'rgba(90,168,255,.5)'; g.beginPath(); g.moveTo(50, 95); g.arc(50, 95, 130, -0.5, 0.5); g.closePath(); g.stroke();
      g.fillStyle = '#9fb6c4'; g.font = 'bold 12px monospace'; g.fillText('80 KM', 160, 170);
    } else if (kind === 'intercept') {
      g.strokeStyle = '#ffd040'; g.beginPath(); g.arc(180, 100, 26, 0, 7); g.stroke(); g.fillStyle = '#ffd040'; g.fillRect(170, 96, 20, 8);
      for (const a of [0.4, 2.3, 4.1]) { const x = 180 + Math.cos(a) * 150, y = 100 + Math.sin(a) * 80; jet(x, y, a + Math.PI, '#ff6a5a'); g.strokeStyle = 'rgba(255,106,90,.5)'; g.setLineDash([3, 5]); g.beginPath(); g.moveTo(x, y); g.lineTo(180, 100); g.stroke(); g.setLineDash([]); }
      jet(140, 120, -0.6, '#5aa8ff'); jet(220, 70, 2.6, '#5aa8ff');
    } else if (kind === 'escort') {
      g.strokeStyle = '#ffd040'; g.lineWidth = 2; g.beginPath(); g.moveTo(300, 60); g.lineTo(320, 80); g.moveTo(320, 60); g.lineTo(300, 80); g.stroke(); g.lineWidth = 1;
      g.strokeStyle = 'rgba(255,208,64,.5)'; g.setLineDash([5, 5]); g.beginPath(); g.moveTo(40, 150); g.lineTo(305, 72); g.stroke(); g.setLineDash([]);
      for (let i = 0; i < 3; i++) jet(110 + i * 26, 128 - i * 8 + (i % 2) * 12, -0.29, '#ffd040');
      jet(150, 100, -0.29, '#5aa8ff'); jet(170, 150, -0.29, '#5aa8ff'); jet(270, 40, 2.4, '#ff6a5a'); jet(330, 130, 3.4, '#ff6a5a');
    } else if (kind === 'awacs') {
      g.strokeStyle = 'rgba(127,212,255,.6)'; g.beginPath(); g.ellipse(110, 100, 60, 28, 0, 0, 7); g.stroke();
      g.strokeStyle = 'rgba(127,212,255,.18)'; for (const r of [70, 110, 150]) { g.beginPath(); g.arc(110, 100, r, -0.9, 0.9); g.stroke(); }
      g.fillStyle = '#ffd040'; g.beginPath(); g.ellipse(170, 100, 9, 4, 0, 0, 7); g.fill(); jet(170, 100, 1.57, '#ffd040');
      jet(205, 80, 0, '#5aa8ff'); jet(205, 125, 0, '#5aa8ff'); for (let i = 0; i < 4; i++) jet(310 + (i % 2) * 18, 50 + i * 30, Math.PI, '#ff6a5a');
    } else if (kind === 'duel') {
      g.strokeStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.arc(180, 95, 62, 0, 7); g.stroke();
      jet(180, 33, 0, '#5aa8ff'); jet(180, 157, Math.PI, '#ff6a5a');
      g.fillStyle = '#ffd27a'; g.font = 'bold 26px sans-serif'; g.textAlign = 'center'; g.fillText('1 v 1', 180, 104); g.textAlign = 'left';
    } else if (kind === 'survival') {
      jet(180, 100, -1.57, '#5aa8ff');
      for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, r = 70 + (i % 3) * 18; jet(180 + Math.cos(a) * r * 1.6, 100 + Math.sin(a) * r * 0.75, a + Math.PI, `rgba(255,106,90,${0.35 + (i % 3) * 0.3})`); }
      g.fillStyle = '#ff9a8f'; g.font = 'bold 12px monospace'; g.fillText('WAVE ∞', 150, 180);
    } else if (kind === 'convoy') {
      g.strokeStyle = 'rgba(210,190,140,.5)'; g.lineWidth = 6; g.beginPath(); g.moveTo(20, 160); g.bezierCurveTo(120, 120, 220, 150, 340, 70); g.stroke(); g.lineWidth = 1;
      for (let i = 0; i < 7; i++) { const t = 0.25 + i * 0.07, x = 20 + t * 320, y = 160 - t * 90 + Math.sin(t * 6) * 6; g.fillStyle = i === 3 ? '#ff9a6a' : '#d9b48a'; g.fillRect(x - 5, y - 3, 10, 6); }
      jet(120, 50, 0.5, '#5aa8ff'); g.strokeStyle = '#ffd040'; g.setLineDash([3, 4]); g.beginPath(); g.moveTo(128, 56); g.lineTo(150, 128); g.stroke(); g.setLineDash([]);
      g.fillStyle = '#ffd27a'; g.font = 'bold 12px monospace'; g.fillText('SOLO', 300, 175);
    } else if (kind === 'strike') {
      g.strokeStyle = 'rgba(255,106,90,.45)'; for (const r of [40, 70]) { g.beginPath(); g.arc(250, 100, r, 0, 7); g.stroke(); }
      g.fillStyle = '#ff6a5a'; g.fillRect(244, 94, 12, 12); g.fillStyle = '#ffd040'; g.beginPath(); g.moveTo(320, 60); g.lineTo(330, 70); g.lineTo(320, 80); g.lineTo(310, 70); g.fill();
      g.strokeStyle = '#ffd040'; g.setLineDash([5, 5]); g.beginPath(); g.moveTo(30, 170); g.quadraticCurveTo(150, 170, 318, 72); g.stroke(); g.setLineDash([]);
      jet(110, 160, -0.35, '#5aa8ff'); g.fillStyle = '#ffd27a'; g.font = 'bold 12px monospace'; g.fillText('SEAD + STRIKE', 20, 24);
    } else if (kind === 'bombers') {
      for (let i = 0; i < 4; i++) { g.save(); g.translate(260 - i * 22, 50 + i * 26); g.rotate(Math.PI * 0.85); g.fillStyle = '#ff8a7a'; g.fillRect(-14, -3, 28, 6); g.fillRect(-3, -16, 6, 32); g.restore(); }
      jet(90, 120, -0.4, '#5aa8ff'); g.strokeStyle = '#fff'; g.setLineDash([3, 4]); g.beginPath(); g.moveTo(100, 115); g.lineTo(230, 80); g.stroke(); g.setLineDash([]);
      g.fillStyle = '#ffd27a'; g.font = 'bold 12px monospace'; g.fillText('SOLO', 300, 175);
    } else {
      g.strokeStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(180, 95, 90, 55, 0.3, 0, 7); g.stroke();
      jet(270, 95, 1.6, '#5aa8ff'); jet(92, 98, -1.5, '#ff6a5a');
      g.strokeStyle = '#ffb547'; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(268, 110); g.lineTo(230, 140); g.stroke(); g.setLineDash([]);
    }
  };
}

// find flat ground above water near (x, z)
function findGround(G, x, z, r = 2000, tries = 40) {
  const T = G.world.terrain, wl = (G.world.def.water || -1e9) + 15;
  let best = null, bs = Infinity;
  for (let i = 0; i < tries; i++) {
    const px = clamp(x + (i ? rand(-r, r) : 0), -44000, 44000), pz = clamp(z + (i ? rand(-r, r) : 0), -44000, 44000), h = T.height(px, pz);
    if (h < wl) continue;
    const sl = Math.abs(T.height(px + 25, pz) - h) + Math.abs(T.height(px, pz + 25) - h) + Math.abs(T.height(px - 25, pz) - h) + Math.abs(T.height(px, pz - 25) - h);
    const sc = sl + Math.hypot(px - x, pz - z) * 0.002; if (sc < bs) { bs = sc; best = new V3(px, h, pz); }
    if (sl < 6 && i > 3) break;
  }
  return best || new V3(x, T.height(x, z), z);
}
const soloCheck = (G) => (!G.player.alive && G.player.crashed ? { win: false, title: 'MISSION FAILED', sub: 'You were shot down' } : null);

const MODES = {
  bvr: {
    name: 'BVR Engagement', art: modeArt('bvr'), awacs: true, rec: 'Fill every radar-missile station. Low RCS lets you shoot first, so stealth fighters should keep stores internal.',
    desc: 'Two flights start 80 km apart at high altitude. Detect, identify and engage beyond visual range with radar-guided missiles before the merge.',
    feat: ['Large battle area, high altitude start', 'Radar detection, datalink & AWACS picture', 'Long-range ARH/SARH missiles, notching & chaff', 'First team to the kill limit wins'],
    brief: 'Destroy the enemy flight. Radar contacts are shared by datalink.',
    area: { r: 52000 },
    setup(G) { G.killLimit = G.cfg.size * (G.cfg.respawn ? 3 : 1); G.spawnTeams(); },
    spawnPoint(G, team, i, n) {
      const s = team === 'blue' ? 1 : -1, off = (i - (n - 1) / 2) * 1800 + rand(-300, 300);
      return { pos: new V3(off, 9000 + rand(-500, 500), s * 40000), heading: team === 'blue' ? 0 : Math.PI, speed: 260 };
    },
    patrol(G, team) { return new V3(rand(-6000, 6000), 9000, -(team === 'blue' ? 1 : -1) * 8000); },
    hud(G) { return { left: 'BLUE ' + G.teamKills.blue, mid: G.clock(), right: G.teamKills.red + ' RED', sub: `First to ${G.killLimit} kills` }; },
    check(G) { return G.standardCheck(); },
  },
  dogfight: {
    name: 'Dogfight', art: modeArt('dogfight'), awacs: false, close: true, rec: 'Light and agile: IR missiles and gun. Drop tanks only add weight, drag and a G limit here.',
    desc: 'A close-in furball in a compact arena. Flights merge within seconds — guns and short-range heat seekers decide the fight.',
    feat: ['Small arena, medium altitude start', 'Guns + IR missiles emphasis', 'High-G turning fights & energy management', 'Leaving the arena is fatal'],
    brief: 'Win the furball. Stay inside the arena.',
    area: { r: 15000 },
    setup(G) {
      G.killLimit = G.cfg.size * (G.cfg.respawn ? 4 : 1);
      G.center = new V3(0, 0, 0); G.spawnTeams();
    },
    spawnPoint(G, team, i, n) {
      const s = team === 'blue' ? 1 : -1, off = (i - (n - 1) / 2) * 500;
      const base = G.world.terrain.height(off, s * 7000);
      return { pos: new V3(off, Math.max(4200, base + 2000) + i * 120, s * 7000), heading: team === 'blue' ? 0 : Math.PI, speed: 230 };
    },
    patrol() { return new V3(rand(-2000, 2000), 4500, rand(-2000, 2000)); },
    hud(G) { return { left: 'BLUE ' + G.teamKills.blue, mid: G.clock(), right: G.teamKills.red + ' RED', sub: `First to ${G.killLimit} kills` }; },
    check(G) { return G.standardCheck(); },
  },
  intercept: {
    name: 'Intercept', art: modeArt('intercept'), awacs: true, noAIRespawn: true, rec: 'Long-range radar missiles and plenty of shots. Fuel is rarely a concern near your own base.',
    extra(G) { return `MISSION SCORE <b style="color:#ffd27a">${this.score(G)}</b> &nbsp; • &nbsp; Raiders destroyed ${G.raidKills} &nbsp; • &nbsp; Leaked ${G.leaks} &nbsp; • &nbsp; VIP ${G.vipStatus === 'landed' ? 'SAFE' : 'LOST'}`; },
    desc: 'Defend your airbase against waves of raiders arriving from random directions while protecting a VIP transport inbound to base. Score is time-based.',
    feat: ['5 waves of raiders with fighter escort', 'Protect the airbase and the VIP transport', 'Raiders reaching the base damage it', 'Faster clears score higher'],
    brief: 'Intercept all raiders. Protect the airbase and the VIP transport.',
    area: { r: 60000 },
    setup(G) {
      const team = G.player.team, base = G.world.terrain.bases.find((b) => b.team === team) || G.world.terrain.bases[0];
      G.base = { pos: new V3(base.x, base.y, base.z), hp: 100, team };
      G.objectives = [{ pos: G.base.pos, name: 'AIRBASE' }];
      G.wave = 0; G.waveT = 8; G.leaks = 0; G.raidKills = 0; G.vipStatus = 'inbound'; G.bonus = 0;
      // defenders
      const n = G.cfg.size;
      for (let i = 0; i < n; i++) {
        const sp = this.spawnPoint(G, team, i, n);
        if (i === 0) { G.player.spawn(sp.pos, sp.heading, sp.speed); continue; }
        G.addAI(team, pick(roster(team)), sp, { patrol: G.base.pos.clone().setY(7000) });
      }
      // VIP transport route: from far edge toward base
      const ang = rand(0, Math.PI * 2), start = new V3(base.x + Math.cos(ang) * 45000, 0, base.z + Math.sin(ang) * 45000);
      start.x = clamp(start.x, -44000, 44000); start.z = clamp(start.z, -44000, 44000);
      start.y = Math.max(G.world.terrain.height(start.x, start.z) + 1500, 5000);
      const hd = Math.atan2(base.x - start.x, -(base.z - start.z));
      const vip = G.addAI(team, 'transport', { pos: start, heading: hd, speed: 200 }, { callsign: 'VIP', noRespawn: true });
      vip.isObjective = true; vip.ai.waypoints = [new V3((start.x + base.x) / 2, 5000, (start.z + base.z) / 2), new V3(base.x, Math.max(base.y + 1500, 3000), base.z)];
      G.vip = vip; G.killLimit = 0;
    },
    spawnPoint(G, team, i, n) {
      const b = G.base ? G.base.pos : new V3(0, 0, team === 'blue' ? 35000 : -35000);
      const s = team === 'blue' ? -1 : 1;
      return { pos: new V3(b.x + (i - (n - 1) / 2) * 900, Math.max(b.y + 4000, 6000), b.z + s * 6000), heading: team === 'blue' ? 0 : Math.PI, speed: 250 };
    },
    patrol(G) { return G.base.pos.clone().setY(7000); },
    spawnWave(G) {
      const att = other(G.player.team), w = G.wave;
      const nR = 2 + Math.floor(w / 2) + (G.cfg.size > 4 ? 1 : 0), nE = Math.min(w, 3) + (G.cfg.size > 4 ? 1 : 0) - (G.cfg.size < 4 ? 1 : 0);
      const ang = rand(0, Math.PI * 2), b = G.base.pos;
      const dirName = ['NORTH', 'NORTH-EAST', 'EAST', 'SOUTH-EAST', 'SOUTH', 'SOUTH-WEST', 'WEST', 'NORTH-WEST'][Math.round(((Math.atan2(Math.cos(ang), -Math.sin(ang)) / DEG + 360) % 360) / 45) % 8];
      const heavy = att === 'red' ? ['mig31', 'su57', 'mig29', 'mig21'] : ['f15', 'f14', 'f4', 'f22'];
      for (let i = 0; i < nR + Math.max(nE, 0); i++) {
        const raider = i < nR;
        let x = b.x + Math.cos(ang) * 42000 + rand(-2500, 2500), z = b.z + Math.sin(ang) * 42000 + rand(-2500, 2500);
        x = clamp(x, -46000, 46000); z = clamp(z, -46000, 46000);
        const hd = Math.atan2(b.x - x, -(b.z - z));
        const y = raider ? Math.max(G.world.terrain.height(x, z) + 2500, 3500) : 8000;
        const id = raider ? heavy[Math.min(randi(0, 1 + Math.floor(w / 2)), 3)] : pick(roster(att));
        const a = G.addAI(att, id, { pos: new V3(x, y + i * 60, z), heading: hd, speed: raider ? 280 : 260 }, { noRespawn: true, patrol: b.clone().setY(7000) });
        if (raider) { a.isObjective = true; a.raid = b.clone(); a.callsign = 'Raider ' + (i + 1); }
      }
      G.hud.message(`WAVE ${w + 1}: ${nR} RAIDERS INBOUND FROM THE ${dirName}`, '#ffd070', 5, true);
      AUDIO.tone(880, 0.15, 0.15, 'square'); AUDIO.tone(660, 0.2, 0.15, 'square', null, 0.18);
    },
    update(G, dt) {
      if (G.vip && G.vip.alive && G.vipStatus === 'inbound' && G.vip.pos.distanceTo(G.base.pos) < 4000) {
        G.vipStatus = 'landed'; G.bonus += 500; G.player.stats.score += 250; G.hud.message('VIP TRANSPORT ARRIVED SAFELY  +500', '#8fe08a', 4, true); G.vip.remove();
      }
      // raiders reaching base
      for (const a of G.aircraft) {
        if (!a.raid || !a.alive || a.leaked) continue;
        if (_v1.set(a.pos.x - G.base.pos.x, 0, a.pos.z - G.base.pos.z).length() < 3500) {
          a.leaked = true; G.leaks++; G.base.hp -= 22; G.fx.explosion(G.base.pos.clone().add(_v2.set(rand(-600, 600), 20, rand(-600, 600))), 3);
          G.fx.groundImpact(G.base.pos.clone(), true);
          G.hud.message('AIRBASE HIT! INTEGRITY ' + Math.max(0, Math.round(G.base.hp)) + '%', '#ff6a5a', 3.5, true);
          a.raid = new V3(a.pos.x * 3, 0, a.pos.z * 3); a.exitT = 40;
        }
      }
      for (const a of G.aircraft) if (a.exitT !== undefined && a.alive) { a.exitT -= dt; if (a.exitT <= 0) { a.alive = false; a.remove(); } }
      // waves
      const raidersAlive = G.aircraft.some((a) => a.raid && a.alive && !a.leaked);
      G.waveT -= dt;
      if (G.wave < 5 && (G.waveT <= 0 || (!raidersAlive && G.waveT < 135 && G.wave > 0))) { this.spawnWave(G); G.wave++; G.waveT = 150; }
    },
    hud(G) {
      const left = G.aircraft.filter((a) => a.raid && a.alive && !a.leaked).length;
      return { left: 'BASE ' + Math.max(0, Math.round(G.base.hp)) + '%', mid: G.clock(), right: 'WAVE ' + Math.min(G.wave, 5) + '/5', sub: `Raiders remaining: ${left}  •  VIP: ${G.vipStatus === 'landed' ? 'SAFE' : G.vip && G.vip.alive ? 'INBOUND ' + G.units().dist(G.vip.pos.distanceTo(G.base.pos)) : 'LOST'}` };
    },
    score(G) {
      const t = G.matchTime;
      return Math.round(G.raidKills * 150 + (G.teamKills[G.player.team] - G.raidKills) * 100 + G.bonus - G.leaks * 300 + Math.max(0, 1200 - t) * 2);
    },
    check(G) {
      if (G.base.hp <= 0) return { win: false, title: 'MISSION FAILED', sub: 'The airbase was destroyed' };
      if (G.vipStatus !== 'landed' && G.vip && !G.vip.alive && !G.vipLostShown) { G.vipLostShown = true; return { win: false, title: 'MISSION FAILED', sub: 'The VIP transport was shot down' }; }
      const raiders = G.aircraft.some((a) => a.raid && a.alive && !a.leaked);
      if (G.wave >= 5 && !raiders && G.waveT < 148) return { win: true, title: 'MISSION COMPLETE', sub: 'All raider waves intercepted' };
      if (G.matchTime > G.cfg.time * 60) return { win: G.base.hp > 50, title: 'TIME UP', sub: 'Base integrity ' + Math.round(G.base.hp) + '%' };
      if (!G.cfg.respawn && !G.player.alive && G.player.crashed && !G.aircraft.some((a) => a.team === G.player.team && a.alive && a.def.id !== 'transport')) return { win: false, title: 'MISSION FAILED', sub: 'All defenders lost' };
      return null;
    },
  },

  escort: {
    name: 'Strike Escort', art: modeArt('escort'), awacs: true, noAIRespawn: true,
    desc: 'Escort a strike package deep into enemy airspace to hit the enemy airfield. Enemy CAP and scrambling interceptors will go straight for the strikers.',
    feat: ['70 km ingress to the target', 'Protect the strikers until weapons release', 'Enemy interceptors scramble as you approach', 'Fuel matters — consider drop tanks'],
    brief: 'Escort the strike package to the enemy airfield. Strikers must survive to release.',
    rec: 'Long transit: drop tanks recommended (jettison with [J] before the fight). Medium-range missiles to break up the intercept.',
    area: { r: 72000 },
    setup(G) {
      const pt = G.player.team, ot = other(pt), T = G.world.terrain;
      const eb = T.bases.find((b) => b.team === ot) || { x: 0, z: pt === 'blue' ? -35000 : 35000, y: 0 };
      const fb = T.bases.find((b) => b.team === pt) || { x: 0, z: -eb.z, y: 0 };
      G.target = new V3(eb.x, eb.y, eb.z); const dir = new V3(fb.x - eb.x, 0, fb.z - eb.z).normalize();
      G.ingress = G.target.clone().addScaledVector(dir, 64000); G.ingress.x = clamp(G.ingress.x, -44000, 44000); G.ingress.z = clamp(G.ingress.z, -44000, 44000);
      G.center = G.ingress.clone().lerp(G.target, 0.5); G.objectives = [{ pos: G.target, name: 'TARGET' }];
      G.hdg = Math.atan2(G.target.x - G.ingress.x, -(G.target.z - G.ingress.z));
      G.hits = 0; G.strikers = []; G.scramble = 0; G.killLimit = 0;
      const ns = G.cfg.size <= 2 ? 2 : 4, types = pt === 'blue' ? ['f4', 'f15'] : ['mig29', 'mig21'];
      const fw = new V3(Math.sin(G.hdg), 0, -Math.cos(G.hdg)), rt = new V3(Math.cos(G.hdg), 0, Math.sin(G.hdg));
      for (let i = 0; i < ns; i++) {
        const p = G.ingress.clone().addScaledVector(rt, (i - (ns - 1) / 2) * 700).addScaledVector(fw, -(i % 2) * 400); p.y = Math.max(T.height(p.x, p.z) + 1800, 4500);
        const a = G.addAI(pt, types[i % 2], { pos: p, heading: G.hdg, speed: 230 }, { noRespawn: true, callsign: (pt === 'blue' ? 'Hammer ' : 'Molot ') + (i + 1) });
        a.raid = G.target.clone(); a.striker = true; a.isObjective = true; a.hp = a.maxHp = a.def.fm.hp * 1.8; G.strikers.push(a);
      }
      for (let i = 0; i < G.cfg.size; i++) {
        const sp = this.spawnPoint(G, pt, i, G.cfg.size);
        if (i === 0) { G.player.spawn(sp.pos, sp.heading, sp.speed); continue; }
        G.addAI(pt, pick(roster(pt)), sp, { patrol: G.ingress.clone().setY(7000) }).escort = true;
      }
      const ncap = Math.max(1, Math.round(G.cfg.size / 2));
      G.capTypes = ot === 'red' ? ['su57', 'mig29', 'mig21'] : ['f15', 'f4', 'f14'];
      for (let i = 0; i < ncap; i++) G.addAI(ot, pick(G.capTypes), { pos: G.target.clone().addScaledVector(fw, 4000).addScaledVector(rt, (i - (ncap - 1) / 2) * 2500).setY(7500), heading: G.hdg + Math.PI, speed: 220 }, { noRespawn: true, patrol: G.target.clone().addScaledVector(fw, -8000).setY(7500) });
    },
    spawnPoint(G, team, i, n) {
      const c = G.strikers && G.strikers.find((s) => s.alive) || null, base = c ? c.pos : G.ingress;
      const fw = new V3(Math.sin(G.hdg), 0, -Math.cos(G.hdg)), rt = new V3(Math.cos(G.hdg), 0, Math.sin(G.hdg));
      const p = base.clone().addScaledVector(fw, c ? -2500 : 1500).addScaledVector(rt, (i - (n - 1) / 2) * 1200); p.y = Math.max(7000, G.world.terrain.height(p.x, p.z) + 3000);
      return { pos: p, heading: G.hdg, speed: 250 };
    },
    patrol(G) { return G.target.clone().setY(7500); },
    update(G, dt) {
      const live = G.strikers.filter((s) => s.alive && !s.done);
      // escorts follow the package
      G.escT = (G.escT || 0) - dt;
      if (G.escT <= 0 && live.length) { G.escT = 2; const c = new V3(); for (const s of live) c.add(s.pos); c.divideScalar(live.length); const fw = new V3(Math.sin(G.hdg), 0, -Math.cos(G.hdg));
        for (const a of G.aircraft) if (a.escort && a.ai) a.ai.patrol = c.clone().addScaledVector(fw, 6000).setY(Math.max(c.y + 2000, 7000)); }
      // scramble waves from the target airfield
      const near = live.reduce((m, s) => Math.min(m, Math.hypot(s.pos.x - G.target.x, s.pos.z - G.target.z)), 1e9);
      if ((G.scramble === 0 && (G.matchTime > 70 || near < 40000)) || (G.scramble === 1 && near < 22000)) {
        G.scramble++; const ot = other(G.player.team), n = 2 + (G.cfg.size > 4 ? 1 : 0);
        for (let i = 0; i < n; i++) { const p = G.target.clone().add(new V3(rand(-1500, 1500), 0, rand(-1500, 1500))); p.y = G.target.y + 1500 + i * 150;
          G.addAI(ot, pick(G.capTypes), { pos: p, heading: G.hdg + Math.PI + rand(-0.4, 0.4), speed: 200 }, { noRespawn: true, patrol: G.target.clone().setY(6000) }); }
        G.hud.message(`ENEMY INTERCEPTORS SCRAMBLING (${n})`, '#ffd070', 4, true); AUDIO.tone(880, 0.15, 0.15, 'square');
      }
      for (const s of live) {
        if (Math.hypot(s.pos.x - G.target.x, s.pos.z - G.target.z) < 3200) {
          s.done = true; G.hits++; s.raid = G.ingress.clone(); s.exitT = 70; s.isObjective = false;
          for (let k = 0; k < 4; k++) setTimeout(() => { if (G.fx && G.world) { const q = G.target.clone().add(new V3(rand(-700, 700), 10, rand(-700, 700))); G.fx.explosion(q, 3); G.fx.groundImpact(q, true); } }, 1400 + k * 260);
          G.hud.message(`${s.callsign.toUpperCase()}: WEAPONS RELEASED — TARGET HIT (${G.hits})`, '#8fe08a', 4, true); G.player.stats.score += 100;
        }
      }
      for (const a of G.aircraft) if (a.exitT !== undefined && a.alive) { a.exitT -= dt; if (a.exitT <= 0) { a.alive = false; a.remove(); } }
    },
    need(G) { return Math.ceil(G.strikers.length / 2); },
    hud(G) {
      const live = G.strikers.filter((s) => s.alive && !s.done), d = live.length ? Math.min(...live.map((s) => Math.hypot(s.pos.x - G.target.x, s.pos.z - G.target.z))) : 0;
      return { left: 'HITS ' + G.hits + '/' + this.need(G), mid: G.clock(), right: 'STRIKERS ' + live.length, sub: live.length ? 'Package ' + G.units().dist(d) + ' from target' : 'Package egressing' };
    },
    score(G) { return Math.round(G.hits * 400 + G.teamKills[G.player.team] * 100 - G.strikers.filter((s) => !s.alive && !s.done).length * 200); },
    extra(G) { return `MISSION SCORE <b style="color:#ffd27a">${this.score(G)}</b> &nbsp; • &nbsp; Target hits ${G.hits}/${G.strikers.length} &nbsp; • &nbsp; Strikers lost ${G.strikers.filter((s) => !s.alive && !s.done).length}`; },
    check(G) {
      const need = this.need(G), pending = G.strikers.filter((s) => s.alive && !s.done).length;
      if (G.hits >= need && !pending) return { win: true, title: 'MISSION COMPLETE', sub: `Target destroyed — ${G.hits} of ${G.strikers.length} strikers released` };
      if (G.hits + pending < need) return { win: false, title: 'MISSION FAILED', sub: 'Too many strikers were shot down' };
      if (G.matchTime > G.cfg.time * 60) return { win: G.hits >= need, title: 'TIME UP', sub: `${G.hits} target hits` };
      return null;
    },
  },
  awacs: {
    name: 'AWACS Defense', art: modeArt('awacs'), awacs: true, noAIRespawn: true,
    desc: 'Your AWACS is the eyes of the whole force. Four waves of enemy fighters will try to break through and shoot it down. Hold the line.',
    feat: ['Protect the orbiting AWACS', '4 waves of increasing size', 'Lose the AWACS and you lose its radar picture', 'Long-range missiles from enemy heavies'],
    brief: 'Defend the AWACS. Destroy every wave before it reaches missile range.',
    rec: 'Long-range missiles to kill shooters before they launch. Full internal fuel is usually enough.',
    area: { r: 62000 },
    setup(G) {
      const pt = G.player.team, ot = other(pt), s = pt === 'blue' ? 1 : -1;
      G.awacs = { [pt]: true, [ot]: false }; G.wave = 0; G.waveT = 20; G.killLimit = 0;
      const c = new V3(0, 7000, s * 30000); G.center = new V3(0, 0, s * 12000);
      const av = G.addAI(pt, 'transport', { pos: c.clone().add(new V3(-9000, 0, 0)), heading: Math.PI / 2, speed: 190 }, { noRespawn: true, callsign: pt === 'blue' ? 'Sentry' : 'Mainstay' });
      av.isObjective = true; av.hp = av.maxHp = 400; av.ai.loop = true; av.ai.waypoints = [new V3(9000, 7000, c.z - s * 4000), new V3(9000, 7000, c.z + s * 4000), new V3(-9000, 7000, c.z + s * 4000), new V3(-9000, 7000, c.z - s * 4000)];
      G.vip = av; G.objectives = null;
      for (let i = 0; i < G.cfg.size; i++) { const sp = this.spawnPoint(G, pt, i, G.cfg.size); if (i === 0) G.player.spawn(sp.pos, sp.heading, sp.speed); else G.addAI(pt, pick(roster(pt)), sp); }
    },
    spawnPoint(G, team, i, n) { const s = team === 'blue' ? 1 : -1; return { pos: new V3((i - (n - 1) / 2) * 1500, 8500, s * 18000), heading: team === 'blue' ? 0 : Math.PI, speed: 250 }; },
    patrol(G, team) { return new V3(rand(-8000, 8000), 8500, (team === 'blue' ? 1 : -1) * 8000); },
    update(G, dt) {
      const pt = G.player.team, ot = other(pt);
      const alive = G.aircraft.filter((a) => a.team === ot && a.alive).length;
      G.waveT -= dt;
      if (G.wave < 4 && (G.waveT <= 0 || (!alive && G.wave > 0 && G.waveT < 100))) {
        const n = 2 + G.wave + (G.cfg.size > 4 ? 1 : 0), ang = rand(-0.9, 0.9) + (pt === 'blue' ? Math.PI : 0), s = pt === 'blue' ? -1 : 1;
        for (let i = 0; i < n; i++) {
          const p = new V3(Math.sin(ang) * 20000 + (i - n / 2) * 1500, 9500 + rand(-800, 800), s * 40000);
          const a = G.addAI(ot, i % 2 ? pick(roster(ot)) : roster(ot)[randi(0, 1)], { pos: p, heading: pt === 'blue' ? 0 : Math.PI, speed: 260 }, { noRespawn: true, patrol: G.vip.pos.clone() });
          if (i % 2 === 0 && G.vip.alive) a.ai.forceTarget = G.vip;
        }
        G.wave++; G.waveT = 120; G.hud.message(`WAVE ${G.wave}/4: ${n} BANDITS INBOUND`, '#ffd070', 5, true); AUDIO.tone(880, 0.15, 0.15, 'square'); AUDIO.tone(660, 0.2, 0.15, 'square', null, 0.18);
      }
      if (G.vip && !G.vip.alive) G.awacs[pt] = false;
    },
    hud(G) { const v = G.vip; return { left: 'AWACS ' + (v && v.alive ? Math.round(v.hp / v.maxHp * 100) + '%' : 'LOST'), mid: G.clock(), right: 'WAVE ' + G.wave + '/4', sub: 'Bandits remaining: ' + G.aircraft.filter((a) => a.team !== G.player.team && a.alive).length }; },
    score(G) { return Math.round(G.teamKills[G.player.team] * 120 + (G.vip.alive ? 1000 : 0) + Math.max(0, 1200 - G.matchTime)); },
    extra(G) { return `MISSION SCORE <b style="color:#ffd27a">${this.score(G)}</b> &nbsp; • &nbsp; Waves ${G.wave}/4 &nbsp; • &nbsp; AWACS ${G.vip.alive ? 'SAFE' : 'LOST'}`; },
    check(G) {
      if (!G.vip.alive) return { win: false, title: 'MISSION FAILED', sub: 'The AWACS was shot down' };
      if (G.wave >= 4 && !G.aircraft.some((a) => a.team !== G.player.team && a.alive)) return { win: true, title: 'MISSION COMPLETE', sub: 'All four waves destroyed — AWACS safe' };
      if (G.matchTime > G.cfg.time * 60) return { win: true, title: 'TIME UP', sub: 'The AWACS survived' };
      if (!G.cfg.respawn && !G.aircraft.some((a) => a.team === G.player.team && a.alive && a.def.id !== 'transport')) return { win: false, title: 'MISSION FAILED', sub: 'All defenders lost' };
      return null;
    },
  },
  duel: {
    name: 'Ace Duel', art: modeArt('duel'), awacs: false, respawn: true, close: true,
    desc: 'One on one against an enemy ace. You start head-on at 8 km — first pilot to three kills wins. No wingmen, no excuses.',
    feat: ['1v1 against Ace-level AI', 'Head-on merge at medium altitude', 'First to 3 kills', 'Team size and difficulty settings ignored'],
    brief: 'Defeat the enemy ace. First to three kills.',
    rec: 'Keep it light: IR missiles and gun, internal fuel 50–75% for a better turn.',
    area: { r: 16000 },
    setup(G) {
      const pt = G.player.team, ot = other(pt); G.killLimit = 3; G.center = new V3();
      const rival = { f22: 'su57', f15: 'mig29', f14: 'mig31', f4: 'mig21', su57: 'f22', mig31: 'f14', mig29: 'f15', mig21: 'f4' }[G.cfg.ac] || pick(roster(ot));
      const sp = this.spawnPoint(G, pt); G.player.spawn(sp.pos, sp.heading, sp.speed);
      const a = G.addAI(ot, rival, this.spawnPoint(G, ot, 0, 1), { difficulty: 2, callsign: ot === 'red' ? 'Ace Volk' : 'Ace Viper' }); a.spawnIdx = 0;
    },
    spawnPoint(G, team) { const s = team === 'blue' ? 1 : -1; const h = G.world.terrain.height(0, s * 4000); return { pos: new V3(rand(-300, 300), Math.max(5000, h + 2500), s * 4000), heading: team === 'blue' ? 0 : Math.PI, speed: 240 }; },
    patrol() { return new V3(rand(-2000, 2000), 5000, rand(-2000, 2000)); },
    hud(G) { const pt = G.player.team; return { left: 'YOU ' + G.teamKills[pt], mid: G.clock(), right: G.teamKills[other(pt)] + ' ACE', sub: 'First to 3 kills' }; },
    check(G) { return G.standardCheck(); },
  },
  survival: {
    name: 'Survival', art: modeArt('survival'), awacs: false, noAIRespawn: true, noPlayerRespawn: true,
    desc: 'Endless waves of enemy fighters, each larger and better flown than the last. You are rearmed between waves. One life — how long can you last?',
    feat: ['Endless, escalating waves', 'Rearm, refuel and partial repair between waves', 'One life, one wingman', 'Score by kills and waves survived'],
    brief: 'Survive as many waves as you can. You will be rearmed between waves.',
    rec: 'Balanced loadout: every missile counts until the next rearm. Drop tanks are refilled each wave.',
    area: { r: 50000 },
    setup(G) {
      const pt = G.player.team; G.wave = 0; G.waveT = 6; G.killLimit = 0; G.center = new V3();
      G.awacs = { [pt]: true, [other(pt)]: false };
      const sp = this.spawnPoint(G, pt, 0, 2); G.player.spawn(sp.pos, sp.heading, sp.speed);
      G.addAI(pt, pick(roster(pt)), this.spawnPoint(G, pt, 1, 2), { noRespawn: true });
    },
    spawnPoint(G, team, i) { return { pos: new V3(i * 900, 7000, (team === 'blue' ? 1 : -1) * 6000 + i * 300), heading: team === 'blue' ? 0 : Math.PI, speed: 250 }; },
    patrol() { return new V3(rand(-5000, 5000), 7000, rand(-5000, 5000)); },
    update(G, dt) {
      const ot = other(G.player.team), alive = G.aircraft.some((a) => a.team === ot && a.alive);
      if (alive) return;
      if (G.wave > 0 && G.waveT > 8 && G.player.alive) { const p = G.player; p.setupWeapons(); p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.35); G.hud.message(`WAVE ${G.wave} CLEARED — REARMED & REFUELED`, '#8fe08a', 4, true); G.waveT = 8; }
      G.waveT -= dt; if (G.waveT > 0) return;
      G.wave++; G.waveT = 99;
      const n = Math.min(1 + G.wave, 9), diff = G.wave < 3 ? 0 : G.wave < 6 ? 1 : 2, ang = rand(0, Math.PI * 2), c = G.player.alive ? G.player.pos : new V3();
      for (let i = 0; i < n; i++) {
        const p = new V3(clamp(c.x + Math.cos(ang) * 28000 + rand(-3000, 3000), -40000, 40000), 0, clamp(c.z + Math.sin(ang) * 28000 + rand(-3000, 3000), -40000, 40000)); p.y = Math.max(G.world.terrain.height(p.x, p.z) + 2500, 6500 + rand(-1000, 1500));
        G.addAI(ot, pick(roster(ot)), { pos: p, heading: Math.atan2(c.x - p.x, -(c.z - p.z)), speed: 250 }, { noRespawn: true, difficulty: diff, patrol: c.clone().setY(7000) });
      }
      G.hud.message(`WAVE ${G.wave}: ${n} BANDITS — ${['ROOKIE', 'VETERAN', 'ACE'][diff]} PILOTS`, '#ffd070', 4.5, true); AUDIO.tone(880, 0.15, 0.15, 'square'); AUDIO.tone(660, 0.2, 0.15, 'square', null, 0.18);
    },
    hud(G) { return { left: 'KILLS ' + G.player.stats.kills, mid: G.clock(), right: 'WAVE ' + G.wave, sub: 'Bandits remaining: ' + G.aircraft.filter((a) => a.team !== G.player.team && a.alive).length }; },
    score(G) { return G.player.stats.kills * 100 + Math.max(0, G.wave - 1) * 250; },
    extra(G) { return `SURVIVAL SCORE <b style="color:#ffd27a">${this.score(G)}</b> &nbsp; • &nbsp; Reached wave ${G.wave} &nbsp; • &nbsp; Kills ${G.player.stats.kills}`; },
    check(G) {
      if (!G.player.alive && G.player.crashed) return { win: G.wave >= 5 ? true : null, title: 'SURVIVAL OVER', sub: `Reached wave ${G.wave} with ${G.player.stats.kills} kills` };
      if (G.matchTime > G.cfg.time * 60) return { win: true, title: 'TIME UP — SURVIVED', sub: `Reached wave ${G.wave}` };
      return null;
    },
  },
};
Object.assign(MODES, {
  convoy: {
    name: 'Convoy Hunt', art: modeArt('convoy'), awacs: false, solo: true, ag: true, noAIRespawn: true, noPlayerRespawn: true,
    desc: 'An enemy supply convoy is moving to reinforce the front. You are alone: find it, stop it, and get out before enemy fighters respond. The convoy is escorted by mobile AAA and an IR SAM.',
    feat: ['Solo ground attack, one life', 'Moving convoy of 10 vehicles with AAA & IR SAM escort', 'Destroy 7 vehicles before the convoy escapes', 'Enemy fighters respond after a few minutes'],
    brief: 'Destroy the convoy before it reaches its destination. Watch for AAA and SAMs.',
    rec: 'Bombs, rockets or Mavericks plus a pair of IR missiles for the fighters that will come. Kill the AAA and SAM vehicles first — or stay above 3 km.',
    area: { r: 60000 },
    setup(G) {
      const pt = G.player.team, ot = other(pt), s = pt === 'blue' ? -1 : 1, T = G.world.terrain, wl = (G.world.def.water || -1e9) + 15;
      let A, B, ok = false;
      for (let k = 0; k < 30 && !ok; k++) {
        const z = s * rand(8000, 22000), x0 = rand(-16000, -8000), ang = rand(-0.35, 0.35);
        A = new V3(x0, 0, z); B = new V3(x0 + Math.cos(ang) * 11000, 0, z + Math.sin(ang) * 11000); if (Math.random() < 0.5) [A, B] = [B, A];
        ok = true; for (let i = 0; i <= 40; i++) { const q = A.clone().lerp(B, i / 40); if (T.height(q.x, q.z) < wl) { ok = false; break; } }
      }
      const dir = B.clone().sub(A).setY(0).normalize(), hdg = Math.atan2(dir.x, -dir.z);
      G.convoyEnd = B.clone(); G.convoyEnd.y = T.height(B.x, B.z); G.escaped = 0; G.convoy = []; G.center = A.clone().lerp(B, 0.5); G.killLimit = 0; G.cap = 0;
      const types = ['aaa', 'truck', 'truck', 'apc', 'truck', 'sam_ir', 'truck', 'tank', 'truck', 'aaa'];
      types.forEach((t, i) => { const p = A.clone().addScaledVector(dir, -i * 55); const u = new GroundUnit(G, t, ot, p, hdg, { path: [B], speed: 11, callsign: 'Convoy ' + (i + 1) }); G.ground.push(u); G.convoy.push(u); });
      G.objectives = [{ pos: G.convoyEnd, name: 'CONVOY DESTINATION' }];
      const start = A.clone().addScaledVector(dir, -2000).add(new V3(-dir.z, 0, dir.x).multiplyScalar(rand(-1, 1) > 0 ? 26000 : -26000));
      start.y = Math.max(T.height(start.x, start.z) + 2500, 4500);
      G.player.spawn(start, Math.atan2(A.x - start.x, -(A.z - start.z)), 230);
    },
    spawnPoint(G, team) { return { pos: G.center.clone().setY(6000), heading: 0, speed: 240 }; },
    patrol(G) { const c = G.convoy.find((u) => u.alive) || { pos: G.center }; return c.pos.clone().setY(4500); },
    update(G, dt) {
      for (const u of G.convoy) if (u.alive && !u.escaped && u.pi >= 1) { u.escaped = true; G.escaped++; u.alive = false; u.remove(); G.hud.message('A VEHICLE REACHED THE DESTINATION (' + G.escaped + ')', '#ff8a7a', 3, true); }
      if (G.cap === 0 && (G.matchTime > 170 || G.groundKills >= 4)) {
        G.cap = 1; const ot = other(G.player.team), c = G.center, n = G.cfg.difficulty >= 2 ? 3 : 2;
        for (let i = 0; i < n; i++) { const a = rand(0, 6.28), p = new V3(clamp(c.x + Math.cos(a) * 30000, -44000, 44000), 7000, clamp(c.z + Math.sin(a) * 30000, -44000, 44000)); G.addAI(ot, pick(roster(ot).slice(1)), { pos: p, heading: Math.atan2(c.x - p.x, -(c.z - p.z)), speed: 260 }, { noRespawn: true, patrol: c.clone().setY(5000) }); }
        G.hud.message(`ENEMY FIGHTERS RESPONDING (${n})`, '#ffd070', 4, true); AUDIO.tone(880, 0.15, 0.15, 'square');
      }
    },
    onGround(G, u) { if (G.convoy.includes(u) && !G.convoyHit) { G.convoyHit = true; for (const v of G.convoy) v.speed = 15; G.hud.message('CONVOY IS SPEEDING UP', '#ffd070', 2.5); } },
    killed(G) { return G.convoy.filter((u) => !u.alive && !u.escaped).length; },
    hud(G) { const live = G.convoy.filter((u) => u.alive), lead = live[0]; return { left: 'KILLS ' + this.killed(G) + '/7', mid: G.clock(), right: 'ESCAPED ' + G.escaped, sub: live.length ? `Convoy ${live.length} vehicles • ${G.units().dist(lead.pos.distanceTo(G.convoyEnd))} from destination` : 'Convoy destroyed' }; },
    score(G) { return Math.round(this.killed(G) * 120 + G.player.stats.kills * 150 - G.escaped * 150 + Math.max(0, 900 - G.matchTime)); },
    extra(G) { return `MISSION SCORE <b style="color:#ffd27a">${this.score(G)}</b> &nbsp; • &nbsp; Vehicles destroyed ${this.killed(G)}/10 &nbsp; • &nbsp; Escaped ${G.escaped} &nbsp; • &nbsp; Air kills ${G.player.stats.kills}`; },
    check(G) {
      const k = this.killed(G), left = G.convoy.filter((u) => u.alive).length;
      if (k >= 7) { G.doneAt = G.doneAt ?? G.matchTime; if (G.matchTime - G.doneAt > 3 || !left) return { win: true, title: 'MISSION COMPLETE', sub: `Convoy stopped — ${k} vehicles destroyed` }; }
      if (k + left < 7) return { win: false, title: 'MISSION FAILED', sub: 'Too much of the convoy got through' };
      if (G.matchTime > G.cfg.time * 60) return { win: k >= 7, title: 'TIME UP', sub: `${k} vehicles destroyed` };
      return soloCheck(G);
    },
  },
  strike: {
    name: 'Deep Strike', art: modeArt('strike'), awacs: false, solo: true, ag: true, noAIRespawn: true, noPlayerRespawn: true,
    desc: 'Fly alone into a defended enemy rear area. A radar-guided SAM site covers the approach to a command bunker and two fuel depots ringed by AAA. Suppress the defences or sneak past them, destroy all three targets, and survive.',
    feat: ['Solo SEAD and precision strike, one life', 'SA-6 radar SAM site, AAA and an IR SAM', 'Three hardened primary targets', 'Fighters scramble once you are detected near the target'],
    brief: 'Destroy the command bunker and both fuel depots. SAM site destruction is a bonus.',
    rec: 'Anti-radiation missiles for the SAM radar, guided bombs for the bunker. Fly low to stay under the radar, or high to stay above the guns. Keep two missiles for the CAP.',
    area: { r: 62000 },
    setup(G) {
      const pt = G.player.team, ot = other(pt), s = pt === 'blue' ? -1 : 1, T = G.world.terrain;
      const tc = findGround(G, rand(-12000, 12000), s * rand(18000, 24000), 4000);
      G.center = tc.clone(); G.killLimit = 0; G.cap = 0;
      const bunker = new GroundUnit(G, 'bunker', ot, findGround(G, tc.x, tc.z, 300), rand(0, 6.28), { objective: true, objName: 'BUNKER' });
      const d1 = new GroundUnit(G, 'depot', ot, findGround(G, tc.x + 900, tc.z + rand(-400, 400), 300), 0, { objective: true, objName: 'DEPOT A' });
      const d2 = new GroundUnit(G, 'depot', ot, findGround(G, tc.x - 900, tc.z + rand(-400, 400), 300), 0, { objective: true, objName: 'DEPOT B' });
      G.primaries = [bunker, d1, d2]; G.ground.push(bunker, d1, d2);
      G.objectives = G.primaries.map((u) => ({ pos: u.pos, name: u.objName, unit: u }));
      for (let i = 0; i < 4; i++) { const a = i / 4 * 6.28 + 0.4; G.ground.push(new GroundUnit(G, 'aaa', ot, findGround(G, tc.x + Math.cos(a) * 650, tc.z + Math.sin(a) * 650, 250), rand(0, 6.28))); }
      G.ground.push(new GroundUnit(G, 'sam_ir', ot, findGround(G, tc.x + rand(-500, 500), tc.z - s * 700, 300), rand(0, 6.28)));
      for (let i = 0; i < 4; i++) G.ground.push(new GroundUnit(G, i % 2 ? 'truck' : 'apc', ot, findGround(G, tc.x + rand(-600, 600), tc.z + rand(-600, 600), 200), rand(0, 6.28)));
      // SAM site on the ingress axis + early warning radar
      const sc = findGround(G, tc.x + rand(-3000, 3000), tc.z - s * 7000, 2500); G.samSite = makeSamSite(G, ot, sc, { launchers: G.cfg.difficulty >= 2 ? 4 : 3, aaa: 1 });
      if (G.cfg.difficulty >= 1) { const s2 = findGround(G, tc.x + (Math.random() < 0.5 ? 9000 : -9000), tc.z - s * 2000, 2500); G.samSite2 = makeSamSite(G, ot, s2, { launchers: 2 }); }
      G.ground.push(new GroundUnit(G, 'radar_ew', ot, findGround(G, tc.x, tc.z + s * 9000, 2000), 0));
      const start = new V3(clamp(tc.x + rand(-8000, 8000), -40000, 40000), 0, clamp(tc.z - s * 45000, -45000, 45000)); start.y = Math.max(T.height(start.x, start.z) + 2000, 5500);
      G.player.spawn(start, Math.atan2(tc.x - start.x, -(tc.z - start.z)), 240);
    },
    spawnPoint(G) { return { pos: G.center.clone().setY(6000), heading: 0, speed: 240 }; },
    patrol(G) { return G.center.clone().setY(6000); },
    update(G, dt) {
      const p = G.player, d = Math.hypot(p.pos.x - G.center.x, p.pos.z - G.center.z);
      for (const o of G.objectives) o.done = !o.unit.alive;
      if (G.cap < 2 && ((G.cap === 0 && (d < 26000 || G.matchTime > 300 || G.groundKills >= 3)) || (G.cap === 1 && G.primaries.filter((u) => !u.alive).length >= 2))) {
        G.cap++; const ot = other(p.team), n = G.cap === 1 ? 2 : 1 + (G.cfg.difficulty >= 2 ? 1 : 0);
        for (let i = 0; i < n; i++) { const q = G.center.clone().add(new V3(rand(-9000, 9000), 0, (p.team === 'blue' ? -1 : 1) * 16000)); q.y = 6500; G.addAI(ot, pick(roster(ot)), { pos: q, heading: Math.atan2(p.pos.x - q.x, -(p.pos.z - q.z)), speed: 250 }, { noRespawn: true, patrol: G.center.clone().setY(6000) }); }
        G.hud.message(G.cap === 1 ? `ENEMY CAP SCRAMBLING (${n})` : 'MORE FIGHTERS INBOUND', '#ffd070', 4, true); AUDIO.tone(880, 0.15, 0.15, 'square');
      }
    },
    onGround(G, u) { if (G.primaries.includes(u)) { const left = G.primaries.filter((q) => q.alive).length; G.hud.message(left ? `${u.objName} DESTROYED — ${left} TARGET${left > 1 ? 'S' : ''} REMAINING` : 'ALL TARGETS DESTROYED — RTB', '#8fe08a', 3.5, true); } },
    samDown(G) { return [G.samSite, G.samSite2].filter((s) => s && !s.radar.alive).length; },
    hud(G) { const left = G.primaries.filter((u) => u.alive).length; return { left: 'TARGETS ' + (3 - left) + '/3', mid: G.clock(), right: 'SAM ' + this.samDown(G) + '/' + (G.samSite2 ? 2 : 1), sub: left ? 'Target area ' + G.units().dist(Math.hypot(G.player.pos.x - G.center.x, G.player.pos.z - G.center.z)) : 'Targets destroyed — egress' }; },
    score(G) { return Math.round((3 - G.primaries.filter((u) => u.alive).length) * 400 + this.samDown(G) * 250 + G.player.stats.kills * 150 + G.groundKills * 25 + Math.max(0, 900 - G.matchTime)); },
    extra(G) { return `MISSION SCORE <b style="color:#ffd27a">${this.score(G)}</b> &nbsp; • &nbsp; Targets ${3 - G.primaries.filter((u) => u.alive).length}/3 &nbsp; • &nbsp; SAM sites ${this.samDown(G)} &nbsp; • &nbsp; Ground kills ${G.groundKills} &nbsp; • &nbsp; Air kills ${G.player.stats.kills}`; },
    check(G) {
      if (!G.primaries.some((u) => u.alive)) { G.doneAt = G.doneAt ?? G.matchTime; if (G.matchTime - G.doneAt > 4) return { win: true, title: 'MISSION COMPLETE', sub: 'Command bunker and fuel depots destroyed' }; }
      if (G.matchTime > G.cfg.time * 60) return { win: false, title: 'TIME UP', sub: `${3 - G.primaries.filter((u) => u.alive).length} of 3 targets destroyed` };
      return soloCheck(G);
    },
  },
  bombers: {
    name: 'Bomber Intercept', art: modeArt('bombers'), awacs: true, solo: true, noAIRespawn: true, noPlayerRespawn: true,
    desc: 'Two waves of heavy bombers with fighter escort are heading for your airbase. You are the only interceptor on alert. Every bomber must be stopped before it reaches its weapons-release point.',
    feat: ['Solo interception, one life', 'Two bomber waves with escorts', 'Bombers are tough — plan your missiles', 'Two bombers reaching release point = failure'],
    brief: 'Shoot down every bomber before it reaches the release line 20 km from base.',
    rec: 'As many radar missiles as you can carry. Bombers need 2–3 hits; the escorts will try to drag you away.',
    area: { r: 66000 },
    setup(G) {
      const pt = G.player.team, ot = other(pt), T = G.world.terrain;
      const base = T.bases.find((b) => b.team === pt) || { x: 0, z: pt === 'blue' ? 35000 : -35000, y: 0 };
      G.base = { pos: new V3(base.x, base.y, base.z), hp: 100, team: pt }; G.center = new V3(base.x * 0.5, 0, base.z * 0.4); G.killLimit = 0;
      G.bombers = []; G.released = 0; G.wave = 0; G.waveT = 2;
      G.objectives = [{ pos: G.base.pos, name: 'HOME BASE' }];
      const s = pt === 'blue' ? -1 : 1;
      G.player.spawn(new V3(base.x, Math.max(base.y + 3000, 6000), base.z + s * 8000), pt === 'blue' ? 0 : Math.PI, 250);
    },
    spawnWave(G) {
      const pt = G.player.team, ot = other(pt), b = G.base.pos, s = pt === 'blue' ? -1 : 1, nb = G.wave === 0 ? 2 : 3, x0 = rand(-15000, 15000);
      for (let i = 0; i < nb; i++) {
        const p = new V3(clamp(x0 + (i - (nb - 1) / 2) * 1400, -44000, 44000), 8500 + i * 120, clamp(b.z + s * 62000, -46000, 46000) - s * (i % 2) * 900);
        const a = G.addAI(ot, 'bomber', { pos: p, heading: Math.atan2(b.x - p.x, -(b.z - p.z)), speed: 230 }, { noRespawn: true, callsign: 'Bomber ' + (G.bombers.length + 1) });
        a.isObjective = true; a.ai.waypoints = [new V3(b.x + (p.x - b.x) * 0.2, 8500, b.z + (p.z - b.z) * 0.2), b.clone().setY(8500)]; G.bombers.push(a);
      }
      const ne = G.wave === 0 ? 1 : 2 + (G.cfg.difficulty >= 2 ? 1 : 0);
      for (let i = 0; i < ne; i++) G.addAI(ot, pick(roster(ot)), { pos: new V3(x0 + rand(-3000, 3000), 9500, clamp(b.z + s * 58000, -46000, 46000)), heading: s > 0 ? Math.PI : 0, speed: 250 }, { noRespawn: true, patrol: G.base.pos.clone().setY(8000) });
      G.wave++; G.hud.message(`WAVE ${G.wave}/2: ${nb} BOMBERS, ${ne} ESCORT${ne > 1 ? 'S' : ''} INBOUND`, '#ffd070', 5, true); AUDIO.tone(880, 0.15, 0.15, 'square'); AUDIO.tone(660, 0.2, 0.15, 'square', null, 0.18);
    },
    spawnPoint(G) { return { pos: G.base.pos.clone().setY(6000), heading: 0, speed: 240 }; },
    patrol(G) { const b = G.bombers.find((q) => q.alive); return (b ? b.pos : G.base.pos).clone().setY(8000); },
    update(G, dt) {
      G.waveT -= dt;
      if (G.wave < 2 && (G.waveT <= 0 || (G.wave === 1 && !G.bombers.some((b) => b.alive && !b.done)))) { this.spawnWave(G); G.waveT = 210; }
      for (const b of G.bombers) if (b.alive && !b.done && Math.hypot(b.pos.x - G.base.pos.x, b.pos.z - G.base.pos.z) < 20000) {
        b.done = true; G.released++; G.hud.message(`${b.callsign.toUpperCase()} RELEASED ITS WEAPONS`, '#ff6a5a', 3.5, true);
        b.ai.waypoints = [b.pos.clone().multiplyScalar(-1).setY(9000)]; b.ai.wpi = 0; b.exitT = 60;
      }
      for (const a of G.aircraft) if (a.exitT !== undefined && a.alive) { a.exitT -= dt; if (a.exitT <= 0) { a.alive = false; a.remove(); } }
      // escorts hunt the interceptor
      for (const a of G.aircraft) if (a.ai && a.team !== G.player.team && a.def.id !== 'bomber' && G.player.alive && a.pos.distanceTo(G.player.pos) < 30000) a.ai.forceTarget = G.player;
    },
    hud(G) { const live = G.bombers.filter((b) => b.alive && !b.done); const d = live.length ? Math.min(...live.map((b) => Math.hypot(b.pos.x - G.base.pos.x, b.pos.z - G.base.pos.z))) - 20000 : 0; return { left: 'BOMBERS ' + G.bombers.filter((b) => !b.alive && !b.done).length + '/' + (G.wave < 2 ? 5 : G.bombers.length), mid: G.clock(), right: 'RELEASED ' + G.released + '/2', sub: live.length ? 'Nearest bomber ' + G.units().dist(Math.max(0, d)) + ' from release line' : G.wave < 2 ? 'Next wave inbound' : 'Area clear' }; },
    score(G) { return Math.round(G.bombers.filter((b) => !b.alive && !b.done).length * 300 + (G.player.stats.kills - G.bombers.filter((b) => !b.alive && !b.done).length) * 120 - G.released * 400 + Math.max(0, 900 - G.matchTime)); },
    extra(G) { return `MISSION SCORE <b style="color:#ffd27a">${this.score(G)}</b> &nbsp; • &nbsp; Bombers down ${G.bombers.filter((b) => !b.alive && !b.done).length}/${G.bombers.length} &nbsp; • &nbsp; Released ${G.released}`; },
    check(G) {
      if (G.released >= 2) return { win: false, title: 'MISSION FAILED', sub: 'Bombers reached their release point' };
      if (G.wave >= 2 && !G.bombers.some((b) => b.alive && !b.done)) return { win: true, title: 'MISSION COMPLETE', sub: `${G.bombers.filter((b) => !b.alive && !b.done).length} of ${G.bombers.length} bombers destroyed` };
      if (G.matchTime > G.cfg.time * 60) return { win: G.released < 2, title: 'TIME UP', sub: G.released + ' bombers released' };
      return soloCheck(G);
    },
  },
});
const MISSION_ORDER = ['bvr', 'dogfight', 'intercept', 'escort', 'awacs', 'duel', 'survival', 'convoy', 'strike', 'bombers'];
