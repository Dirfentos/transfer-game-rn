// app/index.js
import React, { useState } from "react";
import {
  SafeAreaView,
  StatusBar,
  View,
  Text,
  Image,
  Pressable,
  StyleSheet,
  ImageBackground,
  Modal,  
} from "react-native";
import { useRouter } from "expo-router";
import logo from "../assets/logo.png";
import bg from "../assets/background.png"; // <-- háttérkép

import { useLanguage } from "../langContext";



export default function StartScreen() {
  const router = useRouter();
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [showScoring, setShowScoring] = useState(false);
  const { lang, setLang, t } = useLanguage();

  const changeLang = async (code) => {
    await setLang(code);
    setLangMenuOpen(false);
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
      <Pressable onPress={() => changeLang("en")} style={styles.langItem}>
        <Text style={styles.langItemText}>English</Text>
      </Pressable>
      <Pressable onPress={() => changeLang("hu")} style={styles.langItem}>
        <Text style={styles.langItemText}>Magyar</Text>
      </Pressable>
      <Pressable onPress={() => changeLang("de")} style={styles.langItem}>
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
    justifyContent: "flex-start",
    paddingTop: 10,
  },
  startWrapper: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 40,
    alignItems: "center",
  },
  logo: {
    width: 550,
    maxWidth: "90%",
    height: 200,
    marginBottom: 70,
  },
  button: {
    paddingVertical: 32,
    paddingHorizontal: 96,
    borderRadius: 12,
    backgroundColor: "#FFD700",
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
  },
  langButton: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: "rgba(15,23,42,0.9)",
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
    infoButton: {
    marginBottom: 16,
    paddingVertical: 8,
    paddingHorizontal: 20,
    borderRadius: 999,
    backgroundColor: "rgba(15,23,42,0.9)",
  },
  infoButtonText: {
    color: "#e5e7eb",
    fontSize: 20,
    fontWeight: "500",
  },

  modalWrapper: {
  flex: 1,
  justifyContent: "center",
  alignItems: "center",
  // NINCS backgroundColor -> teljesen átlátszó
},
modalContent: {
  width: "80%",
  maxWidth: 320,
  padding: 20,
  borderRadius: 20,
  backgroundColor: "rgba(15,23,42,0.9)", // csak a doboz fekete
},
  modalTitle: {
    fontSize: 20,
    fontWeight: "700",
    marginBottom: 8,
    color: "#e5e7eb",
    textAlign: "center",    // <- ez igazítja középre a szöveget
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

  helpWrapper: {
  position: "absolute",
  top: 16,
  left: 16,
  zIndex: 999,
},
helpButton: {
  width: 32,
  height: 32,
  borderRadius: 16,
  backgroundColor: "rgba(15,23,42,0.9)",
  alignItems: "center",
  justifyContent: "center",
},
helpButtonText: {
  color: "#e5e7eb",
  fontSize: 18,
  fontWeight: "700",
},
});
