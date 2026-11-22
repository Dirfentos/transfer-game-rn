import AsyncStorage from '@react-native-async-storage/async-storage';

// A kulcsot ne nevezd át később, különben a mentett streak elveszik.
const STORAGE_KEY = 'dailyChallenge_v1';
// A napi kihívás indulásának napja – ebből lesz a "#1, #2, ..." sorszám.
const LAUNCH_DATE = '2026-11-03';
const DIFFICULTIES = ['easy', 'medium', 'hard'];

// A previous_team_id lehet szám (42), szöveg ("267, 49, 68") vagy üres ("").
// Ez mindig számtömböt ad vissza.
export function parseTeamIds(value) {
  if (value === null || value === undefined || value === '') return [];
  return String(value)
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n) && n > 0);
}

// Helyi dátum "YYYY-MM-DD" formában (nem UTC, hogy éjfélkor váltson a nap).
export function todayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function shiftDays(key, delta) {
  const [y, m, d] = key.split('-').map(Number);
  return todayKey(new Date(y, m - 1, d + delta));
}

// Szövegből szám (FNV-1a hash) – ugyanabból a dátumból mindig ugyanaz jön ki.
function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Determinisztikus véletlengenerátor (mulberry32).
function mulberry32(seed) {
  return function () {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A nap 3 játékosa: [easy, medium, hard]. Mindenkinél ugyanaz,
// amíg a játékoslista ugyanaz.
export function getDailyPlayers(players, dateKey = todayKey()) {
  return DIFFICULTIES.map((diff) => {
    const pool = players
      .filter((p) => String(p.difficulty || '').toLowerCase().trim() === diff)
      .sort((a, b) => Number(a.id) - Number(b.id));
    if (pool.length === 0) return null;
    const rand = mulberry32(hashString(`${dateKey}-${diff}`));
    return pool[Math.floor(rand() * pool.length)];
  });
}

export function getChallengeNumber(dateKey = todayKey()) {
  const [y1, m1, d1] = LAUNCH_DATE.split('-').map(Number);
  const [y2, m2, d2] = dateKey.split('-').map(Number);
  const diff = Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1);
  return Math.round(diff / 86400000) + 1;
}

const MONTHS = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  hu: ['jan.', 'febr.', 'márc.', 'ápr.', 'máj.', 'jún.', 'júl.', 'aug.', 'szept.', 'okt.', 'nov.', 'dec.'],
  de: ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sept.', 'Okt.', 'Nov.', 'Dez.'],
};

// Rövid dátum: "Nov 22" / "nov. 22." / "22. Nov."
export function formatShortDate(dateKey = todayKey(), lang = 'en') {
  const [, m, d] = dateKey.split('-').map(Number);
  const month = (MONTHS[lang] || MONTHS.en)[m - 1];
  if (lang === 'hu') return `${month} ${d}.`;
  if (lang === 'de') return `${d}. ${month}`;
  return `${month} ${d}`;
}

async function load() {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return { lastPlayed: null, current: 0, best: 0, todayResults: null };
}

// Képernyő megnyitásakor: játszott-e ma, mi az eredménye, mennyi a streak.
export async function getDailyState(dateKey = todayKey()) {
  const s = await load();
  const alive = s.lastPlayed === dateKey || s.lastPlayed === shiftDays(dateKey, -1);
  return {
    playedToday: s.lastPlayed === dateKey,
    results: s.lastPlayed === dateKey ? s.todayResults : null,
    current: alive ? s.current : 0,
    best: s.best,
  };
}

// A kör végén hívd meg. results: [true, false, true] = easy, medium, hard eltalálva-e.
// A streak a teljesítéstől nő (nem kell hibátlannak lennie).
export async function saveDailyResult(results, dateKey = todayKey()) {
  const s = await load();
  if (s.lastPlayed === dateKey) return s; // ma már játszott
  const current = s.lastPlayed === shiftDays(dateKey, -1) ? s.current + 1 : 1;
  const next = {
    lastPlayed: dateKey,
    current,
    best: Math.max(s.best, current),
    todayResults: results,
  };
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return next;
}

// Megosztható szöveg (nyelvfüggetlen), pl.:
// Career Path #2
// 🟢🔴🟢
// 🔥 5
export function buildShareText(results, streak, dateKey = todayKey()) {
  const icons = results.map((r) => (r ? '🟢' : '🔴')).join('');
  return `Career Path #${getChallengeNumber(dateKey)}\n${icons}\n🔥 ${streak}`;
}