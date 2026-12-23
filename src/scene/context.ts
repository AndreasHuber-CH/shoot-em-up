import { getContext, setContext } from 'svelte';
import type { Task } from '@threlte/core';
import type { World } from '../game/world';

const KEY = Symbol('game');

interface GameContext {
  world: World;
  /** The task that steps the simulation. Render tasks run `after` it. */
  worldTask: Task;
}

export const setGameContext = (ctx: GameContext) => setContext(KEY, ctx);
export const getGameContext = () => getContext<GameContext>(KEY);
