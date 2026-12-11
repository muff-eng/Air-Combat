// ---------- Weapon definitions (fictionalized gameplay values) ----------
// type: gun | ir | sarh | arh
// range (m) = displayed max launch range at altitude; speed = peak m/s; burn = motor seconds; life = seconds
const WEAPONS = {
  // ---- Guns ----
  'M61A2':   { type: 'gun', name: 'M61A2 20mm', rpm: 6000, vel: 1050, dmg: 9, ammo: 480, spread: 0.0030, snd: 'vulcan', caliber: 20, range: 1800 },
  'M61A1':   { type: 'gun', name: 'M61A1 20mm', rpm: 6000, vel: 1030, dmg: 9, ammo: 940, spread: 0.0035, snd: 'vulcan', caliber: 20, range: 1700 },
  'M61A1-F14': { type: 'gun', name: 'M61A1 20mm', rpm: 6000, vel: 1030, dmg: 9, ammo: 675, spread: 0.0035, snd: 'vulcan', caliber: 20, range: 1700 },
  'M61A1-F4':  { type: 'gun', name: 'M61A1 20mm', rpm: 6000, vel: 1030, dmg: 9, ammo: 640, spread: 0.0040, snd: 'vulcan', caliber: 20, range: 1600 },
  'SUU-23':  { type: 'gun', name: 'SUU-23/A Pod', rpm: 4000, vel: 1000, dmg: 9, ammo: 1200, spread: 0.0065, snd: 'vulcan', caliber: 20, range: 1400 },
  'GSh-301': { type: 'gun', name: 'GSh-30-1 30mm', rpm: 1650, vel: 860, dmg: 22, ammo: 150, spread: 0.0030, snd: 'heavy', caliber: 30, range: 1800 },
  'GSh-301-57': { type: 'gun', name: '9A1-4071K 30mm', rpm: 1800, vel: 880, dmg: 22, ammo: 150, spread: 0.0028, snd: 'heavy', caliber: 30, range: 1800 },
  'GSh-6-23': { type: 'gun', name: 'GSh-6-23 23mm', rpm: 8000, vel: 715, dmg: 10, ammo: 260, spread: 0.0045, snd: 'gatling23', caliber: 23, range: 1500 },
  'GSh-23L': { type: 'gun', name: 'GSh-23L 23mm', rpm: 3400, vel: 720, dmg: 11, ammo: 200, spread: 0.0045, snd: 'twin23', caliber: 23, range: 1400 },
  'UPK-23':  { type: 'gun', name: 'GSh-23L + UPK-23', rpm: 3400, vel: 720, dmg: 11, ammo: 450, spread: 0.0060, snd: 'twin23', caliber: 23, range: 1300 },

  // ---- Short range IR ----
  'AIM-9X': { type: 'ir', name: 'AIM-9X', range: 12000, minR: 300, speed: 950, burn: 5, accel: 260, maxG: 45, gimbal: 75, lockCone: 60, aspect: 'all', flare: 0.85, dmg: 95, blast: 11, life: 22, lockTime: 0.5, model: 'aim9x' },
  'AIM-9M': { type: 'ir', name: 'AIM-9M', range: 9500, minR: 350, speed: 880, burn: 5, accel: 220, maxG: 35, gimbal: 40, lockCone: 27, aspect: 'all', flare: 0.6, dmg: 85, blast: 10, life: 20, lockTime: 0.8, model: 'aim9' },
  'AIM-9J': { type: 'ir', name: 'AIM-9J', range: 6500, minR: 400, speed: 780, burn: 4, accel: 190, maxG: 22, gimbal: 30, lockCone: 15, aspect: 'rear', flare: 0.35, dmg: 75, blast: 8, life: 16, lockTime: 1.3, model: 'aim9' },
  'R-74M':  { type: 'ir', name: 'R-74M', range: 14000, minR: 300, speed: 960, burn: 5.5, accel: 260, maxG: 45, gimbal: 80, lockCone: 70, aspect: 'all', flare: 0.85, dmg: 95, blast: 11, life: 24, lockTime: 0.5, model: 'r73' },
  'R-73':   { type: 'ir', name: 'R-73', range: 11500, minR: 300, speed: 900, burn: 5, accel: 240, maxG: 40, gimbal: 70, lockCone: 55, aspect: 'all', flare: 0.72, dmg: 90, blast: 10, life: 20, lockTime: 0.6, model: 'r73' },
  'R-60M':  { type: 'ir', name: 'R-60M', range: 7000, minR: 250, speed: 820, burn: 3.5, accel: 240, maxG: 38, gimbal: 35, lockCone: 20, aspect: 'all', flare: 0.45, dmg: 55, blast: 7, life: 14, lockTime: 0.9, model: 'r60' },
  'R-13M':  { type: 'ir', name: 'R-13M', range: 7000, minR: 400, speed: 760, burn: 4, accel: 190, maxG: 20, gimbal: 30, lockCone: 14, aspect: 'rear', flare: 0.35, dmg: 75, blast: 8, life: 16, lockTime: 1.2, model: 'r3' },
  'R-3S':   { type: 'ir', name: 'R-3S', range: 5000, minR: 450, speed: 720, burn: 3, accel: 200, maxG: 14, gimbal: 25, lockCone: 12, aspect: 'rear', flare: 0.2, dmg: 70, blast: 7, life: 13, lockTime: 1.5, model: 'r3' },

  // ---- Radar guided ----
  'AIM-120D': { type: 'arh', name: 'AIM-120D', range: 58000, minR: 1200, speed: 1250, burn: 9, accel: 165, maxG: 35, gimbal: 60, active: 16000, dmg: 105, blast: 13, life: 95, lockTime: 1.0, eccm: 0.8, model: 'aim120' },
  'AIM-120C': { type: 'arh', name: 'AIM-120C', range: 48000, minR: 1200, speed: 1200, burn: 8, accel: 160, maxG: 32, gimbal: 60, active: 15000, dmg: 100, blast: 12, life: 85, lockTime: 1.2, eccm: 0.75, model: 'aim120' },
  'AIM-7M':   { type: 'sarh', name: 'AIM-7M', range: 34000, minR: 1500, speed: 1100, burn: 7, accel: 160, maxG: 25, gimbal: 50, dmg: 110, blast: 14, life: 65, lockTime: 1.6, eccm: 0.55, model: 'aim7' },
  'AIM-7E':   { type: 'sarh', name: 'AIM-7E', range: 22000, minR: 1800, speed: 950, burn: 5, accel: 160, maxG: 18, gimbal: 40, dmg: 100, blast: 14, life: 45, lockTime: 2.2, eccm: 0.3, model: 'aim7' },
  'AIM-54C':  { type: 'arh', name: 'AIM-54C', range: 72000, minR: 2500, speed: 1450, burn: 12, accel: 150, maxG: 22, gimbal: 55, active: 18000, dmg: 140, blast: 20, life: 120, lockTime: 1.6, eccm: 0.65, model: 'aim54' },
  'R-77M':    { type: 'arh', name: 'R-77M', range: 60000, minR: 1200, speed: 1250, burn: 10, accel: 160, maxG: 38, gimbal: 60, active: 16000, dmg: 100, blast: 12, life: 95, lockTime: 1.0, eccm: 0.8, model: 'r77' },
  'R-77':     { type: 'arh', name: 'R-77', range: 42000, minR: 1200, speed: 1150, burn: 8, accel: 160, maxG: 35, gimbal: 55, active: 14000, dmg: 95, blast: 12, life: 80, lockTime: 1.2, eccm: 0.7, model: 'r77' },
  'R-27R':    { type: 'sarh', name: 'R-27R', range: 32000, minR: 1500, speed: 1100, burn: 6, accel: 170, maxG: 27, gimbal: 50, dmg: 115, blast: 15, life: 60, lockTime: 1.5, eccm: 0.55, model: 'r27' },
  'R-27ER':   { type: 'sarh', name: 'R-27ER', range: 46000, minR: 1500, speed: 1250, burn: 9, accel: 160, maxG: 26, gimbal: 50, dmg: 115, blast: 15, life: 80, lockTime: 1.5, eccm: 0.55, model: 'r27er' },
  'R-33':     { type: 'sarh', name: 'R-33', range: 68000, minR: 3000, speed: 1400, burn: 12, accel: 140, maxG: 18, gimbal: 50, dmg: 150, blast: 22, life: 115, lockTime: 1.8, eccm: 0.6, model: 'r33' },
  'R-37M':    { type: 'arh', name: 'R-37M', range: 82000, minR: 3000, speed: 1550, burn: 14, accel: 140, maxG: 20, gimbal: 55, active: 20000, dmg: 150, blast: 22, life: 130, lockTime: 1.8, eccm: 0.7, model: 'r33' },
  'R-3R':     { type: 'sarh', name: 'R-3R', range: 8000, minR: 900, speed: 750, burn: 3, accel: 200, maxG: 12, gimbal: 30, dmg: 70, blast: 8, life: 18, lockTime: 2.2, eccm: 0.2, model: 'r3r' },
};
// ---- Store mass (kg) for missiles ----
const MSL_MASS = { 'AIM-9X': 85, 'AIM-9M': 86, 'AIM-9J': 77, 'R-74M': 105, 'R-73': 105, 'R-60M': 44, 'R-13M': 90, 'R-3S': 76, 'AIM-120D': 161, 'AIM-120C': 157, 'AIM-7M': 231, 'AIM-7E': 197, 'AIM-54C': 463, 'R-77M': 190, 'R-77': 175, 'R-27R': 253, 'R-27ER': 350, 'R-33': 490, 'R-37M': 510, 'R-3R': 83 };
for (const k in MSL_MASS) WEAPONS[k].mass = MSL_MASS[k];
// ---- Drop tanks (fuel kg, empty mass kg, length/diameter m) and gun pods ----
Object.assign(WEAPONS, {
  'FT-600':   { type: 'tank', name: '600 gal tank', fuel: 1830, mass: 170, L: 7.3, d: 0.82, fins: 0, col: 0x8a9096 },
  'FT-610':   { type: 'tank', name: '610 gal tank', fuel: 1860, mass: 165, L: 7.0, d: 0.84, fins: 0, col: 0x7f8b97 },
  'FT-267':   { type: 'tank', name: '267 gal tank', fuel: 810, mass: 95, L: 4.6, d: 0.66, fins: 0, col: 0xa4a9ad },
  'FT-600C':  { type: 'tank', name: '600 gal centerline', fuel: 1830, mass: 170, L: 6.7, d: 0.86, fins: 0, col: 0xc8c9c0 },
  'FT-370':   { type: 'tank', name: '370 gal tank', fuel: 1130, mass: 115, L: 5.6, d: 0.68, fins: 3, col: 0xc8c9c0 },
  'PTB-2000': { type: 'tank', name: 'PTB-2000', fuel: 1600, mass: 160, L: 6.4, d: 0.8, fins: 0, col: 0x8f9fab },
  'PTB-2500': { type: 'tank', name: 'PTB-2500', fuel: 2000, mass: 210, L: 7.2, d: 0.86, fins: 3, col: 0xb4b8b8 },
  'PTB-1500': { type: 'tank', name: 'PTB-1500 (C/L)', fuel: 1200, mass: 130, L: 6.0, d: 0.72, fins: 0, col: 0xa7aeab },
  'PTB-1150': { type: 'tank', name: 'PTB-1150', fuel: 920, mass: 100, L: 5.6, d: 0.64, fins: 3, col: 0xa7aeab },
  'PTB-800':  { type: 'tank', name: 'PTB-800', fuel: 640, mass: 75, L: 5.0, d: 0.6, fins: 3, col: 0xb9bdc0 },
  'PTB-490':  { type: 'tank', name: 'PTB-490', fuel: 390, mass: 55, L: 4.2, d: 0.5, fins: 3, col: 0xb9bdc0 },
  'SUU-23P':  { type: 'gunpod', name: 'SUU-23/A gun pod', gun: 'SUU-23', mass: 780, L: 5.0, d: 0.56 },
  'UPK-23P':  { type: 'gunpod', name: 'UPK-23-250 gun pod', gun: 'UPK-23', mass: 245, L: 3.1, d: 0.48 },
});
// ---- Air-to-ground stores ----
// ag: bomb (unguided, CCIP) | lgb (laser, needs designation) | gps (coordinate, fire & forget) | agm (TV/IR missile) | arm (anti-radiation) | rkt (rocket pod)
Object.assign(WEAPONS, {
  'Mk-82':    { type: 'ag', ag: 'bomb', name: 'Mk-82', mass: 227, dmg: 300, blast: 30, life: 90, range: 0, model: 'mk82' },
  'FAB-250':  { type: 'ag', ag: 'bomb', name: 'FAB-250', mass: 250, dmg: 310, blast: 32, life: 90, range: 0, model: 'fab250' },
  'GBU-12':   { type: 'ag', ag: 'lgb', name: 'GBU-12', mass: 277, dmg: 300, blast: 28, life: 120, range: 12000, maxG: 26, gimbal: 60, model: 'gbu12' },
  'KAB-500L': { type: 'ag', ag: 'lgb', name: 'KAB-500L', mass: 525, dmg: 460, blast: 40, life: 120, range: 14000, maxG: 24, gimbal: 60, model: 'kab500' },
  'GBU-32':   { type: 'ag', ag: 'gps', name: 'GBU-32 JDAM', mass: 460, dmg: 440, blast: 38, life: 150, range: 22000, maxG: 22, gimbal: 180, model: 'gbu32' },
  'AGM-65D':  { type: 'ag', ag: 'agm', name: 'AGM-65D', mass: 220, range: 14000, minR: 900, speed: 360, burn: 4, accel: 95, maxG: 18, gimbal: 35, dmg: 330, blast: 10, life: 60, model: 'agm65' },
  'Kh-29T':   { type: 'ag', ag: 'agm', name: 'Kh-29T', mass: 680, range: 12000, minR: 1000, speed: 420, burn: 6, accel: 110, maxG: 14, gimbal: 30, dmg: 450, blast: 14, life: 60, model: 'kh29' },
  'AGM-88':   { type: 'ag', ag: 'arm', name: 'AGM-88 HARM', mass: 360, range: 60000, minR: 2500, speed: 1100, burn: 8, accel: 170, maxG: 22, gimbal: 70, dmg: 260, blast: 14, life: 130, model: 'agm88' },
  'Kh-31P':   { type: 'ag', ag: 'arm', name: 'Kh-31P', mass: 600, range: 70000, minR: 3000, speed: 1000, burn: 14, accel: 120, maxG: 16, gimbal: 60, dmg: 300, blast: 16, life: 140, model: 'kh31' },
  'LAU-61':   { type: 'ag', ag: 'rkt', name: 'LAU-61 Hydra', pod: true, rockets: 19, rmass: 10, rocket: 'HYDRA-70', mass: 290, L: 2.2, d: 0.42, range: 5000 },
  'B-8M1':    { type: 'ag', ag: 'rkt', name: 'B-8M1 S-8', pod: true, rockets: 20, rmass: 11, rocket: 'S-8', mass: 380, L: 2.75, d: 0.52, range: 5000 },
  'UB-16':    { type: 'ag', ag: 'rkt', name: 'UB-16 S-5', pod: true, rockets: 16, rmass: 4, rocket: 'S-5', mass: 140, L: 1.9, d: 0.34, range: 4000 },
  'HYDRA-70': { type: 'ag', ag: 'rkt', name: 'Hydra 70', speed: 740, burn: 1.1, accel: 560, dmg: 70, blast: 9, life: 14, model: 'rkt' },
  'S-8':      { type: 'ag', ag: 'rkt', name: 'S-8', speed: 700, burn: 1.0, accel: 540, dmg: 80, blast: 10, life: 14, model: 'rkt8' },
  'S-5':      { type: 'ag', ag: 'rkt', name: 'S-5', speed: 640, burn: 0.9, accel: 520, dmg: 45, blast: 7, life: 13, model: 'rkt' },
  // ---- Surface-to-air (ground units) ----
  'SAM-SR':   { type: 'sarh', name: 'SA-6', range: 24000, minR: 1500, speed: 1050, burn: 6, accel: 170, maxG: 24, gimbal: 55, dmg: 110, blast: 15, life: 45, lockTime: 1.5, eccm: 0.45, model: 'sam' },
  'SAM-IR':   { type: 'ir', name: 'SA-13', range: 5500, minR: 400, speed: 720, burn: 3, accel: 220, maxG: 22, gimbal: 40, lockCone: 30, aspect: 'all', flare: 0.45, dmg: 70, blast: 8, life: 14, lockTime: 1.2, model: 'r60' },
  'AAA-23':   { type: 'gun', name: 'ZU-23', rpm: 1800, vel: 950, dmg: 5, ammo: 99999, spread: 0.009, caliber: 23, range: 2500 },
});
for (const k in WEAPONS) WEAPONS[k].id = k;
const AG_LABEL = { bomb: 'BOMB', lgb: 'LGB', gps: 'GPS', agm: 'AGM', arm: 'ARM', rkt: 'RKT' };

