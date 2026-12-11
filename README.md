# Steel Skies — Air Combat Simulator

A 3D browser air combat game (Three.js). BLUE: F-22, F-15, F-14, F-4. RED: Su-57, MiG-31, MiG-29, MiG-21.
Missions: BVR, Dogfight, Intercept, Strike Escort, AWACS Defense, Ace Duel, Survival, plus the solo missions Convoy Hunt, Deep Strike (SAM sites, AAA, bunker and depots) and Bomber Intercept. Maps: Desert and Mountains.

Air-to-ground: dumb bombs with CCIP, laser and GPS guided bombs, TV/IR missiles (AGM-65, Kh-29), anti-radiation missiles (AGM-88, Kh-31P) and rocket pods. Each aircraft has its own cockpit: F-22 and Su-57 glass, F-15 and F-14 hybrid, and the F-4, MiG-31, MiG-29 and MiG-21 with steam gauges and hooded scopes.

Flow: Play → Mission Select (mission, map, options) → Loadout hangar (aircraft, per-pylon stores, drop tanks, fuel; live weight, T/W, fuel endurance, RCS and drag) → Start Mission.

## Play
Open `dist/SteelSkies.html` in a desktop browser (Chrome, Edge or Firefox). It is a single self-contained file and needs no server.

## Develop
- `src/` holds the game modules and `template.html` the page and CSS.
- `node build.js` rebuilds `dist/SteelSkies.html`, and also writes `index.html`, which loads the sources one by one (serve the folder, e.g. `npx serve`).

## Default controls
W/S pitch • A/D roll • Q/E yaw • Shift/Ctrl throttle • Space cannon • LMB fire missile • 1/2/3 select air-to-air weapon • 4 air-to-ground (press again for the next type) • R radar lock / cycle target (in A/G mode: designate the next ground target) • U break lock • T radar range • Y radar on/off • X flares + chaff • J jettison drop tanks • C camera (RMB look) • G gear • F flaps • Esc pause. Mouse flight can be turned on in Settings.
Every binding can be changed under Settings → Controls.
