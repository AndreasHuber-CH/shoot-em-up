# Shoot 'em Up

A vertical-scrolling shoot 'em up in the browser, in a 2.5D top-down view. Everything is generated in code: low-poly ships and scenery, glow and explosion effects, synthesized sound effects and synthwave music.

**▶ [Play it here](https://andreashuber-ch.github.io/shoot-em-up/)**: works on desktop and on smartphones.

## Features

- Four difficulties, from Easy to Brutal. The game is won after the last of the six worlds, with a bonus for every life left.
- ×2 items double the points for everything you destroy, up to ×16. The multiplier then sinks back towards ×1, so catch the next one in time.
- Six themed worlds, one per level: Neon City, Desert Canyon, Frozen Sea, Orbital Station, Volcano and Alien Jungle. Sky, light, scenery, enemy colors and music cross-fade from one world to the next.
- Each level follows a script: waves, a mid-boss, harder waves and an end boss that must be defeated. The waves are picked at random from a list of their world, so no two rounds are the same.
- Twelve bosses, two per world, with a health bar and attacks that change as they lose health: fans, rings, spirals, walls with a gap, rain and more. The boss at the end of a world falls apart when it's destroyed. On Hard and Brutal, wingmen stay at their side and are replaced when destroyed.
- Three enemy types that appear everywhere, plus one special enemy per world, such as a sniper that shows where it will shoot, or a pod that splits when hit. On Brutal, the special enemies of all worlds mix.
- Power-ups dropped by enemies: weapon upgrades (twin shot up to a wide spread), a shield that absorbs one hit, a bomb that clears the screen, and extra lives. Losing a life costs one weapon level, but clears the screen and gives you a short break until the next ship arrives.
- Bloom glow, muzzle flashes, bullet and engine trails, screen shake, debris and scorch marks.
- Synthesized sound effects and a generated synthwave soundtrack that changes with each world.
- Several players can share a device, each with a name and an avatar, and compete on a top-10 leaderboard per difficulty, where everyone keeps at least their best score. It is stored in the browser only. Scores from before a change to the gameplay are grayed out and rank below newer ones.
- Leaving the page pauses the round and saves it in the browser, so it can go on later, even after a reload. Animations, music and sound stop while the window is in the background, to save battery.
- The start screen and the settings show when the running version was built. The start screen and the pause screen offer an update once a newer one is published. On the pause screen, the offer is green if the round can go on afterwards, and red if it would be lost because the rules changed.
- English, French and German.
- A settings menu with the volume of effects and music, and the sensitivity of steering by touch, trackpad or mouse; settings are remembered in the browser.

## Controls

| Action | Keyboard | Mouse or trackpad | Touch |
|---|---|---|---|
| Move | WASD or arrow keys | Just move it | Drag anywhere on the screen |
| Shoot | Hold Space | Automatic once you move, until you press and release Space | Automatic while touching |
| Choose the player (start screen) | Left / right arrow | Click an avatar | Tap an avatar |
| Choose the difficulty (start screen) | Up / down arrow | Click one | Tap one |
| Pause | P or Esc | Esc | ❚❚ button |
| Settings | Esc (start screen) or Enter (while paused) | Settings button (start screen or while paused) | Settings button (start screen or while paused) |
| End the round (the score counts) | Q (while paused) | End round button (while paused) | End round button (while paused) |
| Bloom on/off | B | Settings menu | Settings menu |
| Effects on/off | M | Settings menu | Settings menu |
| Music on/off | N | Settings menu | Settings menu |
| Sensitivity, 25% to 250% | Settings menu | Settings menu | Settings menu |
| Full screen while playing on/off (only offered where it makes the game at least 10% bigger, so not on an upright phone) | F | Settings menu | Settings menu |
| Language | L | Settings menu | Settings menu |

## Run it locally

Requires [Node.js](https://nodejs.org/) 22.12 or newer.

```sh
npm install
npm run dev
```

Then open the address it prints. In development mode, Tab skips to the end boss, and a second Tab destroys it and drops a weapon upgrade. The next level follows as usual, or at once with a third Tab. T skips to the next part of the level, for example to the boss, and also destroys the end boss.

To try it on a phone on the same Wi-Fi, run `npm run dev -- --host` and open the "Network" address on the phone.

Other scripts:

- `npm run check`: type check
- `npm test`: tests of the game rules, saved data and levels, and whole rounds played by a simple bot
- `npm run build`: production build into `dist/`

To try the update offer, which only works in a build:

1. Run `npm run build`, then `npm run preview`, and open the address it prints. Start a round and pause it.
2. Run `npm run build` in a second terminal, then switch to another tab and back (at least 10 seconds after pausing). The offer is green.
3. For a red one, change a number in `src/game/config.ts` before building, for example `fallSpeed`. Undo it afterwards.

Every push to `main` is tested, built and published to GitHub Pages by [a GitHub Actions workflow](.github/workflows/deploy.yml). Pull requests are only tested and built.

## Built with

[TypeScript](https://www.typescriptlang.org/), [Svelte 5](https://svelte.dev/), [Threlte](https://threlte.xyz/) and [three.js](https://threejs.org/), with [Vite](https://vite.dev/). Sound and music use the Web Audio API.

## Project layout

```
src/
  game/    simulation in plain TypeScript: world, input, config, translations
    worlds/      one folder per world: level.ts (script, waves, bosses) and look.ts (colors, scenery, music)
    director.ts  plays the script of a level
    waves.ts     formations of enemies
    enemies.ts   every kind of enemy: numbers, movement, attack
    bosses.ts    runs a boss from its definition in level.ts
    patterns.ts  bullet patterns for enemies and bosses
    finale.ts    the ending of a round, before its results
    breakup.ts   how the last boss falls apart
  scene/   Threlte rendering: ships, enemies, bosses, effects, ground, lighting, bloom
  audio/   synthesized sound effects and music sequencer
  ui/      HUD and settings menu (HTML overlay)
tests/     tests of the simulation and the saved data, without a browser
```

To add a world, copy a folder in `worlds/`, change its two files and list it in `worlds/index.ts`.

Ideas for where the game could go next are collected in [IDEAS.md](IDEAS.md).

## License

[MIT](LICENSE) © 2026 Andreas Huber
