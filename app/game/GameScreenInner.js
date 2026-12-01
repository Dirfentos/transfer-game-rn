import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { fetchRound, fetchSuggestions, submitGuess } from "../../api";
import transferIcon from "../../assets/transfer_icon.png";
import { useRewardedAd } from "../../hooks/useRewardedAd";
import { useLanguage } from "../../langContext";
import { registerGameAndMaybeAsk } from "../../utils/review";
import { startGame, onAnswer, onGameEnd } from "../../utils/achievements";
import { AchievementToast } from "../../components/AchievementsUI";
import { COACHES_LEAGUE_ID } from "../../utils/specialLeagues";


const ROUND_TIME = 15000; // 15 mp
const HINT_PENALTY = 25;
const MAX_LIVES = 3; // ennyi élettel indul egy játék
const MAX_REVIVES = 1; // ennyiszer lehet reklámmal +1 életet kérni egy játékban

// idő formázása
function formatMs(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const seconds = totalSec.toString().padStart(2, "0");
  return `00:${seconds}`;
}

// név normalizálása: kisbetű, ékezetek nélkül
const normalizeName = (s) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

// teljes név / vezetéknév egyezés
const isNameMatch = (expectedFullName, guess) => {
  const nExpected = normalizeName(expectedFullName);
  const nGuess = normalizeName(guess);

  if (!nExpected || !nGuess) return false;
  if (nExpected === nGuess) return true;

  const expectedLast = nExpected.split(" ").slice(-1)[0];
  const guessLast = nGuess.split(" ").slice(-1)[0];

  return expectedLast && expectedLast === guessLast;
};

