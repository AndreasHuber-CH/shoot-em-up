/**
 * English / French / German UI text. `i18n.lang` is reactive, so the HUD re-renders when it changes.
 * Press L in the game to switch; the choice is remembered in this browser.
 */

import type { Mode, PowerUpKind } from './config';

export type Lang = 'en' | 'fr' | 'de';
export const LANGS: Lang[] = ['en', 'fr', 'de'];

const STORAGE_KEY = 'shmup.lang';

const STRINGS = {
  en: {
    whoPlays: 'Who’s playing?',
    play: 'PLAY',
    next: 'Continue',
    endRound: 'End round',
    confirmEnd: 'End this round?',
    scoreCounts: 'Your score will count.',
    keepPlaying: 'Keep playing',
    touchHelp: 'Drag anywhere to move  ·  fires automatically',
    mouseHelp: 'Mouse or trackpad: just move  ·  fires automatically',
    resume: 'Continue',
    openSettingsBtn: 'Settings',
    settings: 'SETTINGS',
    on: 'ON',
    off: 'OFF',
    back: 'Back',
    langName: 'English',
    menuNav: '↑↓ select  ·  ←→ change  ·  ESC back',
    menuNavResume: 'P resume',
    score: 'SCORE',
    level: 'LEVEL',
    lives: 'LIVES',
    weapon: 'Weapon level',
    pickup: { weapon: 'WEAPON UP', shield: 'SHIELD', bomb: 'BOMB', life: 'EXTRA LIFE', double: 'POINTS ×2' },
    lifeLost: 'LIFE LOST',
    pressStart: 'Press SPACE to start',
    move: 'Move',
    arrows: 'Arrows',
    shoot: 'Shoot',
    space: 'SPACE',
    pause: 'Pause',
    bloom: 'Bloom',
    fullscreen: 'Full screen',
    effects: 'Effects',
    music: 'Music',
    sensitivity: 'Sensitivity',
    language: 'Language',
    warning: 'WARNING',
    devSkip: 'Dev: TAB skips to the end boss, then destroys it, T skips to the next part of the level',
    paused: 'PAUSED',
    modes: { easy: 'EASY', medium: 'MEDIUM', hard: 'HARD', brutal: 'BRUTAL' },
    difficulty: 'Difficulty',
    victory: 'VICTORY!',
    livesBonus: 'Bonus for lives left',
    multiplier: 'Multiplier',
    gameOver: 'GAME OVER',
    pressNext: 'Press ENTER to continue',
    player: 'Player',
    newPlayer: 'New player',
    editPlayer: 'Edit player',
    name: 'Name',
    save: 'Save',
    cancel: 'Cancel',
    deletePlayer: 'Delete player',
    confirmDelete: 'Really delete?',
    scoresDeleted: 'Their scores will be removed too.',
    leaderboard: 'Leaderboard',
    newBest: 'New personal best!',
    ofBest: 'of your best',
    ofTop: 'of the way into the top 10',
    bestStays: 'Everyone’s best score stays on the board.',
    noScores: 'No scores yet',
    oldScores: 'Gray: from an older version of the game',
    updateAvailable: 'New version – update now',
    updateKeepsRound: 'Your round continues afterwards.',
    updateLosesRound: 'Your current round will be lost.',
    version: 'Version',
    levelShort: 'L',
    colon: ': ',
  },
  fr: {
    whoPlays: 'Qui joue ?',
    play: 'JOUER',
    next: 'Continuer',
    endRound: 'Terminer la partie',
    confirmEnd: 'Terminer cette partie ?',
    scoreCounts: 'Votre score sera compté.',
    keepPlaying: 'Continuer à jouer',
    touchHelp: 'Glissez n’importe où pour bouger  ·  tir automatique',
    mouseHelp: 'Souris ou pavé tactile : bougez simplement  ·  tir automatique',
    resume: 'Reprendre',
    openSettingsBtn: 'Réglages',
    settings: 'RÉGLAGES',
    on: 'OUI',
    off: 'NON',
    back: 'Retour',
    langName: 'Français',
    menuNav: '↑↓ choisir  ·  ←→ modifier  ·  ÉCHAP retour',
    menuNavResume: 'P reprendre',
    score: 'SCORE',
    level: 'NIVEAU',
    lives: 'VIES',
    weapon: 'Niveau de l’arme',
    pickup: { weapon: 'ARME AMÉLIORÉE', shield: 'BOUCLIER', bomb: 'BOMBE', life: 'VIE BONUS', double: 'POINTS ×2' },
    lifeLost: 'VIE PERDUE',
    pressStart: 'Appuyez sur ESPACE pour jouer',
    move: 'Déplacer',
    arrows: 'Flèches',
    shoot: 'Tirer',
    space: 'ESPACE',
    pause: 'Pause',
    bloom: 'Lueur',
    fullscreen: 'Plein écran',
    effects: 'Effets',
    music: 'Musique',
    sensitivity: 'Sensibilité',
    language: 'Langue',
    warning: 'ATTENTION',
    devSkip: 'Dev : TAB passe au boss final, puis le détruit, T passe à la prochaine partie du niveau',
    paused: 'PAUSE',
    modes: { easy: 'FACILE', medium: 'MOYEN', hard: 'DIFFICILE', brutal: 'BRUTAL' },
    difficulty: 'Difficulté',
    victory: 'VICTOIRE !',
    livesBonus: 'Bonus pour les vies restantes',
    multiplier: 'Multiplicateur',
    gameOver: 'FIN DE PARTIE',
    pressNext: 'Appuyez sur ENTRÉE pour continuer',
    player: 'Joueur',
    newPlayer: 'Nouveau joueur',
    editPlayer: 'Modifier le joueur',
    name: 'Nom',
    save: 'Enregistrer',
    cancel: 'Annuler',
    deletePlayer: 'Supprimer le joueur',
    confirmDelete: 'Vraiment supprimer ?',
    scoresDeleted: 'Ses scores seront aussi supprimés.',
    leaderboard: 'Classement',
    newBest: 'Nouveau record personnel !',
    ofBest: 'de ton record',
    ofTop: 'du chemin vers le top 10',
    bestStays: 'Le record de chacun reste au classement.',
    noScores: 'Pas encore de scores',
    oldScores: 'En gris : une ancienne version du jeu',
    updateAvailable: 'Nouvelle version – mettre à jour',
    updateKeepsRound: 'Ta partie continuera ensuite.',
    updateLosesRound: 'Ta partie en cours sera perdue.',
    version: 'Version',
    levelShort: 'N',
    colon: ' : ', // French puts a space before the colon
  },
  de: {
    whoPlays: 'Wer spielt?',
    play: 'SPIELEN',
    next: 'Weiter',
    endRound: 'Runde beenden',
    confirmEnd: 'Diese Runde beenden?',
    scoreCounts: 'Deine Punkte zählen.',
    keepPlaying: 'Weiterspielen',
    touchHelp: 'Irgendwo ziehen zum Bewegen  ·  schießt automatisch',
    mouseHelp: 'Maus oder Trackpad: einfach bewegen  ·  schießt automatisch',
    resume: 'Weiter',
    openSettingsBtn: 'Einstellungen',
    settings: 'EINSTELLUNGEN',
    on: 'AN',
    off: 'AUS',
    back: 'Zurück',
    langName: 'Deutsch',
    menuNav: '↑↓ wählen  ·  ←→ ändern  ·  ESC zurück',
    menuNavResume: 'P weiter',
    score: 'PUNKTE',
    level: 'LEVEL',
    lives: 'LEBEN',
    weapon: 'Waffenstufe',
    pickup: { weapon: 'WAFFE VERBESSERT', shield: 'SCHILD', bomb: 'BOMBE', life: 'EXTRALEBEN', double: 'PUNKTE ×2' },
    lifeLost: 'LEBEN VERLOREN',
    pressStart: 'LEERTASTE drücken zum Starten',
    move: 'Bewegen',
    arrows: 'Pfeiltasten',
    shoot: 'Schießen',
    space: 'LEERTASTE',
    pause: 'Pause',
    bloom: 'Leuchten',
    fullscreen: 'Vollbild',
    effects: 'Effekte',
    music: 'Musik',
    sensitivity: 'Empfindlichkeit',
    language: 'Sprache',
    warning: 'ACHTUNG',
    devSkip: 'Dev: TAB springt zum Endboss und zerstört ihn dann, T springt zum nächsten Teil des Levels',
    paused: 'PAUSE',
    modes: { easy: 'LEICHT', medium: 'MITTEL', hard: 'SCHWER', brutal: 'BRUTAL' },
    difficulty: 'Schwierigkeit',
    victory: 'GEWONNEN!',
    livesBonus: 'Bonus für übrige Leben',
    multiplier: 'Multiplikator',
    gameOver: 'GAME OVER',
    pressNext: 'ENTER drücken für weiter',
    player: 'Spieler',
    newPlayer: 'Neuer Spieler',
    editPlayer: 'Spieler bearbeiten',
    name: 'Name',
    save: 'Speichern',
    cancel: 'Abbrechen',
    deletePlayer: 'Spieler löschen',
    confirmDelete: 'Wirklich löschen?',
    scoresDeleted: 'Die Ergebnisse werden auch gelöscht.',
    leaderboard: 'Bestenliste',
    newBest: 'Neuer persönlicher Rekord!',
    ofBest: 'deines Rekords',
    ofTop: 'des Wegs in die Top 10',
    bestStays: 'Der Rekord von jedem bleibt auf der Liste.',
    noScores: 'Noch keine Ergebnisse',
    oldScores: 'Grau: aus einer älteren Version des Spiels',
    updateAvailable: 'Neue Version – jetzt aktualisieren',
    updateKeepsRound: 'Deine Runde geht danach weiter.',
    updateLosesRound: 'Deine laufende Runde geht verloren.',
    version: 'Version',
    levelShort: 'L',
    colon: ': ',
  },
} satisfies Record<Lang, Record<string, string | Record<PowerUpKind, string> | Record<Mode, string>>>;

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (LANGS.includes(saved as Lang)) return saved as Lang;
  } catch {
    // storage blocked (private mode etc.): fall through to the browser language
  }
  const browser = navigator.language.slice(0, 2).toLowerCase();
  return LANGS.includes(browser as Lang) ? (browser as Lang) : 'en';
}

export const i18n = $state({ lang: initialLang() });

/** The text table for the current language. Read inside markup/effects to stay reactive. */
export const t = () => STRINGS[i18n.lang];

export function toggleLang() {
  i18n.lang = LANGS[(LANGS.indexOf(i18n.lang) + 1) % LANGS.length];
  try {
    localStorage.setItem(STORAGE_KEY, i18n.lang);
  } catch {
    // not remembered, but still switched for this session
  }
}

/**
 * Labels of the movement keys as printed on this keyboard: the game reads key
 * positions, so on AZERTY the "WASD" keys are labeled ZQSD. Only Chromium browsers
 * expose the layout; elsewhere the label stays WASD.
 */
export const keys = $state({ move: 'WASD' });

type LayoutNavigator = Navigator & {
  keyboard?: { getLayoutMap?: () => Promise<Map<string, string>> };
};

(navigator as LayoutNavigator).keyboard
  ?.getLayoutMap?.()
  .then((map) => {
    const label = ['KeyW', 'KeyA', 'KeyS', 'KeyD'].map((c) => map.get(c) ?? '').join('');
    if (label.length === 4) keys.move = label.toUpperCase();
  })
  .catch(() => {});
