// AchievementsUI.js — lista képernyő + feloldás toast
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, FlatList, StyleSheet, Animated, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { getAchievementList, getUnlockedCount, loadAchievements, ACHIEVEMENTS } from '../utils/achievements';

const TIER_COLORS = { bronze: '#CD7F32', silver: '#C0C0C0', gold: '#FFD700' };

export function AchievementsScreen() {
  const router = useRouter();
  const [list, setList] = useState(getAchievementList());
  const [count, setCount] = useState(getUnlockedCount());

  useEffect(() => {
    loadAchievements().then(() => {
      setList(getAchievementList());
      setCount(getUnlockedCount());
    });
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <Pressable
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        style={styles.backButton}
      >
        <Text style={styles.backButtonText}>←</Text>
      </Pressable>
      <Text style={styles.header}>
        Achievementek {count}/{ACHIEVEMENTS.length}
      </Text>
      <FlatList
        data={list}
        keyExtractor={a => a.id}
        renderItem={({ item }) => {
          const done = !!item.unlockedAt;
          const [cur, goal] = item.progress || [0, 0];
          return (
            <View style={[styles.card, { borderColor: TIER_COLORS[item.tier], opacity: done ? 1 : 0.55 }]}>
              <Text style={styles.icon}>{done ? item.icon : '🔒'}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{item.title}</Text>
                <Text style={styles.desc}>{item.desc}</Text>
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
  );
}

// Használat: <AchievementToast queue={newlyUnlocked} onDone={() => setNewlyUnlocked([])} />
export function AchievementToast({ queue, onDone }) {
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
        <Text style={styles.toastLabel}>Achievement feloldva!</Text>
        <Text style={styles.title}>{current.title}</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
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