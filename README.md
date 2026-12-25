# Shoot 'em Up

A vertical-scrolling shoot 'em up in the browser, in a 2.5D top-down view. Everything is generated in code: low-poly ships and scenery, glow and explosion effects, synthesized sound effects and synthwave music.

**▶ [Play it here](https://andreashuber-ch.github.io/shoot-em-up/)**: works on desktop and on smartphones.

## Features

- Six themed worlds, one per level: Neon City, Desert Canyon, Frozen Sea, Orbital Station, Volcano and Alien Jungle. Sky, light, scenery, enemy colors and music cross-fade from one world to the next.
- Three enemy types; heavy enemies die in a big explosion that also damages enemies nearby.
- Power-ups dropped by enemies: weapon upgrades (twin shot up to a wide spread), a shield that absorbs one hit, a bomb that clears the screen, and extra lives. Losing a life costs one weapon level, but clears the screen.
- Bloom glow, muzzle flashes, bullet and engine trails, screen shake, debris and scorch marks.
- Synthesized sound effects and a generated synthwave soundtrack that changes with each world.
- Several players can share a device, each with a name and an avatar, and compete on a top-10 leaderboard, where everyone keeps at least their best score. It is stored in the browser only. Scores from before a change to the gameplay are grayed out and rank below newer ones.
- Leaving the page pauses the round and saves it in the browser, so it can go on later, even after a reload.
- English, French and German.
- A settings menu with volume controls; settings are remembered in the browser.

## Controls

| Action | Keyboard | Touch |
|---|---|---|
| Move | WASD or arrow keys | Drag anywhere on the screen |
| Shoot | Space | Automatic while touching |
| Choose the player (start screen) | Left / right arrow | Tap an avatar |
| Pause | P or Esc | ❚❚ button |
| Settings | Enter (while paused) | Settings button (while paused) |
| End the round (the score counts) | Q (while paused) | End round button (while paused) |
| Bloom on/off | B | Settings menu |
| Sound on/off | M | Settings menu |
| Music on/off | N | Settings menu |
| Language | L | Settings menu |

## Run it locally

Requires [Node.js](https://nodejs.org/) 20.19 or newer.

```sh
npm install
npm run dev
```

Then open the address it prints. In development mode, Tab skips to the next level and drops a weapon upgrade.

To try it on a phone on the same Wi-Fi, run `npm run dev -- --host` and open the "Network" address on the phone.

Other scripts:

- `npm run check`: type check
- `npm run build`: production build into `dist/`

Every push to `main` is built and published to GitHub Pages by [a GitHub Actions workflow](.github/workflows/deploy.yml).

## Built with

[TypeScript](https://www.typescriptlang.org/), [Svelte 5](https://svelte.dev/), [Threlte](https://threlte.xyz/) and [three.js](https://threejs.org/), with [Vite](https://vite.dev/). Sound and music use the Web Audio API.

## Project layout

```
src/
  game/    simulation in plain TypeScript: world, input, config, themes, translations
  scene/   Threlte rendering: ships, enemies, effects, ground, lighting, bloom
  audio/   synthesized sound effects and music sequencer
  ui/      HUD and settings menu (HTML overlay)
```

Ideas for where the game could go next are collected in [IDEAS.md](IDEAS.md).

## License

[MIT](LICENSE) © 2026 Andreas Huber
