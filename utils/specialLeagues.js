// utils/specialLeagues.js
// Különleges ligák, ahol a „jelenlegi csapat” csak egy gyűjtőcsapat
// (pl. „Coaches”), ezért nem mutatjuk a pályafutás végén.

export const COACHES_LEAGUE_ID = "104";

// A legendák jelenleg nincsenek az adatbázisban. Ha visszakerülnek,
// írd ide a ligájuk id-ját (pl. "106"), és a legendás achievementek is megjelennek.
export const LEGENDS_LEAGUE_ID = "106";

export const COLLECTION_LEAGUE_IDS = [COACHES_LEAGUE_ID, LEGENDS_LEAGUE_ID].filter(
  Boolean,
);

// Ezek a ligák nem kerülnek be a napi kihívásba
export const NOT_IN_DAILY_LEAGUE_IDS = [COACHES_LEAGUE_ID];

