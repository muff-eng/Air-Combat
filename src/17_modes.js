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
    } else {
      g.strokeStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(180, 95, 90, 55, 0.3, 0, 7); g.stroke();
      jet(270, 95, 1.6, '#5aa8ff'); jet(92, 98, -1.5, '#ff6a5a');
      g.strokeStyle = '#ffb547'; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(268, 110); g.lineTo(230, 140); g.stroke(); g.setLineDash([]);
    }
  };
}

const MODES = {
  bvr: {
    name: 'BVR Engagement', art: modeArt('bvr'), awacs: true,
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
    name: 'Dogfight', art: modeArt('dogfight'), awacs: false,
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
    name: 'Intercept', art: modeArt('intercept'), awacs: true,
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
};
