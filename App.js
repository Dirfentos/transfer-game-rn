// App.js
import React, { useEffect } from "react";
import { SafeAreaView } from "react-native";
import GameScreen from "./src/GameScreen";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

async function registerForPushNotificationsAsync() {
  if (!Device.isDevice) {
    return;
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== "granted") {
    return;
  }

  // Lokális értesítéshez nem kell Expo push token.
}

export default function App() {
  useEffect(() => {
    registerForPushNotificationsAsync();
  }, []);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#020617" }}>
      <GameScreen
        route={{ params: { leagueId: "1", difficulty: "easy" } }}
      />
    </SafeAreaView>
  );
}

