/**
 * The players sharing this device and their leaderboard, both kept in this browser only.
 */
import { MODE_LIST, type Mode } from './config';
import { t } from './i18n.svelte';
import { rulesId } from './rules-id';

export interface Player {
  id: string;
  name: string;
  avatar: string;
  /** The difficulty they chose last. */
  mode: Mode;
}

export interface ScoreEntry {
  id: string;
  playerId: string;
  /** Copied from the player, since older entries can belong to players who were deleted. */
  name: string;
  avatar: string;
  score: number;
  level: number;
  /** Every difficulty has its own leaderboard. */
  mode: Mode;
  /** They finished the last level. */
  won: boolean;
  /** The gameplay version it was made with, see rules-id.ts. */
  rules: string;
  /** Milliseconds since 1970. */
  date: number;
}

export const AVATARS = [
  '🚀', '👾', '🤖', '👽', '🦄', '🐱', '🐶', '🦊',
  '🐼', '🦁', '🐸', '🐙', '🦖', '🐲', '👻', '⚡',
];
export const MAX_PLAYERS = 8;
export const MAX_NAME_LENGTH = 12;
/** Per difficulty. */
export const LEADERBOARD_SIZE = 10;

const PLAYERS_KEY = 'shmup.players';
const SCORES_KEY = 'shmup.scores';

// Not crypto.randomUUID(): that's missing when testing on a phone over plain http.
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null; // storage blocked or damaged: start fresh
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage blocked: players and scores just last for this session
  }
}

/** Keep only entries where every listed field has the expected type. */
function valid<T extends object>(list: unknown, fields: Record<keyof T, 'string' | 'number' | 'boolean'>): T[] {
  if (!Array.isArray(list)) return [];
  return list.filter((e) => e && Object.entries(fields).every(([k, type]) => typeof e[k] === type));
}

/** Players and scores saved before there were difficulties count as medium, which plays the same. */
const upgrade = (list: unknown) =>
  Array.isArray(list)
    ? list
        .filter((e) => e && typeof e === 'object')
        .map((e) => ({ ...e, won: e.won ?? false, mode: MODE_LIST.includes(e.mode) ? e.mode : 'medium' }))
    : list;

function loadPlayers() {
  const saved = read(PLAYERS_KEY) as { list?: unknown; currentId?: unknown } | null;
  const list = valid<Player>(upgrade(saved?.list), { id: 'string', name: 'string', avatar: 'string', mode: 'string' });
  if (list.length === 0) list.push({ id: newId(), name: `${t().player} 1`, avatar: AVATARS[0], mode: 'medium' });
  const current = list.find((p) => p.id === saved?.currentId) ?? list[0];
  return { list, currentId: current.id };
}

const loadScores = () =>
  valid<ScoreEntry>(upgrade(read(SCORES_KEY)), {
    id: 'string',
    playerId: 'string',
    name: 'string',
    avatar: 'string',
    score: 'number',
    level: 'number',
    mode: 'string',
    won: 'boolean',
    rules: 'string',
    date: 'number',
  });

export const players = $state(loadPlayers());

export const leaderboard = $state({
  /** All difficulties one after the other, each with its best first; see rank(). */
  entries: rank(loadScores()),
  /** The entry of the game that just ended, if it made it onto the board. */
  latestId: null as string | null,
  /** The player's best score at this difficulty before the game that just ended, 0 if there was none in this version. */
  previousBest: 0,
  /** If that game didn't make it onto the board: the lowest score it would have had to beat, otherwise 0. */
  toBeat: 0,
  /** It didn't make it, but a lower or older score is on the board, because it's the best of its player. */
  keptLower: false,
});

function rank(entries: ScoreEntry[]) {
  return MODE_LIST.flatMap((m) => rankOne(entries.filter((e) => e.mode === m)));
}

