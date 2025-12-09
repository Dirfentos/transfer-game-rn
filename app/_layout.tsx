import { Stack } from "expo-router";
import { ImageBackground, StyleSheet } from "react-native";
import bg from "../assets/background.png";
import { LanguageProvider } from "../langContext"; // ha kivitted app-on kívülre, az útvonalnak megfelelően

export default function RootLayout() {
  return (
    <LanguageProvider>
      <ImageBackground source={bg} style={styles.bg} resizeMode="cover">
        <Stack screenOptions={{ headerShown: false }} />
      </ImageBackground>
    </LanguageProvider>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, width: "100%", height: "100%" },
});
