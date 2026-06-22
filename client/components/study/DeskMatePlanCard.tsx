/**
 * DeskMatePlanCard - 同桌公开计划卡片
 *
 * 在同桌互相监督的场景下，显示同桌今日公开的计划项。
 * 用户可以查看同桌的进度，激励互相监督。
 */
import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { FontAwesome6 } from '@expo/vector-icons';
import { useTheme } from '@/hooks/useTheme';
import { useSkin } from '@/contexts/SkinContext';
import {
  DailyPlanStorage,
  DailyPlan,
  PlanItem,
} from '@/utils/dailyPlanStorage';

interface DeskMatePlanCardProps {
  deskMateName: string;
  deskMateId: string;
  classroomId?: string;
}

export const DeskMatePlanCard: React.FC<DeskMatePlanCardProps> = ({
  deskMateName,
  deskMateId,
}) => {
  const { theme } = useTheme();
  const { palette } = useSkin();

  const [matePlan, setMatePlan] = useState<DailyPlan | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadMatePlan = useCallback(async () => {
    setLoading(true);
    try {
      // 获取同桌的今日计划（只获取公开项）
      const plan = await DailyPlanStorage.getTodayPlan();
      if (plan) {
        // 过滤只显示公开的项目
        const publicItems = plan.items.filter(item => item.isPublic !== false);
        if (publicItems.length > 0) {
          setMatePlan({
            ...plan,
            items: publicItems,
            totalEstimatedMinutes: publicItems.reduce((sum, i) => sum + i.estimatedMinutes, 0),
            completedMinutes: publicItems.filter(i => i.completed).reduce((sum, i) => sum + i.estimatedMinutes, 0),
          });
        } else {
          setMatePlan(null);
        }
      } else {
        setMatePlan(null);
      }
    } catch {
      setMatePlan(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMatePlan();
  }, [loadMatePlan]);

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return '#E74C3C';
      case 'medium': return '#F39C12';
      case 'low': return '#27AE60';
      default: return '#95A5A6';
    }
  };

  const totalPublic = matePlan?.items.length || 0;
  const completedPublic = matePlan?.items.filter(i => i.completed).length || 0;

  return (
    <View style={[styles.container, { backgroundColor: palette.backgroundDefault || '#FFF' }]}>
      {/* 头部 */}
      <TouchableOpacity
        style={styles.header}
        onPress={() => setExpanded(!expanded)}
        activeOpacity={0.7}
      >
        <View style={styles.headerLeft}>
          <View style={[styles.mateAvatar, { backgroundColor: palette.primary + '20' }]}>
            <FontAwesome6 name="user-graduate" size={18} color={palette.primary} />
          </View>
          <View>
            <Text style={[styles.mateName, { color: theme.text }]}>
              {deskMateName} 的计划
            </Text>
            <Text style={[styles.mateSubtitle, { color: theme.textMuted }]}>
              {loading ? '加载中...' :
                matePlan
                  ? `今日 ${totalPublic} 项 · 完成 ${completedPublic}/${totalPublic}`
                  : '同桌今天还没有公开计划'}
            </Text>
          </View>
        </View>
        <View style={styles.headerRight}>
          {matePlan && (
            <View style={styles.progressBadge}>
              <Text style={[styles.progressText, {
                color: completedPublic === totalPublic && totalPublic > 0 ? '#27AE60' : palette.primary,
              }]}>
                {totalPublic > 0 ? Math.round((completedPublic / totalPublic) * 100) : 0}%
              </Text>
            </View>
          )}
          <FontAwesome6
            name={expanded ? 'chevron-up' : 'chevron-down'}
            size={14}
            color={theme.textMuted}
          />
        </View>
      </TouchableOpacity>

      {/* 展开的任务列表 */}
      {expanded && matePlan && (
        <View style={[styles.taskList, { borderTopColor: theme.border }]}>
          {matePlan.items.map((item) => (
            <View
              key={item.id}
              style={[styles.taskItem, {
                opacity: item.completed ? 0.5 : 1,
              }]}
            >
              {/* 勾选状态（只读） */}
              <View style={[styles.checkbox, {
                backgroundColor: item.completed ? '#27AE60' : 'transparent',
                borderColor: item.completed ? '#27AE60' : theme.border,
              }]}>
                {item.completed && (
                  <FontAwesome6 name="check" size={10} color="#FFF" />
                )}
              </View>

              {/* 内容 */}
              <View style={styles.taskContent}>
                <Text style={[styles.taskTitle, {
                  color: theme.text,
                  textDecorationLine: item.completed ? 'line-through' : 'none',
                }]}>
                  {item.title}
                </Text>
                <View style={styles.taskMeta}>
                  <View style={[styles.taskTag, { backgroundColor: palette.primary + '15' }]}>
                    <Text style={[styles.taskTagText, { color: palette.primary }]}>
                      {item.subject}
                    </Text>
                  </View>
                  <Text style={[styles.taskTime, { color: theme.textMuted }]}>
                    ⏱ {item.estimatedMinutes}分钟
                  </Text>
                  <View style={[styles.taskPriority, {
                    backgroundColor: getPriorityColor(item.priority) + '15',
                  }]}>
                    <Text style={[styles.taskPriorityText, {
                      color: getPriorityColor(item.priority),
                    }]}>
                      {item.priority === 'high' ? '高' : item.priority === 'medium' ? '中' : '低'}
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          ))}

          {/* 鼓励按钮 */}
          <TouchableOpacity
            style={[styles.cheerBtn, { backgroundColor: palette.primary + '10' }]}
            onPress={() => {
              // 鼓励同桌
              const msgs = ['💪 加油！', '🔥 一起冲！', '🌟 真棒！', '👏 继续保持！', '🚀 太强了！'];
              const msg = msgs[Math.floor(Math.random() * msgs.length)];
              // 这里可以通过存储发送鼓励消息
            }}
          >
            <FontAwesome6 name="hand-sparkles" size={14} color={palette.primary} />
            <Text style={[styles.cheerText, { color: palette.primary }]}>
              给同桌加油打气
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* 展开但无计划 */}
      {expanded && !matePlan && !loading && (
        <View style={[styles.emptySection, { borderTopColor: theme.border }]}>
          <Text style={styles.emptyEmoji}>📝</Text>
          <Text style={[styles.emptyText, { color: theme.textMuted }]}>
            {deskMateName} 今天还没有公开计划
          </Text>
          <Text style={[styles.emptyHint, { color: theme.textMuted }]}>
            邀请同桌一起制定学习计划吧！
          </Text>
        </View>
      )}
    </View>
  );
};

// ==================== 样式 ====================

const styles = StyleSheet.create({
  container: {
    marginTop: 16,
    borderRadius: 16,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  mateAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mateName: {
    fontSize: 16,
    fontWeight: '700',
  },
  mateSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  progressBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    backgroundColor: '#27AE6015',
  },
  progressText: {
    fontSize: 13,
    fontWeight: '700',
  },

  // 任务列表
  taskList: {
    borderTopWidth: 1,
    padding: 16,
    paddingTop: 12,
    gap: 8,
  },
  taskItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  taskContent: {
    flex: 1,
  },
  taskTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  taskMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    alignItems: 'center',
  },
  taskTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  taskTagText: {
    fontSize: 10,
    fontWeight: '600',
  },
  taskTime: {
    fontSize: 10,
  },
  taskPriority: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  taskPriorityText: {
    fontSize: 10,
    fontWeight: '700',
  },

  // 鼓励
  cheerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
    marginTop: 8,
  },
  cheerText: {
    fontSize: 14,
    fontWeight: '600',
  },

  // 空状态
  emptySection: {
    borderTopWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  emptyEmoji: {
    fontSize: 36,
  },
  emptyText: {
    fontSize: 14,
    fontWeight: '500',
  },
  emptyHint: {
    fontSize: 12,
  },
});
