// app/index.js
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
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

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// NAPI 8:00 ÉRTESÍTÉS ÜTEMEZÉSE (általános függvény)
async function scheduleDaily8amNotification({ title, body }) {
  await Notifications.scheduleNotificationAsync({
    content: { title, body },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: 8,
      minute: 0,
      repeats: true,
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

export default function StartScreen() {
  const router = useRouter();
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [showScoring, setShowScoring] = useState(false);
  const { lang, setLang, t } = useLanguage();
    const [privacyOptionsRequired, setPrivacyOptionsRequired] = useState(false);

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
    // az aktuális nyelv alapján adjuk át a szöveget
    registerForPushNotificationsAsync({
      title: t("notifications_dailyTitle"),
      body: t("notifications_dailyBody"),
    });
    // ha azt akarod, hogy nyelvváltáskor újraütemezzen,
    // vedd fel a dependency listába: [lang]
  }, []); // vagy [lang]

  const changeLang = async (code) => {
    await setLang(code);
    setLangMenuOpen(false);
    // ha nyelvváltáskor újra akarod ütemezni:
    // await registerForPushNotificationsAsync({
    //   title: t("notifications.dailyTitle"),
    //   body: t("notifications.dailyBody"),
    // });
  };

  const handleStart = () => {
    router.push("/leagues");
  };

  return (
    <ImageBackground source={bg} resizeMode="cover" style={styles.bg}>
      <SafeAreaView style={styles.safe}>
        <StatusBar hidden={true} />

        {/* ? gomb bal felső sarokban */}
        <View style={styles.helpWrapper}>
          <Pressable
            onPress={() => setShowScoring(true)}
            style={styles.helpButton}
          >
            <Text style={styles.helpButtonText}>?</Text>
          </Pressable>
        </View>

        {/* nyelvválasztó jobb felső sarokban */}
        <View style={styles.langWrapper}>
          <Pressable
            onPress={() => setLangMenuOpen((v) => !v)}
            style={styles.langButton}
          >
            <Text style={styles.langButtonText}>
              {lang === "hu" ? "HU" : lang === "de" ? "DE" : "EN"}
            </Text>
          </Pressable>

          {langMenuOpen && (
            <View style={styles.langMenu}>
              <Pressable
                onPress={() => changeLang("en")}
                style={styles.langItem}
              >
                <Text style={styles.langItemText}>English</Text>
              </Pressable>
              <Pressable
                onPress={() => changeLang("hu")}
                style={styles.langItem}
              >
                <Text style={styles.langItemText}>Magyar</Text>
              </Pressable>
              <Pressable
                onPress={() => changeLang("de")}
                style={styles.langItem}
              >
                <Text style={styles.langItemText}>Deutsch</Text>
              </Pressable>
            </View>
          )}
        </View>

        <View style={styles.root}>
          <Image source={logo} style={styles.logo} resizeMode="contain" />
        </View>

        <View style={styles.startWrapper}>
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

// (styles változatlan)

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
    color: "#e5e7eb",
    fontWeight: "600",
    fontSize: 20,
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
  },
  langItemText: {
    color: "#e5e7eb",
    fontSize: 14,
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
