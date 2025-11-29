import { Stack } from "expo-router";
import { ImageBackground, StyleSheet } from "react-native";
import bg from "../assets/background.png";

export default function RootLayout() {
  return (
    <ImageBackground source={bg} style={styles.bg} resizeMode="cover">
      <Stack screenOptions={{ headerShown: false }} />
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  bg: {
    flex: 1,
    width: "100%",
    height: "100%",
  },
});
