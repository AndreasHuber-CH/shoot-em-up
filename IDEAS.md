# Ideas

Directions for evolving the game. This list only holds what is **not** built yet; the [README](README.md) describes what is there. Delete an idea once it's in the game.

Effort: **S** = an evening or less, **M** = a few evenings, **L** = a bigger project.

Ideas marked ⚑ change how a round plays. Scores from before such a change turn gray on the leaderboard, so it pays to release several of them together.

---

## Suggested next steps

Three paths that each build up step by step. The details are in the sections below.

| Path | 1 | 2 | 3 |
|---|---|---|---|
| **Reward skill** | Score popups | End-of-level summary | Medals |
| **More variety** | Weapon types | World hazards | Destructible boss parts |
| **Easier to pick up** | Gamepad support | Auto-fire option | Installable app |

Before a big gameplay change, it pays to look at the points marked ⚑ in "Code and tooling": they turn scores gray too, so they are best released together.

---

## 1. Worlds

- **A hazard per world** (M+ for all) ⚑: the worlds differ in looks, enemies and bosses, but not yet in their surroundings. They must not hide the enemies, which took some work to make visible in every world.

  | World | Possible hazard |
  |---|---|
  | Neon City | Still open; maybe flying traffic that crosses the field |
  | Desert Canyon | Sandstorms that briefly reduce visibility |
  | Frozen Sea | Glare from the ice; enemies rising out of the water |
  | Orbital Station | Laser barriers that switch on and off |
  | Volcano | Lava bursts from the ground |
  | Alien Jungle | Spore clouds that slow bullets |

- **Atmosphere per world** (S each): a starfield behind the Orbital Station, embers drifting up in the Volcano, snow over the Frozen Sea.
- **Warp between worlds** (S): stretched stars and a white-out, instead of the cross-fade.
- **Clearer enemies in Desert Canyon** (S): the heavy and the raider are dark purple and dark green there, which makes it the world where enemies stand out least at the top of the screen. Lighter colors in its `look.ts` would help.
- **Tuning by play-testing** (S): go through colors, bloom and music level of each world, the difficulty of each boss, and the four difficulties (`src/game/modes.ts`).

## 2. Weapons and power-ups

- **Weapon types** (M) ⚑: for example a laser beam, homing missiles and a wide spread, each with its own play style, color and muzzle flash. So far there is one weapon with four levels.
- **Bomb button** (S) ⚑: collect bombs and set them off when needed. Today a bomb explodes as soon as it's picked up. B and F are taken by bloom and full screen, so use X or Shift, plus a button for touch.
- **Focus mode** (S) ⚑: hold a key to move slower and show the hitbox, which makes dense patterns easier to read.
- **Charge shot** (S) ⚑: hold fire for a big piercing shot. Needs a different trigger on touch, where the ship fires on its own.
- **Drones** (M) ⚑: small helper ships that follow the player and shoot too.

## 3. Enemies and bosses

- **Ground enemies** (M) ⚑: turrets and tanks that scroll with the ground, among the buildings. This would make the most of the 2.5D view.
- **Destructible boss parts** (M) ⚑: shoot off a cannon to weaken an attack. Bosses have a single health bar and hitbox so far. End bosses already fall apart when they're destroyed (`src/game/breakup.ts`), so the part that flies off is there.
- **Early warning** (S): a faint glow at the top edge where a heavy or a sniper is about to fly in.
- **Shielded enemy** (S) ⚑: a shield blocks shots from the front, so it takes side shots or a shockwave.
- **More bosses** (S each) ⚑: a new one is mostly data in the `level.ts` and `look.ts` of its world. Brutal could bring different ones.
- **Endless mode** (S) ⚑: random waves that go on until the last life, with a leaderboard of its own. The normal game ends after the sixth world.

## 4. Scoring