/**
 * The leaderboard of one difficulty: best first, cut to the size of the board. Every player keeps at least their best score, so
 * nobody is pushed off by stronger players; the other rows go to the next best scores. Scores
 * from older versions of the game come after all current ones, so they drop off over time.
 */
function rankOne(entries: ScoreEntry[]) {
  const sorted = [...entries].sort((a, b) => Number(isCurrent(b)) - Number(isCurrent(a)) || b.score - a.score);
  const keep = bestOfEach(sorted);
  for (const e of sorted) if (keep.size < LEADERBOARD_SIZE) keep.add(e);
  return sorted.filter((e) => keep.has(e));
}

/**
 * The best score of every player, which always stays on the board. There are fewer players than rows
 * (MAX_PLAYERS < LEADERBOARD_SIZE), so these always fit and leave room for others.
 * @param sorted the scores of one difficulty, best first
 */
function bestOfEach(sorted: ScoreEntry[]) {
  return new Set(players.list.map((p) => sorted.find((e) => e.playerId === p.id)).filter((e) => e !== undefined));
}

/** Rounded down, so it only says 100 when the target is reached. */
export const percentOf = (score: number, target: number) => Math.floor((score * 100) / target);

/** Made with the version of the game that's running now. */
export function isCurrent(e: ScoreEntry) {
  return e.rules === rulesId(e.mode);
}

export function currentPlayer() {
  return players.list.find((p) => p.id === players.currentId) ?? players.list[0];
}

export function selectPlayer(id: string) {
  players.currentId = id;
  write(PLAYERS_KEY, players);
}

/** Choose the difficulty for the current player. */
export function selectMode(mode: Mode) {
  currentPlayer().mode = mode;
  write(PLAYERS_KEY, players);
}

export function addPlayer(name: string, avatar: string) {
  const id = newId();
  players.list.push({ id, name, avatar, mode: 'medium' });
  selectPlayer(id);
}

/** Also updates the player's name and avatar on the leaderboard. */
export function updatePlayer(id: string, name: string, avatar: string) {
  for (const p of players.list) if (p.id === id) Object.assign(p, { name, avatar });
  for (const e of leaderboard.entries) if (e.playerId === id) Object.assign(e, { name, avatar });
  write(PLAYERS_KEY, players);
  write(SCORES_KEY, leaderboard.entries);
}

/** Also removes all their scores, which frees their places on the leaderboard. */
export function removePlayer(id: string) {
  if (players.list.length <= 1) return;
  players.list = players.list.filter((p) => p.id !== id);
  selectPlayer(currentPlayer().id);
  leaderboard.entries = leaderboard.entries.filter((e) => e.playerId !== id);
  write(SCORES_KEY, leaderboard.entries);
}

/** Call once when a game ends. */
export function recordScore(score: number, level: number, mode: Mode, won: boolean) {
  const { id: playerId, name, avatar } = currentPlayer();
  leaderboard.latestId = null;
  leaderboard.toBeat = 0;
  leaderboard.keptLower = false;
  // rank() keeps every player's best score on the board, so it can be looked up there.
  leaderboard.previousBest = Math.max(
    0,
    ...leaderboard.entries.filter((e) => e.playerId === playerId && e.mode === mode && isCurrent(e)).map((e) => e.score),
  );
  if (score <= 0) return;
  const entry = { id: newId(), playerId, name, avatar, score, level, mode, won, rules: rulesId(mode), date: Date.now() };
  leaderboard.entries = rank([...leaderboard.entries, entry]);
  if (leaderboard.entries.some((e) => e.id === entry.id)) leaderboard.latestId = entry.id;
  else {
    const board = leaderboard.entries.filter((e) => e.mode === mode);
    const safe = bestOfEach(board);
    leaderboard.toBeat = Math.min(...board.filter((e) => !safe.has(e)).map((e) => e.score));
    leaderboard.keptLower = board.some((e) => !isCurrent(e) || e.score < score);
  }
  write(SCORES_KEY, leaderboard.entries);
}
