// app/index.js
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  Image,
  ImageBackground,
  Modal,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { AdsConsent } from "react-native-google-mobile-ads";
import { SafeAreaView } from "react-native-safe-area-context";
import bg from "../assets/background.png";
import logo from "../assets/logo.png";
import { useLanguage } from "../langContext";
import { formatShortDate, getDailyState } from "../utils/dailyChallenge";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// NAPI 8:00 ÉRTESÍTÉS ÜTEMEZÉSE (általános függvény)
const DAILY_ID = "daily-questions";

async function scheduleDaily8amNotification({ title, body }) {
  // régi ütemezés(ek) törlése, hogy ne duplikálódjon
  await Notifications.cancelAllScheduledNotificationsAsync();

  await Notifications.scheduleNotificationAsync({
    identifier: DAILY_ID,
    content: { title, body },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: 8,
      minute: 0,
    },
  });
}

// PERMISSION + ÜTEMEZÉS
async function registerForPushNotificationsAsync({ title, body }) {
  if (!Device.isDevice) return;

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== "granted") return;

  // itt ütemezünk egy napi 8:00 értesítést
  await scheduleDaily8amNotification({ title, body });
}

// Hátralévő idő éjfélig "ÓÓ:PP:MM" formában
function timeUntilMidnight() {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const ms = next - now;
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const pad = (n) => String(n).padStart(2, "0");
  return { ms, text: `${pad(h)}:${pad(m)}:${pad(s)}` };
}

// Elérhető nyelvek a nyelvválasztóhoz
const LANGUAGES = [
  { code: "en", label: "English", flag: "🇬🇧" },
  { code: "hu", label: "Magyar", flag: "🇭🇺" },
  { code: "de", label: "Deutsch", flag: "🇩🇪" },
  { code: "es", label: "Español", flag: "🇪🇸" },
  { code: "it", label: "Italiano", flag: "🇮🇹" },
  { code: "fr", label: "Français", flag: "🇫🇷" },
];

const flagFor = (code) =>
  (LANGUAGES.find((l) => l.code === code) || LANGUAGES[0]).flag;


