// ---------- Aircraft roster configuration ----------
const MRM_US = ['AIM-120C', 'AIM-120D'];
const AG_US = ['Mk-82', 'GBU-12', 'AGM-65D', 'AGM-88', 'LAU-61'], AG_RU = ['FAB-250', 'KAB-500L', 'Kh-29T', 'Kh-31P', 'B-8M1'];
// fm = flight model; radar; loadouts map hardpoint index -> weapon id
const AIRCRAFT = {
  f22: {
    id: 'f22', model: 'f22', name: 'F-22 Raptor', team: 'blue', country: 'United States', role: 'Fifth-generation air superiority fighter', zc: 10, len: 18.9, span: 13.6,
    fuel: 8200, stations: [['Main bay', [...MRM_US, 'GBU-32'], 1], ['Main bay', [...MRM_US, 'GBU-32'], 1], ['Main bay', [...MRM_US, 'GBU-32'], 1], ['Main bay', [...MRM_US, 'GBU-32'], 1], ['Main bay', [...MRM_US, 'GBU-32'], 1], ['Main bay', [...MRM_US, 'GBU-32'], 1], ['Side bay', ['AIM-9X', 'AIM-9M'], 1], ['Side bay', ['AIM-9X', 'AIM-9M'], 1], ['Wing pylon', ['FT-600']], ['Wing pylon', ['FT-600']]],
    desc: 'Stealthy air dominance fighter with supercruise, thrust vectoring and the most capable radar on the Blue side. All weapons are carried internally to preserve its low radar signature.',
    ratings: { speed: 9, maneuver: 10, radar: 10, weapons: 7 },
    paint: { type: 1, c1: 0x8a9096, c2: 0x6a7076, scale: 0.16, metal: 0.5, rough: 0.42, radomeZ: 2.6, radome: 0x7d8288, burnZ: 16.4, bandY0: 2.95, bandY1: 3.12 },
    fm: { mass: 29000, S: 78, Tdry: 232000, Tab: 312000, CD0: 0.0175, K: 0.11, CLa: 3.6, CLmax: 1.75, stall: 26, alphaLim: 55, gLim: 9, pitchRate: 32, rollRate: 230, yawRate: 22, tau: 0.16, vmax: 2.25, tvc: true, spool: 1.1, fbw: true, hp: 100 },
    radar: { range: 95000, cone: 60, lookdown: 0.95, irst: 0, rcs: 0.32, maws: true, tws: true, gen: 5 },
    cms: 60, gun: 'M61A2', gunHide: true,
    loadouts: [
      { name: 'Air Dominance', st: { 0: 'AIM-120C', 1: 'AIM-120C', 2: 'AIM-120C', 3: 'AIM-120C', 4: 'AIM-120C', 5: 'AIM-120C', 6: 'AIM-9X', 7: 'AIM-9X' } },
      { name: 'Extended Range', st: { 0: 'AIM-120D', 1: 'AIM-120D', 2: 'AIM-120D', 3: 'AIM-120D', 4: 'AIM-120D', 5: 'AIM-120D', 6: 'AIM-9X', 7: 'AIM-9X' } },
      { name: 'Light Escort', st: { 0: 'AIM-120C', 2: 'AIM-120C', 3: 'AIM-120C', 5: 'AIM-120C', 6: 'AIM-9X', 7: 'AIM-9X' }, massMul: 0.96 },
      { name: 'Stealth Strike (JDAM)', ag: true, st: { 0: 'GBU-32', 1: 'AIM-120C', 2: 'AIM-120C', 3: 'AIM-120C', 4: 'AIM-120C', 5: 'GBU-32', 6: 'AIM-9X', 7: 'AIM-9X' } },
    ],
    ai: { style: 'stealth', alt: 10000, engage: 0.75, aggression: 0.8 },
    cockpit: { style: 'glass', mfd: 6, panel: '#1d2226', hud: '#7dffa1', seats: 1 },
    snd: { whine: 2900, roar: 160, twin: true, rumble: 1.0, harsh: 0.6 },
  },
  f15: {
    id: 'f15', model: 'f15', name: 'F-15C Eagle', team: 'blue', country: 'United States', role: 'Heavy air superiority fighter', zc: 10.5, len: 19.4, span: 13.0,
    fuel: 6100, stations: [['Fuselage', [...MRM_US, 'AIM-7M']], ['Fuselage', [...MRM_US, 'AIM-7M']], ['Fuselage', [...MRM_US, 'AIM-7M']], ['Fuselage', [...MRM_US, 'AIM-7M']], ['Wing rail', ['AIM-9M', 'AIM-9X', ...MRM_US]], ['Wing rail', ['AIM-9M', 'AIM-9X', ...MRM_US]], ['Wing rail', ['AIM-9M', 'AIM-9X', ...MRM_US]], ['Wing rail', ['AIM-9M', 'AIM-9X', ...MRM_US]], ['Wing pylon', ['FT-610', ...AG_US]], ['Wing pylon', ['FT-610', ...AG_US]], ['Centerline', ['FT-610', 'Mk-82', 'GBU-12']]],
    desc: 'A large, powerful twin-engine fighter with tremendous acceleration, a strong radar and a deep missile magazine. Fastest Blue aircraft at altitude, but less agile than the Raptor at low speed.',
    ratings: { speed: 10, maneuver: 7, radar: 8, weapons: 9 },
    paint: { type: 1, c1: 0x7f8b97, c2: 0x5f6c79, scale: 0.13, metal: 0.4, rough: 0.5, radomeZ: 2.9, radome: 0x8e979f, burnZ: 17.2, bandY0: 2.85, bandY1: 3.1, finStripe: 0 },
    fm: { mass: 20200, S: 56.5, Tdry: 130000, Tab: 212000, CD0: 0.02, K: 0.12, CLa: 3.5, CLmax: 1.5, stall: 24, alphaLim: 30, gLim: 9, pitchRate: 26, rollRate: 220, yawRate: 18, tau: 0.2, vmax: 2.5, spool: 1.3, fbw: false, hp: 115 },
    radar: { range: 85000, cone: 60, lookdown: 0.85, irst: 0, rcs: 1.15, maws: true, tws: true, gen: 4 },
    cms: 60, gun: 'M61A1',
    loadouts: [
      { name: 'Standard CAP', st: { 0: 'AIM-120C', 1: 'AIM-120C', 2: 'AIM-120C', 3: 'AIM-120C', 4: 'AIM-9M', 5: 'AIM-9M', 6: 'AIM-9M', 7: 'AIM-9M' } },
      { name: 'Eight AMRAAM', st: { 0: 'AIM-120C', 1: 'AIM-120C', 2: 'AIM-120C', 3: 'AIM-120C', 4: 'AIM-120C', 5: 'AIM-120C', 6: 'AIM-120C', 7: 'AIM-120C' } },
      { name: 'Dogfight (AIM-9X)', st: { 0: 'AIM-120C', 1: 'AIM-120C', 4: 'AIM-9X', 5: 'AIM-9X', 6: 'AIM-9X', 7: 'AIM-9X' }, massMul: 0.96 },
      { name: 'Legacy Sparrow', st: { 0: 'AIM-7M', 1: 'AIM-7M', 2: 'AIM-7M', 3: 'AIM-7M', 4: 'AIM-9M', 5: 'AIM-9M', 6: 'AIM-9M', 7: 'AIM-9M' } },
      { name: 'Precision Strike', ag: true, st: { 0: 'AIM-120C', 1: 'AIM-120C', 2: 'AIM-120C', 3: 'AIM-120C', 4: 'AIM-9M', 5: 'AIM-9M', 8: 'GBU-12', 9: 'GBU-12', 10: 'Mk-82' } },
      { name: 'SEAD', ag: true, st: { 0: 'AIM-120C', 1: 'AIM-120C', 2: 'AIM-120C', 3: 'AIM-120C', 4: 'AIM-9M', 5: 'AIM-9M', 8: 'AGM-88', 9: 'AGM-88', 10: 'FT-610' } },
    ],
    ai: { style: 'energy', alt: 9000, engage: 0.7, aggression: 0.75 },
    cockpit: { style: 'hybrid', mfd: 2, panel: '#2a3236', hud: '#86ff9a', seats: 1 },
    snd: { whine: 2400, roar: 140, twin: true, rumble: 1.15, harsh: 0.75 },
  },
  f14: {
    id: 'f14', model: 'f14', name: 'F-14B Tomcat', team: 'blue', country: 'United States', role: 'Long-range fleet interceptor', zc: 10, len: 19.1, span: 19.5,
    fuel: 7350, stations: [['Tunnel', ['AIM-54C', 'AIM-7M', 'Mk-82', 'GBU-12']], ['Tunnel', ['AIM-54C', 'AIM-7M', 'Mk-82', 'GBU-12']], ['Tunnel', ['AIM-54C', 'AIM-7M', 'Mk-82', 'GBU-12']], ['Tunnel', ['AIM-54C', 'AIM-7M', 'Mk-82', 'GBU-12']], ['Glove pylon', ['AIM-54C', 'AIM-7M', 'GBU-12', 'Mk-82', 'AGM-88']], ['Glove pylon', ['AIM-54C', 'AIM-7M', 'GBU-12', 'Mk-82', 'AGM-88']], ['Shoulder rail', ['AIM-9M']], ['Shoulder rail', ['AIM-9M']], ['Nacelle', ['FT-267']], ['Nacelle', ['FT-267']]],
    desc: 'Two-seat fleet defender with variable-sweep wings and the long-range AWG-9 radar paired with the AIM-54 Phoenix. Wings sweep automatically with Mach number or manually with [V].',
    ratings: { speed: 9, maneuver: 6, radar: 9, weapons: 9 },
    paint: { type: 1, c1: 0xa4a9ad, c2: 0x8b9398, belly: 0xc8cbcc, scale: 0.12, metal: 0.25, rough: 0.6, radomeZ: 3.2, radome: 0x9aa0a3, burnZ: 17.6, bandY0: 2.85, bandY1: 3.05 },
    fm: { mass: 27700, S: 52.5, Tdry: 148000, Tab: 250000, CD0: 0.021, K: 0.1, CLa: 3.8, CLmax: 1.65, stall: 22, alphaLim: 0, gLim: 7.5, pitchRate: 22, rollRate: 170, yawRate: 16, tau: 0.26, vmax: 2.34, spool: 1.6, fbw: false, hp: 120 },
    sweep: { min: 20, max: 68 },
    radar: { range: 100000, cone: 65, lookdown: 0.8, irst: 0, rcs: 1.3, maws: false, tws: true, gen: 3 },
    cms: 60, gun: 'M61A1-F14',
    loadouts: [
      { name: 'Fleet Defense', st: { 0: 'AIM-7M', 1: 'AIM-7M', 2: 'AIM-54C', 3: 'AIM-54C', 4: 'AIM-54C', 5: 'AIM-54C', 6: 'AIM-9M', 7: 'AIM-9M' } },
      { name: 'Phoenix Heavy', st: { 0: 'AIM-54C', 1: 'AIM-54C', 2: 'AIM-54C', 3: 'AIM-54C', 4: 'AIM-54C', 5: 'AIM-54C', 6: 'AIM-9M', 7: 'AIM-9M' }, massMul: 1.06 },
      { name: 'Tomcat Mix', st: { 0: 'AIM-7M', 1: 'AIM-7M', 2: 'AIM-7M', 3: 'AIM-7M', 4: 'AIM-54C', 5: 'AIM-54C', 6: 'AIM-9M', 7: 'AIM-9M' } },
      { name: 'Close Escort', st: { 0: 'AIM-7M', 1: 'AIM-7M', 4: 'AIM-9M', 5: 'AIM-9M', 6: 'AIM-9M', 7: 'AIM-9M' }, massMul: 0.95 },
      { name: 'Bombcat', ag: true, st: { 0: 'GBU-12', 1: 'GBU-12', 2: 'Mk-82', 3: 'Mk-82', 4: 'AIM-7M', 5: 'AIM-7M', 6: 'AIM-9M', 7: 'AIM-9M' } },
    ],
    ai: { style: 'interceptor', alt: 9500, engage: 0.85, aggression: 0.6 },
    cockpit: { style: 'hybrid', mfd: 1, panel: '#3a3f42', hud: '#8dff95', seats: 2 },
    snd: { whine: 2100, roar: 120, twin: true, rumble: 1.2, harsh: 0.85 },
  },
  f4: {
    id: 'f4', model: 'f4', name: 'F-4E Phantom II', team: 'blue', country: 'United States', role: 'Multirole fighter / interceptor', zc: 10, len: 19.2, span: 11.7,
    fuel: 5600, stations: [['Sparrow well', ['AIM-7E', 'AIM-7M']], ['Sparrow well', ['AIM-7E', 'AIM-7M']], ['Sparrow well', ['AIM-7E', 'AIM-7M']], ['Sparrow well', ['AIM-7E', 'AIM-7M']], ['Inner rail', ['AIM-9J', 'AIM-9M', 'AGM-65D']], ['Inner rail', ['AIM-9J', 'AIM-9M', 'AGM-65D']], ['Inner rail', ['AIM-9J', 'AIM-9M', 'AGM-65D']], ['Inner rail', ['AIM-9J', 'AIM-9M', 'AGM-65D']], ['Centerline', ['FT-600C', 'SUU-23P', 'Mk-82', 'GBU-12']], ['Outer wing', ['FT-370', ...AG_US]], ['Outer wing', ['FT-370', ...AG_US]]],
    desc: 'A heavy, rugged Cold War veteran. Fast in a straight line but heavy in the turn, with older radar and missiles. Unforgiving at high angle of attack — fly it with energy and discipline.',
    ratings: { speed: 8, maneuver: 4, radar: 5, weapons: 7 },
    paint: { type: 2, c1: 0x9a7d57, c2: 0x5a6340, c3: 0x343c2a, belly: 0xcfcfc4, scale: 0.13, metal: 0.12, rough: 0.72, radomeZ: 2.8, radome: 0x34372f, burnZ: 15.0, bandY0: 2.62, bandY1: 2.8 },
    fm: { mass: 24500, S: 49.2, Tdry: 106000, Tab: 160000, CD0: 0.024, K: 0.14, CLa: 3.3, CLmax: 1.25, stall: 21, alphaLim: 0, gLim: 7.3, pitchRate: 18, rollRate: 150, yawRate: 14, tau: 0.34, vmax: 2.2, spool: 2.2, fbw: false, hp: 115 },
    radar: { range: 45000, cone: 60, lookdown: 0.35, irst: 0, rcs: 1.25, maws: false, tws: false, gen: 2 },
    cms: 40, gun: 'M61A1-F4',
    loadouts: [
      { name: 'F-4E Standard', st: { 0: 'AIM-7E', 1: 'AIM-7E', 2: 'AIM-7E', 3: 'AIM-7E', 4: 'AIM-9J', 5: 'AIM-9J', 6: 'AIM-9J', 7: 'AIM-9J' } },
      { name: 'Late Upgrade', st: { 0: 'AIM-7M', 1: 'AIM-7M', 2: 'AIM-7M', 3: 'AIM-7M', 4: 'AIM-9M', 5: 'AIM-9M', 6: 'AIM-9M', 7: 'AIM-9M' } },
      { name: 'Ground Attack', ag: true, st: { 0: 'AIM-7M', 1: 'AIM-7M', 4: 'AIM-9M', 5: 'AIM-9M', 6: 'AGM-65D', 7: 'AGM-65D', 8: 'Mk-82', 9: 'GBU-12', 10: 'GBU-12' } },
      { name: 'Wild Weasel', ag: true, st: { 0: 'AIM-7M', 1: 'AIM-7M', 2: 'AIM-7M', 3: 'AIM-7M', 4: 'AIM-9M', 5: 'AIM-9M', 8: 'FT-600C', 9: 'AGM-88', 10: 'AGM-88' } },
      { name: 'Gun Pod (F-4C)', st: { 0: 'AIM-7E', 1: 'AIM-7E', 2: 'AIM-7E', 3: 'AIM-7E', 4: 'AIM-9J', 5: 'AIM-9J', 6: 'AIM-9J', 7: 'AIM-9J', 8: 'SUU-23P' } },
    ],
    ai: { style: 'old', alt: 7000, engage: 0.6, aggression: 0.55 },
    cockpit: { style: 'analog', mfd: 0, panel: '#2f3335', hud: '#ffb050', seats: 2 },
    snd: { whine: 1500, roar: 95, twin: true, rumble: 1.4, harsh: 1.0 },
  },
  su57: {
    id: 'su57', model: 'su57', name: 'Su-57 Felon', team: 'red', country: 'Russia', role: 'Fifth-generation air superiority fighter', zc: 10.5, len: 20.1, span: 14.1,
    fuel: 10300, stations: [['Main bay', ['R-77M', 'R-77', 'KAB-500L'], 1], ['Main bay', ['R-77M', 'R-77', 'KAB-500L'], 1], ['Main bay', ['R-77M', 'R-77', 'KAB-500L'], 1], ['Main bay', ['R-77M', 'R-77', 'KAB-500L'], 1], ['Side bay', ['R-74M', 'R-73'], 1], ['Side bay', ['R-74M', 'R-73'], 1], ['Wing pylon', ['R-77M', 'R-77', 'R-74M', 'R-73', 'PTB-2000', ...AG_RU]], ['Wing pylon', ['R-77M', 'R-77', 'R-74M', 'R-73', 'PTB-2000', ...AG_RU]]],
    desc: 'Super-manoeuvrable stealth fighter with 3D thrust vectoring, an IRST sensor and internal weapons bays. Extremely agile at low speed and deadly at all ranges.',
    ratings: { speed: 9, maneuver: 10, radar: 9, weapons: 7 },
    paint: { type: 3, c1: 0x9fb0bc, c2: 0x7a8d9c, c3: 0x56687a, scale: 0.12, metal: 0.35, rough: 0.5, radomeZ: 2.4, radome: 0x6f7f8b, burnZ: 17.4, bandY0: 2.4, bandY1: 2.6 },
    fm: { mass: 29000, S: 78.8, Tdry: 196000, Tab: 296000, CD0: 0.019, K: 0.1, CLa: 3.7, CLmax: 1.85, stall: 28, alphaLim: 60, gLim: 9, pitchRate: 34, rollRate: 240, yawRate: 24, tau: 0.16, vmax: 2.0, tvc: true, spool: 1.2, fbw: true, hp: 105 },
    radar: { range: 90000, cone: 70, lookdown: 0.9, irst: 35000, rcs: 0.5, maws: true, tws: true, gen: 5 },
    cms: 60, gun: 'GSh-301-57', gunHide: true,
    loadouts: [
      { name: 'Stealth', st: { 0: 'R-77M', 1: 'R-77M', 2: 'R-77M', 3: 'R-77M', 4: 'R-74M', 5: 'R-74M' } },
      { name: 'Heavy (External)', st: { 0: 'R-77M', 1: 'R-77M', 2: 'R-77M', 3: 'R-77M', 4: 'R-74M', 5: 'R-74M', 6: 'R-77', 7: 'R-77' }, rcsMul: 2.2 },
      { name: 'Dogfight', st: { 0: 'R-77', 1: 'R-77', 4: 'R-74M', 5: 'R-74M', 6: 'R-74M', 7: 'R-74M' }, rcsMul: 1.8 },
      { name: 'Stealth Strike', ag: true, st: { 0: 'KAB-500L', 1: 'R-77M', 2: 'R-77M', 3: 'KAB-500L', 4: 'R-74M', 5: 'R-74M' } },
      { name: 'SEAD (External)', ag: true, st: { 0: 'R-77M', 1: 'R-77M', 2: 'R-77M', 3: 'R-77M', 4: 'R-74M', 5: 'R-74M', 6: 'Kh-31P', 7: 'Kh-31P' } },
    ],
    ai: { style: 'stealth', alt: 9500, engage: 0.7, aggression: 0.85 },
    cockpit: { style: 'glass', mfd: 2, panel: '#22282d', hud: '#7dffa1', seats: 1, ru: true },
    snd: { whine: 2600, roar: 150, twin: true, rumble: 1.05, harsh: 0.7 },
  },
  mig31: {
    id: 'mig31', model: 'mig31', name: 'MiG-31BM Foxhound', team: 'red', country: 'Russia', role: 'Heavy long-range interceptor', zc: 12, len: 22.7, span: 13.5,
    fuel: 16350, stations: [['Fuselage', ['R-37M', 'R-33']], ['Fuselage', ['R-37M', 'R-33']], ['Fuselage', ['R-37M', 'R-33']], ['Fuselage', ['R-37M', 'R-33']], ['Inner wing', ['R-77', 'R-73', 'R-60M', 'PTB-2500', 'Kh-31P']], ['Inner wing', ['R-77', 'R-73', 'R-60M', 'PTB-2500', 'Kh-31P']], ['Outer wing', ['R-73', 'R-60M', 'R-77']], ['Outer wing', ['R-73', 'R-60M', 'R-77']]],
    desc: 'A massive two-seat interceptor built for speed and altitude. The Zaslon radar sees farther than any other aircraft, and its long-range missiles out-reach everything — but it turns like a freight train.',
    ratings: { speed: 10, maneuver: 3, radar: 10, weapons: 9 },
    paint: { type: 1, c1: 0xa9aeb0, c2: 0x8c9396, scale: 0.1, metal: 0.4, rough: 0.55, radomeZ: 3.6, radome: 0xc9ccc7, burnZ: 20.6, bandY0: 3.25, bandY1: 3.45 },
    fm: { mass: 41000, S: 61.6, Tdry: 186000, Tab: 304000, CD0: 0.021, K: 0.14, CLa: 3.2, CLmax: 1.15, stall: 19, alphaLim: 0, gLim: 5.5, pitchRate: 14, rollRate: 120, yawRate: 12, tau: 0.38, vmax: 2.83, spool: 1.8, fbw: false, hp: 135 },
    radar: { range: 115000, cone: 70, lookdown: 0.8, irst: 40000, rcs: 1.6, maws: false, tws: true, gen: 4 },
    cms: 50, gun: 'GSh-6-23',
    loadouts: [
      { name: 'BM Interceptor', st: { 0: 'R-37M', 1: 'R-37M', 2: 'R-37M', 3: 'R-37M', 4: 'R-77', 5: 'R-77', 6: 'R-73', 7: 'R-73' } },
      { name: 'Classic R-33', st: { 0: 'R-33', 1: 'R-33', 2: 'R-33', 3: 'R-33', 4: 'R-60M', 5: 'R-60M', 6: 'R-60M', 7: 'R-60M' } },
      { name: 'Mixed', st: { 0: 'R-33', 1: 'R-33', 2: 'R-37M', 3: 'R-37M', 4: 'R-77', 5: 'R-77' } },
      { name: 'BM SEAD', ag: true, st: { 0: 'R-37M', 1: 'R-37M', 2: 'R-37M', 3: 'R-37M', 4: 'Kh-31P', 5: 'Kh-31P', 6: 'R-73', 7: 'R-73' } },
    ],
    ai: { style: 'interceptor', alt: 12000, engage: 0.9, aggression: 0.45 },
    cockpit: { style: 'analog', mfd: 1, panel: '#3d5a5c', hud: '#9cff7a', seats: 2, ru: true },
    snd: { whine: 1900, roar: 105, twin: true, rumble: 1.5, harsh: 0.9 },
  },
  mig29: {
    id: 'mig29', model: 'mig29', name: 'MiG-29 Fulcrum', team: 'red', country: 'Russia', role: 'Lightweight air superiority fighter', zc: 9, len: 17.3, span: 11.4,
    fuel: 3500, stations: [['Inner wing', ['R-27R', 'R-27ER', 'R-77', 'R-73', 'R-60M', 'PTB-1150', ...AG_RU]], ['Inner wing', ['R-27R', 'R-27ER', 'R-77', 'R-73', 'R-60M', 'PTB-1150', ...AG_RU]], ['Mid wing', ['R-27R', 'R-27ER', 'R-77', 'R-73', 'R-60M', 'FAB-250', 'B-8M1', 'Kh-29T']], ['Mid wing', ['R-27R', 'R-27ER', 'R-77', 'R-73', 'R-60M', 'FAB-250', 'B-8M1', 'Kh-29T']], ['Outer wing', ['R-73', 'R-60M']], ['Outer wing', ['R-73', 'R-60M']], ['Centerline', ['PTB-1500']]],
    desc: 'A nimble, high-thrust dogfighter with helmet-cued R-73 missiles and a hard-hitting 30mm cannon. Shorter radar range and a smaller magazine, but lethal up close.',
    ratings: { speed: 8, maneuver: 9, radar: 6, weapons: 6 },
    paint: { type: 4, c1: 0xa7aeab, c2: 0x74807a, c3: 0x8e9893, belly: 0xb4c6d4, scale: 0.17, metal: 0.25, rough: 0.6, radomeZ: 2.6, radome: 0xd8dcd6, burnZ: 15.8, bandY0: 2.52, bandY1: 2.7 },
    fm: { mass: 15300, S: 38, Tdry: 100000, Tab: 163000, CD0: 0.021, K: 0.11, CLa: 3.7, CLmax: 1.7, stall: 26, alphaLim: 32, gLim: 9, pitchRate: 30, rollRate: 230, yawRate: 20, tau: 0.17, vmax: 2.25, spool: 1.2, fbw: false, hp: 95 },
    radar: { range: 58000, cone: 60, lookdown: 0.6, irst: 25000, rcs: 0.9, maws: true, tws: false, gen: 4 },
    cms: 50, gun: 'GSh-301',
    loadouts: [
      { name: '9.12 Standard', st: { 0: 'R-27R', 1: 'R-27R', 2: 'R-73', 3: 'R-73', 4: 'R-73', 5: 'R-73' } },
      { name: 'Fulcrum SMT', st: { 0: 'R-27ER', 1: 'R-27ER', 2: 'R-77', 3: 'R-77', 4: 'R-73', 5: 'R-73' } },
      { name: 'Close Combat', st: { 0: 'R-73', 1: 'R-73', 2: 'R-73', 3: 'R-73', 4: 'R-73', 5: 'R-73' }, massMul: 0.97 },
      { name: 'Fulcrum Strike', ag: true, st: { 0: 'Kh-29T', 1: 'Kh-29T', 2: 'FAB-250', 3: 'FAB-250', 4: 'R-73', 5: 'R-73' } },
      { name: 'SMT SEAD', ag: true, st: { 0: 'Kh-31P', 1: 'Kh-31P', 2: 'R-77', 3: 'R-77', 4: 'R-73', 5: 'R-73' } },
    ],
    ai: { style: 'turn', alt: 6500, engage: 0.55, aggression: 0.95 },
    cockpit: { style: 'analog', mfd: 0, panel: '#45686a', hud: '#9cff7a', seats: 1, ru: true },
    snd: { whine: 2300, roar: 135, twin: true, rumble: 1.1, harsh: 0.85 },
  },
  mig21: {
    id: 'mig21', model: 'mig21', name: 'MiG-21bis Fishbed', team: 'red', country: 'Soviet Union', role: 'Lightweight interceptor', zc: 7.5, len: 14.5, span: 7.15,
    fuel: 2280, stations: [['Inner wing', ['R-3S', 'R-3R', 'R-13M', 'R-60M', 'FAB-250', 'UB-16']], ['Inner wing', ['R-3S', 'R-3R', 'R-13M', 'R-60M', 'FAB-250', 'UB-16']], ['Outer wing', ['R-3S', 'R-13M', 'R-60M', 'PTB-490', 'UB-16']], ['Outer wing', ['R-3S', 'R-13M', 'R-60M', 'PTB-490', 'UB-16']], ['Centerline', ['PTB-800', 'UPK-23P']]],
    desc: 'A small, fast, single-engine delta. Light and quick to accelerate, but its delta wing bleeds energy in hard turns and its radar and missiles are decades behind. A true test of skill.',
    ratings: { speed: 8, maneuver: 5, radar: 2, weapons: 3 },
    paint: { type: 1, c1: 0xb9bdc0, c2: 0xa4a9ad, scale: 0.3, metal: 0.85, rough: 0.3, burnZ: 13.2, bandY0: 2.3, bandY1: 2.5 },
    fm: { mass: 8200, S: 23, Tdry: 40200, Tab: 70000, CD0: 0.019, K: 0.24, CLa: 2.8, CLmax: 1.05, stall: 24, alphaLim: 0, gLim: 7.5, pitchRate: 22, rollRate: 190, yawRate: 16, tau: 0.22, vmax: 2.05, spool: 1.6, fbw: false, hp: 80 },
    radar: { range: 22000, cone: 50, lookdown: 0.15, irst: 0, rcs: 0.65, maws: false, tws: false, gen: 2 },
    cms: 30, gun: 'GSh-23L',
    loadouts: [
      { name: 'Standard bis', st: { 0: 'R-3S', 1: 'R-3S', 2: 'R-60M', 3: 'R-60M' } },
      { name: 'Radar Intercept', st: { 0: 'R-3R', 1: 'R-3R', 2: 'R-13M', 3: 'R-13M' } },
      { name: 'Gun Pod', st: { 0: 'R-60M', 1: 'R-60M', 2: 'R-60M', 3: 'R-60M', 4: 'UPK-23P' } },
      { name: 'Ground Attack', ag: true, st: { 0: 'FAB-250', 1: 'FAB-250', 2: 'UB-16', 3: 'UB-16' } },
    ],
    ai: { style: 'old', alt: 6000, engage: 0.5, aggression: 0.75 },
    cockpit: { style: 'analog', mfd: 0, panel: '#3f5c58', hud: '#ffb050', seats: 1, ru: true, old: true },
    snd: { whine: 1700, roar: 110, twin: false, rumble: 1.2, harsh: 1.0 },
  },
  transport: {
    id: 'transport', model: 'transport', name: 'VIP Transport', team: 'blue', country: '', role: 'Transport', zc: 15, len: 30, span: 40,
    fuel: 20000, stations: [],
    ratings: { speed: 2, maneuver: 1, radar: 0, weapons: 0 },
    paint: { type: 1, c1: 0x9aa2a8, c2: 0x8a9298, belly: 0xb9bfc3, scale: 0.08, metal: 0.3, rough: 0.6, bandY0: 6.4, bandY1: 6.9 },
    fm: { mass: 70000, S: 200, Tdry: 160000, Tab: 160000, CD0: 0.028, K: 0.05, CLa: 5, CLmax: 1.6, stall: 15, alphaLim: 12, gLim: 2.5, pitchRate: 6, rollRate: 35, yawRate: 5, tau: 0.6, vmax: 0.75, spool: 3, fbw: true, hp: 160 },
    radar: { range: 0, cone: 0, lookdown: 0, irst: 0, rcs: 3, maws: false, tws: false, gen: 1 },
    cms: 80, gun: null, loadouts: [{ name: '-', st: {} }],
    ai: { style: 'transport', alt: 5000, engage: 0, aggression: 0 },
    snd: { whine: 1200, roar: 80, twin: true, rumble: 1.0, harsh: 0.5 },
  },
};
AIRCRAFT.bomber = { ...AIRCRAFT.transport, id: 'bomber', name: 'Strategic Bomber', role: 'Bomber', fm: { ...AIRCRAFT.transport.fm, hp: 260, Tdry: 230000, Tab: 230000, vmax: 0.86 }, radar: { ...AIRCRAFT.transport.radar, rcs: 25 }, cms: 120 };
const BLUE_ROSTER = ['f22', 'f15', 'f14', 'f4'], RED_ROSTER = ['su57', 'mig31', 'mig29', 'mig21'];