- **Chain bonus** (S) ⚑: extra points for enemies caught in a heavy's shockwave.
- **Grazing** (S) ⚑: points for bullets that only just miss. Goes well with focus mode, and could slow down the decay of the multiplier.
- **Medals** (S) ⚑: dropped items that are worth more the longer you don't miss one.
- **Score popups** (S): "+250" floating up from a destroyed enemy, "CHAIN x4" for a chain.
- **End-of-level summary** (S): accuracy, kills, damage taken. There's a short quiet moment after the end boss where it would fit.
- **Statistics per player** (S): rounds played, bosses beaten, difficulties completed.
- **Online leaderboard**: the current one only covers one device. GitHub Pages can't store scores, so it needs a small backend. Two stages:
  - **For friends** (M): a function, a small database and a group code to join. Simple checks (highest possible score, minimum duration, known rules id) stop casual cheating, but not someone who reads the code. The free plan of Cloudflare Workers is enough.
  - **Public** (L) ⚑: the server hands out the random seed, plays the round again from the recorded inputs and works out the score itself. To notice a game that was slowed down, it also has to compare the simulated time with its own clock, so the inputs are sent during the round, for example at every pause. Needs the fixed timestep and replays (see "Code and tooling"). A replay takes up to a second, too long for Cloudflare's free plan (10 ms per request, as of January 2027).
  - Bots can't be prevented. Replays that everyone can watch and deleting entries by hand help a little, a board among friends helps most.
  - Still open: rounds played offline, and names that others can see (privacy, offensive names).

## 5. Sound and music

- **Music that reacts** (M): a theme of its own for bosses, a drum fill when a heavy appears, a thinner mix on the last life. So far bosses bring in all layers and a faster beat.
- **A sound per boss attack** (S each): all attacks share two shot sounds, so walls, spirals and rain can't be told apart by ear.

## 6. Controls and platforms

- **Gamepad support** (S): left stick to move, A to fire, Start to pause. Fits into the `Input` class; the menus need it too.
- **Auto-fire option** (S): holding Space all the time is tiring. Touch and the mouse already fire on their own, so this is only missing for the keyboard.
- **Rebindable keys** (S–M).
- **Installable app** (S): a web app manifest, icons and a service worker, so the game can be installed and played offline. An installed game also runs without the browser's bars, even on an iPhone, where web pages usually can't go full screen.
- **Vibration on phones** (S): a short buzz on a hit or a bomb. iPhones don't support it in the browser.

## 7. Presentation

- **More settings** (S): switch off screen shake, and choose a lower graphics quality (shadows, resolution) for weak devices and longer battery life. Volumes, music, sound, bloom, full screen and language are already there.
- **Screen flash** (S): a brief flash when a bomb or a boss goes off. Should be possible to switch off, like the screen shake.
- **Attract mode** (M): a demo round plays behind the start screen.
- **Custom shaders** (M): a ground that pulses with the music, heat haze behind the engines, enemies that dissolve.
- **Imported 3D models** (M–L): `.glb` models instead of the built-in shapes, from Blender or free packs such as Kenney and Quaternius.

## 8. Code and tooling

Not visible to players, but it makes the rest easier.

- **Rules id without comments** (S) ⚑: the id that decides whether scores turn gray is made from the text of the gameplay files, so even a better comment in them changes it. Leaving out comments and formatting (in `vite.config.ts`) would fix that. Moving or renaming code would still change it.
- **Shared helpers** (S) ⚑: `rand` exists five times and `clamp` in several versions. A small `math.ts` would do, and it must count for the rules id as well.
- **Split `Hud.svelte`** (S–M): with almost 1000 lines it's the largest file. The start screen, the pause screen, the results and the display during a round could each be a component, with shared styles for buttons, titles and colors.
- **Browser tests** (M): the tests cover the simulation, but not the menus, touch and full screen. Playwright could tap through them in the deploy workflow.
- **Debug overlay** (S): hitboxes, invincibility, frame rate, number of objects, and starting any wave or boss. So far there are Tab and T in development, which skip ahead and destroy the end boss, and `?debug` for sound.
- **Fixed timestep** (S) ⚑: simulate at a steady rate instead of once per frame. The game then plays the same on every screen, and replays become possible. Those also need:
  - a random generator with a seed for the simulation, separate from the randomness of the effects
  - our own `sin`, `cos` and the like, because browsers may differ in the last digits
  - the slow-motion scenes (`finale.ts`, `setback.ts`) as part of the replay
- **Object pooling** (S): reuse bullets and particles. Only worth it if measurements show stutter.

## 9. Bigger directions

Each of these would give the game an identity of its own. All of them are ⚑.

- **Roguelite runs** (L): pick one of three upgrades after each level, for a different combination every time.
- **Ship selection** (M): two or three ships with different speed, weapon and hitbox. Could be tied to the player profiles.
- **Co-op** (M on one device, L online): a second ship, by gamepad or on the same keyboard.
- **Altitude layers** (L): switch between high and low flight. Low, you can hit ground targets, but buildings become obstacles.
- **Campaign** (L): a world map, short briefings between the worlds, and a story that ends after the last boss.