export default function StartScreen() {
  const router = useRouter();
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [showScoring, setShowScoring] = useState(false);
  const { lang, setLang, t } = useLanguage();
  const [privacyOptionsRequired, setPrivacyOptionsRequired] = useState(false);

  // NAPI KIHÍVÁS állapota (játszott-e ma, eredmény, streak)
  const [daily, setDaily] = useState(null);
  const [countdown, setCountdown] = useState("");

  // Minden alkalommal frissül, amikor visszatérünk erre a képernyőre
  useFocusEffect(
    useCallback(() => {
      let active = true;
      getDailyState().then((s) => {
        if (active) setDaily(s);
      });
      return () => {
        active = false;
      };
    }, []),
  );

  // Visszaszámláló, ha ma már játszott; éjfélkor új kihívásra vált
  useEffect(() => {
    if (!daily?.playedToday) return;
    const tick = () => {
      const { ms, text } = timeUntilMidnight();
      setCountdown(text);
      if (ms <= 1000) getDailyState().then(setDaily);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [daily?.playedToday]);

  // Megnézzük, kell-e "Adatvédelmi beállítások" gomb (EU-ban igen)
  useEffect(() => {
    if (!showScoring) return;
    AdsConsent.getConsentInfo()
      .then((info) =>
        setPrivacyOptionsRequired(info.privacyOptionsRequirementStatus === "REQUIRED"),
      )
      .catch(() => setPrivacyOptionsRequired(false));
  }, [showScoring]);

  const openPrivacyOptions = () => {
    setShowScoring(false);
    // Megvárjuk, amíg a saját ablakunk bezárul, különben iOS-en
    // a Google adatvédelmi ablaka mögé kerülhet
    setTimeout(async () => {
      try {
        await AdsConsent.showPrivacyOptionsForm();
      } catch (e) {
        console.log("privacy options error", e);
      }
    }, 400);
  };

  useEffect(() => {
    registerForPushNotificationsAsync({
      title: t("notifications_dailyTitle"),
      body: t("notifications_dailyBody"),
    });
  }, [lang]);

  const changeLang = async (code) => {
    await setLang(code);
    setLangMenuOpen(false);
  };

  const handleStart = () => {
    router.push("/leagues");
  };

  const handleDaily = () => {
    router.push("/daily");
  };

  const handleAchievements = () => {
    router.push("/achievements");
  };

  return (
    <ImageBackground source={bg} resizeMode="cover" style={styles.bg}>
      <SafeAreaView style={styles.safe}>
        <StatusBar hidden={true} />

        {/* ? gomb + achievement gomb bal felső sarokban */}
        <View style={styles.helpWrapper}>
          <Pressable
            onPress={() => setShowScoring(true)}
            style={styles.helpButton}
          >
            <Text style={styles.helpButtonText}>?</Text>
          </Pressable>
          <Pressable
            onPress={handleAchievements}
            style={({ pressed }) => [
              styles.helpButton,
              styles.achButton,
              pressed && styles.dailyCardPressed,
            ]}
          >
            <Text style={styles.achButtonText}>🏆</Text>
          </Pressable>
        </View>

        {/* nyelvválasztó jobb felső sarokban */}
        <View style={styles.langWrapper}>
          <Pressable
            onPress={() => setLangMenuOpen((v) => !v)}
            style={styles.langButton}
            accessibilityLabel="Language"
          >
            <Text style={styles.langButtonText}>{flagFor(lang || "en")}</Text>
          </Pressable>

          {langMenuOpen && (
            <View style={styles.langMenu}>
              {LANGUAGES.map(({ code, label, flag }) => (
                <Pressable
                  key={code}
                  onPress={() => changeLang(code)}
                  accessibilityLabel={label}
                  style={[styles.langItem, lang === code && styles.langItemActive]}
                >
                  <Text style={styles.langItemText}>{flag}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>

        <View style={styles.root}>
          <Image source={logo} style={styles.logo} resizeMode="contain" />
        </View>

        <View style={styles.startWrapper}>
          {/* NAPI KIHÍVÁS kártya */}
          {daily && (
            <Pressable
              onPress={handleDaily}
              style={({ pressed }) => [
                styles.dailyCard,
                pressed && styles.dailyCardPressed,
              ]}
            >
              <View style={styles.dailyHeader}>
                <Text style={styles.dailyTitle}>
  {t("daily_title")} · {formatShortDate(undefined, lang)}
</Text>
                {daily.current > 0 && (
                  <Text style={styles.dailyStreak}>🔥 {daily.current}</Text>
                )}
              </View>

              {daily.playedToday ? (
                <>
                  <Text style={styles.dailyResults}>
                    {(daily.results || []).map((r) => (r ? "🟢" : "🔴")).join(" ")}
                  </Text>
                  <Text style={styles.dailySub}>
                    {t("daily_next")} {countdown}
                  </Text>
                </>
              ) : (
                <Text style={styles.dailyPlay}>{t("daily_play")}</Text>
              )}
            </Pressable>
          )}

          <Pressable
            onPress={handleStart}
            style={({ pressed }) => [
              styles.button,
              pressed && styles.buttonPressed,
            ]}
          >
            <Text style={styles.buttonText}>Start</Text>
          </Pressable>
        </View>
      </SafeAreaView>

      <Modal
        visible={showScoring}
        transparent
        animationType="fade"
        onRequestClose={() => setShowScoring(false)}
      >
        <View style={styles.modalWrapper}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>{t("scoring_title")}</Text>
            <Text style={styles.modalText}>{t("scoring_line1")}</Text>
            <Text style={styles.modalText}>{t("scoring_line2")}</Text>
            <Text style={styles.modalText}>{t("scoring_line3")}</Text>
            <Text style={styles.modalText}>{t("scoring_line4")}</Text>
            <Text style={styles.modalText}>{t("scoring_line5")}</Text>

            {privacyOptionsRequired && (
              <Pressable onPress={openPrivacyOptions} style={styles.privacyButton}>
                <Text style={styles.privacyButtonText}>{t("privacy_settings")}</Text>
              </Pressable>
            )}

            <Pressable
              onPress={() => setShowScoring(false)}
              style={styles.modalButton}
            >
              <Text style={styles.modalButtonText}>{t("close")}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, width: "100%", height: "100%" },
  safe: { flex: 1, backgroundColor: "transparent" },
  root: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: -40,
  },
  startWrapper: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 60,
    alignItems: "center",
  },
  logo: {
    width: 550,
    maxWidth: "90%",
    height: 300,
    marginBottom: 40,
    marginTop: -350,
  },
  button: {
    paddingVertical: 32,
    paddingHorizontal: 96,
    borderRadius: 999,
    backgroundColor: "#fdde2c",
    shadowColor: "#000",
    shadowOpacity: 0.5,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  buttonPressed: {
    backgroundColor: "#FFC107",
    transform: [{ scale: 0.98 }],
  },
  buttonText: {
    fontSize: 40,
    fontWeight: "bold",
    color: "#000",
  },

  // napi kihívás kártya
  dailyCard: {
    width: "85%",
    maxWidth: 360,
    marginBottom: 24,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 20,
    backgroundColor: "rgba(15,23,42,0.9)",
    borderWidth: 2,
    borderColor: "#fdde2c",
    shadowColor: "#000",
    shadowOpacity: 0.5,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  dailyCardPressed: {
    transform: [{ scale: 0.98 }],
    opacity: 0.9,
  },
  dailyHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  dailyTitle: {
    color: "#fdde2c",
    fontSize: 20,
    fontWeight: "700",
  },
  dailyStreak: {
    color: "#e5e7eb",
    fontSize: 18,
    fontWeight: "700",
  },
  dailyPlay: {
    marginTop: 6,
    color: "#e5e7eb",
    fontSize: 16,
    fontWeight: "600",
  },
  dailyResults: {
    marginTop: 6,
    fontSize: 22,
  },
  dailySub: {
    marginTop: 4,
    color: "#9ca3af",
    fontSize: 14,
  },

  // nyelvválasztó
  langWrapper: {
    position: "absolute",
    top: 20,
    right: 20,
    alignItems: "flex-end",
    zIndex: 999,
    marginTop: 20,
  },
  langButton: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: "rgba(15,23,42,0.9)",
    borderWidth: 1,
    borderColor: "rgba(148,163,184,0.5)",
  },
  langButtonText: {
    fontSize: 24,
  },
  langMenu: {
    marginTop: 4,
    borderRadius: 8,
    backgroundColor: "rgba(15,23,42,0.95)",
    overflow: "hidden",
  },
  langItem: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    alignItems: "center",
    borderLeftWidth: 3,
    borderLeftColor: "transparent",
  },
  langItemActive: {
    backgroundColor: "rgba(253,222,44,0.18)",
    borderLeftColor: "#fdde2c",
  },
  langItemText: {
    fontSize: 24,
  },

  modalWrapper: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    width: "80%",
    maxWidth: 320,
    padding: 20,
    borderRadius: 20,
    backgroundColor: "rgba(15,23,42,0.9)",
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "700",
    marginBottom: 8,
    color: "#e5e7eb",
    textAlign: "center",
    alignSelf: "center",
  },
  modalText: {
    fontSize: 14,
    color: "#e5e7eb",
    marginBottom: 4,
  },
  modalButton: {
    marginTop: 12,
    alignSelf: "center",
    paddingVertical: 8,
    paddingHorizontal: 18,
    borderRadius: 999,
    backgroundColor: "#3b82f6",
  },
  modalButtonText: {
    color: "white",
    fontWeight: "600",
  },

  privacyButton: {
    marginTop: 10,
    alignSelf: "center",
    paddingVertical: 4,
  },
  privacyButtonText: {
    color: "#9ca3af",
    fontSize: 13,
    textDecorationLine: "underline",
  },

  helpWrapper: {
    position: "absolute",
    top: 16,
    left: 16,
    zIndex: 999,
    marginTop: 20,
    flexDirection: "row",
    columnGap: 10,
  },
  achButton: {
    borderColor: "rgba(234,179,8,0.7)",
  },
  achButtonText: {
    fontSize: 18,
  },
  helpButton: {
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: "rgba(15,23,42,0.9)",
    borderWidth: 1,
    borderColor: "rgba(148,163,184,0.5)",
    alignItems: "center",
    justifyContent: "center",
  },
    helpButtonText: {
    color: "#e5e7eb",
    fontSize: 20,
    fontWeight: "700",
  },
});