// ---------- Loadout physics: mass, fuel, drag, RCS ----------
const FUEL = { k: 0.75 }, TSFC_DRY = 2.2e-5, TSFC_AB = 1.0e-4, TANK_G = 6.5;
const _emptyMass = {};
function acEmptyMass(def) {
  if (_emptyMass[def.id] === undefined) { let m = 0; const st = def.loadouts[0].st; for (const k in st) m += WEAPONS[st[k]].mass || 0; _emptyMass[def.id] = def.fm.mass - 0.75 * def.fuel - m; }
  return _emptyMass[def.id];
}
function presetLoadout(def, i) { const l = def.loadouts[i] || def.loadouts[0]; return { name: l.name, st: { ...l.st }, fuel: 1 }; }
function fuelFlow(f, rpm, ab, dens) { return (f.Tdry * Math.max(rpm, 0.06) * TSFC_DRY + (f.Tab - f.Tdry) * ab * TSFC_AB) * dens * FUEL.k; }
function loadoutStats(def, ld, fuelFrac = 1) {
  const st = ld.st, out = { stores: 0, fuelInt: def.fuel * fuelFrac, fuelExt: 0, drag: 0, rcsAdd: 0, tanks: 0, msl: { 1: 0, 2: 0, 3: 0, 4: 0 }, gun: WEAPONS[def.gun] || null };
  for (const k in st) {
    const w = WEAPONS[st[k]]; if (!w) continue; const sd = def.stations[k]; const internal = !!(sd && sd[2]);
    out.stores += w.mass || 0; out.drag += storeDrag(w, internal); out.rcsAdd += storeRCS(w, internal);
    if (w.type === 'tank') { out.fuelExt += w.fuel; out.tanks++; }
    else if (w.type === 'gunpod') out.gun = WEAPONS[w.gun];
    else out.msl[w.type === 'ag' ? 4 : w.type === 'ir' ? 1 : w.range < 50000 ? 2 : 3]++;
  }
  const f = def.fm;
  out.empty = acEmptyMass(def);
  out.mass = out.empty + out.stores + out.fuelInt + out.fuelExt;
  out.rcs = def.radar.rcs + out.rcsAdd * (def.radar.gen >= 5 ? 2.5 : 1);
  out.tw = f.Tab / (out.mass * G0); out.wl = out.mass / f.S;
  out.gLim = out.tanks ? Math.min(f.gLim, TANK_G) : f.gLim;
  const dens = Math.pow(airDensity(9000) / 1.225, 0.72), fuel = out.fuelInt + out.fuelExt;
  out.abMin = FUEL.k ? fuel / fuelFlow(f, 1, 1, dens) / 60 : Infinity; out.cruiseMin = FUEL.k ? fuel / fuelFlow(f, 0.78, 0, dens) / 60 : Infinity;
  out.detect = 85000 * Math.pow(out.rcs / 5, 0.25);
  out.dragPct = out.drag / f.CD0 * 100;
  return out;
}
