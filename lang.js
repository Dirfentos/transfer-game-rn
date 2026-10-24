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
    scoring_title: "Pontozás",
    scoring_line1: "Minden helyes találatért 100 alap pont jár.",
    scoring_line2: "Ehhez jön bónusz pont, ha 15 másodpercen belül kitalálod a játékost.",
    scoring_line3: "A bónusz 150 ponttal indul, és minden eltelt másodperccel 10 ponttal csökken(pl. 5 mp → 100 bónusz, 0 mp → 150 bónusz).",
    scoring_line4: "Minden egyes segítség felhasználása 25 pontot von le.",
    enough_question: "Ma már elfogyott a 15 kérdésed ezen a nehézségen.",
    come_back: "Gyere vissza holnap, vagy válassz másik nehézséget / ligát.",
    dunno: "Nem tudom",
    next: "Tovább",
    notifications_dailyTitle: "Career Path",
    notifications_dailyBody: "Elérhető a napi 15 kérdésed, ma vajon mennyit találsz el?",
    easy: "Könnyű",
    medium: "Közepes",
    hard: "Nehéz",
    nodata: "Nincs Adat",
    position: "Poszt",
    nation: "Nemzet",
    age: "Kor",
    number: "Mezszám",
    watch_ad_extra_round: "Nézz meg egy reklámot 15 újabb kérdésért",
    privacy_settings: "Adatvédelmi beállítások",
    points: "Pont",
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
    scoring_title: "Point System",
    scoring_line1: "Correct answer gives 100 base points.",
    scoring_line2: "You can earn up to 150 bonus points if you answer within 15 seconds.",
    scoring_line3: "The bonus drops by 10 points every second (e.g. 5 seconds → 100 bonus, 0 seconds → 150 bonus).",
    scoring_line4: "Each hint you use deducts 25 points.",
    enough_question: "You have used all 15 questions for this difficulty today.",
    come_back: "Come back tomorrow or choose another difficulty / league.",
    dunno: "Don't know",
    next: "Next",
    notifications_dailyTitle: "Career Path",
    notifications_dailyBody: "Your daily 15 questions are ready. How many will you get right today?",
    easy: "Easy",
    medium: "Medium",
    hard: "Hard",
    nodata: "No Data",
    position: "Position",
    nation: "Nation",
    age: "Age",
    number: "Number",
    watch_ad_extra_round: "Watch an ad for 15 more questions",
    privacy_settings: "Privacy Settings",
    points: "Points",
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
    scoring_title: "Punktesystem",
    scoring_line1: "Eine richtige Antwort bringt 100 Basispunkte.",
    scoring_line2: "Du kannst bis zu 150 Bonuspunkte erhalten, wenn du innerhalb von 15 Sekunden antwortest.",
    scoring_line3: "Der Bonus verringert sich jede Sekunde um 10 Punkte (z.B. 5 Sekunden → 100 Bonuspunkte, 0 Sekunden → 150 Bonuspunkte).",
    scoring_line4: "Jede genutzte Hilfe zieht 25 Punkte ab.",
    enough_question: "Du hast heute bereits alle 15 Fragen für diese Schwierigkeitsstufe benutzt.",
    come_back: "Komm morgen wieder oder wähle eine andere Schwierigkeitsstufe / Liga.",
    dunno: "Weiß ich nicht",
    next: "Weiter",
    notifications_dailyTitle: "Career Path",
    notifications_dailyBody: "Deine 15 täglichen Fragen sind bereit. Wie viele wirst du heute richtig beantworten?",
    easy: "Leicht",
    medium: "Mittel",
    hard: "Schwer",
    nodata: "Keine Data",
    position: "Position",
    nation: "Nationalität",
    age: "Alter",
    number: "Rückennummer",
    watch_ad_extra_round: "Sieh dir eine Werbung an für 15 weitere Fragen",
    privacy_settings: "Datenschutzeinstellungen",
    points: "Punkte",
  }
};

let currentLang = "en";

// Alap fordító függvény – kap opcionális lang paramétert
export const tCore = (key, lang = currentLang) =>
  translations[lang]?.[key] ?? key;

// Jelenlegi nyelv leolvasása
export const getLanguage = () => currentLang;

// Nyelv beállítása + mentés
export async function setLanguage(lang) {
  if (!translations[lang]) return;
  currentLang = lang;
  await AsyncStorage.setItem("appLanguage", lang);
}

// Nyelv inicializálása induláskor
export async function initLanguage() {
  const saved = await AsyncStorage.getItem("appLanguage");
  if (saved && translations[saved]) {
    currentLang = saved;
  } else {
    currentLang = "en";
  }
}

