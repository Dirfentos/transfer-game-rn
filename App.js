// App.js
import React from "react";
import { SafeAreaView, StatusBar } from "react-native";
import GameScreen from "./src/GameScreen";

export default function App() {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#020617" }}>
      <StatusBar barStyle="light-content" />
      <GameScreen
        route={{ params: { leagueId: "1", difficulty: "easy" } }} // IDE tudsz majd valós ligát / nehézséget adni
      />
    </SafeAreaView>
  );
}
