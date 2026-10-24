// app/leagues.js
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "@react-navigation/native";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  Image,
  ImageBackground,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import bg from "../assets/background.png";
import logo from "../assets/logo.png";
import { useLanguage } from "../langContext";


const LEAGUES = [
  { id: 1, name: "Premier League", enabled: true },
  // { id: 2, name: "Bundesliga", enabled: false },
  // { id: 3, name: "LaLiga", enabled: false },
  // { id: 4, name: "Serie A", enabled: false },
  // { id: 5, name: "Ligue 1", enabled: false },
];

export default function LeagueSelectScreen() {
  const router = useRouter();
  const { t } = useLanguage();
  const [selectedLeague, setSelectedLeague] = useState(null);
  const [leagueBest, setLeagueBest] = useState({}); // { [leagueId]: { score, difficulty } }

  const loadHighs = async () => {
    try {
      const raw = await AsyncStorage.getItem("leagueHighScores");
      if (!raw) {
        setLeagueBest({});
        return;
      }
      const obj = JSON.parse(raw);
      const bestPerLeague = {};
      Object.entries(obj).forEach(([key, value]) => {
        const [leagueIdStr, diff] = key.split("_");
        const leagueId = Number(leagueIdStr);
        const current = bestPerLeague[leagueId];
        if (!current || value > current.score) {
          bestPerLeague[leagueId] = { score: value, difficulty: diff };
        }
      });
      setLeagueBest(bestPerLeague);
    } catch (e) {
      console.log("Failed to load highs", e);
      setLeagueBest({});
    }
  };

  useEffect(() => {
    loadHighs();          // első betöltéskor
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadHighs();        // minden visszalépéskor
    }, [])
  );


  const handleDifficulty = (diff) => {
    if (!selectedLeague) return;
    router.push({
      pathname: "/game",
      params: {
        leagueId: String(selectedLeague.id),
        difficulty: diff,
      },
    });
  };

  const handleBack = () => {
    router.replace("/");
  };

  const baseBtn = styles.leagueButtonBase;

  const diffLabel = {
    easy: t("easy"),
    medium: t("medium"),
    hard: t("hard"),
  };


  return (
    <ImageBackground source={bg} style={styles.bg} resizeMode="cover">
      <StatusBar hidden={true} />
      <View style={styles.root}>
        {/* HEADER SOR: back - title - logo */}
        <View style={styles.headerRow}>
          <Pressable
            onPress={handleBack}
            style={({ pressed }) => [
              styles.backButton,
              pressed && styles.backButtonPressed,
            ]}
          >
            <Text style={styles.backButtonText}>{t("back")}</Text>
          </Pressable>



          <Image source={logo} style={styles.logo} resizeMode="contain" />
        </View>

        {/* LISTA A HEADER ALATT */}
        <ScrollView
                  style={{ flex: 1, width: "100%", maxWidth: 420 }}
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.title}>{t("choose_league")}</Text>

          {LEAGUES.map((l) => {
            const disabled = !l.enabled;
            const isSelected = selectedLeague?.id === l.id;
            const best = leagueBest[l.id]; // { score, difficulty } vagy undefined

            const difficultyText =
              best && best.difficulty && diffLabel[best.difficulty]
                ? diffLabel[best.difficulty]
                : t("easy");

            return (
              <View key={l.id} style={{ marginBottom: 8 }}>
                <Pressable
                  disabled={disabled}
                  onPress={() => !disabled && setSelectedLeague(l)}
                  style={({ pressed }) => [
                    baseBtn,
                    {
                      backgroundColor: disabled
                        ? "rgba(15,23,42,0.55)"
                        : isSelected
                          ? "rgba(42, 83, 149, 0.95)"
                          : "rgba(42, 83, 149, 0.85)",
                      opacity: disabled ? 0.85 : 1,
                      transform: [
                        {
                          translateY:
                            !disabled && (pressed || isSelected) ? 1 : 0,
                        },
                      ],
                    },
                  ]}
                >
                  <View style={styles.leagueTextBlock}>
                    <Text style={styles.leagueName}>{l.name}</Text>

                    <Text style={styles.leagueSub}>
                      {disabled
                        ? t("league_coming_soon")
                        : isSelected
                          ? t("league_selected_choose_difficulty")
                          : t("league_start_game")}
                    </Text>

                    <Text style={styles.leagueRecord}>
                      {t("record")}:{" "}
                      <Text style={styles.bold}>
                        {best && best.score > 0
                          ? `${best.score} ${t("points")} (${difficultyText})`
                          : "–"}
                      </Text>
                    </Text>
                  </View>

                  {disabled && (
                    <View style={styles.badgeSoon}>
                      <Text style={styles.badgeSoonText}>
                        {t("league_coming_soon")}
                      </Text>
                    </View>
                  )}
                </Pressable>

                {isSelected && l.enabled && (
                  <View style={styles.diffRow}>
                    <Pressable
                      onPress={() => handleDifficulty("easy")}
                      style={[styles.diffButton, styles.diffEasy]}
                    >
                      <Text
                        style={styles.diffText}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.8}
                      >
                        {t("easy")}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => handleDifficulty("medium")}
                      style={[styles.diffButton, styles.diffMedium]}
                    >
                      <Text
                        style={styles.diffText}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.8}
                      >
                        {t("medium")}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => handleDifficulty("hard")}
                      style={[styles.diffButton, styles.diffHard]}
                    >
                      <Text
                        style={styles.diffText}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.8}
                      >
                        {t("hard")}
                      </Text>
                    </Pressable>
                  </View>
                )}
              </View>
            );
          })}
        </ScrollView>
      </View>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  bg: {
    flex: 1,
    width: "100%",
    height: "100%",
  },
  root: {
    flex: 1,
    backgroundColor: "transparent",
    alignItems: "center",
    paddingTop: 0,
  },

  // HEADER SOR
  headerRow: {
    width: "100%",
    maxWidth: 420,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    marginTop: 20,
    marginBottom: 16,
  },
  backButton: {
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
  title: {
    fontSize: 34,
    color: "white",
    fontWeight: "700",
    textAlign: "center",
    paddingBottom: 24,
  },
  logo: {
    width: 80,
    height: 80,
  },

  // LISTA / KÁRTYÁK
  listContainer: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 100,
  },
  leagueButtonBase: {
    width: "100%",
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(15,23,42,0.9)",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    shadowColor: "#000",
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  leagueTextBlock: {
    flex: 1,
    alignItems: "center",
  },
  leagueName: {
    fontSize: 18,
    fontWeight: "700",
    color: "white",
    textAlign: "center",
  },
  leagueSub: {
    fontSize: 13,
    color: "#cbd5f5",
    marginTop: 4,
    textAlign: "center",
  },
  leagueRecord: {
    fontSize: 12,
    color: "#e5e7eb",
    marginTop: 6,
    textAlign: "center",
  },
  bold: {
    fontWeight: "700",
  },
  badgeSoon: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(250,204,21,0.9)",
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  badgeSoonText: {
    fontSize: 12,
    color: "#FACC15",
  },

  diffRow: {
    marginTop: 8,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  diffButton: {
    flex: 1,
    marginHorizontal: 4,
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
  },
  diffEasy: {
    backgroundColor: "rgba(46, 224, 19, 0.5)",
  },
  diffMedium: {
    backgroundColor: "rgba(251, 255, 0, 0.64)",
  },
  diffHard: {
    backgroundColor: "rgba(239, 68, 68, 0.76)",
  },
  diffText: {
    color: "white",
    fontSize: 15,
    fontWeight: "700",
  },
});
