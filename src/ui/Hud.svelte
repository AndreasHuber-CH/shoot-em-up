<!-- Everything that's drawn over the game: the display during a round and the screen for each state. -->
<script lang="ts">
  import type { Input } from '../game/input';
  import { currentPlayer } from '../game/players.svelte';
  import { ui } from '../game/ui.svelte';
  import type { World } from '../game/world';
  import Messages from './Messages.svelte';
  import PauseScreen from './PauseScreen.svelte';
  import Results from './Results.svelte';
  import './screens.css';
  import StartScreen from './StartScreen.svelte';
  import StatusBar from './StatusBar.svelte';

  interface Props {
    world: World;
    input: Input;
  }
  const { world, input }: Props = $props();

  $effect(() => {
    world.nextMode = currentPlayer().mode;
  });
</script>

<div class={{ hud: true, still: !ui.active }}>
  {#if ui.state === 'playing' || ui.state === 'paused' || ui.ending}
    <StatusBar {input} />
  {/if}
  <Messages />

  {#if ui.state === 'menu'}
    <StartScreen {world} {input} />
  {:else if ui.state === 'paused'}
    <PauseScreen {world} {input} />
  {:else if ui.state === 'gameover' && !ui.ending}
    <Results {input} />
  {/if}
</div>

<style>
  .hud {
    position: absolute;
    inset: 0;
    pointer-events: none;
    text-shadow: 0 0 8px rgba(53, 232, 255, 0.8);
    letter-spacing: 0.08em;
  }

  .still :global(*) {
    animation-play-state: paused !important;
  }
</style>
