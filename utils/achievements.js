// achievements.js — Career Path achievement rendszer
// Függőség: @react-native-async-storage/async-storage (Expo-ban: npx expo install @react-native-async-storage/async-storage)
//
// Működés: a játék eseményeket küld (onAnswer, onGameEnd, onDailyChallenge),
// ezek frissítik a statisztikákat, utána minden még zárolt achievement feltételét lecsekkoljuk.
// Az újonnan feloldottakat visszaadjuk, így a UI megjeleníthet egy toastot.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { LEGENDS_LEAGUE_ID as LEGENDS_ID } from './specialLeagues';

const STORAGE_KEY = 'cp_achievements_v1';

// ---- Achievement definíciók ----
// tier: bronze / silver / gold — csak megjelenéshez
// progress: (stats) => [jelenlegi, cél] — opcionális, progress barhoz
const ALL_ACHIEVEMENTS = [
  // Kezdés
  { id: 'first_correct', title: 'Első találat', desc: 'Találd el az első játékost', tier: 'bronze', icon: '⚽',
    check: s => s.totalCorrect >= 1 },
  { id: 'first_game', title: 'Bemelegítés', desc: 'Fejezz be egy játékot', tier: 'bronze', icon: '🏁',
    check: s => s.gamesPlayed >= 1 },

  // Összes helyes válasz
  { id: 'correct_50', title: 'Megfigyelő', desc: '50 helyes válasz összesen', tier: 'bronze', icon: '🔎',
    check: s => s.totalCorrect >= 50, progress: s => [s.totalCorrect, 50] },
  { id: 'correct_250', title: 'Tehetségkutató', desc: '250 helyes válasz összesen', tier: 'silver', icon: '🕵️',
    check: s => s.totalCorrect >= 250, progress: s => [s.totalCorrect, 250] },
  { id: 'correct_1000', title: 'Főmegfigyelő', desc: '1000 helyes válasz összesen', tier: 'gold', icon: '📋',
    check: s => s.totalCorrect >= 1000, progress: s => [s.totalCorrect, 1000] },

  // Nehézség
  { id: 'hard_10', title: 'Mélyvíz', desc: '10 nehéz játékos eltalálva', tier: 'silver', icon: '🧠',
    check: s => s.correctByDifficulty.hard >= 10, progress: s => [s.correctByDifficulty.hard, 10] },
  { id: 'hard_100', title: 'Futballlexikon', desc: '100 nehéz játékos eltalálva', tier: 'gold', icon: '📚',
    check: s => s.correctByDifficulty.hard >= 100, progress: s => [s.correctByDifficulty.hard, 100] },

  // Egy játékon belül (életrendszer)
  { id: 'run_10', title: 'Sorozat', desc: '10 helyes válasz egy játékban', tier: 'bronze', icon: '🔥',
    check: s => s.bestRunCorrect >= 10 },
  { id: 'run_25', title: 'Megállíthatatlan', desc: '25 helyes válasz egy játékban', tier: 'silver', icon: '🚀',
    check: s => s.bestRunCorrect >= 25 },
  { id: 'run_50', title: 'Legenda', desc: '50 helyes válasz egy játékban', tier: 'gold', icon: '👑',
    check: s => s.bestRunCorrect >= 50 },
  { id: 'flawless_15', title: 'Hibátlan', desc: '15 helyes válasz egymás után élet elvesztése nélkül', tier: 'silver', icon: '❤️',
    check: s => s.bestStreakNoMistake >= 15 },
  { id: 'last_life_10', title: 'Utolsó szalmaszál', desc: '10 helyes válasz az utolsó életeddel', tier: 'silver', icon: '🩹',
    check: s => s.bestLastLifeRun >= 10 },

  // Gyorsaság
  { id: 'fast_3s', title: 'Villámgyors', desc: 'Találj el egy játékost 3 mp alatt', tier: 'bronze', icon: '⚡',
    check: s => s.fastestCorrectMs !== null && s.fastestCorrectMs <= 3000 },

  // Daily challenge
  { id: 'daily_1', title: 'Napi rutin', desc: 'Teljesítsd az első daily challenge-et', tier: 'bronze', icon: '📅',
    check: s => s.dailyCompleted >= 1 },
  { id: 'daily_perfect', title: 'Tökéletes nap', desc: 'Mindhárom daily játékost eltaláltad', tier: 'silver', icon: '✨',
    check: s => s.dailyPerfect >= 1 },
  { id: 'streak_7', title: 'Egy hét', desc: '7 napos daily streak', tier: 'silver', icon: '🗓️',
    check: s => s.bestDailyStreak >= 7, progress: s => [s.bestDailyStreak, 7] },
  { id: 'streak_30', title: 'Hűséges szurkoló', desc: '30 napos daily streak', tier: 'gold', icon: '🏆',
    check: s => s.bestDailyStreak >= 30, progress: s => [s.bestDailyStreak, 30] },

  // Ligák — az id-kat igazítsd a saját league_id-jaidhoz
  { id: 'league_all', title: 'Világjáró', desc: 'Találj el játékost minden ligából', tier: 'silver', icon: '🌍',
    check: s => LEAGUE_IDS.every(id => (s.correctByLeague[id] || 0) >= 1),
    progress: s => [LEAGUE_IDS.filter(id => (s.correctByLeague[id] || 0) >= 1).length, LEAGUE_IDS.length] },

  // Legendák (104-es liga)
  { id: 'legends_1', title: 'Régi idők', desc: 'Találd el az első legendát', tier: 'bronze', icon: '🎖️',
    check: s => (s.correctByLeague[LEGENDS_LEAGUE_ID] || 0) >= 1 },
  { id: 'legends_25', title: 'Hírességek csarnoka', desc: '25 legenda eltalálva', tier: 'silver', icon: '🏛️',
    check: s => (s.correctByLeague[LEGENDS_LEAGUE_ID] || 0) >= 25,
    progress: s => [s.correctByLeague[LEGENDS_LEAGUE_ID] || 0, 25] },
  { id: 'legends_100', title: 'Futballtörténész', desc: '100 legenda eltalálva', tier: 'gold', icon: '📜',
    check: s => (s.correctByLeague[LEGENDS_LEAGUE_ID] || 0) >= 100,
    progress: s => [s.correctByLeague[LEGENDS_LEAGUE_ID] || 0, 100] },
  { id: 'legends_run_10', title: 'Aranykor', desc: '10 helyes válasz egy Legendák játékban', tier: 'silver', icon: '⭐',
    check: s => (s.bestRunByLeague[LEGENDS_LEAGUE_ID] || 0) >= 10 },
];

