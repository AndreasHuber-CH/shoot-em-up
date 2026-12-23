# Ideas

A menu of directions for evolving the game. Each item has a rough effort tag:

- **S**: an evening or less
- **M**: a few evenings
- **L**: a bigger project

Pick what sounds fun. Under "Suggested paths" at the bottom are a few orders that build on each other.

---

## Next up: themed worlds

Each world gets its own look, sound and feel, instead of one endless neon city.

### What a theme defines

All of these would be data in one place, for example `src/game/themes.ts`, so adding a world means adding one entry:

- **Ground:** base color, grid style (or no grid), and fog color and distance
- **Scenery:** the shapes scattered on the ground, which `Ground.svelte` already draws as instanced blocks. They could be buildings, rocks, ice floes, pipes or crystals, each with their own heights, colors and density.
- **Lighting:** the colors of the sky light, ground light and sun, the sun angle, shadow strength, and the background color
- **Bloom settings:** some worlds glow more than others
- **Enemy palette:** the same enemy types in colors that match the world
- **Music:** key, chord progression, tempo and instrument colors, all fed into `arrangementFor()` in `music.ts`
- **Optional extras:** a world-specific hazard or enemy type

### World ideas

| World | Look | Possible twist |
|---|---|---|
| **Neon city** (current) | Dark blue-purple, grid, low blocks | — |
| **Desert canyon** | Warm orange and ochre, rocky mesas, dusty haze, low sun with long shadows | Sandstorms that briefly reduce visibility |
| **Frozen sea** | White and cyan, ice floes on dark water, cold fog | Glare from the ice; enemies rising out of the water |
| **Orbital station** | Metal panels, pipes and antennas, black background with stars | Laser barriers that switch on and off |
| **Volcano** | Black rock, glowing lava rivers, embers drifting up | Lava bursts from the ground as a hazard |
| **Alien jungle** | Glowing plants and mushrooms, purple and green bioluminescence | Spore clouds that slow bullets |

### How worlds change

- **One world per level**, a world every few levels, or a world per campaign stage. It fits best with scripted levels, see section 3.
- **Transition options:**
  - Cross-fade the colors and fog while the new scenery scrolls in from the top. This one is seamless.
  - A short "warp" moment between worlds, with stretched stars, a white-out and a level banner.
  - Fly over a border: the city turns into desert along a visible edge.
- **A boss at the end of each world**, themed to it, makes worlds feel like chapters.

### Implementation sketch

1. **(S)** Move the hard-coded colors from `config.ts`, `Ground.svelte` and `Scene.svelte` into a `Theme` object, and build the current look as the first theme.
2. **(M)** Make `Ground.svelte` and the lights read the active theme. Add 1–2 new themes.
3. **(S)** Add smooth blending between two themes (lerp colors and fog over a few seconds).
4. **(M)** Give each theme its own music variation.
5. **(M+)** Add world-specific hazards and enemies.

---

## 1. Game feel ("juice")

- **Damage numbers / score popups** (S): "+250" floating up from killed enemies. Shockwave chain kills could show a "CHAIN x4" bonus.
- **Custom muzzle and trail colors per weapon** (S): useful once there are several weapons, see section 2.
- **Screen flash** (S): a one-frame white flash or bloom spike on the heavy's final blast and on bombs.

## 2. Weapons and power-ups

The usual next layer of depth for a shooter.

- **Power-up drops** (M): enemies sometimes drop pickups. Classic set:
  - Weapon level: twin shot → triple → spread → wide spread
  - Shield: absorbs one hit
  - Bomb: clears the screen of enemies and enemy bullets
  - Extra life (rare)
- **Weapon types** (M): switch between styles, for example a laser beam, homing missiles and a wide spread shot. Each changes how you play.
- **Charge shot** (S): hold fire longer for a big piercing shot.
- **Smart bomb button** (S): a limited number of bombs, a classic panic button. B is taken by the bloom toggle, so use X or Shift. It could reuse the damaging shockwave from the heavy's explosion.
- **Focus mode** (S): hold Shift to move slower and show the hitbox. A bullet-hell staple that makes dense patterns fair.
- **Drones / options** (M): small helper ships that orbit or trail the player and shoot too.

## 3. Enemies and level design

- **More enemy types** (S each):
  - Kamikaze: speeds up toward the player
  - Turret: sits on the ground and scrolls with it, aiming up
  - Shielded: only damageable from the side or the back
  - Splitter: breaks into smaller enemies when killed
  - Sniper: shows a warning laser before firing
- **Ground enemies** (M): tanks and turrets on the ground plane at `groundY`. The 2.5D view really pays off here: shots arc down, and the targets cast shadows and sit among the buildings.
- **Bosses** (L): a big multi-part enemy at the end of each level or world, with destructible parts, attack phases and a health bar. The staged death (`deathTime`) and screen shake are already in place for this. Probably the single biggest "real game" upgrade.
- **Scripted levels instead of random waves** (M): describe each level as a timeline in data, for example `{ t: 4.0, pattern: 'droneRow', x: 0 }`. That allows hand-crafted pacing, set pieces, and a boss at the end. Random spawning could stay as an "endless" mode. Pairs naturally with themed worlds.
- **Bullet patterns library** (M): rings, spirals, aimed bursts and walls with gaps. Write them as reusable functions so any enemy can use them.

