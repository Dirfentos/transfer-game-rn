import { Stack } from "expo-router";
import { useEffect } from "react";
import { ImageBackground, StyleSheet } from "react-native";
import mobileAds, { AdsConsent } from "react-native-google-mobile-ads";
import bg from "../assets/background.png";
import { LanguageProvider } from "../langContext";

console.log("=== LAYOUT VERSION 2 ===");

export default function RootLayout() {
  useEffect(() => {
    (async () => {
      try {
        console.log("Consent: gathering...");
        await AdsConsent.gatherConsent();
        console.log("Consent: done");
      } catch (e) {
        console.log("Consent error:", e);
      }
      const info = await AdsConsent.getConsentInfo();
      console.log("Consent info:", JSON.stringify(info));
      if (info.canRequestAds) {
        await mobileAds().initialize();
        console.log("MobileAds initialized");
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