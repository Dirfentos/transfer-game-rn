import * as StoreReview from 'expo-store-review';
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'review_state';
const MIN_GAMES = 5;      // ennyi lejátszott kör után jöhet először
const COOLDOWN_DAYS = 60; // két kérés között legalább ennyi nap

export async function registerGameAndMaybeAsk(wasGoodRun) {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const s = raw ? JSON.parse(raw) : { games: 0, lastAsked: null };
    s.games += 1;

    const cooledDown =
      !s.lastAsked || Date.now() - s.lastAsked > COOLDOWN_DAYS * 864e5;

    if (
      wasGoodRun &&
      s.games >= MIN_GAMES &&
      cooledDown &&
      (await StoreReview.isAvailableAsync()) &&
      (await StoreReview.hasAction())
    ) {
      await StoreReview.requestReview();
      s.lastAsked = Date.now();
    }

    await AsyncStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // ha nem sikerül, csendben továbbmegyünk
  }
}