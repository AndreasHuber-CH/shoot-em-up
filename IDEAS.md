# Ideas

A menu of directions for evolving the game. Each item has a rough effort tag:

- **S**: an evening or less
- **M**: a few evenings
- **L**: a bigger project

Pick what sounds fun. Under "Suggested paths" at the bottom are a few orders that build on each other.

---

## Next up: world hazards

The six themed worlds are in (`src/game/worlds/`): each has its own look, scenery, music, level script, special enemy and two bosses. What's still open:

- **(M+) A hazard or twist per world:**

| World | Possible twist |
|---|---|
| **Neon City** | — |
| **Desert Canyon** | Sandstorms that briefly reduce visibility |
| **Frozen Sea** | Glare from the ice; enemies rising out of the water |
| **Orbital Station** | Laser barriers that switch on and off; a starfield in the background |
| **Volcano** | Lava bursts from the ground; embers drifting up |
| **Alien Jungle** | Spore clouds that slow bullets |

- **(S) A short "warp" moment** between worlds (stretched stars, white-out) as an alternative to the cross-fade.
- **(S) Tuning:** colors, bloom and music levels per world were set without play-testing.

---

## 1. Game feel ("juice")

- **Damage numbers / score popups** (S): "+250" floating up from killed enemies. Shockwave chain kills could show a "CHAIN x4" bonus.
- **Custom muzzle and trail colors per weapon** (S): useful once there are several weapons, see section 2.
- **Screen flash** (S): a one-frame white flash or bloom spike on the heavy's final blast and on bombs.

## 2. Weapons and power-ups

The usual next layer of depth for a shooter.

The basic power-up drops are in (weapon levels, shield, bomb, extra life; numbers in `src/game/config.ts`). What's still open:

- **Weapon types** (M): switch between styles, for example a laser beam, homing missiles and a wide spread shot. Each changes how you play.
- **Charge shot** (S): hold fire longer for a big piercing shot.
- **Smart bomb button** (S): a limited number of bombs, a classic panic button. B is taken by the bloom toggle, so use X or Shift. It could reuse the damaging shockwave from the heavy's explosion.
- **Focus mode** (S): hold Shift to move slower and show the hitbox. A bullet-hell staple that makes dense patterns fair.
- **Drones / options** (M): small helper ships that orbit or trail the player and shoot too.

## 3. Enemies and level design

- **More enemy types** (S each):
  - Turret: sits on the ground and scrolls with it, aiming up
  - Shielded: only damageable from the side or the back
- **Ground enemies** (M): tanks and turrets on the ground plane at `groundY`. The 2.5D view really pays off here: shots arc down, and the targets cast shadows and sit among the buildings.
- **Destructible boss parts** (M): shoot off a boss's cannons to weaken its attacks. The bosses are in (`src/game/bosses.ts`), but have one health bar and one hitbox.
- **More bosses** (S each): a new one is only data, in the `level.ts` and `look.ts` of its world. Later loops could get their own.
- **Endless mode** (S): random waves without bosses. Levels follow a script now (`src/game/director.ts`).

## 4. Scoring and replay value

- **Score multiplier / combo** (S): kills without getting hit raise a multiplier, and a hit resets it. This rewards aggressive play.
- **Chain bonus** (S): extra points for enemies killed by a heavy's shockwave.
- **Grazing** (S): bonus points for bullets that pass very close to the hitbox. Fits naturally with focus mode.
- **Medals / collectibles** (S): dropped score items whose value grows as you keep collecting them without missing.
- **End-of-level summary** (S): accuracy, kills, damage taken, bonus points.
- **Online leaderboard** (L): the current one only covers a single device. Needs a small backend. Supabase, Firebase or a tiny server would all work.

## 5. Audio

- **Volume sliders** (S): separate sliders for sound effects and music, as part of a settings menu.
- **Sounds for new features** (S each): the level intro banner, and one for each kind of boss attack.
- **Music that reacts to gameplay** (M): a filter sweep or drum fill when a heavy appears, a breakdown on low health, and a theme of its own for bosses (so far they get all layers and a faster beat).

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
1. A hazard per world
2. A warp moment between worlds
3. Destructible boss parts

**"Make it a real game"**
1. Score popups
2. End-of-level summary
3. Weapon types

**"Make it deep"**
1. Focus mode and visible hitbox
2. Grazing, multiplier and chain bonus
3. More enemy types

**"Share it"**
1. Gamepad and touch controls
2. Deploy to Netlify or GitHub Pages
3. Online leaderboard
