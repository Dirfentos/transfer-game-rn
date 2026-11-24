// app/daily.jsx
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Image,
    ImageBackground,
    Keyboard,
    Modal,
    Pressable,
    ScrollView,
    Share,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { fetchDailyRounds, fetchSuggestions, submitGuess } from "../api";
import bg from "../assets/background.png";
import transferIcon from "../assets/transfer_icon.png";
import { useLanguage } from "../langContext";
import {
    buildShareText,
    getChallengeNumber,
    getDailyState,
    saveDailyResult,
    todayKey,
} from "../utils/dailyChallenge";
import { onDailyChallenge } from "../utils/achievements";
import { AchievementToast } from "../components/AchievementsUI";

// A félbehagyott mai kör állása (hogy kilépés után ne lehessen újrakezdeni)
const PROGRESS_KEY = "dailyProgress_v1";
const DIFF_KEYS = ["easy", "medium", "hard"];

// név normalizálása: kisbetű, ékezetek nélkül
const normalizeName = (s) =>
  String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

// teljes név / vezetéknév egyezés (ugyanaz, mint a rendes játékban)
const isNameMatch = (expectedFullName, guess) => {
  const nExpected = normalizeName(expectedFullName);
  const nGuess = normalizeName(guess);
  if (!nExpected || !nGuess) return false;
  if (nExpected === nGuess) return true;
  const expectedLast = nExpected.split(" ").slice(-1)[0];
  const guessLast = nGuess.split(" ").slice(-1)[0];
  return expectedLast && expectedLast === guessLast;
};

