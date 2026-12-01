// utils/specialLeagues.js
// Különleges ligák, ahol a „jelenlegi csapat” csak egy gyűjtőcsapat
// (pl. „Legends”, „Coaches”), ezért nem mutatjuk a pályafutás végén.

export const LEGENDS_LEAGUE_ID = "104";

// TODO: írd át az edzős liga valódi id-jára az adatbázisból (leagues tábla)
export const COACHES_LEAGUE_ID = "108";

export const COLLECTION_LEAGUE_IDS = [LEGENDS_LEAGUE_ID, COACHES_LEAGUE_ID];

// Ezek a ligák nem kerülnek be a napi kihívásba
export const NOT_IN_DAILY_LEAGUE_IDS = [COACHES_LEAGUE_ID];