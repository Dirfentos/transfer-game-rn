// app/api.js
// Minden adat helyben, a bundle-ölt JSON-ból jön.
import { getDailyPlayers } from "./utils/dailyChallenge";
import gameData from "./app/data/export-game-data.json";
import {
  COLLECTION_LEAGUE_IDS,
  NOT_IN_DAILY_LEAGUE_IDS,
} from "./utils/specialLeagues";

const ALL_PLAYERS = Array.isArray(gameData.players) ? gameData.players : [];
const ALL_TEAMS = Array.isArray(gameData.teams) ? gameData.teams : [];
const ALL_TRANSFERS = Array.isArray(gameData.transfers)
  ? gameData.transfers
  : [];

// ---- Indexek: egyszer építjük fel, utána gyors keresés ----

// csapat id -> csapat
const TEAM_BY_ID = new Map(ALL_TEAMS.map((t) => [String(t.id), t]));

// játékos id -> transfer sor (az üres sorokat kihagyjuk)
const TRANSFER_BY_PLAYER = new Map(
  ALL_TRANSFERS.filter((t) => t.player_id !== "" && t.player_id != null).map(
    (t) => [String(t.player_id), t]
  )
);

// játékos ligája = a jelenlegi csapatának ligája
function getPlayerLeagueId(player) {
  const tr = TRANSFER_BY_PLAYER.get(String(player.id));
  if (!tr) return null;
  const team = TEAM_BY_ID.get(String(tr.recent_team_id));
  return team ? String(team.league_id) : null;
}

// liga id -> a liga játékosai
const PLAYERS_BY_LEAGUE = new Map();
ALL_PLAYERS.forEach((p) => {
  const lid = getPlayerLeagueId(p);
  if (!lid) return;
  if (!PLAYERS_BY_LEAGUE.has(lid)) PLAYERS_BY_LEAGUE.set(lid, []);
  PLAYERS_BY_LEAGUE.get(lid).push(p);
});

function getLeaguePlayers(leagueId) {
  if (leagueId == null || leagueId === "") return ALL_PLAYERS;
  return PLAYERS_BY_LEAGUE.get(String(leagueId)) || [];
}

const normDiff = (d) => String(d || "").toLowerCase().trim();

// kisbetű, ékezetek nélkül (Guler -> Güler is megtalálja)
const normalizeText = (s) =>
  String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim();

// Fisher–Yates keverés (új tömböt ad vissza)
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// "Pakli" liga + nehézség szerint: a játékosok egyszer megkeverve,
// sorban húzzuk őket, így addig nincs ismétlés, amíg el nem fogy a pakli.
// Ha elfogyott, újrakeverjük (és az utolsó játékos nem jöhet rögtön újra).
const DECKS = new Map(); // kulcs: "3_hard" -> { ids: [...], index, lastId }

function drawFromDeck(key, pool) {
  let deck = DECKS.get(key);

  if (!deck || deck.index >= deck.ids.length || deck.size !== pool.length) {
    let ids = shuffle(pool.map((p) => String(p.id)));
    const lastId = deck?.lastId;
    if (lastId && ids.length > 1 && ids[0] === lastId) {
      [ids[0], ids[1]] = [ids[1], ids[0]];
    }
    deck = { ids, index: 0, size: pool.length, lastId };
    DECKS.set(key, deck);
  }

  const id = deck.ids[deck.index++];
  deck.lastId = id;
  return pool.find((p) => String(p.id) === id);
}

// ---- 1) Játékos választása liga + nehézség szerint ----
function getRandomPlayer(leagueId, difficulty) {
  const leaguePool = getLeaguePlayers(leagueId);

  let pool = leaguePool;
  // Edzők és Legends: egy gomb van, ezért itt nem szűrünk nehézségre
  const noDifficultyFilter = COLLECTION_LEAGUE_IDS.includes(String(leagueId));
  if (difficulty && !noDifficultyFilter) {
    const diff = normDiff(difficulty);
    const filtered = leaguePool.filter((p) => normDiff(p.difficulty) === diff);
    if (filtered.length) pool = filtered;
  }

  // ha a ligában nincs senki (pl. rossz id), essünk vissza az összesre
  if (!pool.length) {
    console.warn(`Nincs játékos a(z) ${leagueId} ligában – összes játékos`);
    pool = ALL_PLAYERS;
  }

  if (!pool.length) {
    console.warn("Üres player pool – placeholder játékos");
    return {
      id: 0,
      player: "Placeholder",
      difficulty: "easy",
      position: "MF",
      nation: "N/A",
      age: 0,
      shirt: "0",
    };
  }

  return drawFromDeck(`${leagueId}_${normDiff(difficulty)}`, pool);
}

