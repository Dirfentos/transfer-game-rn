import { Stack } from "expo-router";
import { useEffect } from "react";
import { ImageBackground, StyleSheet } from "react-native";
import mobileAds, { AdsConsent } from "react-native-google-mobile-ads";
import bg from "../assets/background.png";
import { LanguageProvider } from "../langContext";
import { loadAchievements } from '../utils/achievements';


export default function RootLayout() {
  useEffect(() => {
    loadAchievements();
    (async () => {
      try {
        await AdsConsent.gatherConsent();
      } catch (e) {
        console.log("Consent error:", e);
      }
      try {
        const info = await AdsConsent.getConsentInfo();
        if (info.canRequestAds) {
          await mobileAds().initialize();
        }
      } catch (e) {
        console.log("Ads init error:", e);
      }
    })();
  }, []);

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