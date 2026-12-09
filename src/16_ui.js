// ---------- Settings, input, menus ----------
const KEY_ACTIONS = [
  ['pitchDown', 'Pitch down (nose down)', 'KeyW'], ['pitchUp', 'Pitch up (nose up)', 'KeyS'], ['rollLeft', 'Roll left', 'KeyA'], ['rollRight', 'Roll right', 'KeyD'],
  ['yawLeft', 'Yaw left', 'KeyQ'], ['yawRight', 'Yaw right', 'KeyE'], ['thrUp', 'Throttle up', 'ShiftLeft'], ['thrDown', 'Throttle down', 'ControlLeft'],
  ['gun', 'Fire cannon', 'Space'], ['missile', 'Fire missile (also LMB)', 'Enter'], ['wpn1', 'Select IR missiles', 'Digit1'], ['wpn2', 'Select medium-range radar missiles', 'Digit2'],
  ['wpn3', 'Select long-range radar missiles', 'Digit3'], ['lock', 'Radar lock / cycle target', 'KeyR'], ['unlock', 'Break lock', 'KeyU'], ['radarRange', 'Radar range scale', 'KeyT'],
  ['radarPower', 'Radar on / off (emissions)', 'KeyY'], ['cm', 'Countermeasures (flare + chaff)', 'KeyX'], ['camera', 'Cycle camera', 'KeyC'], ['gear', 'Landing gear', 'KeyG'],
  ['flaps', 'Flaps', 'KeyF'], ['brake', 'Airbrake (hold)', 'KeyB'], ['sweep', 'Wing sweep mode (F-14)', 'KeyV'], ['zoom', 'Zoom (hold)', 'KeyZ'],
  ['hud', 'Toggle HUD', 'KeyH'], ['lookBack', 'Look back (hold)', 'KeyL'],
];
const DEFAULT_SETTINGS = {
  quality: 'medium', resScale: 1, fov: 70, shadows: true,
  master: 0.8, engine: 0.75, sfx: 0.85, warn: 0.7, music: 0,
  units: 'imperial', hudColor: '#7dffa1', mouseFlight: false, mouseSens: 1, invertPitch: false, callsign: 'Phoenix', camShake: true,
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
    const map = { menu: 'menu', aircraft: 'aircraftScreen', mode: 'modeScreen', map: 'mapScreen', settings: 'settingsScreen', pause: 'pauseScreen', results: 'resultsScreen' };
    if (id && map[id]) el(map[id]).classList.add('on');
    this.cur = id;
    if (id === 'menu') this.summary();
    if (id === 'aircraft') this.buildAircraft();
    if (id === 'mode') this.buildModes();
    if (id === 'map') this.buildMaps();
    if (id === 'settings') this.buildSettings();
    this.game.onScreen(id);
  }
  act(a) {
    const G = this.game;
    switch (a) {
      case 'play': G.startMatch(); break;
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
      <div class="row"><span class="k">Loadout</span><b>${d.loadouts[c.loadout].name}</b></div>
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
    const ld = d.loadouts[c.loadout];
    const wl = {}; for (const k in ld.st) { const w = ld.st[k]; if (w === 'pod') continue; wl[w] = (wl[w] || 0) + 1; }
    const gun = WEAPONS[ld.gun || d.gun];
    el('acInfo').innerHTML = `<div class="t"><h2>${d.name}</h2><span class="teamtag ${d.team}">${d.team.toUpperCase()} • ${d.country}</span></div>
      <div class="meta">${d.role} • Top speed M${d.fm.vmax.toFixed(1)} • ${d.fm.gLim}G • ${d.cockpit.style} cockpit</div>
      <div class="desc">${d.desc}</div>
      <div class="stats">${bar('Speed', d.ratings.speed)}${bar('Maneuver', d.ratings.maneuver)}${bar('Radar', d.ratings.radar)}${bar('Weapons', d.ratings.weapons)}</div>
      <div class="loads">${d.loadouts.map((l, i) => `<button class="sbtn ${i === c.loadout ? 'sel' : ''}" data-l="${i}">${l.name}</button>`).join('')}</div>
      <div class="ldesc">${Object.entries(wl).map(([w, n]) => `${n}× ${w} <span style="color:#6f8899">(${WEAPONS[w].type.toUpperCase()}, ${Math.round(WEAPONS[w].range / 1000)} km)</span>`).join(' &nbsp;•&nbsp; ')}${gun ? ' &nbsp;•&nbsp; ' + gun.name + ' ×' + gun.ammo : ''} &nbsp;•&nbsp; ${d.cms} CM</div>`;
    el('acInfo').querySelectorAll('[data-l]').forEach((b) => (b.onclick = () => { AUDIO.click(); c.loadout = +b.dataset.l; this.buildAircraft(); G.setPreview(c.ac); }));
  }
  buildModes() {
    const G = this.game, c = G.cfg, box = el('modeCards'); box.innerHTML = '';
    for (const id of ['bvr', 'intercept', 'dogfight']) {
      const m = MODES[id];
      const card = document.createElement('div'); card.className = 'bigcard' + (c.mode === id ? ' sel' : '');
      const cv = document.createElement('canvas'); cv.width = 360; cv.height = 190; m.art(cv.getContext('2d'), 360, 190);
      card.appendChild(cv);
      card.insertAdjacentHTML('beforeend', `<h3>${m.name}</h3><p>${m.desc}</p><ul>${m.feat.map((f) => `<li>${f}</li>`).join('')}</ul>`);
      card.onclick = () => { AUDIO.click(); c.mode = id; this.buildModes(); };
      box.appendChild(card);
    }
    const grp = (lbl, key, opts) => `<div class="grp"><span class="lbl">${lbl}</span>${opts.map(([v, t]) => `<button class="sbtn ${c[key] === v ? 'sel' : ''}" data-k="${key}" data-v="${v}">${t}</button>`).join('')}</div>`;
    el('modeOpts').innerHTML = grp('Difficulty', 'difficulty', [[0, 'Rookie'], [1, 'Veteran'], [2, 'Ace']]) + grp('Team size', 'size', [[2, '2v2'], [4, '4v4'], [6, '6v6']]) + grp('Respawn', 'respawn', [[true, 'On'], [false, 'Off']]) + grp('Time', 'time', [[8, '8 min'], [15, '15 min'], [25, '25 min']]);
    el('modeOpts').querySelectorAll('[data-k]').forEach((b) => (b.onclick = () => { AUDIO.click(); const v = b.dataset.v; c[b.dataset.k] = v === 'true' ? true : v === 'false' ? false : +v; this.buildModes(); }));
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
      ['Cannon', keyName(k.gun)], ['Missile', 'LMB / ' + keyName(k.missile)], ['Weapon select', '1 / 2 / 3'], ['Lock / cycle target', keyName(k.lock)], ['Countermeasures', keyName(k.cm)], ['Camera', keyName(k.camera) + ' • RMB look'],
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
      <tr class="me"><td>${G.settings.callsign}</td><td>${p.shots}</td><td>${acc}%</td><td>${p.missiles}</td><td>${p.mhits}</td><td>${Math.round(p.dmg)}</td><td>${Math.floor(G.matchTime / 60)}:${pad(G.matchTime % 60, 2)}</td></tr></table>
      ${r.extra || ''}
      <div style="display:flex;gap:12px;justify-content:center"><button class="sbtn" id="rAgain">Fly again</button><button class="sbtn" id="rMenu">Main menu</button></div>`;
    el('rAgain').onclick = () => { AUDIO.click(); G.startMatch(); };
    el('rMenu').onclick = () => { AUDIO.click(); G.quitToMenu(); };
    this.show('results');
  }
}
