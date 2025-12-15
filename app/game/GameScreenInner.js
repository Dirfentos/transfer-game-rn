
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
import { useLanguage } from "../../langContext";


const ROUND_TIME = 15000; // 20 mp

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

  // teljes név egyezik
  if (nExpected === nGuess) return true;

  // csak vezetéknév (utolsó szó) egyezés
  const expectedLast = nExpected.split(" ").slice(-1)[0];
  const guessLast = nGuess.split(" ").slice(-1)[0];

  return expectedLast && expectedLast === guessLast;
};

export default function GameScreenInner({ leagueId, difficulty }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [round, setRound] = useState(null);
  const [guess, setGuess] = useState("");
  const [result, setResult] = useState(null); // { correct, expected, scoreGain?, finalScore? }

  const [suggestions, setSuggestions] = useState([]);
  const [openSug, setOpenSug] = useState(false);

  const [timeLeft, setTimeLeft] = useState(ROUND_TIME);
  const timerRef = useRef(null);
  const startRef = useRef(null);

  const [score, setScore] = useState(0); // összpontszám
  const [highScore, setHighScore] = useState(0); // ligánkénti rekord

  const [isGuessDisabled, setIsGuessDisabled] = useState(false);
  const [showConfirmReset, setShowConfirmReset] = useState(false);
  const [hasGuessedThisRound, setHasGuessedThisRound] = useState(false);

  const [keyboardOffset, setKeyboardOffset] = useState(0);
  const debounceRef = useRef(null);

  const { t } = useLanguage();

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
      setKeyboardOffset(height * 0.3); // kb. a gombok alá tolja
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

  useEffect(() => {
    loadRound();
  }, [leagueId, difficulty]);

  // ----- Tipp beküldése -----
  const handleSubmitGuess = async () => {
    if (!round) return;
    if (isGuessDisabled) return;

    const finalGuess = guess.trim();
    if (!finalGuess) return;

    setHasGuessedThisRound(true);

    stopTimer();
    const elapsedMs = ROUND_TIME - timeLeft;
    const elapsedSec = Math.max(0, Math.floor(elapsedMs / 1000));

    try {
      const data = await submitGuess(round.player_id, finalGuess, elapsedMs);
      let updatedResult = data;

      // ha az API szerint nem jó, de a név/vezetéknév stimmel, fogadjuk el
      if (!data.correct && data.expected) {
        if (isNameMatch(data.expected, finalGuess)) {
          updatedResult = { ...data, correct: true };
        }
      }

      if (updatedResult.correct) {
        const bonus = Math.max(150 - elapsedSec * 10, 0); // 0 mp -> +150, minden mp -10
        const scoreGain = 100 + bonus;
        const newScore = score + scoreGain;
        setScore(newScore);

        // ligánkénti rekord frissítése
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
  await AsyncStorage.setItem("leagueHighScores", JSON.stringify(leagueScores));
  setHighScore(newScore);
}


        } catch (err) {
          console.log("Failed to update highscore", err);
        }

        updatedResult = {
          ...updatedResult,
          scoreGain,
          finalScore: newScore,
        };
      } else {
        updatedResult = {
          ...updatedResult,
          finalScore: score,
        };
        setScore(0);
      }

      setResult(updatedResult);
      setOpenSug(false);
    } catch (err) {
      console.log("submitGuess error", err);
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
    const data = await fetchSuggestions(q, leagueId, difficulty);

    // ha csak egy találat van, és pont ugyanaz, mint amit beírtál,
    // akkor ne mutassuk a legördülőt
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
  const closeResult = () => {
    setResult(null);
    setIsGuessDisabled(true);
  };

  const nextRoundFromPopup = () => {
    setResult(null);
    loadRound();
  };

  // ----- Új játék (Új kör gomb) -----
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
        <Text style={styles.noDataText}>Nincs adat a körhöz.</Text>
      </View>
    );
  }

  // ----- UI -----
  return (
    <View
      style={[
        styles.root
      ]}
    >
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
        <Text style={styles.boxTitle}>{t("game_ask")}?</Text>

        <View style={styles.transferRow}>
  {round.teams.map((t, idx) => (
    <View key={t.id ?? t.name + idx} style={styles.transferItem}>
      {idx > 0 && (
        <Image
          source={transferIcon}
          style={styles.transferIcon}
          resizeMode="contain"
        />
      )}
      <Text style={styles.transferText}>{t.name}</Text>
    </View>
  ))}
</View>


        {/* Input + autocomplete */}
        <View style={styles.form}>
          <View style={styles.inputWrapper}>
            <TextInput
              value={guess}
              disableFullscreenUI={true}
              onChangeText={(text) => setGuess(text)}
              // onFocus={() => {
              //   if (suggestions.length > 0) setOpenSug(true);
              // }}
              // onBlur={() => {
              //   // setTimeout(() => setOpenSug(false), 150);
              // }}
              placeholder={t("placeholder")}
              editable={!isGuessDisabled}
              style={[
                styles.input,
                isGuessDisabled && styles.inputDisabled,
              ]}
              autoCapitalize="none"
              autoCorrect={false}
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
              Keyboard.dismiss();     // 1) billentyűzet bezár
              setGuess(s.name);       // 2) név beírása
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

      {/* Gombok a box alatt */}
      <View style={styles.buttonsRow}>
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

        <Pressable onPress={handleNewGameClick} style={styles.secondaryButton}>
          <Text style={styles.secondaryButtonText}>{t("new_round")}</Text>
        </Pressable>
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
                {result.correct ? "✅" : "❌"}
              </Text>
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
                <Text style={styles.modalBold}>
                  {result.finalScore ?? 0}
                </Text>
              </Text>

              <Text style={styles.modalSubText}>
                {t("time_left")}{formatMs(timeLeft)}
              </Text>

              <View style={styles.modalButtonsRow}>
                <Pressable
                  onPress={nextRoundFromPopup}
                  style={styles.modalPrimaryButton}
                >
                  <Text style={styles.modalPrimaryButtonText}>{t("new_round")}</Text>
                </Pressable>

                <Pressable
                  onPress={closeResult}
                  style={styles.modalSecondaryButton}
                >
                  <Text style={styles.modalSecondaryButtonText}>{t("close")}</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      )}

      {/* Új kör megerősítő popup */}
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
                <Text style={styles.modalSecondaryButtonText}>{t("cancel")}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "transparent",
    alignItems: "center",
    justifyContent: "flex-start",
    paddingTop: 150,
    paddingBottom: 24,
  },
  backButton: {
  position: "absolute",
  top: 40,              // 20–40 között próbáld ki, mi néz ki jól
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
    marginTop: 20,
    marginBottom: 16,
    backgroundColor: "rgba(15,23,42,0.86)",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(148,163,253,0.18)",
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
  // transferText maradhat, csak a marginBottom-ot vedd ki innen,
  // mert azt már a transferRow kapja:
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
    borderRadius: 14,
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
  borderRadius: 12,
  borderWidth: 1,
  borderColor: "#111827",
  backgroundColor: "#020817",
  overflow: "hidden",
  position: "absolute",  // <- fontos
  top: 44,               // input alá igazítva (próbáld ki, mennyi jó)
  left: 0,
  right: 0,
  zIndex: 20,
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
    backgroundColor: "transparent",
    minWidth: 120,
    alignItems: "center",
  },
  secondaryButtonText: {
    color: "#e5e7eb",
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
});
