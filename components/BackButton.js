import { Pressable, Text, StyleSheet } from "react-native";
import { useRouter, useSegments } from "expo-router";

export default function BackButton() {
  const router = useRouter();
  const segments = useSegments();

  // ha kezdőoldal ("/"), ne legyen vissza gomb
  if (segments.length === 0 || segments[0] === "") {
    return null;
  }

  const handleBack = () => {
    router.back();
  };

  return (
    <Pressable style={styles.backBtn} onPress={handleBack}>
      <Text style={styles.backText}>← Vissza</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backBtn: {
    position: "absolute",
    top: 20,
    left: 20,
    paddingVertical: 8,
    paddingHorizontal: 18,
    backgroundColor: "#2563eb",
    borderRadius: 999,
    zIndex: 999999,
  },
  backText: {
    color: "white",
    fontWeight: "700",
    fontSize: 16,
  },
});
