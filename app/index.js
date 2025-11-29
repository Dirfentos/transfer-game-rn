// app/index.js
import React from "react";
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


export default function StartScreen() {
  const router = useRouter();

  const handleStart = () => {
    router.push("/leagues");
  };

  return (
    <ImageBackground source={bg} resizeMode="cover" style={styles.bg}>
      <SafeAreaView style={styles.safe}>
        <StatusBar barStyle="light-content" />
        <View style={styles.root}>
          {/* Logó */}
          <Image source={logo} style={styles.logo} resizeMode="contain" />

          {/* Start gomb */}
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
  bg: {
    flex: 1,
    width: "100%",
    height: "100%",
  },
  safe: {
    flex: 1,
    backgroundColor: "transparent", // opcionális sötét overlay
  },
  root: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-start",
    paddingTop: 40,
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
});
