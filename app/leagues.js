// app/leagues.js
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  Image,
  ImageBackground,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View
} from "react-native";
import bg from "../assets/background.png";
import logo from "../assets/logo.png";
import { useLanguage } from "../langContext";

const LEAGUES = [
  { id: 1, name: "Premier League", enabled: true },
  { id: 2, name: "Bundesliga", enabled: false },
  { id: 3, name: "La Liga", enabled: false },
  { id: 4, name: "Serie A", enabled: false },
  { id: 5, name: "Ligue 1", enabled: false },
];

export default function LeagueSelectScreen() {
  const router = useRouter();
  const { t } = useLanguage();
  const [selectedLeague, setSelectedLeague] = useState(null);
  const [leagueHighs, setLeagueHighs] = useState({});

  const [leagueBest, setLeagueBest] = useState({}); 
// { [leagueId]: { score: number, difficulty: string } }

useEffect(() => {
  async function loadHighs() {
    try {
      const raw = await AsyncStorage.getItem("leagueHighScores");
      if (!raw) {
        setLeagueBest({});
        return;
      }
      const obj = JSON.parse(raw); // { "1_easy": 1200, "1_hard": 800, ... }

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
  }

  loadHighs();
}, []);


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

  return (
    <ImageBackground source={bg} style={styles.bg} resizeMode="cover">
      
        <StatusBar hidden={true} />
        <View style={styles.root}>
  {/* Vissza gomb */}
 {/* Vissza gomb */}
<View style={styles.header}>
  <Pressable
    onPress={handleBack}
    style={({ pressed }) => [
      styles.backButton,
      pressed && styles.backButtonPressed,
    ]}
  >
    <Text style={styles.backButtonText}>{t("back")}</Text>
  </Pressable>
</View>

  {/* Cím középen fent */}
  <Text style={styles.title}>{t("choose_league")}</Text>

  {/* Logo jobb felső sarokban */}
  <Image source={logo} style={styles.logo} resizeMode="contain" />

  {/* Lista */}
  <ScrollView
    contentContainerStyle={styles.listContainer}
    showsVerticalScrollIndicator={false}
  >
            {LEAGUES.map((l) => {
              const disabled = !l.enabled;
              const isSelected = selectedLeague?.id === l.id;
              const best = leagueBest[l.id];  // { score, difficulty } vagy undefined

const diffLabel = {
  easy: "easy",
  medium: "medium",
  hard: "hard",
};
const difficultyText =
    best && best.difficulty && diffLabel[best.difficulty]
      ? diffLabel[best.difficulty]
      : "easy"; // fallback, ha valamiért nincs


              return (
                <View key={l.id} style={{ marginBottom: 12 }}>
                  <Pressable
                    disabled={disabled}
                    onPress={() => !disabled && setSelectedLeague(l)}
                    style={({ pressed }) => [
                      baseBtn,
                      {
                        backgroundColor: disabled
                          ? "rgba(255,255,255,0.06)"
                          : isSelected
                          ? "rgba(59,130,246,0.32)"
                          : "rgba(59,130,246,0.18)",
                        opacity: disabled ? 0.55 : 1,
                        transform: [
                          {
                            translateY:
                              !disabled && (pressed || isSelected) ? -2 : 0,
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
        ? `${best.score} pont (${difficultyText})`
        : "–"}
    </Text>
  </Text>
</View>


                    {disabled && (
                      <View style={styles.badgeSoon}>
                        <Text style={styles.badgeSoonText}>{t("league_coming_soon")}</Text>
                      </View>
                    )}
                  </Pressable>

                  {isSelected && l.enabled && (
                    <View style={styles.diffRow}>
                      <Pressable
                        onPress={() => handleDifficulty("easy")}
                        style={[styles.diffButton, styles.diffEasy]}
                      >
                        <Text style={styles.diffText}>Easy</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => handleDifficulty("medium")}
                        style={[styles.diffButton, styles.diffMedium]}
                      >
                        <Text style={styles.diffText}>Medium</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => handleDifficulty("hard")}
                        style={[styles.diffButton, styles.diffHard]}
                      >
                        <Text style={styles.diffText}>Hard</Text>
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
  safe: {
    flex: 1,
    // ha kicsit sötétíteni akarod a hátteret:
    backgroundColor: "transparent", // vagy "transparent", ha nem kell
  },
  root: {
    flex: 1,
    backgroundColor: "transparent",
    alignItems: "center",
    paddingTop: 20,
  },
  header: {
  position: "absolute",
  top: 20,
  left: 16,
  zIndex: 5,
},

backButton: {
  // FONTOS: ne legyen benne alignSelf: "center" vagy "flex-end"
  alignSelf: "flex-start",       // ha kell, ezzel is balra kényszeríted
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "center",
  paddingVertical: 10,
  paddingHorizontal: 22,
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


backButtonText: {
  color: "white",
  fontSize: 14,
  fontWeight: "600",
  textAlign: "center",
},


  logo: {
  position: "absolute",
  top: 10,
  right: 16,
  width: 110,
  height: 110,
},
  title: {
  fontSize: 28,
  color: "white",
  fontWeight: "700",
  margin: 10,
},
  listContainer: {
  paddingHorizontal: 16,
  paddingBottom: 24,
  width: "100%",
  maxWidth: 480,
},
  leagueButtonBase: {
  width: "100%",
  paddingVertical: 16,
  paddingHorizontal: 16,
  borderRadius: 12,
  borderWidth: 1,
  borderColor: "rgba(255,255,255,0.15)",
  flexDirection: "row",
  justifyContent: "space-between",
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
  leagueTextBlock: {
  flex: 1,
  alignItems: "center",   // vízszintesen középre
},
  bold: {
    fontWeight: "700",
  },
  badgeSoon: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  badgeSoonText: {
    fontSize: 12,
    color: "#e5e7eb",
  },
  diffRow: {
    marginTop: 8,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  diffButton: {
    flex: 1,
    marginHorizontal: 4,
    paddingVertical: 10,
    borderRadius: 16,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
  },
  diffEasy: {
    backgroundColor: "rgba(34,197,94,0.22)",
  },
  diffMedium: {
    backgroundColor: "rgba(234,179,8,0.22)",
  },
  diffHard: {
    backgroundColor: "rgba(239,68,68,0.22)",
  },
  diffText: {
    color: "white",
    fontSize: 15,
    fontWeight: "700",
  },
  headerRow: {
  width: "100%",
  maxWidth: 420,
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "space-between",
  paddingHorizontal: 16,
  marginTop: 80,    // a back gomb alatt
  marginBottom: 16,
},
});