// (stringként tároljuk, mert a route paraméterek stringek)
// Új liga esetén ide kell felvenni az id-ját
export const LEAGUE_IDS = ['1', '2', '3', '4', '5']; // Premier League, Bundesliga, LaLiga, Serie A, Ligue 1
export const LEGENDS_LEAGUE_ID = LEGENDS_ID || '__nincs_legenda__';

// A legendás achievementek csak akkor látszanak, ha a legendák benne vannak a játékban
export const ACHIEVEMENTS = ALL_ACHIEVEMENTS.filter(
  (a) => LEGENDS_ID || !a.id.startsWith('legends'),
);

// ---- Állapot ----
const defaultState = () => ({
  unlocked: {}, // { [achievementId]: timestamp }
  stats: {
    totalCorrect: 0,
    gamesPlayed: 0,
    correctByDifficulty: { easy: 0, medium: 0, hard: 0 },
    correctByLeague: {},
    bestRunCorrect: 0,
    bestRunByLeague: {},
    bestStreakNoMistake: 0,
    bestLastLifeRun: 0,
    fastestCorrectMs: null,
    dailyCompleted: 0,
    dailyPerfect: 0,
    bestDailyStreak: 0,
  },
  // aktuális játék futás közbeni számlálói
  run: { correct: 0, streakNoMistake: 0, lastLifeRun: 0, byLeague: {} },
});

let state = null;

// ha valamelyik esemény még a betöltés előtt jönne
async function ensureLoaded() {
  if (!state) await loadAchievements();
}

