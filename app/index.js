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
} from "react-native";
import { useRouter } from "expo-router";
import logo from "../assets/logo.png";
import bg from "../assets/background.png"; // <-- háttérkép
import { t, setLanguage, getLanguage } from "./lang";



export default function StartScreen() {
  const router = useRouter();
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [lang, setLang] = useState(getLanguage());

  const handleStart = () => {
    router.push("/leagues");
  };

  const changeLang = (code) => {
    setLanguage(code);
    setLang(code);
    setLangMenuOpen(false);
  };

  return (
    <ImageBackground source={bg} resizeMode="cover" style={styles.bg}>
      <SafeAreaView style={styles.safe}>
        <StatusBar hidden={true} />

        {/* nyelvválasztó a jobb felső sarokban */}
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
    paddingTop: 40,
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
    height: 160,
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
    top: 16,
    right: 16,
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
    fontSize: 14,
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
});
