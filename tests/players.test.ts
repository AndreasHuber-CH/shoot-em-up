import { afterEach, expect, test, vi } from 'vitest';
import { fakeStorage } from './helpers';

afterEach(() => void vi.unstubAllGlobals());

/** Loads the module as after opening the page with this in the browser's storage. */
async function open(content: Record<string, unknown> = {}) {
  const storage = fakeStorage({ 'shmup.lang': 'en', ...content });
  vi.resetModules();
  const players = await import('../src/game/players.svelte');
  const { rulesId } = await import('../src/game/rules-id');
  const { MODES } = await import('../src/game/modes');
  return { ...players, rulesId, MODES, storage };
}

const anna = { id: 'a', name: 'Anna', avatar: '🚀', mode: 'medium' };
const ben = { id: 'b', name: 'Ben', avatar: '👾', mode: 'medium' };
const twoPlayers = { list: [anna, ben], currentId: 'a' };
const oldScore = { id: 's', playerId: 'a', name: 'Anna', avatar: '🚀', score: 99999, level: 4, rules: 'old', date: 1 };

test('players and scores from before the difficulties count as medium', async () => {
  const { mode: _, ...oldAnna } = anna;
  const game = await open({ 'shmup.players': { list: [oldAnna], currentId: 'a' }, 'shmup.scores': [oldScore] });
  expect(game.currentPlayer()).toMatchObject(anna);
  expect(game.leaderboard.entries).toEqual([{ ...oldScore, mode: 'medium', won: false }]);
});

test.each([
  ['nothing', {}],
  ['no JSON', { 'shmup.players': '{', 'shmup.scores': 'x' }],
  ['the wrong type', { 'shmup.players': 5, 'shmup.scores': { a: 1 } }],
  ['damaged entries', { 'shmup.players': { list: [null, 1, { id: 'a' }] }, 'shmup.scores': [null, 'x', { ...oldScore, score: 'many' }] }],
])('starts fresh with %s in the storage', async (_, content) => {
  const game = await open(content);
  expect(game.players.list).toHaveLength(1);
  expect(game.currentPlayer().mode).toBe('medium');
  expect(game.leaderboard.entries).toEqual([]);
});

test('still works when the storage is blocked', async () => {
  await open();
  const blocked = () => {
    throw new Error('blocked');
  };
  vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked, removeItem: blocked });
  vi.resetModules();
  const game = await import('../src/game/players.svelte');
  game.recordScore(100, 1, 'easy', false);
  expect(game.leaderboard.entries).toHaveLength(1);
});

test('every difficulty has its own board, best first', async () => {
  const game = await open({ 'shmup.players': twoPlayers });
  for (let i = 1; i <= 15; i++) game.recordScore(i * 100, 1, 'easy', false);
  game.recordScore(50, 6, 'brutal', true);
  const of = (mode: string) => game.leaderboard.entries.filter((e) => e.mode === mode).map((e) => e.score);
  expect(of('easy')).toEqual([1500, 1400, 1300, 1200, 1100, 1000, 900, 800, 700, 600]);
  expect(of('brutal')).toEqual([50]);
  expect(JSON.parse(game.storage.get('shmup.scores')!)).toEqual(game.leaderboard.entries);
});

test('stronger players push nobody off the board', async () => {
  const game = await open({ 'shmup.players': twoPlayers });
  game.recordScore(10, 1, 'hard', false);
  game.selectPlayer('b');
  for (let i = 1; i <= 15; i++) game.recordScore(i * 100, 1, 'hard', false);
  expect(game.leaderboard.entries).toHaveLength(game.LEADERBOARD_SIZE);
  expect(game.leaderboard.entries.at(-1)).toMatchObject({ playerId: 'a', score: 10 });

  game.recordScore(20, 1, 'hard', false); // not good enough
  // 700 is what a better score would push out. The 10 is safe, although it's lower.
  expect(game.leaderboard).toMatchObject({ latestId: null, toBeat: 700, keptLower: true });
  game.recordScore(700, 1, 'hard', false); // a tie isn't enough either
  expect(game.leaderboard).toMatchObject({ latestId: null, toBeat: 700, keptLower: true });

  game.recordScore(701, 1, 'hard', false);
  expect(game.leaderboard).toMatchObject({ latestId: expect.any(String), toBeat: 0, keptLower: false });
});

