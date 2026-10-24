// hooks/useRewardedAd.js
// Jutalmazott (rewarded) hirdetés betöltése és megjelenítése.
// Fejlesztés közben (__DEV__) automatikusan a Google teszt-hirdetését használja.

import { useCallback, useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import {
  AdEventType,
  RewardedAd,
  RewardedAdEventType,
  TestIds,
} from "react-native-google-mobile-ads";

// TODO: ide jönnek az AdMobban létrehozott "extra_round_rewarded" hirdetési egységek ID-i
const PROD_AD_UNIT_IDS = {
  android: "ca-app-pub-1885114800617789/ANDROID_AD_UNIT_ID",
  ios: "ca-app-pub-1885114800617789/IOS_AD_UNIT_ID",
};

const AD_UNIT_ID = __DEV__
  ? TestIds.REWARDED
  : Platform.select(PROD_AD_UNIT_IDS);

const RETRY_DELAY_MS = 30000;

export function useRewardedAd() {
  const adRef = useRef(null);
  const unsubscribersRef = useRef([]);
  const earnedRef = useRef(false);
  const onRewardRef = useRef(null);
  const retryTimerRef = useRef(null);

  const [loaded, setLoaded] = useState(false);
  const [showing, setShowing] = useState(false);

  const cleanup = () => {
    unsubscribersRef.current.forEach((unsub) => unsub());
    unsubscribersRef.current = [];
  };

  const load = useCallback(() => {
    console.log("Rewarded ad: load() called");
    cleanup();
    earnedRef.current = false;
    setLoaded(false);

    let ad;
    try {
      ad = RewardedAd.createForAdRequest(AD_UNIT_ID);
    } catch (e) {
      console.log("Rewarded ad: createForAdRequest failed", e);
      return;
    }
    adRef.current = ad;
    
    unsubscribersRef.current = [
      ad.addAdEventListener(RewardedAdEventType.LOADED, () => {
        console.log("Rewarded ad LOADED");
        setLoaded(true);
      }),
      ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => {
        console.log("Rewarded ad EARNED_REWARD");
        earnedRef.current = true;
      }),
      ad.addAdEventListener(AdEventType.OPENED, () => {
        console.log("Rewarded ad OPENED");
      }),
      ad.addAdEventListener(AdEventType.CLOSED, () => {
        console.log("Rewarded ad CLOSED, earned =", earnedRef.current);
        setShowing(false);
        if (earnedRef.current && onRewardRef.current) {
          onRewardRef.current();
        }
        onRewardRef.current = null;
        load();
      }),
      ad.addAdEventListener(AdEventType.ERROR, (error) => {
        console.log("Rewarded ad ERROR:", error?.code, error?.message);
        setLoaded(false);
        setShowing(false);
        clearTimeout(retryTimerRef.current);
        retryTimerRef.current = setTimeout(load, RETRY_DELAY_MS);
      }),
    ];
    console.log("Rewarded ad: loading", AD_UNIT_ID);
    ad.load();
  }, []);

  useEffect(() => {
    load();
    return () => {
      clearTimeout(retryTimerRef.current);
      cleanup();
    };
  }, [load]);

  // onReward: akkor fut le, ha a felhasználó végignézte és bezárta a hirdetést
  // onReward: akkor fut le, ha a felhasználó végignézte és bezárta a hirdetést
  const show = useCallback(
    (onReward) => {
      console.log("Rewarded ad: show pressed, loaded =", loaded);
      if (!loaded || !adRef.current) return false;
      onRewardRef.current = onReward;
      setShowing(true);
      adRef.current.show()
        .then(() => console.log("Rewarded ad: show() resolved"))
        .catch((e) => {
          console.log("Rewarded ad: show failed", e?.code, e?.message);
          setShowing(false);
          load(); // új reklám betöltése, hogy legközelebb működjön
        });
      return true;
    },
    [loaded, load]
  );

  return { loaded, showing, show };
}
