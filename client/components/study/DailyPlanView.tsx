/**
 * DailyPlanView - 每日计划展示组件
 * 
 * 显示今日计划列表，支持：
 * - 勾选完成任务
 * - 添加/编辑/删除任务
 * - 查看完成进度
 * - 一键打开 AI 计划向导
 */
import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  TextInput,
  Alert,
  Animated,
} from 'react-native';
import { FontAwesome6, Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/hooks/useTheme';
import { useSkin } from '@/contexts/SkinContext';
import {
  DailyPlanStorage,
  DailyPlan,
  PlanItem,
} from '@/utils/dailyPlanStorage';

interface DailyPlanViewProps {
  onOpenAIWizard: () => void;
  refreshTrigger?: number;
}

export const DailyPlanView: React.FC<DailyPlanViewProps> = ({
  onOpenAIWizard,
  refreshTrigger = 0,
}) => {
  const { theme } = useTheme();
  const { palette } = useSkin();

  const [plan, setPlan] = useState<DailyPlan | null>(null);
  const [completion, setCompletion] = useState({ total: 0, completed: 0, percentage: 0 });
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSubject, setNewSubject] = useState('');
  const [newMinutes, setNewMinutes] = useState('30');
  const [newTimeSlot, setNewTimeSlot] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editMinutes, setEditMinutes] = useState('');
  const [editTimeSlot, setEditTimeSlot] = useState('');
  const fadeAnim = useState(new Animated.Value(1))[0];

  const loadPlan = useCallback(async () => {
    const todayPlan = await DailyPlanStorage.getTodayPlan();
    const stats = await DailyPlanStorage.getTodayCompletion();
    setPlan(todayPlan);
    setCompletion(stats);
  }, []);

  useEffect(() => {
    loadPlan();
  }, [loadPlan, refreshTrigger]);

  // 勾选完成任务
  const handleToggle = async (itemId: string) => {
    if (!plan) return;
    await DailyPlanStorage.toggleItemComplete(plan.id, itemId);
    await loadPlan();
  };

  // 删除任务
  const handleDelete = async (itemId: string) => {
    if (!plan) return;
    Alert.alert('删除任务', '确定要删除这个任务吗？', [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: async () => {
          await DailyPlanStorage.removePlanItem(plan.id, itemId);
          await loadPlan();
        },
      },
    ]);
  };

  // 添加任务
  const handleAdd = async () => {
    if (!plan || !newTitle.trim()) return;
    await DailyPlanStorage.addPlanItem(plan.id, {
      title: newTitle.trim(),
      subject: newSubject.trim() || '自定义',
      estimatedMinutes: parseInt(newMinutes) || 30,
      timeSlot: newTimeSlot.trim() || undefined,
      completed: false,
      priority: 'medium',
      isPublic: true,
    });
    setNewTitle('');
    setNewSubject('');
    setNewMinutes('30');
    setNewTimeSlot('');
    setShowAddForm(false);
    await loadPlan();
  };

  // 切换公开/不公开
  const handleTogglePublic = async (itemId: string) => {
    if (!plan) return;
    const item = plan.items.find(i => i.id === itemId);
    if (!item) return;
    await DailyPlanStorage.updatePlanItem(plan.id, itemId, {
      isPublic: !(item.isPublic !== false),
    });
    await loadPlan();
  };

  // 开始编辑
  const startEdit = (item: PlanItem) => {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditMinutes(String(item.estimatedMinutes));
    setEditTimeSlot(item.timeSlot || '');
  };

  // 保存编辑
  const saveEdit = async () => {
    if (!plan || !editingId) return;
    await DailyPlanStorage.updatePlanItem(plan.id, editingId, {
      title: editTitle.trim(),
      estimatedMinutes: parseInt(editMinutes) || 30,
      timeSlot: editTimeSlot.trim() || undefined,
    });
    setEditingId(null);
    await loadPlan();
  };

  // 获取优先级颜色
  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return '#E74C3C';
      case 'medium': return '#F39C12';
      case 'low': return '#27AE60';
      default: return '#95A5A6';
    }
  };

  // 今日日期格式化
  const today = new Date();
  const dateStr = `${today.getFullYear()}年${today.getMonth() + 1}月${today.getDate()}日`;
  const weekDays = ['日', '一', '二', '三', '四', '五', '六'];
  const weekStr = `星期${weekDays[today.getDay()]}`;

  // 空状态
  if (!plan || plan.items.length === 0) {
    return (
      <Animated.View style={{ opacity: fadeAnim }}>
        {/* 日期头 */}
        <View style={[styles.dateHeader, { backgroundColor: palette.primary + '10' }]}>
          <View>
            <Text style={[styles.dateText, { color: theme.text }]}>{dateStr}</Text>
            <Text style={[styles.weekText, { color: theme.textMuted }]}>{weekStr}</Text>
          </View>
          <Text style={[styles.dateEmoji]}>📋</Text>
        </View>

        {/* 空状态 */}
        <View style={[styles.emptyCard, { backgroundColor: palette.backgroundDefault || '#FFF' }]}>
          <Text style={styles.emptyEmoji}>📝</Text>
          <Text style={[styles.emptyTitle, { color: theme.text }]}>还没有今日计划</Text>
          <Text style={[styles.emptyDesc, { color: theme.textMuted }]}>
            让 AI 根据你的学习目标，帮你制定专属的每日学习计划
          </Text>
          <TouchableOpacity
            style={[styles.aiBtn, { backgroundColor: palette.primary }]}
            onPress={onOpenAIWizard}
          >
            <FontAwesome6 name="wand-magic-sparkles" size={18} color="#FFF" />
            <Text style={styles.aiBtnText}>AI 制定今日计划</Text>
          </TouchableOpacity>

          {/* 手动添加 */}
          <TouchableOpacity
            style={[styles.manualBtn, { borderColor: palette.primary + '40' }]}
            onPress={() => setShowAddForm(true)}
          >
            <FontAwesome6 name="pen" size={14} color={palette.primary} />
            <Text style={[styles.manualBtnText, { color: palette.primary }]}>
              手动创建计划
            </Text>
          </TouchableOpacity>

          {/* 快速添加表单 */}
          {showAddForm && (
            <View style={[styles.quickAddForm, { borderColor: theme.border }]}>
              <TextInput
                style={[styles.quickInput, {
                  backgroundColor: theme.background,
                  color: theme.text,
                  borderColor: theme.border,
                }]}
                placeholder="任务名称（如：复习高数第三章）"
                placeholderTextColor={theme.textMuted}
                value={newTitle}
                onChangeText={setNewTitle}
              />
              <View style={styles.quickRow}>
                <TextInput
                  style={[styles.quickSmall, {
                    backgroundColor: theme.background,
                    color: theme.text,
                    borderColor: theme.border,
                  }]}
                  placeholder="学科"
                  placeholderTextColor={theme.textMuted}
                  value={newSubject}
                  onChangeText={setNewSubject}
                />
                <TextInput
                  style={[styles.quickSmall, {
                    backgroundColor: theme.background,
                    color: theme.text,
                    borderColor: theme.border,
                  }]}
                  placeholder="分钟"
                  placeholderTextColor={theme.textMuted}
                  value={newMinutes}
                  onChangeText={setNewMinutes}
                  keyboardType="number-pad"
                />
              </View>
              <TextInput
                style={[styles.quickInput, {
                  backgroundColor: theme.background,
                  color: theme.text,
                  borderColor: theme.border,
                }]}
                placeholder="时间段（如：09:00-10:30）"
                placeholderTextColor={theme.textMuted}
                value={newTimeSlot}
                onChangeText={setNewTimeSlot}
              />
              <TouchableOpacity
                style={[styles.quickAddBtnFull, {
                  backgroundColor: newTitle.trim() ? palette.primary : theme.border,
                }]}
                onPress={handleAdd}
                disabled={!newTitle.trim()}
              >
                <Text style={styles.quickAddBtnText}>添加</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </Animated.View>
    );
  }

  // 有计划时的渲染
  return (
    <Animated.View style={{ opacity: fadeAnim }}>
      {/* 日期 + 进度头 */}
      <View style={[styles.dateHeader, { backgroundColor: palette.primary + '10' }]}>
        <View style={styles.dateHeaderLeft}>
          <Text style={[styles.dateText, { color: theme.text }]}>{dateStr}</Text>
          <Text style={[styles.weekText, { color: theme.textMuted }]}>{weekStr}</Text>
        </View>
        <View style={styles.progressSection}>
          {/* 环形进度 */}
          <View style={[styles.progressRing, { borderColor: theme.border }]}>
            <View style={[styles.progressFill, {
              borderColor: palette.primary,
              borderRightColor: completion.percentage > 25 ? palette.primary : 'transparent',
              borderBottomColor: completion.percentage > 50 ? palette.primary : 'transparent',
              borderLeftColor: completion.percentage > 75 ? palette.primary : 'transparent',
            }]} />
            <Text style={[styles.progressText, { color: palette.primary }]}>
              {completion.percentage}%
            </Text>
          </View>
          <Text style={[styles.progressLabel, { color: theme.textMuted }]}>
            {completion.completed}/{completion.total}
          </Text>
        </View>
      </View>

      {/* 任务列表 */}
      <ScrollView style={styles.taskList} showsVerticalScrollIndicator={false}>
        {plan.items.map((item) => (
          <View key={item.id}>
            {editingId === item.id ? (
              // 编辑模式
              <View style={[styles.taskCard, styles.editingCard, {
                backgroundColor: palette.backgroundDefault || '#FFF',
                borderColor: palette.primary + '50',
              }]}>
                <TextInput
                  style={[styles.editTitleInput, {
                    backgroundColor: theme.background,
                    color: theme.text,
                    borderColor: theme.border,
                  }]}
                  value={editTitle}
                  onChangeText={setEditTitle}
                />
                <View style={styles.editRow}>
                  <TextInput
                    style={[styles.editSmallInput, {
                      backgroundColor: theme.background,
                      color: theme.text,
                      borderColor: theme.border,
                    }]}
                    value={editMinutes}
                    onChangeText={setEditMinutes}
                    keyboardType="number-pad"
                    placeholder="分钟"
                    placeholderTextColor={theme.textMuted}
                  />
                  <TextInput
                    style={[styles.editSmallInput, {
                      backgroundColor: theme.background,
                      color: theme.text,
                      borderColor: theme.border,
                    }]}
                    value={editTimeSlot}
                    onChangeText={setEditTimeSlot}
                    placeholder="时间段"
                    placeholderTextColor={theme.textMuted}
                  />
                </View>
                <View style={styles.editRow}>
                  <TouchableOpacity
                    style={[styles.editCancel, { borderColor: theme.border }]}
                    onPress={() => setEditingId(null)}
                  >
                    <Text style={[styles.editCancelText, { color: theme.textMuted }]}>取消</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.editSave, { backgroundColor: palette.primary }]}
                    onPress={saveEdit}
                  >
                    <Text style={styles.editSaveText}>保存</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              // 正常模式
              <TouchableOpacity
                style={[styles.taskCard, {
                  backgroundColor: palette.backgroundDefault || '#FFF',
                  opacity: item.completed ? 0.6 : 1,
                }]}
                onPress={() => handleToggle(item.id)}
                activeOpacity={0.7}
              >
                {/* 勾选框 */}
                <View style={[styles.checkbox, {
                  backgroundColor: item.completed ? palette.primary : 'transparent',
                  borderColor: item.completed ? palette.primary : theme.border,
                }]}>
                  {item.completed && (
                    <FontAwesome6 name="check" size={12} color="#FFF" />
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
                    <View style={[styles.taskSubjectTag, {
                      backgroundColor: palette.primary + '20',
                    }]}>
                      <Text style={[styles.taskSubjectText, { color: palette.primary }]}>
                        {item.subject}
                      </Text>
                    </View>
                    <Text style={[styles.taskTime, { color: theme.textMuted }]}>
                      ⏱ {item.estimatedMinutes}分钟
                    </Text>
                    <View style={[styles.taskPriority, {
                      backgroundColor: getPriorityColor(item.priority) + '20',
                    }]}>
                      <Text style={[styles.taskPriorityText, {
                        color: getPriorityColor(item.priority),
                      }]}>
                        {item.priority === 'high' ? '高' : item.priority === 'medium' ? '中' : '低'}
                      </Text>
                    </View>
                    {item.timeSlot ? (
                      <Text style={[styles.taskTimeSlot, { color: theme.textMuted }]}>
                        {item.timeSlot}
                      </Text>
                    ) : null}
                  </View>
                </View>

                {/* 操作按钮 */}
                <View style={styles.taskActions}>
                  <TouchableOpacity
                    style={styles.taskActionBtn}
                    onPress={() => handleTogglePublic(item.id)}
                  >
                    <FontAwesome6
                      name={item.isPublic !== false ? 'eye' : 'eye-slash'}
                      size={12}
                      color={item.isPublic !== false ? palette.primary : theme.textMuted}
                    />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.taskActionBtn}
                    onPress={() => startEdit(item)}
                  >
                    <FontAwesome6 name="pen" size={13} color={theme.textMuted} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.taskActionBtn}
                    onPress={() => handleDelete(item.id)}
                  >
                    <FontAwesome6 name="trash-can" size={13} color="#E74C3C" />
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            )}
          </View>
        ))}

        {/* 添加任务区域 */}
        {showAddForm ? (
          <View style={[styles.addFormCard, { backgroundColor: palette.backgroundDefault || '#FFF' }]}>
            <TextInput
              style={[styles.quickInput, {
                backgroundColor: theme.background,
                color: theme.text,
                borderColor: theme.border,
              }]}
              placeholder="任务名称"
              placeholderTextColor={theme.textMuted}
              value={newTitle}
              onChangeText={setNewTitle}
            />
            <View style={styles.quickRow}>
              <TextInput
                style={[styles.quickSmall, {
                  backgroundColor: theme.background,
                  color: theme.text,
                  borderColor: theme.border,
                }]}
                placeholder="学科"
                placeholderTextColor={theme.textMuted}
                value={newSubject}
                onChangeText={setNewSubject}
              />
              <TextInput
                style={[styles.quickSmall, {
                  backgroundColor: theme.background,
                  color: theme.text,
                  borderColor: theme.border,
                }]}
                placeholder="分钟"
                placeholderTextColor={theme.textMuted}
                value={newMinutes}
                onChangeText={setNewMinutes}
                keyboardType="number-pad"
              />
            </View>
            <TextInput
              style={[styles.quickInput, {
                backgroundColor: theme.background,
                color: theme.text,
                borderColor: theme.border,
              }]}
              placeholder="时间段（如：09:00-10:30）"
              placeholderTextColor={theme.textMuted}
              value={newTimeSlot}
              onChangeText={setNewTimeSlot}
            />
            <TouchableOpacity
              style={[styles.quickAddBtnFull, {
                backgroundColor: newTitle.trim() ? palette.primary : theme.border,
              }]}
              onPress={handleAdd}
              disabled={!newTitle.trim()}
            >
              <Text style={styles.quickAddBtnText}>添加</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            style={[styles.addTaskBtn, { borderColor: palette.primary + '30' }]}
            onPress={() => setShowAddForm(true)}
          >
            <FontAwesome6 name="plus" size={14} color={palette.primary} />
            <Text style={[styles.addTaskText, { color: palette.primary }]}>
              添加任务
            </Text>
          </TouchableOpacity>
        )}

        {/* AI 重新规划按钮 */}
        <TouchableOpacity
          style={[styles.replanBtn, { backgroundColor: palette.primary + '10' }]}
          onPress={onOpenAIWizard}
        >
          <FontAwesome6 name="wand-magic-sparkles" size={16} color={palette.primary} />
          <Text style={[styles.replanText, { color: palette.primary }]}>
            AI 重新规划
          </Text>
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>
    </Animated.View>
  );
};

