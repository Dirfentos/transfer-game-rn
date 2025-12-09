// app/game.js
import React, { useState } from "react";
import {
  SafeAreaView,
  StatusBar,
  View,
  Pressable,
  Text,
  StyleSheet,
  ImageBackground,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import GameScreenInner from "./game/GameScreenInner";
import bg from "../assets/background.png";
import { useLanguage } from "../langContext";

export default function GameRoute() {
  const params = useLocalSearchParams();
  const router = useRouter();
  const { t } = useLanguage();

  const leagueId = params.leagueId ?? "1";
  const difficulty = params.difficulty ?? "easy";

  const handleBack = () => {
    if (router.canGoBack && router.canGoBack()) {
      router.back();
    } else {
      router.replace("/leagues");
    }
  };

  return (
    <ImageBackground source={bg} style={styles.bg} resizeMode="cover">
      <SafeAreaView style={styles.safe}>
        <StatusBar hidden={true} />

        <View style={styles.container}>
          {/* Vissza gomb */}
          <Pressable style={styles.backBtn} onPress={handleBack}>
            <Text style={styles.backText}>{t("back")}</Text>
          </Pressable>

          {/* A teljes játéklogika */}
          <GameScreenInner
            leagueId={String(leagueId)}
            difficulty={String(difficulty)}
          />
        </View>
      </SafeAreaView>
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
    backgroundColor: "transparent",
  },
  container: {
    flex: 1,
    backgroundColor: "transparent",
  },
  backBtn: {
    position: "absolute",
    top: 20,
    left: 20,
    zIndex: 999,
    paddingVertical: 10,
    paddingHorizontal: 20,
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
  backText: {
    color: "white",
    fontWeight: "600",
    fontSize: 14,
  },
});
