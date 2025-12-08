import AsyncStorage from "@react-native-async-storage/async-storage";

const translations = {
  hu: {
    back: "Vissza",
    choose_league: "Válassz ligát",
    league_coming_soon: "Hamarosan elérhető",
    league_selected_choose_difficulty: "Kiválasztva • válaszd ki a nehézséget",
    league_start_game: "Játék indítása",
    game_ask:"Kinek az átigazolása?" ,
    placeholder: "Írd be a játékos nevét...",
    no_result: "Nincs találat",
    guess: "Tipp",
    time_is_up: "Lejárt az idő!",
    new_round: "Új kör",
    correct: "Helyes!",
    wrong: "Nem jó tipp!",
    answer: "Helyes válasz:",
    points_gained: "Szerzett pont:",
    total_points_gained: "Összes pont:",
    time_left: "Maradt idő:",
    close: "Bezár",
    ask_back: "Biztos új kört indítasz?",
    act_point: "A jelenlegi pontszámod",
    goes_null: "nullázódik",
    yes_start: "Igen, indítsd!",
    cancel: "Mégse",
    record: "Rekord",
  },
  en: {
    back: "Back",
    choose_league: "Choose a league",
    league_coming_soon: "Coming soon",
    league_selected_choose_difficulty: "Selected • choose the difficulty",
    league_start_game: "Start game",
    game_ask:"Whose transfer is this?" ,
    placeholder: "Enter player name…",
    no_result: "No result",
    guess: "Guess",
    time_is_up: "Time is up!",
    new_round: "New round",
    correct: "Correct!",
    wrong: "Wrong guess!",
    answer: "Correct answer:",
    points_gained: "Points gained:",
    total_points_gained: "Total points:",
    time_left: "Time remaining:",
    close: "Close",
    ask_back: "Are you sure you want to start a new round?",
    act_point: "Your current points",
    goes_null: "will be reset.",
    yes_start: "Yes, start!",
    cancel: "Cancel",
    record: "Record",
  },

  de: {
    back: "Zurück",
    choose_league: "Wähle eine Liga",
    league_coming_soon: "Bald verfügbar",
    league_selected_choose_difficulty: "Ausgewählt • wähle den Schwierigkeitsgrad",
    league_start_game: "Spiel starten",
    game_ask:"Wessen Transfer ist gemeint?",
    placeholder: "Spielernamen eingeben …",
    no_result: "Keine Treffer",
    guess: "Tipp",
    time_is_up: "Zeit abgelaufen!",
    new_round: "Neue Runde",
    correct: "Richtige Antwort!",
    wrong: "Falscher Tipp.",
    answer: "Richtige Lösung:",
    points_gained: "Erhaltene Punkte:",
    total_points_gained: "Gesamtpunkte:",
    time_left: "Verbleibende Zeit:",
    close: "Schließen",
    ask_back: "Möchtest du wirklich eine neue Runde starten?",
    act_point: "Dein aktueller Punktestand",
    goes_null: "wird zurückgesetzt.",
    yes_start: "Ja, starten!",
    cancel: "Abbrechen",
    record: "Rekord",
  }
};

let currentLang = "en";

export const t = (key) => translations[currentLang][key] ?? key;

export const getLanguage = () => currentLang;

export async function setLanguage(lang) {
  if (!translations[lang]) return;
  currentLang = lang;
  await AsyncStorage.setItem("appLanguage", lang);
}

export async function initLanguage() {
  const saved = await AsyncStorage.getItem("appLanguage");
  if (saved && translations[saved]) {
    currentLang = saved;
  } else {
    currentLang = "en";
  }
}
