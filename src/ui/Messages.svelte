<!-- Messages that appear over a round and go away again, up to GAME OVER or VICTORY. -->
<script lang="ts">
  import { COLORS, LIFE_BONUS, POWERUP_COLORS } from '../game/config';
  import { cssColor } from '../game/color';
  import { i18n, t } from '../game/i18n.svelte';
  import { ui } from '../game/ui.svelte';
  import { LOOKS } from '../game/worlds';
  import { bossName, labeled } from './format';

  const T = $derived(t());
  const inRound = $derived(ui.state === 'playing' || ui.state === 'paused');
  const lost = $derived(ui.state === 'gameover' && !ui.won);
</script>

{#if inRound}
  <!-- Re-created on every level change, which restarts its fade in/out animation. -->
  {#key ui.level}
    <div class={{ banner: true, hidden: ui.state === 'paused' }}>
      <div class="banner-level">{T.level} {ui.level}</div>
      <div class="banner-world">{LOOKS[ui.worldIndex].name[i18n.lang]}</div>
    </div>
  {/key}
{/if}

{#if inRound && ui.bossWarning && !ui.boss}
  <div class={{ warning: true, hidden: ui.state === 'paused' }}>
    <div class="warning-title">⚠ {T.warning} ⚠</div>
    <div class="warning-name">{bossName(ui.bossWarning)}</div>
  </div>
{/if}

<!-- These messages stay in place (hidden) while paused, or they would play again afterwards. -->
{#if (inRound || (ui.ending && ui.won)) && ui.pickupCount > 0}
  <!-- Re-created on every pickup, which restarts its animation. -->
  {#key ui.pickupCount}
    <div class={{ pickup: true, hidden: ui.state === 'paused' }} style:--glow={cssColor(POWERUP_COLORS[ui.lastPickup])}>{T.pickup[ui.lastPickup]}</div>
  {/key}
{/if}

{#if inRound && ui.livesLost > 0}
  <!-- Re-created on every lost life, which restarts its animations. -->
  {#key ui.livesLost}
    <div class={{ 'life-lost': true, hidden: ui.state === 'paused' }} style:color={cssColor(COLORS.lifeLost)}>
      <div class="danger"></div>
      <div class="life-lost-text">
        <div>{T.lifeLost}</div>
        <div class="ships"><span>{'▲'.repeat(Math.max(0, ui.lives))}</span><span class="gone">▲</span></div>
      </div>
    </div>
  {/key}
{/if}

{#if ui.ending && !ui.won}
  <div class="danger" style:color={cssColor(COLORS.lifeLost)}></div>
{/if}
<!-- After the last boss, VICTORY shows while the round still goes on. -->
{#if ui.endingTitle}
  <div class={{ ending: true, hidden: ui.state === 'paused' }}>
    <h2 class={{ headline: true, lost }}>{lost ? T.gameOver : T.victory}</h2>
    {#if ui.won}
      <p>{labeled(T.livesBonus, `${ui.lives} × ${LIFE_BONUS}`)}</p>
    {/if}
  </div>
{/if}

<style>
  .banner {
    position: absolute;
    top: 28%;
    left: 0;
    right: 0;
    text-align: center;
    opacity: 0;
    animation: banner 3.2s ease-out forwards;
    will-change: transform, opacity;
  }

  .banner-level {
    font-size: 16px;
    letter-spacing: 0.4em;
    opacity: 0.8;
  }

  .banner-world {
    margin-top: 6px;
    font-size: clamp(26px, 6vmin, 44px);
    font-weight: bold;
    letter-spacing: 0.15em;
    text-transform: uppercase;
    color: #fff27a;
    text-shadow:
      0 0 12px #ff4fd8,
      0 0 28px #ff4fd8;
  }

  /* Only transform and opacity: anything else (e.g. letter-spacing) redraws the text and its
     blurred glow every frame, which makes phones stutter. */
  @keyframes banner {
    0% {
      opacity: 0;
      transform: translateY(12px) scale(1.2, 0.96);
    }
    15% {
      opacity: 1;
      transform: none;
    }
    75% {
      opacity: 1;
    }
    100% {
      opacity: 0;
      transform: translateY(-8px);
    }
  }

  .warning {
    position: absolute;
    top: 30%;
    left: 0;
    right: 0;
    text-align: center;
    font-weight: bold;
    color: #fff;
    text-shadow:
      0 0 6px #ff1f3d,
      0 0 20px #ff1f3d;
  }

  .warning-title {
    font-size: clamp(28px, 7vmin, 48px);
    letter-spacing: 0.2em;
    animation: blink 0.75s ease-in-out infinite;
    will-change: opacity;
  }

  .warning-name {
    margin-top: 6px;
    font-size: clamp(18px, 4vmin, 28px);
    text-transform: uppercase;
  }

  @keyframes blink {
    50% {
      opacity: 0.25;
    }
  }

  .pickup {
    position: absolute;
    top: 16%;
    left: 0;
    right: 0;
    text-align: center;
    font-size: 20px;
    font-weight: bold;
    letter-spacing: 0.2em;
    color: #fff;
    text-shadow:
      0 0 3px #000,
      0 0 8px var(--glow),
      0 0 18px var(--glow);
    opacity: 0;
    animation: pickup 1.4s ease-out;
  }

  @keyframes pickup {
    0% {
      opacity: 0;
      transform: scale(1.4);
    }
    15% {
      opacity: 1;
      transform: none;
    }
    65% {
      opacity: 1;
    }
    100% {
      opacity: 0;
      transform: translateY(-10px);
    }
  }

  /* Red screen edge. As with all HUD animations, only opacity and transform may change. */
  .danger {
    position: absolute;
    inset: 0;
    background: radial-gradient(ellipse at center, transparent 45%, currentColor 115%);
    opacity: 0;
    animation: danger 1.6s ease-out;
    will-change: opacity;
  }

  @keyframes danger {
    0% {
      opacity: 1;
    }
    100% {
      opacity: 0;
    }
  }

  .life-lost-text {
    position: absolute;
    top: 40%;
    left: 0;
    right: 0;
    text-align: center;
    font-size: clamp(28px, 7vmin, 48px);
    font-weight: bold;
    color: #fff;
    text-shadow:
      0 0 6px #ff1f3d,
      0 0 20px #ff1f3d;
    opacity: 0;
    animation: pickup 1.8s ease-out;
    will-change: transform, opacity;
  }

  .ships {
    color: #35e8ff;
    text-shadow: 0 0 8px currentColor;
  }

  .gone {
    display: inline-block;
    color: #ff1f3d;
    opacity: 0.25;
    animation: gone 1.2s ease-in;
  }

  @keyframes gone {
    0%,
    30% {
      opacity: 1;
      transform: none;
    }
    100% {
      opacity: 0.25;
      transform: scale(0.6);
    }
  }

  .ending {
    position: absolute;
    top: 36%;
    left: 0;
    right: 0;
    text-align: center;
    animation: ending 0.7s ease-out;
    will-change: transform, opacity;
  }

  .ending h2 {
    font-size: clamp(40px, 11vmin, 88px);
  }

  .ending p {
    margin: 6px 0;
    font-size: 18px;
  }

  .ending .lost {
    color: #fff;
    text-shadow:
      0 0 10px #ff1f3d,
      0 0 34px #ff1f3d;
  }

  @keyframes ending {
    0% {
      opacity: 0;
      transform: scale(1.8);
    }
    100% {
      opacity: 1;
      transform: none;
    }
  }

  .hidden {
    visibility: hidden;
  }
</style>
