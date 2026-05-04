import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Vibration,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FontAwesome6 } from '@expo/vector-icons';
import { Screen } from '@/components/Screen';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useTheme } from '@/hooks/useTheme';
import { useFocusEffect } from 'expo-router';

type TimerMode = 'focus' | 'break' | 'longBreak';

interface FocusTimerConfig {
  focusDuration: number;
  breakDuration: number;
  longBreakDuration: number;
  sessionsPerCycle: number;
}

export default function FocusTimerScreen() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();

  // 尝试从全局状态获取配置，如果没有则使用默认值
  const [config, setConfig] = useState<FocusTimerConfig>({
    focusDuration: 25,
    breakDuration: 5,
    longBreakDuration: 15,
    sessionsPerCycle: 4,
  });

  const [timeLeft, setTimeLeft] = useState(config.focusDuration * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [mode, setMode] = useState<TimerMode>('focus');
  const [completedSessions, setCompletedSessions] = useState(0);
  const [totalFocusMinutes, setTotalFocusMinutes] = useState(0);

  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const startTimeRef = useRef<number | null>(null);

  // 格式化时间
  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // 获取当前模式的时间
  const getCurrentDuration = useCallback((): number => {
    switch (mode) {
      case 'focus':
        return config.focusDuration * 60;
      case 'break':
        return config.breakDuration * 60;
      case 'longBreak':
        return config.longBreakDuration * 60;
      default:
        return config.focusDuration * 60;
    }
  }, [mode, config]);

  // 停止计时器
  const stopTimer = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setIsRunning(false);
  }, []);

  // 开始计时器
  const startTimer = useCallback(() => {
    if (startTimeRef.current === null) {
      startTimeRef.current = Date.now();
    }
    setIsRunning(true);

    intervalRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          // 时间到
          stopTimer();
          startTimeRef.current = null;
          
          // 震动提示
          if (Platform.OS !== 'web') {
            Vibration.vibrate([0, 500, 200, 500]);
          }
          
          // 处理时间到的情况
          handleTimerComplete();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, [stopTimer]);

  // 暂停计时器
  const pauseTimer = useCallback(() => {
    stopTimer();
    startTimeRef.current = null;
  }, [stopTimer]);

  // 计时完成处理
  const handleTimerComplete = useCallback(() => {
    if (mode === 'focus') {
      const newCompletedSessions = completedSessions + 1;
      setCompletedSessions(newCompletedSessions);
      setTotalFocusMinutes((prev) => prev + config.focusDuration);

      // 检查是否需要长休息
      if (newCompletedSessions % config.sessionsPerCycle === 0) {
        setMode('longBreak');
        setTimeLeft(config.longBreakDuration * 60);
        Alert.alert(
          '🎉 阶段完成！',
          `已完成 ${newCompletedSessions} 个专注周期！\n休息一下吧，长休息 ${config.longBreakDuration} 分钟 🎉`,
          [{ text: '开始长休息', style: 'default' }]
        );
      } else {
        setMode('break');
        setTimeLeft(config.breakDuration * 60);
        Alert.alert(
          '⏰ 专注结束',
          `干得不错！休息 ${config.breakDuration} 分钟 ☕`,
          [{ text: '开始休息', style: 'default' }]
        );
      }
    } else {
      // 休息结束，开始新的专注
      setMode('focus');
      setTimeLeft(config.focusDuration * 60);
      Alert.alert(
        '☕ 休息结束',
        '准备好了吗？开始下一个专注周期！🍅',
        [{ text: '开始专注', style: 'default' }]
      );
    }
  }, [mode, completedSessions, config]);

  // 重置计时器
  const resetTimer = useCallback(() => {
    stopTimer();
    startTimeRef.current = null;
    setTimeLeft(getCurrentDuration());
  }, [stopTimer, getCurrentDuration]);

  // 跳过当前阶段
  const skipPhase = useCallback(() => {
    stopTimer();
    startTimeRef.current = null;
    handleTimerComplete();
  }, [stopTimer, handleTimerComplete]);

  // 获取模式标签
  const getModeLabel = (): string => {
    switch (mode) {
      case 'focus':
        return '🍅 专注中';
      case 'break':
        return '☕ 休息中';
      case 'longBreak':
        return '🌟 长休息';
    }
  };

  // 获取模式颜色
  const getModeColor = (): string => {
    switch (mode) {
      case 'focus':
        return '#E74C3C';
      case 'break':
        return '#27AE60';
      case 'longBreak':
        return '#3498DB';
    }
  };

  // 进度百分比
  const progress = 1 - timeLeft / getCurrentDuration();

  // 清理计时器
  useEffect(() => {
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, []);

  // 每次模式变化时重置时间
  useEffect(() => {
    setTimeLeft(getCurrentDuration());
  }, [mode, getCurrentDuration]);

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
      <Screen>
        {/* 头部 */}
        <View style={styles.header}>
          <ThemedText variant="title" style={styles.title}>专注计时器</ThemedText>
          <ThemedText variant="caption" color={theme.textMuted}>
            保持专注，高效工作
          </ThemedText>
        </View>

        {/* 模式指示器 */}
        <View style={[styles.modeIndicator, { backgroundColor: getModeColor() + '20' }]}>
          <ThemedText style={[styles.modeText, { color: getModeColor() }]}>
            {getModeLabel()}
          </ThemedText>
        </View>

        {/* 计时器圆环 */}
        <View style={styles.timerContainer}>
          <View style={[styles.timerRing, { borderColor: theme.border }]}>
            <View
              style={[
                styles.progressRing,
                {
                  borderColor: getModeColor(),
                  borderRightColor: progress > 0.25 ? getModeColor() : 'transparent',
                  borderBottomColor: progress > 0.5 ? getModeColor() : 'transparent',
                  borderLeftColor: progress > 0.75 ? getModeColor() : 'transparent',
                  transform: [{ rotate: `${progress * 360}deg` }],
                },
              ]}
            />
            <View style={[styles.timerInner, { backgroundColor: theme.cardBackground }]}>
              <ThemedText style={[styles.timerText, { color: getModeColor() }]}>
                {formatTime(timeLeft)}
              </ThemedText>
              <ThemedText variant="caption" color={theme.textMuted}>
                {mode === 'focus' ? '专注时间' : mode === 'break' ? '短休息' : '长休息'}
              </ThemedText>
            </View>
          </View>
        </View>

        {/* 控制按钮 */}
        <View style={styles.controls}>
          {!isRunning ? (
            <TouchableOpacity
              style={[styles.mainButton, { backgroundColor: getModeColor() }]}
              onPress={startTimer}
              activeOpacity={0.8}
            >
              <FontAwesome6 name="play" size={32} color="#fff" />
              <ThemedText style={styles.mainButtonText}>
                {timeLeft === getCurrentDuration() ? '开始' : '继续'}
              </ThemedText>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.mainButton, { backgroundColor: '#95A5A6' }]}
              onPress={pauseTimer}
              activeOpacity={0.8}
            >
              <FontAwesome6 name="pause" size={32} color="#fff" />
              <ThemedText style={styles.mainButtonText}>暂停</ThemedText>
            </TouchableOpacity>
          )}

          <View style={styles.secondaryButtons}>
            <TouchableOpacity
              style={[styles.secondaryButton, { borderColor: theme.border }]}
              onPress={resetTimer}
              activeOpacity={0.7}
            >
              <FontAwesome6 name="rotate-left" size={20} color={theme.text} />
              <ThemedText variant="caption">重置</ThemedText>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.secondaryButton, { borderColor: theme.border }]}
              onPress={skipPhase}
              activeOpacity={0.7}
            >
              <FontAwesome6 name="forward" size={20} color={theme.text} />
              <ThemedText variant="caption">跳过</ThemedText>
            </TouchableOpacity>
          </View>
        </View>

        {/* 统计信息 */}
        <View style={[styles.statsCard, { backgroundColor: theme.cardBackground }]}>
          <View style={styles.statItem}>
            <ThemedText variant="title" style={{ color: '#E74C3C' }}>
              {completedSessions}
            </ThemedText>
            <ThemedText variant="caption" color={theme.textMuted}>
              完成周期
            </ThemedText>
          </View>
          <View style={[styles.statDivider, { backgroundColor: theme.border }]} />
          <View style={styles.statItem}>
            <ThemedText variant="title" style={{ color: '#27AE60' }}>
              {totalFocusMinutes}
            </ThemedText>
            <ThemedText variant="caption" color={theme.textMuted}>
              专注分钟
            </ThemedText>
          </View>
          <View style={[styles.statDivider, { backgroundColor: theme.border }]} />
          <View style={styles.statItem}>
            <ThemedText variant="title" style={{ color: '#3498DB' }}>
              {completedSessions * config.focusDuration}
            </ThemedText>
            <ThemedText variant="caption" color={theme.textMuted}>
              累计专注
            </ThemedText>
          </View>
        </View>

        {/* 设置说明 */}
        <View style={styles.infoSection}>
          <ThemedText variant="caption" color={theme.textMuted} style={styles.infoText}>
            本次专注: {config.focusDuration} 分钟 | 短休息: {config.breakDuration} 分钟
          </ThemedText>
          <ThemedText variant="caption" color={theme.textMuted} style={styles.infoText}>
            每 {config.sessionsPerCycle} 个周期后休息 {config.longBreakDuration} 分钟
          </ThemedText>
        </View>
      </Screen>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
  },
  modeIndicator: {
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 20,
    marginBottom: 20,
  },
  modeText: {
    fontSize: 16,
    fontWeight: '600',
  },
  timerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 20,
  },
  timerRing: {
    width: 260,
    height: 260,
    borderRadius: 130,
    borderWidth: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressRing: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    borderWidth: 12,
  },
  timerInner: {
    width: 220,
    height: 220,
    borderRadius: 110,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timerText: {
    fontSize: 56,
    fontWeight: '200',
    fontVariant: ['tabular-nums'],
  },
  controls: {
    alignItems: 'center',
    marginVertical: 20,
  },
  mainButton: {
    width: 140,
    height: 140,
    borderRadius: 70,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  mainButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginTop: 8,
  },
  secondaryButtons: {
    flexDirection: 'row',
    gap: 20,
  },
  secondaryButton: {
    width: 70,
    height: 70,
    borderRadius: 35,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsCard: {
    flexDirection: 'row',
    marginHorizontal: 20,
    borderRadius: 16,
    padding: 20,
    marginTop: 20,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    height: '100%',
  },
  infoSection: {
    alignItems: 'center',
    marginTop: 20,
    paddingHorizontal: 20,
  },
  infoText: {
    textAlign: 'center',
    marginBottom: 4,
  },
});