## 4. Scoring and replay value

- **High score saved in the browser** (S): keep it in `localStorage` and show it on the menu and game over screens.
- **Score multiplier / combo** (S): kills without getting hit raise a multiplier, and a hit resets it. This rewards aggressive play.
- **Chain bonus** (S): extra points for enemies killed by a heavy's shockwave.
- **Grazing** (S): bonus points for bullets that pass very close to the hitbox. Fits naturally with focus mode.
- **Medals / collectibles** (S): dropped score items whose value grows as you keep collecting them without missing.
- **End-of-level summary** (S): accuracy, kills, damage taken, bonus points.
- **Online leaderboard** (L): needs a small backend. Supabase, Firebase or a tiny server would all work.

## 5. Audio

- **Volume sliders** (S): separate sliders for sound effects and music, as part of a settings menu.
- **Sounds for new features** (S each): pickups, power-ups, bombs, boss warnings, and the level intro banner.
- **Music that reacts to gameplay** (M): a filter sweep or drum fill when a heavy appears, a breakdown on low health, and a boss theme.
- **Music per world** (M): see themed worlds.

## 6. Controls and platforms

- **Gamepad support** (S): the browser Gamepad API with the left stick, the A button to fire and Start to pause. Fits behind the existing `Input` class.
- **Touch controls** (M): drag anywhere to move relative to your finger, with automatic fire. This makes the game playable on phones.
- **Rebindable keys** (S).
- **Auto-fire option** (S): shooting with Space held all the time is tiring.
- **PWA / installable** (S): with a manifest and service worker the game can be installed and played offline.

## 7. Presentation and menus

- **Title screen with an attract mode** (M): a demo plays in the background of the menu.
- **Settings menu** (M): volume, graphics quality (shadows and bloom on or off), and screen shake on or off. Several of these already exist as `settings` in `ui.svelte.ts` and as keyboard toggles.
- **Level intro banner** (S): "LEVEL 3" flies in, maybe with a stage or world name.
- **Imported 3D models** (M–L): replace the primitive shapes with `.glb` models, either your own made in Blender or free low-poly packs (Kenney, Quaternius). `@threlte/extras` has a `useGltf` helper. Keep the instanced rendering for bullets and particles either way.
- **Custom shaders** (M): an animated ground (scanlines, a hex grid, a pulse along the beat of the music), a heat-haze effect behind engines, and a dissolve effect when enemies die.

## 8. Code and tooling

Not visible to players, but these make everything above easier.

- **Unit tests for `World`** (S–M): the simulation has no rendering code in it, so it's easy to test with Vitest. For example: "a bullet hitting a drone adds 100 points", or "a heavy's shockwave kills a nearby drone".
- **Fixed timestep** (S): run the simulation at a fixed 60 or 120 Hz instead of a variable `dt`. Physics then behaves the same on every machine, and replays become possible.
- **Debug overlay** (S): extending the Tab skip. Toggle hitbox drawing, invincibility, frames per second, entity counts and a "spawn pattern X now" menu. Threlte also has `@threlte/studio` for inspecting the scene.
- **Data-driven enemies** (M): move enemy behavior from the `switch` in `world.ts` into per-kind definitions (movement function, fire pattern, stats). Adding a new enemy then means one new entry, not edits in several places.
- **Split `world.ts`** (S): it's growing. Effects (particles, rings, debris, scorches) could move into their own module.
- **Object pooling** (S): reuse bullet and particle objects instead of creating new ones. Probably only needed if you go heavily into bullet-hell patterns.
- **Deploy** (S): `npm run build` produces static files. Put the `dist/` folder on GitHub Pages, Netlify or Cloudflare Pages to share the game with friends.

## 9. Bigger directions

Larger changes that each give the game a distinct identity:

- **Roguelite runs** (L): pick 1 of 3 upgrades between levels or worlds, with a different combination every run.
- **Co-op** (M local, L online): a second ship on the same keyboard or gamepad. Online play would need networking such as WebRTC or a small server.
- **Ship selection** (M): 2–3 ships with different speeds, weapons and hitboxes.
- **Altitude layers** (L): really use the 2.5D view. The player switches between high and low altitude, where low means you can hit ground targets but buildings become obstacles.
- **Story / campaign** (L): a journey through the themed worlds with short text briefings between them, a world map and an ending.

---

## Suggested paths

**"Make it a journey"** (themed worlds as the backbone)
1. Theme data and a second world (desert or frozen sea)
2. Scripted levels
3. Level intro banners with world names
4. Smooth world transitions
5. A boss at the end of each world
6. Music per world

**"Make it a real game"**
1. Power-ups and weapon levels
2. Score popups and a high score
3. Scripted levels
4. A boss at the end of level 1
5. Settings menu

**"Make it deep"**
1. Focus mode and visible hitbox
2. Bullet patterns library
3. Grazing, multiplier and chain bonus
4. More enemy types
5. Bosses with attack phases

**"Share it"**
1. Gamepad and touch controls
2. Deploy to Netlify or GitHub Pages
3. Online leaderboard
