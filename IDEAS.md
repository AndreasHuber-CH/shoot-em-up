# Ideas

A menu of directions for evolving the game. Each item has a rough effort tag:

- **S**: an evening or less
- **M**: a few evenings
- **L**: a bigger project

Pick what sounds fun. Under "Suggested paths" at the bottom are a few orders that build on each other.

---

## 1. Game feel ("juice")

Cheap changes that make the game feel much better. Usually the best return for the effort.

- **Bloom post-processing** (S): makes the neon materials actually glow. Use `postprocessing` or three's `EffectComposer` with an `UnrealBloomPass`.
- **Screen shake** (S): a short camera shake on player hits, heavy kills and boss attacks. Add a `shake` value to `World` and offset the camera with it in a render task.
- **Hit stop** (S): pause the simulation for 30–60 ms when something big dies. Scale `dt` in the world task.
- **Muzzle flashes and bullet trails** (S): small flashes at the guns, and fading trails behind enemy bullets so they're easier to read.
- **Better explosions** (M): an expanding shockwave ring, debris that falls onto the ground, and short-lived scorch marks on the ground.
- **Damage numbers / score popups** (S): "+250" floating up from killed enemies.
- **Engine trail** (S): particles behind the player ship that stretch with speed.
- **Ship tilt on forward/back movement** (S): the player only banks sideways right now. Pitching too would make it feel more 3D.
- **Camera follow** (S): the camera drifts slightly toward the player's X position for subtle parallax.

## 2. Weapons and power-ups

The usual next layer of depth for a shooter.

- **Power-up drops** (M): enemies sometimes drop pickups. Classic set:
  - Weapon level: twin shot → triple → spread → wide spread
  - Shield: absorbs one hit
  - Bomb: clears the screen of enemies and enemy bullets
  - Extra life (rare)
- **Weapon types** (M): switch between styles, for example a laser beam, homing missiles and a wide spread shot. Each changes how you play.
- **Charge shot** (S): hold fire longer for a big piercing shot.
- **Smart bomb button** (S): limited bombs on B or Shift, a classic panic button.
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
- **Bosses** (L): a big multi-part enemy at the end of each level, with destructible parts, attack phases and a health bar. Probably the single biggest "real game" upgrade.
- **Scripted levels instead of random waves** (M): describe each level as a timeline in data, for example `{ t: 4.0, pattern: 'droneRow', x: 0 }`. That allows hand-crafted pacing, set pieces, and a boss at the end. Random spawning could stay as an "endless" mode.
- **Bullet patterns library** (M): rings, spirals, aimed bursts and walls with gaps. Write them as reusable functions so any enemy can use them.
- **Changing environments** (M): each level gets its own ground theme (city, desert, ocean, space station), fog color and palette.

## 4. Scoring and replay value

- **High score saved in the browser** (S): keep it in `localStorage` and show it on the menu and game over screens.
- **Score multiplier / combo** (S): kills without getting hit raise a multiplier, and a hit resets it. This rewards aggressive play.
- **Grazing** (S): bonus points for bullets that pass very close to the hitbox. Fits naturally with focus mode.
- **Medals / collectibles** (S): dropped score items whose value grows as you keep collecting them without missing.
- **End-of-level summary** (S): accuracy, kills, damage taken, bonus points.
- **Online leaderboard** (L): needs a small backend. Supabase, Firebase or a tiny server would all work.

## 5. Audio

Right now the game is completely silent. Sound adds a lot.