test('knows what a score had to beat when the whole board is better', async () => {
  const game = await open({ 'shmup.players': twoPlayers });
  for (let i = 1; i <= 10; i++) game.recordScore(i * 100, 1, 'hard', false);
  game.recordScore(50, 1, 'hard', false);
  expect(game.leaderboard).toMatchObject({ latestId: null, toBeat: 100, keptLower: false });
  game.recordScore(0, 1, 'hard', false);
  expect(game.leaderboard).toMatchObject({ latestId: null, toBeat: 0, keptLower: false });
});

test('an old best score that stays on the board counts as lower', async () => {
  const game = await open({ 'shmup.players': twoPlayers, 'shmup.scores': [{ ...oldScore, mode: 'hard', won: false }] });
  game.selectPlayer('b');
  for (let i = 1; i <= 10; i++) game.recordScore(i * 100, 1, 'hard', false);
  game.recordScore(50, 1, 'hard', false);
  expect(game.leaderboard).toMatchObject({ latestId: null, toBeat: 200, keptLower: true });
});

test('percentages are rounded down', async () => {
  const { percentOf } = await open();
  expect([percentOf(999, 1000), percentOf(1000, 1000), percentOf(29, 100), percentOf(0, 5)]).toEqual([99, 100, 29, 0]);
});

test('scores from older rules rank last and are not the best to beat', async () => {
  const game = await open({ 'shmup.players': twoPlayers, 'shmup.scores': [oldScore] });
  game.recordScore(100, 1, 'medium', false);
  expect(game.leaderboard.previousBest).toBe(0);
  expect(game.leaderboard.entries.map((e) => e.score)).toEqual([100, 99999]);
  expect(game.leaderboard.entries.map(game.isCurrent)).toEqual([true, false]);

  game.recordScore(50, 1, 'hard', false);
  expect(game.leaderboard.previousBest).toBe(0); // counts per difficulty
  game.recordScore(50, 1, 'medium', false);
  expect(game.leaderboard.previousBest).toBe(100);
});

test('changing one difficulty only turns its own scores gray', async () => {
  const game = await open({ 'shmup.players': twoPlayers });
  expect(game.rulesId('easy')).toMatch(/^[0-9a-f]{10}-[0-9a-z]+$/);
  for (const mode of ['easy', 'medium', 'hard', 'brutal'] as const) game.recordScore(100, 1, mode, false);
  expect(game.leaderboard.entries.every(game.isCurrent)).toBe(true);

  game.MODES.brutal.bossGuards!.replacedAfter++;
  expect(game.leaderboard.entries.filter((e) => !game.isCurrent(e)).map((e) => e.mode)).toEqual(['brutal']);
});

test('deleting a player removes all their scores, but nobody else\'s', async () => {
  const game = await open({ 'shmup.players': twoPlayers });
  for (const mode of ['easy', 'hard'] as const) for (const score of [100, 200]) game.recordScore(score, 1, mode, false);
  game.selectPlayer('b');
  game.recordScore(50, 1, 'hard', false);

  game.removePlayer('a');
  expect(game.leaderboard.entries).toMatchObject([{ playerId: 'b', score: 50 }]);
  expect(JSON.parse(game.storage.get('shmup.scores')!)).toEqual(game.leaderboard.entries);

  game.removePlayer('b'); // the last player can't be deleted
  expect(game.players.list).toHaveLength(1);
  expect(game.leaderboard.entries).toHaveLength(1);
});
