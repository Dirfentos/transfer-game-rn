// app/api.js
// Minden adat helyben, a bundle-ölt JSON-ból jön.

import gameData from "./app/data/export-game-data.json";

const ALL_PLAYERS = Array.isArray(gameData.players) ? gameData.players : [];
const ALL_TEAMS = Array.isArray(gameData.teams) ? gameData.teams : [];
const ALL_TRANSFERS = Array.isArray(gameData.transfers)
  ? gameData.transfers
  : [];

// DEBUG: milyen nehézségek vannak a JSON-ban
const diffCounts = {};
ALL_PLAYERS.forEach((p) => {
  const d = String(p.difficulty ?? "(nincs)");
  diffCounts[d] = (diffCounts[d] || 0) + 1;
});
console.log("DIFFICULTY ÉRTÉKEK A JSON-BAN:", diffCounts);
// Véletlen elem
function randomItem(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

// ---- 1) Játékos választása (csak difficulty-ra szűrünk, leagueId-t most hanyagoljuk) ----
function getRandomPlayer(leagueId, difficulty) {
  console.log("KAPOTT DIFFICULTY:", difficulty);
  console.log("ALL_PLAYERS length:", ALL_PLAYERS.length);

  let pool = ALL_PLAYERS;

  if (difficulty) {
    const diff = String(difficulty).toLowerCase().trim();
    const filtered = ALL_PLAYERS.filter(
      (p) => String(p.difficulty || "").toLowerCase().trim() === diff
    );
    if (filtered.length) {
      pool = filtered;
    }
  }

  // ha a szűrés után üres, essünk vissza az összesre
  if (!pool.length && ALL_PLAYERS.length) {
    pool = ALL_PLAYERS;
  }

  // végső fallback – ne dobjunk hibát, csak logoljunk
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

  return randomItem(pool);
}

// ---- 2) Csapatlista építése TRANSFERS + TEAMS alapján ----
function buildTeamsForPlayer(player) {
  // Megkeressük a transfers-ből a sorát
  const tr = ALL_TRANSFERS.find(
    (t) => String(t.player_id) === String(player.id)
  );
  if (!tr) return [];

  // previous_team_id: "1,2,3" -> ["1","2","3"]
  const prevIds = tr.previous_team_id
    ? String(tr.previous_team_id)
        .split(/[,\s]+/)
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  // hozzárakjuk a recent_team_id-t a végére
  const allIds = [
    ...prevIds,
    tr.recent_team_id != null ? String(tr.recent_team_id) : null,
  ].filter(Boolean);

  const teams = allIds
    .map((id) => ALL_TEAMS.find((tm) => String(tm.id) === String(id)))
    .filter(Boolean)
    .map((t) => ({
      id: t.id,
      name: t.name,
    }));

  return teams;
}

// ---- 3) Kör lekérése – EZT hívja a GameScreenInner ----
export async function fetchRound(leagueId, difficulty) {
  const player = getRandomPlayer(leagueId, difficulty);
  const teams = buildTeamsForPlayer(player);

  const round = {
    player_id: player.id,
    player_name: player.player, // JSON-ban: "player"
    teams,
    position: player.position,
    nation: player.nation,
    age: player.age,
    shirt: player.shirt,
  };

  console.log("ROUND FROM FETCHROUND ===>", round);
  return round;
}

// ---- 4) Tipp ellenőrzése – teljesen helyben ----
export async function submitGuess(playerId, guess, elapsedMs) {
  const player = ALL_PLAYERS.find(
    (p) => String(p.id) === String(playerId)
  );

  const realName = player ? player.player : "";
  const correct =
    realName.toLowerCase().trim() === guess.toLowerCase().trim();

  return {
    correct,
    expected: realName || "Ismeretlen játékos",
    elapsed_ms: elapsedMs,
  };
}

// ---- 5) Autocomplete – játékosnevekre ----
export async function fetchSuggestions(q, leagueId, difficulty) {
  if (!q) return [];

  let pool = ALL_PLAYERS;

  // ha minden nehézséget akarsz, hívhatod "all"-lal, ilyenkor nem szűrünk
  if (difficulty && difficulty !== "all") {
    const diff = String(difficulty).toLowerCase().trim();
    const filtered = pool.filter(
      (p) => String(p.difficulty || "").toLowerCase().trim() === diff
    );
    if (filtered.length) pool = filtered;
  }

  const qLower = q.toLowerCase();

  return pool
    .filter((p) => (p.player || "").toLowerCase().includes(qLower))
    .slice(0, 8)
    .map((p) => ({
      id: p.id,
      name: p.player,
    }));
}