// ==================== 样式 ====================

const styles = StyleSheet.create({
  // 日期头
  dateHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
  },
  dateHeaderLeft: {},
  dateText: {
    fontSize: 20,
    fontWeight: '700',
  },
  weekText: {
    fontSize: 13,
    marginTop: 2,
  },
  dateEmoji: {
    fontSize: 32,
  },

  // 进度
  progressSection: {
    alignItems: 'center',
    gap: 4,
  },
  progressRing: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressFill: {
    position: 'absolute',
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 4,
    borderTopColor: 'transparent',
  },
  progressText: {
    fontSize: 14,
    fontWeight: '800',
  },
  progressLabel: {
    fontSize: 11,
  },

  // 空状态
  emptyCard: {
    borderRadius: 20,
    padding: 30,
    alignItems: 'center',
  },
  emptyEmoji: {
    fontSize: 56,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 19,
    fontWeight: '700',
    marginBottom: 8,
  },
  emptyDesc: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
    paddingHorizontal: 20,
  },
  aiBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 14,
    gap: 10,
    marginBottom: 12,
  },
  aiBtnText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700',
  },
  manualBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    gap: 8,
  },
  manualBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },

  // 快速添加
  quickAddForm: {
    marginTop: 16,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    width: '100%',
  },
  quickInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    marginBottom: 8,
  },
  quickRow: {
    flexDirection: 'row',
    gap: 8,
  },
  quickSmall: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 10,
    fontSize: 14,
  },
  quickAddBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickAddBtnFull: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  quickAddBtnText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600',
  },

  // 任务列表
  taskList: {
    maxHeight: '100%',
  },
  taskCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
  },
  editingCard: {
    borderWidth: 1.5,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    marginTop: 2,
  },
  taskContent: {
    flex: 1,
  },
  taskTitle: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 6,
  },
  taskMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    alignItems: 'center',
  },
  taskSubjectTag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  taskSubjectText: {
    fontSize: 11,
    fontWeight: '600',
  },
  taskTime: {
    fontSize: 11,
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
  taskTimeSlot: {
    fontSize: 11,
  },
  taskActions: {
    flexDirection: 'column',
    gap: 8,
    marginLeft: 8,
  },
  taskActionBtn: {
    padding: 4,
  },

  // 编辑
  editTitleInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    marginBottom: 8,
  },
  editRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  editSmallInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 10,
    fontSize: 14,
  },
  editCancel: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  editCancelText: {
    fontSize: 13,
    fontWeight: '600',
  },
  editSave: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  editSaveText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '600',
  },

  // 添加
  addFormCard: {
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
  },
  addTaskBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    gap: 8,
    marginTop: 4,
    marginBottom: 12,
  },
  addTaskText: {
    fontSize: 14,
    fontWeight: '600',
  },

  // 重新规划
  replanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 14,
    gap: 10,
  },
  replanText: {
    fontSize: 15,
    fontWeight: '600',
  },
});