- **Sound effects** (S–M): shooting, hits, explosions, pickups and the player getting hit. Either:
  - Generate them in the browser with [jsfxr](https://sfxr.me/)-style synthesis, so there are no asset files at all
  - Or use free packs (Kenney.nl has CC0 sounds)
- **Music** (M): a looping background track that gets more intense with the level. Use the Web Audio API or `howler.js`. Browsers only allow audio after a user gesture, so start it on the first Space press.
- **Positional audio** (S): explosions pan left or right with their X position.

## 6. Controls and platforms

- **Gamepad support** (S): the browser Gamepad API with the left stick, the A button to fire and Start to pause. Fits behind the existing `Input` class.
- **Touch controls** (M): drag anywhere to move relative to your finger, with automatic fire. This makes the game playable on phones.
- **Rebindable keys** (S).
- **Auto-fire option** (S): shooting with Space held all the time is tiring.
- **PWA / installable** (S): with a manifest and service worker the game can be installed and played offline.

## 7. Presentation and menus

- **Title screen with an attract mode** (M): a demo plays in the background of the menu.
- **Settings menu** (M): volume, graphics quality (shadows and bloom on or off), screen shake on or off.
- **Level intro banner** (S): "LEVEL 3" flies in, maybe with a stage name.
- **Smooth level transitions** (S): the ground theme cross-fades between levels.
- **Imported 3D models** (M–L): replace the primitive shapes with `.glb` models, either your own made in Blender or free low-poly packs (Kenney, Quaternius). `@threlte/extras` has a `useGltf` helper. Keep the instanced rendering for bullets and particles either way.
- **Custom shaders** (M): an animated ground (scanlines, a hex grid, a pulse along the beat), a heat-haze effect behind engines, and a dissolve effect when enemies die.

## 8. Code and tooling

Not visible to players, but these make everything above easier.

- **Git repository** (S): `git init` now, so you can experiment freely and roll back.
- **Unit tests for `World`** (S–M): the simulation has no rendering code in it, so it's easy to test with Vitest. For example: "a bullet hitting a drone adds 100 points".
- **Fixed timestep** (S): run the simulation at a fixed 60 or 120 Hz instead of a variable `dt`. Physics then behaves the same on every machine, and replays become possible.
- **Debug overlay** (S): extending the Tab skip. Toggle hitbox drawing, invincibility, frames per second, entity counts and a "spawn pattern X now" menu. Threlte also has `@threlte/studio` for inspecting the scene.
- **Data-driven enemies** (M): move enemy behavior from the `switch` in `world.ts` into per-kind definitions (movement function, fire pattern, stats). Adding a new enemy then means one new entry, not edits in several places.
- **Object pooling** (S): reuse bullet and particle objects instead of creating new ones. Probably only needed if you go heavily into bullet-hell patterns.
- **Deploy** (S): `npm run build` produces static files. Put the `dist/` folder on GitHub Pages, Netlify or Cloudflare Pages to share the game with friends.

## 9. Bigger directions

Larger changes that each give the game a distinct identity:

- **Roguelite runs** (L): pick 1 of 3 upgrades between levels, with a different combination every run.
- **Co-op** (M local, L online): a second ship on the same keyboard or gamepad. Online play would need networking such as WebRTC or a small server.
- **Ship selection** (M): 2–3 ships with different speeds, weapons and hitboxes.
- **Altitude layers** (L): really use the 2.5D view. The player switches between high and low altitude, where low means you can hit ground targets but buildings become obstacles.
- **Story / campaign** (L): a handful of hand-made levels with short text briefings between them, a world map and an ending.

---

## Suggested paths

**"Make it feel great"** (the quickest way to make the game more fun to play)
1. Bloom
2. Screen shake and hit stop
3. Sound effects
4. Score popups
5. High score saved in the browser

**"Make it a real game"**
1. Git repository
2. Power-ups and weapon levels
3. Scripted levels
4. A boss at the end of level 1
5. Music
6. Level intro banners

**"Make it deep"**
1. Focus mode and visible hitbox
2. Bullet patterns library
3. Grazing and a multiplier
4. More enemy types
5. Bosses with attack phases

**"Share it"**
1. Git repository
2. Gamepad and touch controls
3. Deploy to Netlify or GitHub Pages
4. Online leaderboard