export default function DailyScreen() {
  const router = useRouter();
  const { t } = useLanguage();

  const [loading, setLoading] = useState(true);
  const [rounds, setRounds] = useState([]); // a nap 3 köre
  const [results, setResults] = useState([]); // [true, false, ...]
  const [summary, setSummary] = useState(null); // { results, current, best }
  const [feedback, setFeedback] = useState(null); // { correct, expected, next }

  const [guess, setGuess] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [openSug, setOpenSug] = useState(false);
  const [visibleHints, setVisibleHints] = useState([false, false, false, false]);
  const debounceRef = useRef(null);
  const [newAch, setNewAch] = useState([]); // újonnan feloldott achievementek

  const step = results.length;
  const round = rounds[step];

  // ----- Kör vége: eredmény + streak mentése -----
  const finish = async (finalResults) => {
    const saved = await saveDailyResult(finalResults);
    try {
      await AsyncStorage.removeItem(PROGRESS_KEY);
    } catch {}
    setSummary({
      results: saved.todayResults || finalResults,
      current: saved.current,
      best: saved.best,
    });
    const unlocked = await onDailyChallenge({
      correctCount: finalResults.filter(Boolean).length,
      streak: saved.current || 0,
    });
    if (unlocked.length) setNewAch((q) => [...q, ...unlocked]);
  };

  // ----- Betöltés -----
  useEffect(() => {
    (async () => {
      try {
        const state = await getDailyState();
        if (state.playedToday) {
          setSummary({
            results: state.results || [],
            current: state.current,
            best: state.best,
          });
          return;
        }

        const today = todayKey();
        const data = await fetchDailyRounds(today);
        setRounds(data);

        // félbehagyott mai kör folytatása
        let savedResults = [];
        try {
          const raw = await AsyncStorage.getItem(PROGRESS_KEY);
          const saved = raw ? JSON.parse(raw) : null;
          if (saved?.date === today && Array.isArray(saved.results)) {
            savedResults = saved.results;
          }
        } catch {}

        if (data.length && savedResults.length >= data.length) {
          await finish(savedResults.slice(0, data.length));
        } else {
          setResults(savedResults);
        }
      } catch (e) {
        console.log("daily load error", e);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // ----- Válasz rögzítése (azonnal mentjük, a kijelzés a "Tovább"-nál lép) -----
  const recordAnswer = async (correct, expected) => {
    const next = [...results, correct];
    setOpenSug(false);
    setFeedback({ correct, expected, next });
    try {
      await AsyncStorage.setItem(
        PROGRESS_KEY,
        JSON.stringify({ date: todayKey(), results: next }),
      );
    } catch {}
  };

  const handleSubmitGuess = async () => {
    if (!round || feedback) return;
    const finalGuess = guess.trim();
    if (!finalGuess) return;
    Keyboard.dismiss();
    try {
      const data = await submitGuess(round.player_id, finalGuess, 0);
      const correct = data.correct || isNameMatch(data.expected, finalGuess);
      await recordAnswer(Boolean(correct), data.expected);
    } catch (e) {
      console.log("daily submit error", e);
    }
  };

  const handleIDontKnow = async () => {
    if (!round || feedback) return;
    Keyboard.dismiss();
    await recordAnswer(false, round.player_name);
  };

  const handleNext = async () => {
    const next = feedback.next;
    setFeedback(null);
    setGuess("");
    setSuggestions([]);
    setVisibleHints([false, false, false, false]);
    setResults(next);
    if (next.length >= rounds.length) {
      await finish(next);
    }
  };

  const revealHint = (index) => {
    setVisibleHints((prev) => {
      if (prev[index]) return prev;
      const copy = [...prev];
      copy[index] = true;
      return copy;
    });
  };

  const handleBack = () => {
    if (router.canGoBack && router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  const handleShare = () => {
    if (!summary) return;
    Share.share({ message: buildShareText(summary.results, summary.current) });
  };

  // ----- Autocomplete (az összes ligából) -----
  useEffect(() => {
    const q = guess.trim();
    if (q.length < 2 || feedback) {
      setSuggestions([]);
      setOpenSug(false);
      return;
    }
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      try {
        const data = await fetchSuggestions(q, "", "all");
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
      } catch {
        setSuggestions([]);
        setOpenSug(false);
      }
    }, 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [guess]);

  // ----- Tartalom -----
  let content;

  if (loading) {
    content = (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#60a5fa" />
      </View>
    );
  } else if (summary) {
    content = (
      <View style={styles.center}>
        <View style={[styles.box, styles.summaryBox]}>
          <Text style={styles.summaryTitle}>
            {t("daily_title")} #{getChallengeNumber()}
          </Text>
          <Text style={styles.summaryText}>{t("daily_done")}</Text>
          <Text style={styles.summaryResults}>
            {summary.results.map((r) => (r ? "🟢" : "🔴")).join(" ")}
          </Text>
          <View style={styles.summaryStats}>
            <View style={[styles.infoPill, styles.streakPill]}>
              <Text style={styles.infoText}>🔥 {summary.current}</Text>
            </View>
            <View style={[styles.infoPill, styles.highScorePill]}>
              <Text style={styles.infoText}>🏆 {summary.best}</Text>
            </View>
          </View>

          <Pressable
            onPress={handleShare}
            style={({ pressed }) => [
              styles.mainButton,
              styles.mainButtonActive,
              styles.fullWidth,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.mainButtonText}>{t("daily_share")}</Text>
          </Pressable>

          <Pressable
            onPress={handleBack}
            style={({ pressed }) => [
              styles.secondaryButton,
              styles.fullWidth,
              { marginTop: 10 },
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.secondaryButtonText}>{t("back")}</Text>
          </Pressable>
        </View>
      </View>
    );
  } else if (!round?.teams?.length) {
    content = (
      <View style={styles.center}>
        <Text style={styles.noDataText}>{t("nodata")}</Text>
      </View>
    );
  } else {
    content = (
      <View style={styles.root}>
        {/* hányadik játékos + nehézség */}
        <View style={styles.topRightInfo}>
          <View style={[styles.infoPill, styles.stepPill]}>
            <Text style={styles.infoText}>
              {step + 1}/{rounds.length} · {t(DIFF_KEYS[step] || DIFF_KEYS[0])}
            </Text>
          </View>
        </View>

        <View style={styles.box}>
          <Text style={styles.boxTitle}>{t("game_ask")}</Text>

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
            {[
              { label: t("position"), value: round.position },
              { label: t("nation"), value: round.nation },
              { label: t("age"), value: round.age },
              { label: t("number"), value: round.shirt },
            ].map((h, i) => (
              <Pressable
                key={i}
                onPress={() => h.value && revealHint(i)}
                style={[styles.hintBox, visibleHints[i] && styles.hintBoxActive]}
              >
                <Text
                  style={styles.hintBoxLabel}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.75}
                >
                  {h.label}
                </Text>
                {visibleHints[i] && (
                  <Text style={styles.hintBoxText}>{h.value}</Text>
                )}
              </Pressable>
            ))}
          </View>

          {/* Input + autocomplete */}
          <View style={styles.inputWrapper}>
            <TextInput
              value={guess}
              disableFullscreenUI={true}
              onChangeText={setGuess}
              placeholder={t("placeholder")}
              editable={!feedback}
              style={styles.input}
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
                  <ScrollView
                    style={{ maxHeight: 200 }}
                    keyboardShouldPersistTaps="handled"
                  >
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

        <View style={styles.buttonsRow}>
          <Pressable
            onPress={handleSubmitGuess}
            style={[styles.mainButton, styles.mainButtonActive]}
          >
            <Text style={styles.mainButtonText}>{t("guess")}</Text>
          </Pressable>
          <Pressable onPress={handleIDontKnow} style={styles.secondaryButton}>
            <Text style={styles.secondaryButtonText}>{t("dunno")}</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <ImageBackground source={bg} style={styles.bg} resizeMode="cover">
      <SafeAreaView style={styles.safe}>
        <StatusBar hidden={true} />

        {!summary && !loading && (
          <Pressable
            onPress={handleBack}
            style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
          >
            <Text style={styles.backButtonText}>{t("back")}</Text>
          </Pressable>
        )}

        {content}

        {/* Visszajelzés minden tipp után */}
        <Modal
          visible={!!feedback}
          transparent
          statusBarTranslucent={true}
          animationType="fade"
          onRequestClose={handleNext}
        >
          <View style={styles.modalOverlay}>
            <View
              style={[
                styles.modalContent,
                feedback?.correct ? styles.modalCorrect : styles.modalWrong,
              ]}
            >
              <Text style={styles.modalIcon}>{feedback?.correct ? "✅" : "❌"}</Text>
              <Text
                style={[
                  styles.modalTitle,
                  feedback?.correct ? styles.modalTitleCorrect : styles.modalTitleWrong,
                ]}
              >
                {feedback?.correct ? t("correct") : t("wrong")}
              </Text>
              {!feedback?.correct && (
                <Text style={styles.modalText}>
                  {t("answer")}{" "}
                  <Text style={styles.modalBold}>{feedback?.expected}</Text>
                </Text>
              )}
              <Pressable onPress={handleNext} style={styles.modalPrimaryButton}>
                <Text style={styles.modalPrimaryButtonText}>{t("next")}</Text>
              </Pressable>
            </View>
          </View>
        </Modal>

        <AchievementToast queue={newAch} onDone={setNewAch} />
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, width: "100%", height: "100%" },
  safe: { flex: 1, backgroundColor: "transparent" },
  root: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-start",
    paddingBottom: 24,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
  backButton: {
    position: "absolute",
    top: 40,
    left: 20,
    zIndex: 10,
    paddingVertical: 8,
    paddingHorizontal: 18,
    borderRadius: 999,
    backgroundColor: "rgba(15,23,42,0.85)",
    borderWidth: 1,
    borderColor: "rgba(148,163,184,0.5)",
    elevation: 3,
  },
  backButtonText: {
    color: "white",
    fontSize: 14,
    fontWeight: "600",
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
    columnGap: 8,
  },
  infoPill: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    backgroundColor: "rgba(15,23,42,0.9)",
  },
  stepPill: { borderColor: "rgba(253,222,44,0.7)" },
  streakPill: { borderColor: "rgba(249,115,22,0.7)" },
  highScorePill: { borderColor: "rgba(234,179,8,0.6)" },
  infoText: {
    fontSize: 14,
    color: "#e5e7eb",
    fontWeight: "600",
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
  hintsRow: {
    flexDirection: "row",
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
  inputWrapper: {
    width: "100%",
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
  mainButtonActive: { backgroundColor: "#FFD700" },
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
  fullWidth: { alignSelf: "stretch" },

  // összegző doboz
  summaryBox: {
    marginTop: 0,
    maxWidth: 360,
    alignItems: "center",
    borderColor: "#fdde2c",
    borderWidth: 2,
  },
  summaryTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#fdde2c",
    marginBottom: 6,
    textAlign: "center",
  },
  summaryText: {
    fontSize: 16,
    color: "#e5e7eb",
    textAlign: "center",
  },
  summaryResults: {
    fontSize: 36,
    marginVertical: 14,
  },
  summaryStats: {
    flexDirection: "row",
    columnGap: 10,
    marginBottom: 18,
  },

  // visszajelző ablak
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.75)",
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
  modalCorrect: { borderColor: "rgba(34,197,94,0.6)" },
  modalWrong: { borderColor: "rgba(248,113,113,0.75)" },
  modalIcon: { fontSize: 32, marginBottom: 6 },
  modalTitle: {
    fontSize: 20,
    fontWeight: "700",
    marginBottom: 6,
    color: "#e5e7eb",
  },
  modalTitleCorrect: { color: "#22c55e" },
  modalTitleWrong: { color: "#f97316" },
  modalText: {
    fontSize: 14,
    color: "#e5e7eb",
    textAlign: "center",
    marginBottom: 4,
  },
  modalBold: { fontWeight: "700" },
  modalPrimaryButton: {
    marginTop: 12,
    paddingVertical: 8,
    paddingHorizontal: 22,
    borderRadius: 999,
    backgroundColor: "#3b82f6",
  },
  modalPrimaryButtonText: {
    color: "white",
    fontWeight: "600",
    fontSize: 14,
  },
});