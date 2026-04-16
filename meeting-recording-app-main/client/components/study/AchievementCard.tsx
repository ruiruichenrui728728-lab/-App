import React from 'react';
import { View, StyleSheet } from 'react-native';
import { ThemedText } from '@/components/ThemedText';
import { useTheme } from '@/hooks/useTheme';
import { Achievement } from '@/types/checkIn';

interface AchievementCardProps {
  achievement: Achievement;
}

export const AchievementCard: React.FC<AchievementCardProps> = ({ achievement }) => {
  const { theme } = useTheme();

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: achievement.unlocked
            ? theme.primary + '15'
            : theme.cardBackground,
          opacity: achievement.unlocked ? 1 : 0.5,
        },
      ]}
    >
      <View style={styles.iconContainer}>
        <ThemedText style={[styles.icon, !achievement.unlocked && styles.lockedIcon]}>
          {achievement.icon}
        </ThemedText>
      </View>
      <View style={styles.content}>
        <ThemedText style={styles.title}>{achievement.title}</ThemedText>
        <ThemedText style={styles.description}>{achievement.description}</ThemedText>
      </View>
      {achievement.unlocked && (
        <View style={styles.unlockedBadge}>
          <ThemedText style={styles.unlockedText}>已解锁</ThemedText>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 12,
    marginHorizontal: 16,
    marginVertical: 6,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  icon: {
    fontSize: 28,
  },
  lockedIcon: {
    opacity: 0.5,
  },
  content: {
    flex: 1,
    marginLeft: 12,
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 4,
  },
  description: {
    fontSize: 13,
    opacity: 0.7,
  },
  unlockedBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#00b89420',
  },
  unlockedText: {
    fontSize: 11,
    color: '#00b894',
    fontWeight: '600',
  },
});
