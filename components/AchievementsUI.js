// AchievementsUI.js — lista képernyő + feloldás toast
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, FlatList, StyleSheet, Animated, Pressable, ImageBackground, StatusBar } from 'react-native';
import bg from '../assets/background.png';
import { useLanguage } from '../langContext';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

// Az achievement szövegek a lang.js-ből jönnek (ach_title, ach_unlocked,
// ach_<id>_title, ach_<id>_desc). Ha egy kulcs hiányzik, a magyar alapszöveg jelenik meg.
function useAchText() {
  const { t } = useLanguage();
  const tr = (key, fallback) => {
    const v = t(key);
    return v && v !== key ? v : fallback;
  };
  return {
    title: tr('ach_title', 'Achievements'),
    unlocked: tr('ach_unlocked', 'Achievement unlocked!'),
    name: (a) => tr(`ach_${a.id}_title`, a.title),
    desc: (a) => tr(`ach_${a.id}_desc`, a.desc),
  };
}

import { getAchievementList, getUnlockedCount, loadAchievements, ACHIEVEMENTS } from '../utils/achievements';

const TIER_COLORS = { bronze: '#CD7F32', silver: '#C0C0C0', gold: '#FFD700' };

export function AchievementsScreen() {
  const router = useRouter();
  const ui = useAchText();
  const [list, setList] = useState(getAchievementList());
  const [count, setCount] = useState(getUnlockedCount());

  useEffect(() => {
    loadAchievements().then(() => {
      setList(getAchievementList());
      setCount(getUnlockedCount());
    });
  }, []);

  return (
    <ImageBackground source={bg} style={styles.bg} resizeMode="cover">
    <SafeAreaView style={styles.container}>
      <StatusBar hidden={true} />
      <Pressable
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        style={styles.backButton}
      >
        <Text style={styles.backButtonText}>←</Text>
      </Pressable>
      <Text style={styles.header}>
        {ui.title} {count}/{ACHIEVEMENTS.length}
      </Text>
      <FlatList
        data={list}
        keyExtractor={a => a.id}
        renderItem={({ item }) => {
          const done = !!item.unlockedAt;
          const [rawCur, rawGoal] = item.progress || [0, 1];
          const cur = Number(rawCur) || 0;
          const goal = Number(rawGoal) || 1;
          return (
            <View style={[styles.card, { borderColor: TIER_COLORS[item.tier], opacity: done ? 1 : 0.55 }]}>
              <Text style={styles.icon}>{done ? item.icon : '🔒'}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{ui.name(item)}</Text>
                <Text style={styles.desc}>{ui.desc(item)}</Text>
                {!done && item.progress && (
                  <View style={styles.barBg}>
                    <View style={[styles.barFill, { width: `${Math.min(100, (cur / goal) * 100)}%` }]} />
                  </View>
                )}
              </View>
            </View>
          );
        }}
      />
    </SafeAreaView>
    </ImageBackground>
  );
}

// Használat: <AchievementToast queue={newlyUnlocked} onDone={() => setNewlyUnlocked([])} />
export function AchievementToast({ queue, onDone }) {
  const ui = useAchText();
  const [current, setCurrent] = useState(null);
  const anim = useRef(new Animated.Value(-120)).current;

  useEffect(() => {
    if (!queue.length || current) return;
    const next = queue[0];
    setCurrent(next);
    Animated.sequence([
      Animated.spring(anim, { toValue: 40, useNativeDriver: true }),
      Animated.delay(2200),
      Animated.timing(anim, { toValue: -120, duration: 250, useNativeDriver: true }),
    ]).start(() => {
      setCurrent(null);
      onDone(queue.slice(1));
    });
  }, [queue, current]);

  if (!current) return null;
  return (
    <Animated.View style={[styles.toast, { transform: [{ translateY: anim }], borderColor: TIER_COLORS[current.tier] }]}>
      <Text style={styles.icon}>{current.icon}</Text>
      <View>
        <Text style={styles.toastLabel}>{ui.unlocked}</Text>
        <Text style={styles.title}>{ui.name(current)}</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, width: '100%', height: '100%' },
  container: { flex: 1, paddingHorizontal: 16, backgroundColor: 'transparent' },
  backButton: { alignSelf: 'flex-start', marginTop: 20, marginBottom: 8, paddingVertical: 8, paddingHorizontal: 18,
                borderRadius: 999, backgroundColor: 'rgba(15,23,42,0.85)', borderWidth: 1, borderColor: 'rgba(148,163,184,0.5)' },
  backButtonText: { color: 'white', fontSize: 14, fontWeight: '600' },
  header: { color: '#fff', fontSize: 22, fontWeight: '700', marginBottom: 12, textAlign: 'center' },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(15,23,42,0.9)', borderWidth: 2,
          borderRadius: 12, padding: 12, marginBottom: 10 },
  icon: { fontSize: 30, marginRight: 12 },
  title: { color: '#fff', fontSize: 16, fontWeight: '700' },
  desc: { color: '#b8c4bb', fontSize: 13, marginTop: 2 },
  barBg: { height: 6, backgroundColor: '#33443a', borderRadius: 3, marginTop: 6 },
  barFill: { height: 6, backgroundColor: '#4caf50', borderRadius: 3 },
  toast: { position: 'absolute', top: 0, left: 16, right: 16, zIndex: 999, flexDirection: 'row',
           alignItems: 'center', backgroundColor: 'rgba(9,9,11,0.98)', borderWidth: 2, borderRadius: 12, padding: 12 },
  toastLabel: { color: '#9fd3a8', fontSize: 12 },
});