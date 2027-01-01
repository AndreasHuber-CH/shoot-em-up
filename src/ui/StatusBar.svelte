<!-- Top of the screen during a round: score, weapon, multiplier, level, lives and the health of a boss. -->
<script lang="ts">
  import { MULTIPLIER, POWERUP_COLORS, WEAPON_LEVELS } from '../game/config';
  import { cssColor } from '../game/color';
  import { t } from '../game/i18n.svelte';
  import type { Input } from '../game/input';
  import { ui } from '../game/ui.svelte';
  import { bossName, scoreText } from './format';
  import { MODE_COLORS } from './modes';
  import { press } from './press';

  interface Props {
    input: Input;
  }
  const { input }: Props = $props();

  const T = $derived(t());
</script>

<div class="top">
  <div>
    <div class="label">{T.score}</div>
    <div class="value">{scoreText(ui.score)}</div>
    <div class="weapon" role="img" aria-label={`${T.weapon} ${ui.weapon + 1}`}>
      {#each WEAPON_LEVELS as _, i (i)}
        <span class={{ on: i <= ui.weapon }}></span>
      {/each}
    </div>
    {#if ui.multiplier > 1}
      <div class="bonus" role="img" aria-label={`${T.multiplier} ×${ui.multiplier}`} style:color={cssColor(POWERUP_COLORS.double)}>
        <!-- Re-created on every ×2, which restarts its animation. -->
        {#key ui.doubles}
          <span class="multiplier">×{ui.multiplier.toFixed(1)}</span>
        {/key}
        <!-- Every ×2 adds the same length. -->
        <span class="bonus-bar">
          <span class="bonus-fill" style:transform={`scaleX(${Math.log2(ui.multiplier) / Math.log2(MULTIPLIER.max)})`}></span>
        </span>
      </div>
    {/if}
  </div>
  <div class="center">
    <div class="label"><span style:color={MODE_COLORS[ui.mode]}>{T.modes[ui.mode]}</span> · {T.level}</div>
    <div class="value">{ui.level}</div>
  </div>
  <div class="right">
    <div class="label">{T.lives}</div>
    <div class="value lives">{'▲'.repeat(Math.max(0, ui.lives))}</div>
  </div>
</div>
{#if ui.touch && ui.state === 'playing'}
  <button class="pause-btn" aria-label={T.pause} onpointerdown={press(() => input.press('KeyP'))}>❚❚</button>
{/if}

{#if ui.boss}
  <div class="boss">
    <div class="boss-name">{bossName(ui.boss)}</div>
    <div class="boss-bar"><div class="boss-health" style:transform={`scaleX(${ui.bossHealth})`}></div></div>
  </div>
{/if}

<style>
  .top {
    display: flex;
    justify-content: space-between;
    padding: 14px 18px;
  }

  .center {
    text-align: center;
  }

  .right {
    text-align: right;
  }

  .label {
    font-size: 11px;
    opacity: 0.7;
  }

  .value {
    font-size: 22px;
    font-weight: bold;
    font-variant-numeric: tabular-nums;
  }

  .lives {
    color: #35e8ff;
  }

  .weapon {
    display: flex;
    gap: 4px;
    margin-top: 6px;
  }

  .weapon span {
    width: 16px;
    height: 5px;
    border-radius: 2px;
    background: rgba(255, 255, 255, 0.2);
  }

  .weapon .on {
    background: #fff27a;
    box-shadow: 0 0 6px rgba(255, 242, 122, 0.7);
  }

  .bonus {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 6px;
  }

  .multiplier {
    min-width: 2.4em;
    font-variant-numeric: tabular-nums;
    font-size: 22px;
    font-weight: bold;
    line-height: 1;
    animation: bonus 0.3s ease-out;
  }

  @keyframes bonus {
    0% {
      transform: scale(1.6);
    }
    100% {
      transform: none;
    }
  }

  .bonus-bar {
    width: 44px;
    height: 5px;
    overflow: hidden;
    background: rgba(255, 255, 255, 0.2);
    border-radius: 2px;
  }

  .bonus-fill {
    display: block;
    height: 100%;
    background: currentColor;
    transform-origin: left;
  }

  .pause-btn {
    position: absolute;
    top: 64px;
    right: 12px;
    width: 44px;
    height: 44px;
    font-size: 14px;
    background: rgba(5, 4, 12, 0.35);
    border: 1px solid rgba(255, 255, 255, 0.3);
    border-radius: 50%;
  }

  .boss {
    position: absolute;
    top: 54px;
    left: 50%;
    width: min(56%, 420px);
    transform: translateX(-50%);
    text-align: center;
  }

  .boss-name {
    margin-bottom: 2px;
    font-size: 11px;
    font-weight: bold;
    text-transform: uppercase;
  }

  .boss-bar {
    height: 6px;
    overflow: hidden;
    background: rgba(5, 4, 12, 0.5);
    border: 1px solid rgba(255, 255, 255, 0.4);
    border-radius: 5px;
  }

  .boss-health {
    height: 100%;
    background: #ff1f3d;
    transform-origin: left;
  }
</style>
