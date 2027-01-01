<!-- The pause screen, with the settings and the question whether to really end the round. -->
<script lang="ts">
  import { t } from '../game/i18n.svelte';
  import type { Input } from '../game/input';
  import { ui } from '../game/ui.svelte';
  import { applyUpdate, keepsRound, update } from '../game/update.svelte';
  import type { World } from '../game/world';
  import { MODE_COLORS } from './modes';
  import { play } from './play';
  import { noFocus } from './press';
  import Settings from './Settings.svelte';

  interface Props {
    world: World;
    input: Input;
  }
  const { world, input }: Props = $props();

  const T = $derived(t());

  /** The update would end the paused round. */
  const losesRound = $derived(!keepsRound(ui.mode));

  let confirmEnd = $state(false);

  function onKeyDown(e: KeyboardEvent) {
    if (ui.settingsOpen) return;
    const key = e.key.toLowerCase();
    if (key === 'q') confirmEnd = true;
    else if (key === 'u' && !e.repeat && !confirmEnd && update.available) applyUpdate();
    else if (confirmEnd && e.code === 'Enter') {
      input.consume(e.code); // so it doesn't also open the settings
      world.endRound();
    }
  }
</script>

<svelte:window onkeydown={onKeyDown} />

{#if ui.settingsOpen}
  <Settings {input} onclose={() => (world.settingsOpen = false)} />
{:else if confirmEnd}
  <div class="screen">
    <h2 class="headline question">{T.confirmEnd}</h2>
    <p>{T.scoreCounts}</p>
    <button class="btn danger-btn" onpointerdown={noFocus} onclick={() => world.endRound()}>
      {T.endRound}{ui.touch ? '' : ' (ENTER)'}
    </button>
    <button class="btn" onpointerdown={noFocus} onclick={() => play(world, input, 'KeyP')}>
      {T.keepPlaying}{ui.touch ? '' : ' (ESC)'}
    </button>
  </div>
{:else}
  <div class="screen">
    <h2 class="headline">{T.paused}</h2>
    <p class="mode" style:color={MODE_COLORS[ui.mode]}>{T.modes[ui.mode]}</p>
    <button class="btn" onpointerdown={noFocus} onclick={() => play(world, input, 'KeyP')}>{T.resume}{ui.touch ? '' : ' (P)'}</button>
    <button class="btn" onpointerdown={noFocus} onclick={() => input.press('Enter')}>
      {T.openSettingsBtn}{ui.touch ? '' : ' (ENTER)'}
    </button>
    <button class="btn danger-btn" onpointerdown={noFocus} onclick={() => (confirmEnd = true)}>
      {T.endRound}{ui.touch ? '' : ' (Q)'}
    </button>
    <div class="offer">
      {#if update.available}
        <button class={['btn', 'update', { 'danger-btn': losesRound }]} onpointerdown={noFocus} onclick={applyUpdate}>
          🔄 {T.updateAvailable}{ui.touch ? '' : ' (U)'}
        </button>
        <p class={{ loses: losesRound }}>{losesRound ? `⚠ ${T.updateLosesRound}` : T.updateKeepsRound}</p>
      {/if}
    </div>
  </div>
{/if}

<style>
  .question {
    font-size: clamp(24px, 6vmin, 44px);
  }

  .mode {
    font-weight: bold;
  }

  /* Always as high as with an update, so the buttons don't move away under a finger when one is found. */
  .offer {
    min-height: 100px;
    text-align: center;
  }

  .offer p {
    margin: 6px 0;
    font-size: 13px;
  }

  .loses {
    color: #ff8093;
  }
</style>
