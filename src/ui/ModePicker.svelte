<!-- One button per difficulty. Used to choose one for the round, and to switch between leaderboards. -->
<script lang="ts">
  import { MODE_LIST, type Mode } from '../game/config';
  import { t } from '../game/i18n.svelte';
  import { MODE_COLORS } from './modes';
  import { press } from './press';

  interface Props {
    selected: Mode;
    onselect: (mode: Mode) => void;
    small?: boolean;
  }
  const { selected, onselect, small = false }: Props = $props();

  const T = $derived(t());
</script>

<div class={{ modes: true, small }} role="group" aria-label={T.difficulty}>
  {#each MODE_LIST as m (m)}
    <button
      class={{ selected: m === selected }}
      style:--color={MODE_COLORS[m]}
      aria-pressed={m === selected}
      onpointerdown={press(() => onselect(m))}>{T.modes[m]}</button
    >
  {/each}
</div>

<style>
  .modes {
    display: flex;
    justify-content: center;
    gap: 6px;
    max-width: 96%;
    margin: 6px 0;
  }

  button {
    pointer-events: auto;
    padding: 7px 10px;
    font: inherit;
    font-size: 13px;
    font-weight: bold;
    letter-spacing: 0.04em;
    color: var(--color);
    text-shadow: none;
    background: rgba(5, 4, 12, 0.5);
    border: 1px solid currentColor;
    border-radius: 6px;
    opacity: 0.6;
    cursor: pointer;
    touch-action: none;
  }

  .small button {
    padding: 5px 8px;
    font-size: 11px;
  }

  button.selected {
    opacity: 1;
    color: #05040c;
    background: var(--color);
    border-color: var(--color);
  }
</style>