// Missile visual specs (meters): length, diameter, color, fin layout
const MISSILE_MODELS = {
  aim9x: { L: 3.02, d: 0.127, col: 0xd9dcd8, band: 0x8a6a2a, nose: 'dome', fins: [{ at: 0.92, span: 0.22, ch: 0.16 }], canard: null, tailFinsSmall: true },
  aim9:  { L: 2.87, d: 0.127, col: 0xd5d8d4, band: 0x8a6a2a, nose: 'dome', fins: [{ at: 0.9, span: 0.31, ch: 0.28 }], canard: { at: 0.14, span: 0.25, ch: 0.2 } },
  aim120:{ L: 3.65, d: 0.178, col: 0xdadcd9, band: 0x6b5a2a, nose: 'ogive', fins: [{ at: 0.95, span: 0.3, ch: 0.2 }, { at: 0.5, span: 0.22, ch: 0.3 }] },
  aim7:  { L: 3.66, d: 0.203, col: 0xe0e0dc, band: 0x6b5a2a, nose: 'ogive', fins: [{ at: 0.94, span: 0.4, ch: 0.38 }, { at: 0.42, span: 0.4, ch: 0.42 }] },
  aim54: { L: 3.96, d: 0.38, col: 0xf0f0ee, band: 0x6b5a2a, nose: 'ogive', fins: [{ at: 0.92, span: 0.42, ch: 0.5 }, { at: 0.55, span: 0.28, ch: 0.9 }] },
  r73:   { L: 2.9, d: 0.17, col: 0xd6d8cf, band: 0x4a4a42, nose: 'dome', fins: [{ at: 0.93, span: 0.25, ch: 0.25 }], canard: { at: 0.12, span: 0.2, ch: 0.12 } },
  r60:   { L: 2.09, d: 0.12, col: 0xcfd2c8, band: 0x4a4a42, nose: 'dome', fins: [{ at: 0.92, span: 0.18, ch: 0.2 }], canard: { at: 0.15, span: 0.16, ch: 0.08 } },
  r3:    { L: 2.84, d: 0.127, col: 0xcfd2c8, band: 0x4a4a42, nose: 'dome', fins: [{ at: 0.9, span: 0.3, ch: 0.28 }], canard: { at: 0.14, span: 0.24, ch: 0.2 } },
  r3r:   { L: 3.1, d: 0.127, col: 0xcfd2c8, band: 0x4a4a42, nose: 'ogive', fins: [{ at: 0.9, span: 0.3, ch: 0.28 }], canard: { at: 0.14, span: 0.24, ch: 0.2 } },
  r77:   { L: 3.6, d: 0.2, col: 0xd6d8d0, band: 0x4a4a42, nose: 'ogive', fins: [{ at: 0.96, span: 0.3, ch: 0.12, grid: true }, { at: 0.5, span: 0.16, ch: 0.5 }] },
  r27:   { L: 4.08, d: 0.23, col: 0xd6d8d0, band: 0x4a4a42, nose: 'ogive', fins: [{ at: 0.92, span: 0.38, ch: 0.35 }, { at: 0.48, span: 0.32, ch: 0.6 }], canard: { at: 0.22, span: 0.3, ch: 0.25 } },
  r27er: { L: 4.78, d: 0.26, col: 0xd6d8d0, band: 0x4a4a42, nose: 'ogive', fins: [{ at: 0.93, span: 0.38, ch: 0.35 }, { at: 0.45, span: 0.32, ch: 0.6 }], canard: { at: 0.2, span: 0.3, ch: 0.25 } },
  mk82:  { L: 2.21, d: 0.27, col: 0x5f6b4e, band: 0xc9a43a, nose: 'ogive', fins: [{ at: 0.9, span: 0.17, ch: 0.42 }] },
  fab250:{ L: 2.0, d: 0.32, col: 0x6e7466, band: 0xa8382a, nose: 'dome', fins: [{ at: 0.9, span: 0.12, ch: 0.38 }] },
  gbu12: { L: 3.27, d: 0.27, col: 0x5f6b4e, band: 0xc9a43a, nose: 'ogive', fins: [{ at: 0.9, span: 0.34, ch: 0.42 }, { at: 0.12, span: 0.12, ch: 0.18 }] },
  kab500:{ L: 3.05, d: 0.4, col: 0x707a6c, band: 0xa8382a, nose: 'dome', fins: [{ at: 0.9, span: 0.22, ch: 0.5 }, { at: 0.14, span: 0.15, ch: 0.25 }] },
  gbu32: { L: 3.03, d: 0.36, col: 0x667060, band: 0xc9a43a, nose: 'ogive', fins: [{ at: 0.92, span: 0.24, ch: 0.38 }, { at: 0.5, span: 0.06, ch: 0.9 }] },
  agm65: { L: 2.49, d: 0.3, col: 0xc4c7bd, band: 0xc9a43a, nose: 'dome', fins: [{ at: 0.86, span: 0.18, ch: 0.25 }, { at: 0.42, span: 0.12, ch: 1.0 }] },
  kh29:  { L: 3.9, d: 0.38, col: 0xcfd2c8, band: 0x4a4a42, nose: 'dome', fins: [{ at: 0.9, span: 0.32, ch: 0.45 }], canard: { at: 0.14, span: 0.2, ch: 0.22 } },
  agm88: { L: 4.17, d: 0.254, col: 0xdcded8, band: 0xc9a43a, nose: 'ogive', fins: [{ at: 0.95, span: 0.22, ch: 0.25 }, { at: 0.42, span: 0.28, ch: 0.55 }] },
  kh31:  { L: 4.7, d: 0.36, col: 0xd2d5cc, band: 0x4a4a42, nose: 'ogive', fins: [{ at: 0.93, span: 0.3, ch: 0.35 }, { at: 0.5, span: 0.18, ch: 0.9 }] },
  rkt:   { L: 1.06, d: 0.07, col: 0xd8d8d0, band: 0x6a6a6a, nose: 'ogive', fins: [{ at: 0.95, span: 0.06, ch: 0.08 }] },
  rkt8:  { L: 1.57, d: 0.08, col: 0xcfd2c8, band: 0x6a6a6a, nose: 'ogive', fins: [{ at: 0.95, span: 0.08, ch: 0.1 }] },
  sam:   { L: 5.8, d: 0.33, col: 0xd9dbd2, band: 0x4a4a42, nose: 'ogive', fins: [{ at: 0.93, span: 0.42, ch: 0.55 }, { at: 0.45, span: 0.32, ch: 0.7 }] },
  r33:   { L: 4.15, d: 0.38, col: 0xe6e6e0, band: 0x4a4a42, nose: 'ogive', fins: [{ at: 0.92, span: 0.45, ch: 0.5 }, { at: 0.45, span: 0.25, ch: 0.8 }] },
};

// External drag (CD increment) and radar cross-section (m²) added by a store
function storeDrag(w, internal) { if (internal) return 0; if (w.pod) return 0.0012 + w.d * 0.003; if (w.type === 'tank') return 0.0011 + w.d * 0.0032; if (w.type === 'gunpod') return 0.0024; const d = MISSILE_MODELS[w.model].d; return d < 0.15 ? 0.0006 : d < 0.21 ? 0.0009 : 0.0015; }
function storeRCS(w, internal) { if (internal) return 0; if (w.pod) return 0.15 + w.d * 0.2; if (w.type === 'tank') return 0.25 + w.d * 0.2; if (w.type === 'gunpod') return 0.12; const d = MISSILE_MODELS[w.model].d; return d < 0.15 ? 0.025 : d < 0.21 ? 0.045 : 0.09; }