export default function GameScreenInner({ leagueId, difficulty }) {
  const router = useRouter();
  const { t } = useLanguage();

  const [loading, setLoading] = useState(true);
  const [round, setRound] = useState(null);
  const [guess, setGuess] = useState("");
  const [result, setResult] = useState(null); // { correct, expected, scoreGain?, finalScore?, source? }

  const [suggestions, setSuggestions] = useState([]);
  const [openSug, setOpenSug] = useState(false);

  const [timeLeft, setTimeLeft] = useState(ROUND_TIME);
  const timerRef = useRef(null);
  const startRef = useRef(null);

  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);

  const [isGuessDisabled, setIsGuessDisabled] = useState(false);
  const [showConfirmReset, setShowConfirmReset] = useState(false);
  const [hasGuessedThisRound, setHasGuessedThisRound] = useState(false);

  const [keyboardOffset, setKeyboardOffset] = useState(0);
  const debounceRef = useRef(null);

  // életek
  const [lives, setLives] = useState(MAX_LIVES);
  const [revivesUsed, setRevivesUsed] = useState(0);
  const [showGameOver, setShowGameOver] = useState(false);
  // jutalmazott reklám (+1 élet)
  const { loaded: adLoaded, show: showRewardedAd } = useRewardedAd();
  const [reviveTrigger, setReviveTrigger] = useState(0);
  // értékeléskérés: játékonként csak egyszer vizsgáljuk
  const reviewCheckedRef = useRef(false);
  // újonnan feloldott achievementek (toast sor)
  const [newAch, setNewAch] = useState([]);
  const pushAch = (list) => {
    if (list?.length) setNewAch((q) => [...q, ...list]);
  };

  // hint boxok (4 darab)
  const [visibleHints, setVisibleHints] = useState([
    false,
    false,
    false,
    false,
  ]);
  const [usedHints, setUsedHints] = useState(0);

  // ----- Hint felfedése: csak számol, NEM von le azonnal -----
  const revealHint = (index) => {
    if (!round) return;

    setVisibleHints((prev) => {
      if (prev[index]) return prev; // már nyitva, ne számoljuk újra
      const copy = [...prev];
      copy[index] = true;
      return copy;
    });

    setUsedHints((prev) => prev + 1);
  };

  // ----- Liga rekord betöltése (AsyncStorage) -----
  useEffect(() => {
    async function loadHighScore() {
      try {
        const raw = await AsyncStorage.getItem("leagueHighScores");
        if (!raw) {
          setHighScore(0);
          return;
        }
        const obj = JSON.parse(raw);
        const key = `${leagueId}_${difficulty}`;
        setHighScore(obj[key] || 0);
      } catch (err) {
        console.log("Failed to load highscore", err);
        setHighScore(0);
      }
    }

    loadHighScore();
  }, [leagueId, difficulty]);

  // ----- Billentyűzet figyelése -----
  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const onShow = (e) => {
      const height = e.endCoordinates?.height ?? 0;
      setKeyboardOffset(height * 0.3);
    };

    const onHide = () => {
      setKeyboardOffset(0);
    };

    const subShow = Keyboard.addListener(showEvent, onShow);
    const subHide = Keyboard.addListener(hideEvent, onHide);

    return () => {
      subShow.remove();
      subHide.remove();
    };
  }, []);

  // ----- Timer -----
  const stopTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const startTimer = () => {
    stopTimer();
    setTimeLeft(ROUND_TIME);
    startRef.current = Date.now();
    timerRef.current = setInterval(() => {
      const elapsed = Date.now() - startRef.current;
      const remain = ROUND_TIME - elapsed;
      if (remain <= 0) {
        setTimeLeft(0);
        stopTimer();
      } else {
        setTimeLeft(remain);
      }
    }, 100);
  };

  useEffect(() => {
    return () => stopTimer();
  }, []);

  const handleBack = () => {
    if (router.canGoBack && router.canGoBack()) {
      router.back();
    } else {
      router.replace("/leagues");
    }
  };

  // ----- Round betöltés -----
  const loadRound = async (retry = 0) => {
    setLoading(true);
    try {
      const data = await fetchRound(leagueId, difficulty);

      setRound(data);
      setResult(null);
      setGuess("");
      setSuggestions([]);
      setOpenSug(false);
      setIsGuessDisabled(false);
      setHasGuessedThisRound(false);
      setVisibleHints([false, false, false, false]);
      setUsedHints(0);
      startTimer();
    } catch (e) {
      console.log("loadRound error", e);
      if (retry < 3) {
        return loadRound(retry + 1);
      }
      setRound(null);
    } finally {
      setLoading(false);
    }
  };

  // ----- Folyamatban lévő játék mentése ligánként + nehézségenként -----
  // Ha a játékos kilép a ligaválasztóba, majd visszajön, innen folytatja:
  // pontszám, életek, újraélesztések és a még meg nem válaszolt kérdés.
  const RUN_KEY = `runState_${leagueId}_${difficulty}`;
  const [runLoaded, setRunLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    const restoreRun = async () => {
      let saved = null;
      try {
        const raw = await AsyncStorage.getItem(RUN_KEY);
        saved = raw ? JSON.parse(raw) : null;
      } catch (e) {
        console.log("restoreRun error", e);
      }
      if (!active) return;

      if (!saved) {
        setRunLoaded(true);
        startGame();
        loadRound();
        return;
      }

      let restoredLives = saved.lives ?? MAX_LIVES;
      let restoredRevives = saved.revivesUsed ?? 0;
      // Ha a reklám közben újratöltődött a képernyő (friss, 2 percen belüli
      // jelölés), megadjuk a +1 életet, ami a reklámért járt.
      const adFresh =
        saved.adPendingTs && Date.now() - saved.adPendingTs < 2 * 60 * 1000;
      if (adFresh && restoredLives <= 0) {
        restoredLives = 1;
        restoredRevives += 1;
      }

      setScore(saved.score || 0);
      setLives(restoredLives);
      setRevivesUsed(restoredRevives);
      setRunLoaded(true);

      if (restoredLives <= 0) {
        // vége volt a játéknak: a „Game over” ablak fogadja
        setLoading(false);
        setShowGameOver(true);
        if (saved.round) {
          setRound(saved.round);
          setHasGuessedThisRound(true);
          setIsGuessDisabled(true);
        }
        return;
      }

      if (saved.round && !saved.guessed) {
        // a félbehagyott kérdés folytatódik (ugyanazokkal a megnyitott segítségekkel)
        setRound(saved.round);
        setVisibleHints(saved.visibleHints || [false, false, false, false]);
        setUsedHints(saved.usedHints || 0);
        setHasGuessedThisRound(false);
        setIsGuessDisabled(false);
        setLoading(false);
        startTimer();
      } else {
        loadRound();
      }
    };
    restoreRun();
    return () => {
      active = false;
    };
  }, [leagueId, difficulty]);

  // minden változáskor elmentjük az állást
  useEffect(() => {
    if (!runLoaded) return;
    AsyncStorage.setItem(
      RUN_KEY,
      JSON.stringify({
        score,
        lives,
        revivesUsed,
        round,
        guessed: hasGuessedThisRound,
        visibleHints,
        usedHints,
      }),
    ).catch((e) => console.log("saveRun error", e));
  }, [
    runLoaded,
    score,
    lives,
    revivesUsed,
    round,
    hasGuessedThisRound,
    visibleHints,
    usedHints,
  ]);

  // ----- Élet levonása rossz tipp / „Nem tudom” után -----
  // Visszaadja az új életszámot.
  const loseLife = () => {
    const newLives = Math.max(0, lives - 1);
    setLives(newLives);
    return newLives;
  };

  // ----- Új játék: pont, életek, újraélesztések nullázása -----
  const startNewGame = () => {
    reviewCheckedRef.current = false;
    startGame();
    setShowGameOver(false);
    setScore(0);
    setLives(MAX_LIVES);
    setRevivesUsed(0);
    loadRound();
  };

  // ----- Reklám végignézése után: +1 élet -----
  const grantExtraLife = () => {
    setLives(1);
    setRevivesUsed((n) => n + 1);
    setShowGameOver(false);
    setReviveTrigger((n) => n + 1);
  };

  // ----- Értékeléskérés a játék végén -----
  // Csak új rekordnál kérünk (jó élmény), és a review.js-ben lévő
  // feltételek (min. 5 játék, 60 nap szünet) is teljesülnek.
  useEffect(() => {
    if (!showGameOver || reviewCheckedRef.current) return;
    reviewCheckedRef.current = true;
    onGameEnd().then(pushAch);
    const isNewRecord = score > 0 && score >= highScore;
    const timer = setTimeout(() => registerGameAndMaybeAsk(isNewRecord), 1000);
    return () => clearTimeout(timer);
  }, [showGameOver]);

  // Az új kört csak a state frissülése után töltjük be
  useEffect(() => {
    if (reviveTrigger > 0) {
      loadRound();
    }
  }, [reviveTrigger]);

  // ----- Tipp beküldése -----
  const handleSubmitGuess = async () => {
    if (!round) return;
    if (isGuessDisabled) return;

    const finalGuess = guess.trim();
    if (!finalGuess) return;

    setHasGuessedThisRound(true);
    setIsGuessDisabled(true); // egy körben csak egyszer lehet tippelni

    stopTimer();
    const elapsedMs = ROUND_TIME - timeLeft;
    const elapsedSec = Math.max(0, Math.floor(elapsedMs / 1000));

    try {
      const data = await submitGuess(round.player_id, finalGuess, elapsedMs);
      let updatedResult = data;

      if (!data.correct && data.expected) {
        if (isNameMatch(data.expected, finalGuess)) {
          updatedResult = { ...data, correct: true };
        }
      }

      if (updatedResult.correct) {
        const bonus = Math.max(150 - elapsedSec * 10, 0);
        const baseScore = 100 + bonus; // alappont idővel
        const hintsPenalty = usedHints * HINT_PENALTY;
        const scoreGain = Math.max(0, baseScore - hintsPenalty);
        const newScore = score + scoreGain;
        setScore(newScore);

        try {
          const raw = await AsyncStorage.getItem("leagueHighScores");
          let leagueScores = {};
          try {
            leagueScores = raw ? JSON.parse(raw) : {};
          } catch {
            leagueScores = {};
          }

          const key = `${leagueId}_${difficulty}`;
          const currentHigh = leagueScores[key] || 0;

          if (newScore > currentHigh) {
            leagueScores[key] = newScore;
            await AsyncStorage.setItem(
              "leagueHighScores",
              JSON.stringify(leagueScores),
            );
            setHighScore(newScore);
          }
        } catch (err) {
          console.log("Failed to update highscore", err);
        }

        updatedResult = {
          ...updatedResult,
          scoreGain, // végső pont, levonás után
          baseScore, // opcionálisan kiírható
          hintsPenalty, // opcionálisan kiírható
          finalScore: newScore,
          source: "guess",
        };
        onAnswer({
          correct: true,
          difficulty: round.difficulty || difficulty,
          leagueId,
          timeMs: elapsedMs,
          livesLeft: lives,
          timedOut: false,
        }).then(pushAch);
      } else {
        const livesLeft = loseLife();
        updatedResult = {
          ...updatedResult,
          finalScore: score,
          livesLeft,
          source: "guess",
        };
        onAnswer({
          correct: false,
          difficulty: round.difficulty || difficulty,
          leagueId,
          timeMs: elapsedMs,
          livesLeft,
          timedOut: false,
        }).then(pushAch);
      }

      setResult(updatedResult);
      setOpenSug(false);
    } catch (err) {
      console.log("submitGuess error", err);
    }
  };

  // ----- „Nem tudom” -----
  const handleIDontKnow = async () => {
    if (!round) return;
    if (isGuessDisabled) return;

    setHasGuessedThisRound(true);
    setIsGuessDisabled(true);
    stopTimer();

    try {
      const livesLeft = loseLife();
      const updatedResult = {
        correct: false,
        expected: round.player_name,
        finalScore: score,
        livesLeft,
        source: "idontknow",
      };
      onAnswer({
        correct: false,
        difficulty: round.difficulty || difficulty,
        leagueId,
        timeMs: ROUND_TIME - timeLeft,
        livesLeft,
        timedOut: false,
      }).then(pushAch);

      setResult(updatedResult);
      setOpenSug(false);
    } catch (e) {
      console.log("idontknow error", e);
    }
  };

  // ----- Autocomplete -----
  useEffect(() => {
    const q = guess.trim();
    if (q.length < 2) {
      setSuggestions([]);
      setOpenSug(false);
      return;
    }

    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    debounceRef.current = setTimeout(async () => {
      try {
        const data = await fetchSuggestions(q, leagueId, "all");

        if (
          data.length === 1 &&
          data[0].name.toLowerCase().trim() === q.toLowerCase()
        ) {
          setSuggestions([]);
          setOpenSug(false);
          return;
        }

        setSuggestions(data);
        setOpenSug(data.length > 0);
      } catch (err) {
        console.log("suggestions error", err);
        setSuggestions([]);
        setOpenSug(false);
      }
    }, 300);

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, [guess, leagueId, difficulty]);

  // ----- Popup bezárás / új kör a popupból -----
  // Ha elfogytak az életek, a popup után a „Vége” ablak jön
  const closeResult = () => {
    setResult(null);
    if (lives <= 0) setShowGameOver(true);
  };

  const nextRoundFromPopup = () => {
    setResult(null);
    if (lives <= 0) {
      setShowGameOver(true);
      return;
    }
    loadRound();
  };

  // Reklám indítása a „Vége” ablakból
  const handleWatchAdForLife = async () => {
    setShowGameOver(false);
    // jelölés arra az esetre, ha a reklám alatt újratöltődne a képernyő
    try {
      await AsyncStorage.setItem(
        RUN_KEY,
        JSON.stringify({
          score,
          lives,
          revivesUsed,
          round,
          guessed: true,
          adPendingTs: Date.now(),
        }),
      );
    } catch {}
    setTimeout(() => showRewardedAd(grantExtraLife), 400);
  };

  const canRevive = adLoaded && revivesUsed < MAX_REVIVES;

  // ----- Új játék (reset popup – opcionális) -----
  const handleNewGameClick = () => {
    if (score > 0 && !hasGuessedThisRound) {
      setShowConfirmReset(true);
    } else {
      setScore(0);
      loadRound();
    }
  };

  // ----- Loading / no data -----
  if (loading) {
    return (
      <View style={styles.loaderWrapper}>
        <ActivityIndicator size="large" color="#60a5fa" />
      </View>
    );
  }

  if (!round?.teams?.length) {
    return (
      <View style={styles.noDataWrapper}>
        <Text style={styles.noDataText}>{t("nodata")}</Text>
      </View>
    );
  }

  // A toast mindig a legfelső rétegben jelenjen meg (a Modal minden mást eltakar)
  const toast = <AchievementToast queue={newAch} onDone={setNewAch} />;

  // ----- UI -----
  return (
    <View style={[styles.root, { paddingBottom: 24 + keyboardOffset }]}>
      <Pressable
        onPress={handleBack}
        style={({ pressed }) => [
          styles.backButton,
          pressed && styles.backButtonPressed,
        ]}
      >
        <Text style={styles.backButtonText}>{t("back")}</Text>
      </Pressable>

      {/* Idő + pontszám buborékok */}
      <View style={styles.topRightInfo}>
        <View
          style={[
            styles.infoPill,
            timeLeft > 5000 ? styles.timeSafe : styles.timeDanger,
          ]}
        >
          <Text style={styles.infoText}>⏱ {formatMs(timeLeft)}</Text>
        </View>

        <View style={[styles.infoPill, styles.scorePill]}>
          <Text style={styles.infoText}>⭐ {score}</Text>
        </View>

        <View style={[styles.infoPill, styles.highScorePill]}>
          <Text style={styles.infoText}>🏆 {highScore}</Text>
        </View>
      </View>

      {/* Sötét box */}
      <View style={styles.box}>
        <Text style={styles.livesRow}>
          {"❤️".repeat(lives)}
          {"🖤".repeat(Math.max(0, MAX_LIVES - lives))}
        </Text>
        <Text style={styles.boxTitle}>
          {String(leagueId) === COACHES_LEAGUE_ID
            ? t("game_ask_coach")
            : t("game_ask")}
        </Text>

        <View style={styles.transferRow}>
          {round.teams.map((team, idx) => (
            <View key={`${team.id}-${idx}`} style={styles.transferItem}>
              {idx > 0 && (
                <Image
                  source={transferIcon}
                  style={styles.transferIcon}
                  resizeMode="contain"
                />
              )}
              <Text style={styles.transferText}>{team.name}</Text>
            </View>
          ))}
        </View>

        {/* Hint boxok */}
        <View style={styles.hintsRow}>
          {/* Position */}
          <Pressable
            onPress={() => {
              if (!round?.position) return;
              revealHint(0);
            }}
            style={[styles.hintBox, visibleHints[0] && styles.hintBoxActive]}
          >
            <Text
              style={styles.hintBoxLabel}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
            >
              {t("position")}
            </Text>
            {visibleHints[0] && (
              <Text style={styles.hintBoxText}>{round.position}</Text>
            )}
          </Pressable>

          {/* Nation */}
          <Pressable
            onPress={() => {
              if (!round?.nation) return;
              revealHint(1);
            }}
            style={[styles.hintBox, visibleHints[1] && styles.hintBoxActive]}
          >
            <Text
              style={styles.hintBoxLabel}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
            >
              {t("nation")}
            </Text>
            {visibleHints[1] && (
              <Text style={styles.hintBoxText}>{round.nation}</Text>
            )}
          </Pressable>

          {/* Age */}
          <Pressable
            onPress={() => {
              if (!round?.age) return;
              revealHint(2);
            }}
            style={[styles.hintBox, visibleHints[2] && styles.hintBoxActive]}
          >
            <Text
              style={styles.hintBoxLabel}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
            >
              {t("age")}
            </Text>
            {visibleHints[2] && (
              <Text style={styles.hintBoxText}>{round.age}</Text>
            )}
          </Pressable>

          {/* Shirt */}
          <Pressable
            onPress={() => {
              if (!round?.shirt) return;
              revealHint(3);
            }}
            style={[styles.hintBox, visibleHints[3] && styles.hintBoxActive]}
          >
            <Text
              style={styles.hintBoxLabel}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
            >
              {t("number")}
            </Text>
            {visibleHints[3] && (
              <Text style={styles.hintBoxText}>{round.shirt}</Text>
            )}
          </Pressable>
        </View>

        {/* Input + autocomplete */}
        <View style={styles.form}>
          <View style={styles.inputWrapper}>
            <TextInput
              value={guess}
              disableFullscreenUI={true}
              onChangeText={(text) => setGuess(text)}
              placeholder={t("placeholder")}
              editable={!isGuessDisabled}
              style={[styles.input, isGuessDisabled && styles.inputDisabled]}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="go"
              onSubmitEditing={handleSubmitGuess}
            />

            {openSug && (
              <View style={styles.suggestionsContainer}>
                {suggestions.length === 0 ? (
                  <View style={styles.suggestionItem}>
                    <Text style={styles.suggestionEmpty}>{t("no_result")}</Text>
                  </View>
                ) : (
                  <ScrollView style={{ maxHeight: 200 }}>
                    {suggestions.map((s, idx) => (
                      <Pressable
                        key={s.id ?? s.name + idx}
                        onPress={() => {
                          Keyboard.dismiss();
                          setGuess(s.name);
                          setOpenSug(false);
                        }}
                        style={styles.suggestionItem}
                      >
                        <Text style={styles.suggestionText}>{s.name}</Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                )}
              </View>
            )}
          </View>
        </View>
      </View>

      {/* Gombok a box alatt – Tippelj + Nem tudom */}
      <View style={styles.buttonsRow}>
        {hasGuessedThisRound ? (
          <Pressable
            onPress={nextRoundFromPopup}
            style={[styles.mainButton, styles.mainButtonActive]}
          >
            <Text style={styles.mainButtonText}>
              {lives <= 0 ? t("game_over") : t("next")}
            </Text>
          </Pressable>
        ) : (
        <>
        <Pressable
          onPress={handleSubmitGuess}
          disabled={isGuessDisabled}
          style={[
            styles.mainButton,
            isGuessDisabled
              ? styles.mainButtonDisabled
              : styles.mainButtonActive,
          ]}
        >
          <Text style={styles.mainButtonText}>{t("guess")}</Text>
        </Pressable>

        <Pressable onPress={handleIDontKnow} style={styles.secondaryButton}>
          <Text style={styles.secondaryButtonText}>{t("dunno")}</Text>
        </Pressable>
        </>
        )}
      </View>

      {/* Felugró ablak a találat után */}
      {result && (
        <Modal
          visible
          transparent
          statusBarTranslucent={true}
          animationType="fade"
          onRequestClose={closeResult}
        >
          <View style={styles.modalOverlay}>
            <View
              style={[
                styles.modalContent,
                result.correct ? styles.modalCorrect : styles.modalWrong,
              ]}
            >
              <Text style={styles.modalIcon}>
                {result.correct
                  ? "✅"
                  : result.source === "idontknow"
                    ? "🤷"
                    : "❌"}
              </Text>

              {result.source !== "idontknow" && (
                <Text
                  style={[
                    styles.modalTitle,
                    result.correct
                      ? styles.modalTitleCorrect
                      : styles.modalTitleWrong,
                  ]}
                >
                  {result.correct ? t("correct") : t("wrong")}
                </Text>
              )}

              {!result.correct && (
                <Text style={styles.modalText}>
                  {t("answer")}{" "}
                  <Text style={styles.modalBold}>{result.expected}</Text>
                </Text>
              )}

              {result.correct && typeof result.scoreGain === "number" && (
                <Text style={styles.modalText}>
                  {t("points_gained")}{" "}
                  <Text style={styles.modalBold}>{result.scoreGain}</Text>
                </Text>
              )}

              <Text style={[styles.modalText, { marginTop: 4 }]}>
                {t("total_points_gained")}{" "}
                <Text style={styles.modalBold}>{result.finalScore ?? 0}</Text>
              </Text>

              {!result.correct && typeof result.livesLeft === "number" && (
                <Text style={styles.modalText}>
                  {t("lives_left")}{" "}
                  <Text style={styles.modalBold}>
                    {"❤️".repeat(result.livesLeft) || "0"}
                  </Text>
                </Text>
              )}

              <View style={styles.modalButtonsRow}>
                <Pressable
                  onPress={nextRoundFromPopup}
                  style={styles.modalPrimaryButton}
                >
                  <Text style={styles.modalPrimaryButtonText}>
                    {lives <= 0 ? t("game_over") : t("next")}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={closeResult}
                  style={styles.modalSecondaryButton}
                >
                  <Text style={styles.modalSecondaryButtonText}>
                    {t("close")}
                  </Text>
                </Pressable>
              </View>
            </View>
            {toast}
          </View>
        </Modal>
      )}

      {/* Új kör megerősítő popup – opcionális */}
      <Modal
        visible={showConfirmReset}
        transparent
        animationType="fade"
        statusBarTranslucent={true}
        onRequestClose={() => setShowConfirmReset(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, styles.modalConfirm]}>
            <Text style={styles.modalTitle}>{t("ask_back")}</Text>
            <Text style={styles.modalText}>
              {t("act_point")}{" "}
              <Text style={styles.modalBold}>{t("goes_null")}</Text>.
            </Text>

            <View style={styles.modalButtonsRow}>
              <Pressable
                onPress={() => {
                  setShowConfirmReset(false);
                  setScore(0);
                  loadRound();
                }}
                style={[styles.modalPrimaryButton, styles.modalDangerButton]}
              >
                <Text style={styles.modalPrimaryButtonText}>
                  {t("yes_start")}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setShowConfirmReset(false)}
                style={styles.modalSecondaryButton}
              >
                <Text style={styles.modalSecondaryButtonText}>
                  {t("cancel")}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Vége a játéknak popup */}
      <Modal
        visible={showGameOver}
        transparent
        animationType="fade"
        statusBarTranslucent={true}
        onRequestClose={() => setShowGameOver(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, styles.modalConfirm]}>
            <Text style={styles.modalIcon}>💔</Text>
            <Text style={styles.modalTitle}>{t("game_over")}</Text>
            <Text style={styles.modalText}>
              {t("final_score")}{" "}
              <Text style={styles.modalBold}>{score}</Text>
            </Text>
            {score > 0 && score >= highScore && (
              <Text style={[styles.modalText, styles.modalTitleCorrect]}>
                🏆 {t("new_record")}
              </Text>
            )}

            {canRevive && (
              <Pressable
                onPress={handleWatchAdForLife}
                style={({ pressed }) => [
                  styles.adButton,
                  pressed && styles.adButtonPressed,
                ]}
              >
                <Text style={styles.adButtonText}>
                  ▶ {t("watch_ad_extra_life")}
                </Text>
              </Pressable>
            )}

            <View style={styles.modalButtonsRow}>
              <Pressable
                onPress={startNewGame}
                style={styles.modalPrimaryButton}
              >
                <Text style={styles.modalPrimaryButtonText}>
                  {t("new_game")}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  setShowGameOver(false);
                  router.replace("/leagues");
                }}
                style={styles.modalSecondaryButton}
              >
                <Text style={styles.modalSecondaryButtonText}>{t("back")}</Text>
              </Pressable>
            </View>
          </View>
          {showGameOver && !result && toast}
        </View>
      </Modal>

      {!result && !showGameOver && toast}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "transparent",
    alignItems: "center",
    justifyContent: "flex-start",
    paddingTop: 0,
  },
  backButton: {
    position: "absolute",
    top: 40,
    left: 20,
    zIndex: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    paddingHorizontal: 18,
    borderRadius: 999,
    backgroundColor: "rgba(15,23,42,0.85)",
    borderWidth: 1,
    borderColor: "rgba(148,163,184,0.5)",
    shadowColor: "#000",
    shadowOpacity: 0.3,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  backButtonPressed: {
    opacity: 0.8,
    transform: [{ translateY: 1 }],
  },
  backButtonText: {
    color: "white",
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
  },
  loaderWrapper: {
    flex: 1,
    backgroundColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },
  noDataWrapper: {
    flex: 1,
    backgroundColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },
  noDataText: {
    color: "#e5e7eb",
    fontSize: 16,
  },
  topRightInfo: {
    position: "absolute",
    top: 40,
    right: 20,
    flexDirection: "row",
    alignItems: "center",
    columnGap: 8,
  },
  infoPill: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
    backgroundColor: "rgba(15,23,42,0.9)",
  },
  timeSafe: {
    borderColor: "rgba(148,163,253,0.4)",
  },
  timeDanger: {
    backgroundColor: "rgba(127,29,29,0.95)",
    borderColor: "rgba(248,113,113,0.7)",
  },
  scorePill: {
    borderColor: "rgba(52,211,153,0.5)",
  },
  highScorePill: {
    borderColor: "rgba(234,179,8,0.6)",
  },
  infoText: {
    fontSize: 13,
    color: "#e5e7eb",
  },
  box: {
    width: "96%",
    maxWidth: 900,
    padding: 24,
    marginTop: 80,
    marginBottom: 16,
    backgroundColor: "rgba(15,23,42,0.86)",
    borderRadius: 30,
    borderWidth: 1,
    borderColor: "rgba(148,163,253,0.18)",
  },
  livesRow: {
    fontSize: 18,
    textAlign: "center",
    marginBottom: 6,
    letterSpacing: 2,
  },
  boxTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#e5e7eb",
    marginBottom: 10,
    textAlign: "center",
  },
  transferRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    flexWrap: "wrap",
    marginBottom: 18,
  },
  transferItem: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 1,
  },
  transferIcon: {
    width: 24,
    height: 24,
    marginRight: 1,
  },
  transferText: {
    fontSize: 20,
    fontWeight: "500",
    color: "#e5e7eb",
    textAlign: "center",
  },
  form: {
    alignItems: "center",
  },
  inputWrapper: {
    width: "100%",
    position: "relative",
  },
  input: {
    width: "100%",
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(148,163,253,0.45)",
    fontSize: 15,
    backgroundColor: "#ffffff",
    color: "#111827",
    textAlign: "center",
  },
  inputDisabled: {
    backgroundColor: "#e5e7eb",
  },
  suggestionsContainer: {
    marginTop: 6,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#111827",
    backgroundColor: "#020817",
    overflow: "hidden",
  },
  suggestionItem: {
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  suggestionText: {
    fontSize: 14,
    color: "#e5e7eb",
    textAlign: "center",
  },
  suggestionEmpty: {
    fontSize: 13,
    color: "#9ca3af",
    textAlign: "center",
  },
  timeUpText: {
    marginTop: 12,
    color: "#f87171",
    fontSize: 14,
  },
  buttonsRow: {
    flexDirection: "row",
    justifyContent: "center",
    columnGap: 16,
    marginTop: 4,
  },
  mainButton: {
    paddingVertical: 10,
    paddingHorizontal: 28,
    borderRadius: 999,
    minWidth: 120,
    alignItems: "center",
  },
  mainButtonActive: {
    backgroundColor: "#FFD700",
  },
  mainButtonDisabled: {
    backgroundColor: "#6b7280",
    opacity: 0.6,
  },
  mainButtonText: {
    color: "black",
    fontWeight: "600",
    fontSize: 15,
  },
  secondaryButton: {
    paddingVertical: 10,
    paddingHorizontal: 28,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#6b7280",
    backgroundColor: "#fbfbfb",
    minWidth: 120,
    alignItems: "center",
  },
  secondaryButtonText: {
    color: "#000000",
    fontWeight: "500",
    fontSize: 15,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    width: "90%",
    maxWidth: 360,
    padding: 20,
    borderRadius: 20,
    backgroundColor: "rgba(9,9,11,0.98)",
    borderWidth: 1,
    alignItems: "center",
  },
  modalCorrect: {
    borderColor: "rgba(34,197,94,0.6)",
  },
  modalWrong: {
    borderColor: "rgba(248,113,113,0.75)",
  },
  modalConfirm: {
    borderColor: "rgba(234,179,8,0.6)",
  },
  modalIcon: {
    fontSize: 32,
    marginBottom: 6,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "700",
    marginBottom: 6,
    color: "#e5e7eb",
  },
  modalTitleCorrect: {
    color: "#22c55e",
  },
  modalTitleWrong: {
    color: "#f97316",
  },
  modalText: {
    fontSize: 14,
    color: "#e5e7eb",
    textAlign: "center",
    marginBottom: 4,
  },
  modalSubText: {
    fontSize: 13,
    color: "#9ca3af",
    marginTop: 4,
    marginBottom: 10,
  },
  modalBold: {
    fontWeight: "700",
  },
  modalButtonsRow: {
    flexDirection: "row",
    justifyContent: "center",
    columnGap: 10,
    marginTop: 10,
  },
  modalPrimaryButton: {
    paddingVertical: 8,
    paddingHorizontal: 18,
    borderRadius: 999,
    backgroundColor: "#3b82f6",
  },
  modalDangerButton: {
    backgroundColor: "#ef4444",
  },
  adButton: {
    width: "100%",
    marginTop: 10,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 999,
    backgroundColor: "#FFD700",
    alignItems: "center",
  },
  adButtonPressed: {
    opacity: 0.8,
    transform: [{ translateY: 1 }],
  },
  adButtonText: {
    color: "black",
    fontWeight: "700",
    fontSize: 14,
    textAlign: "center",
  },
  modalPrimaryButtonText: {
    color: "white",
    fontWeight: "600",
    fontSize: 14,
  },
  modalSecondaryButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#6b7280",
    backgroundColor: "transparent",
  },
  modalSecondaryButtonText: {
    color: "#e5e7eb",
    fontWeight: "500",
    fontSize: 14,
  },
  hintsRow: {
    flexDirection: "row",
    flexWrap: "nowrap",
    justifyContent: "space-between",
    columnGap: 8,
    marginBottom: 12,
  },
  hintBox: {
    flex: 1,
    minWidth: 0,
    minHeight: 56,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#6b7280",
    backgroundColor: "rgba(15,23,42,0.9)",
    alignItems: "center",
    justifyContent: "center",
  },
  hintBoxActive: {
    borderColor: "#38bdf8",
    backgroundColor: "rgba(15,23,42,0.98)",
  },
  hintBoxLabel: {
    color: "#e5e7eb",
    fontWeight: "600",
    fontSize: 13,
    textAlign: "center",
  },
  hintBoxText: {
    marginTop: 4,
    color: "#cbd5f5",
    fontSize: 12,
    textAlign: "center",
  },
});