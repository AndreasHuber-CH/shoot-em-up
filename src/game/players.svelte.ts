/**
 * The players sharing this device and their leaderboard, both kept in this browser only.
 */
import { t } from './i18n.svelte';
import { RULES_ID } from './rules-id';

export interface Player {
  id: string;
  name: string;
  avatar: string;
}

export interface ScoreEntry {
  id: string;
  playerId: string;
  /** Copied from the player, so the entry survives when the player is deleted. */
  name: string;
  avatar: string;
  score: number;
  level: number;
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
function valid<T extends object>(list: unknown, fields: Record<keyof T, 'string' | 'number'>): T[] {
  if (!Array.isArray(list)) return [];
  return list.filter((e) => e && Object.entries(fields).every(([k, type]) => typeof e[k] === type));
}

function loadPlayers() {
  const saved = read(PLAYERS_KEY) as { list?: unknown; currentId?: unknown } | null;
  const list = valid<Player>(saved?.list, { id: 'string', name: 'string', avatar: 'string' });
  if (list.length === 0) list.push({ id: newId(), name: `${t().player} 1`, avatar: AVATARS[0] });
  const current = list.find((p) => p.id === saved?.currentId) ?? list[0];
  return { list, currentId: current.id };
}

const loadScores = () =>
  valid<ScoreEntry>(read(SCORES_KEY), {
    id: 'string',
    playerId: 'string',
    name: 'string',
    avatar: 'string',
    score: 'number',
    level: 'number',
    rules: 'string',
    date: 'number',
  });

export const players = $state(loadPlayers());

export const leaderboard = $state({
  /** Best first; see rank(). */
  entries: rank(loadScores()),
  /** The entry of the game that just ended, if it made it onto the board. */
  latestId: null as string | null,
});

/**
 * Scores from older versions of the game come after all current ones, so they drop off the
 * board as new scores come in.
 */
function rank(entries: ScoreEntry[]) {
  return [...entries]
    .sort((a, b) => Number(isCurrent(b)) - Number(isCurrent(a)) || b.score - a.score)
    .slice(0, LEADERBOARD_SIZE);
}

/** Made with the version of the game that's running now. */
export function isCurrent(e: ScoreEntry) {
  return e.rules === RULES_ID;
}

export function currentPlayer() {
  return players.list.find((p) => p.id === players.currentId) ?? players.list[0];
}

export function selectPlayer(id: string) {
  players.currentId = id;
  write(PLAYERS_KEY, players);
}

export function addPlayer(name: string, avatar: string) {
  const id = newId();
  players.list.push({ id, name, avatar });
  selectPlayer(id);
}

/** Also updates the player's name and avatar on the leaderboard. */
export function updatePlayer(id: string, name: string, avatar: string) {
  for (const p of players.list) if (p.id === id) Object.assign(p, { name, avatar });
  for (const e of leaderboard.entries) if (e.playerId === id) Object.assign(e, { name, avatar });
  write(PLAYERS_KEY, players);
  write(SCORES_KEY, leaderboard.entries);
}

/** Their scores stay on the leaderboard. */
export function removePlayer(id: string) {
  if (players.list.length <= 1) return;
  players.list = players.list.filter((p) => p.id !== id);
  selectPlayer(currentPlayer().id);
}

/** Call once when a game ends. */
export function recordScore(score: number, level: number) {
  leaderboard.latestId = null;
  if (score <= 0) return;
  const { id: playerId, name, avatar } = currentPlayer();
  const entry = { id: newId(), playerId, name, avatar, score, level, rules: RULES_ID, date: Date.now() };
  leaderboard.entries = rank([...leaderboard.entries, entry]);
  if (leaderboard.entries.some((e) => e.id === entry.id)) leaderboard.latestId = entry.id;
  write(SCORES_KEY, leaderboard.entries);
}
