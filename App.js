import React, { useEffect } from "react";
import { SafeAreaView } from "react-native";
import GameScreen from "./src/GameScreen";


export default function App() {
  
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#020617" }}>
      <GameScreen route={{ params: { leagueId: "1", difficulty: "easy" } }} />
    </SafeAreaView>
  );
}