// ---- 2) Csapatlista építése TRANSFERS + TEAMS alapján ----
function buildTeamsForPlayer(player) {
  const tr = TRANSFER_BY_PLAYER.get(String(player.id));
  if (!tr) return [];

  // previous_team_id lehet szám, "1, 2, 3", "–" vagy üres
  // csak a számokat tartjuk meg, minden mást (–, ⚠️, szóköz) eldobunk
  const prevIds = String(tr.previous_team_id ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => /^\d+$/.test(s));

  const allIds = [...prevIds];
  if (tr.recent_team_id !== "" && tr.recent_team_id != null) {
    const recent = TEAM_BY_ID.get(String(tr.recent_team_id));
    // gyűjtőcsapat (Legends, Coaches) nem jelenik meg a pályafutás végén
    if (!recent || !COLLECTION_LEAGUE_IDS.includes(String(recent.league_id))) {
      allIds.push(String(tr.recent_team_id));
    }
  }

  return allIds
    .map((id) => TEAM_BY_ID.get(id))
    .filter(Boolean)
    .map((t) => ({ id: t.id, name: String(t.name).trim() }));
}

// ---- 3) Kör lekérése – EZT hívja a GameScreenInner ----
export async function fetchRound(leagueId, difficulty) {
  const player = getRandomPlayer(leagueId, difficulty);
  const teams = buildTeamsForPlayer(player);

  return {
    player_id: player.id,
    player_name: player.player, // JSON-ban: "player"
    difficulty: normDiff(player.difficulty), // a játékos valódi nehézsége (achievementekhez)
    teams,
    position: player.position,
    nation: player.nation,
    age: player.age,
    shirt: player.shirt,
  };
}

// ---- 4) Tipp ellenőrzése – teljesen helyben ----

// Becenevek: amikor a játékost mindenki másképp ismeri, mint a teljes neve.
// Kulcs: játékos id, érték: elfogadott alternatív nevek.
const NICKNAMES = {
  80002: ["Ronaldo", "R9"], // Ronaldo Nazário (Legends)
};

export async function submitGuess(playerId, guess, elapsedMs) {
  const player = ALL_PLAYERS.find((p) => String(p.id) === String(playerId));

  const realName = player ? player.player : "";
  const g = normalizeText(guess);
  const accepted = [realName, ...(NICKNAMES[playerId] || [])];
  const correct = accepted.some((name) => normalizeText(name) === g);

  return {
    correct,
    expected: realName || "Ismeretlen játékos",
    elapsed_ms: elapsedMs,
  };
}

// ---- 5) Autocomplete – a kiválasztott liga játékosneveire ----
export async function fetchSuggestions(q, leagueId, difficulty) {
  if (!q) return [];

  let pool = getLeaguePlayers(leagueId);
  if (!pool.length) pool = ALL_PLAYERS;

  // "all" esetén nem szűrünk nehézségre
  if (difficulty && difficulty !== "all") {
    const diff = normDiff(difficulty);
    const filtered = pool.filter((p) => normDiff(p.difficulty) === diff);
    if (filtered.length) pool = filtered;
  }

  const qNorm = normalizeText(q);

  return pool
    .filter((p) => normalizeText(p.player).includes(qNorm))
    .slice(0, 8)
    .map((p) => ({ id: p.id, name: p.player }));

}

// ---- 6) Napi kihívás: 3 játékos (könnyű, közepes, nehéz) az összes ligából ----
// Csak olyan játékos jöhet, akinek van megjeleníthető pályafutása
// Az edzők nem kerülnek a napi kihívásba (ott játékosokat kérdezünk)
const DAILY_POOL = ALL_PLAYERS.filter(
  (p) =>
    buildTeamsForPlayer(p).length > 0 &&
    !NOT_IN_DAILY_LEAGUE_IDS.includes(getPlayerLeagueId(p)),
);

export async function fetchDailyRounds(dateKey) {
  return getDailyPlayers(DAILY_POOL, dateKey)
    .filter(Boolean)
    .map((player) => ({
      player_id: player.id,
      player_name: player.player,
      teams: buildTeamsForPlayer(player),
      position: player.position,
      nation: player.nation,
      age: player.age,
      shirt: player.shirt,
    }));
}