export async function loadAchievements() {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    const saved = raw ? JSON.parse(raw) : {};
    const base = defaultState();
    const st = saved && typeof saved.stats === 'object' && saved.stats ? saved.stats : {};
    state = {
      ...base,
      unlocked: (saved && saved.unlocked) || {},
      stats: {
        ...base.stats,
        ...st,
        // a beágyazott objektumoknál is pótoljuk a hiányzó mezőket
        correctByDifficulty: { ...base.stats.correctByDifficulty, ...(st.correctByDifficulty || {}) },
        correctByLeague: { ...(st.correctByLeague || {}) },
        bestRunByLeague: { ...(st.bestRunByLeague || {}) },
      },
      run: base.run,
    };
  } catch {
    state = defaultState();
  }
  return state;
}

async function save() {
  try {
    const { unlocked, stats } = state;
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ unlocked, stats }));
  } catch {}
}

function evaluate() {
  const newly = [];
  for (const a of ACHIEVEMENTS) {
    if (!state.unlocked[a.id] && a.check(state.stats)) {
      state.unlocked[a.id] = Date.now();
      newly.push(a);
    }
  }
  return newly;
}

// ---- Események (ezeket hívd a játékból) ----

export function startGame() {
  if (!state) state = defaultState();
  state.run = { correct: 0, streakNoMistake: 0, lastLifeRun: 0, byLeague: {} };
}

/**
 * Minden válasz után.
 * @param {object} p { correct: bool, difficulty: 'easy'|'medium'|'hard', leagueId: number,
 *                     timeMs: number, livesLeft: number (válasz UTÁN), timedOut: bool }
 */
export async function onAnswer({ correct, difficulty, leagueId, timeMs, livesLeft, timedOut }) {
  await ensureLoaded();
  leagueId = String(leagueId);
  const s = state.stats, r = state.run;
  if (correct) {
    s.totalCorrect++;
    s.correctByDifficulty[difficulty] = (s.correctByDifficulty[difficulty] || 0) + 1;
    s.correctByLeague[leagueId] = (s.correctByLeague[leagueId] || 0) + 1;
    if (s.fastestCorrectMs === null || timeMs < s.fastestCorrectMs) s.fastestCorrectMs = timeMs;

    r.correct++;
    r.streakNoMistake++;
    if (livesLeft === 1) r.lastLifeRun++;

    r.byLeague[leagueId] = (r.byLeague[leagueId] || 0) + 1;
    s.bestRunByLeague[leagueId] = Math.max(s.bestRunByLeague[leagueId] || 0, r.byLeague[leagueId]);
    s.bestRunCorrect = Math.max(s.bestRunCorrect, r.correct);
    s.bestStreakNoMistake = Math.max(s.bestStreakNoMistake, r.streakNoMistake);
    s.bestLastLifeRun = Math.max(s.bestLastLifeRun, r.lastLifeRun);
  } else if (!timedOut) {
    // rossz válasz = elveszett élet; timeout nem nullázza (nálad az nem visz életet)
    r.streakNoMistake = 0;
  }
  const newly = evaluate();
  await save();
  return newly;
}

export async function onGameEnd() {
  await ensureLoaded();
  state.stats.gamesPlayed++;
  const newly = evaluate();
  await save();
  return newly;
}

/**
 * Daily challenge végén.
 * @param {object} p { correctCount: 0..3, streak: aktuális napi streak }
 */
export async function onDailyChallenge({ correctCount, streak }) {
  await ensureLoaded();
  const s = state.stats;
  s.dailyCompleted++;
  if (correctCount === 3) s.dailyPerfect++;
  s.bestDailyStreak = Math.max(s.bestDailyStreak, streak);
  const newly = evaluate();
  await save();
  return newly;
}

// ---- UI-hoz ----
export function getAchievementList() {
  if (!state) return [];
  return ACHIEVEMENTS.map(a => ({
    ...a,
    unlockedAt: state.unlocked[a.id] || null,
    progress: a.progress ? a.progress(state.stats) : null,
  }));
}

export function getUnlockedCount() {
  if (!state) return 0;
  return ACHIEVEMENTS.filter((a) => state.unlocked[a.id]).length;
}