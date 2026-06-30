/**
 * 自定义计划导入页面
 * 用户自己填写计划内容、目标、任务项，并支持打卡与进度追踪
 */
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  TextInput,
  Modal,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { FontAwesome6, Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/hooks/useTheme';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import {
  CustomPlan,
  CustomPlanTask,
  CustomPlanCategory,
  CustomPlanPriority,
  CustomPlanType,
  CustomPlanProgress,
  CUSTOM_PLAN_CATEGORIES,
  CUSTOM_PLAN_COLORS,
  CUSTOM_PLAN_PRIORITIES,
} from '@/types/studyTask';
import {
  CustomPlanStorage,
  CustomPlanTaskStorage,
  CustomPlanCheckInStorage,
  calculateCustomPlanProgress,
} from '@/utils/customPlanStorage';
import dayjs from 'dayjs';

// ==================== 常量 ====================

const PLAN_TYPES: { id: CustomPlanType; name: string; desc: string; icon: string }[] = [
  { id: 'daily', name: '每日计划', desc: '每天都可打卡', icon: 'sun' },
  { id: 'weekly', name: '每周计划', desc: '按周推进执行', icon: 'calendar-week' },
  { id: 'onetime', name: '一次性', desc: '完成即结束', icon: 'flag-checkered' },
  { id: 'longterm', name: '长期目标', desc: '持续追踪进度', icon: 'mountain' },
];

const WEEK_DAYS = ['日', '一', '二', '三', '四', '五', '六'];

// ==================== 辅助函数 ====================

function generateId(prefix: string) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

function formatDate(dateStr?: string) {
  return dateStr ? dayjs(dateStr).format('MM月DD日') : '未设置';
}

function getCategoryInfo(id: CustomPlanCategory) {
  return CUSTOM_PLAN_CATEGORIES.find((c) => c.id === id) || CUSTOM_PLAN_CATEGORIES[0];
}

function getPriorityInfo(id: CustomPlanPriority) {
  return CUSTOM_PLAN_PRIORITIES.find((p) => p.id === id) || CUSTOM_PLAN_PRIORITIES[1];
}

export default function CustomPlanScreen() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  // 视图状态：list | form | detail
  const [view, setView] = useState<'list' | 'form' | 'detail'>('list');
  const [plans, setPlans] = useState<CustomPlan[]>([]);
  const [progressMap, setProgressMap] = useState<Record<string, CustomPlanProgress>>({});
  const [loading, setLoading] = useState(true);
  const [selectedPlan, setSelectedPlan] = useState<CustomPlan | null>(null);

  // 表单状态
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<CustomPlanCategory>('study');
  const [planType, setPlanType] = useState<CustomPlanType>('daily');
  const [priority, setPriority] = useState<CustomPlanPriority>('medium');
  const [color, setColor] = useState(CUSTOM_PLAN_COLORS[0]);
  const [startDate, setStartDate] = useState(dayjs().format('YYYY-MM-DD'));
  const [endDate, setEndDate] = useState('');
  const [reminderTime, setReminderTime] = useState('');
  const [repeatDays, setRepeatDays] = useState<number[]>([]);
  const [tasks, setTasks] = useState<CustomPlanTask[]>([]);

  // 新增任务输入
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDuration, setTaskDuration] = useState('');
  const [taskPriority, setTaskPriority] = useState<CustomPlanPriority>('medium');
  const [taskDesc, setTaskDesc] = useState('');

  const loadPlans = useCallback(async () => {
    setLoading(true);
    const all = await CustomPlanStorage.getAll();
    // 按创建时间倒序
    all.sort((a, b) => dayjs(b.createdAt).valueOf() - dayjs(a.createdAt).valueOf());
    setPlans(all);
    const progress: Record<string, CustomPlanProgress> = {};
    for (const p of all) {
      progress[p.id] = calculateCustomPlanProgress(p);
    }
    setProgressMap(progress);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadPlans();
  }, [loadPlans]);

  const resetForm = useCallback(() => {
    setTitle('');
    setDescription('');
    setCategory('study');
    setPlanType('daily');
    setPriority('medium');
    setColor(CUSTOM_PLAN_COLORS[0]);
    setStartDate(dayjs().format('YYYY-MM-DD'));
    setEndDate('');
    setReminderTime('');
    setRepeatDays([]);
    setTasks([]);
    setTaskTitle('');
    setTaskDuration('');
    setTaskPriority('medium');
    setTaskDesc('');
  }, []);

  const openCreate = () => {
    resetForm();
    setView('form');
  };

  const openDetail = async (plan: CustomPlan) => {
    const fresh = await CustomPlanStorage.getById(plan.id);
    if (fresh) {
      setSelectedPlan(fresh);
      setProgressMap((prev) => ({ ...prev, [fresh.id]: calculateCustomPlanProgress(fresh) }));
      setView('detail');
    }
  };

  const toggleRepeatDay = (day: number) => {
    setRepeatDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort()
    );
  };

  const addTask = () => {
    const titleTrim = taskTitle.trim();
    if (!titleTrim) {
      Alert.alert('提示', '请输入任务名称');
      return;
    }
    const durationNum = taskDuration ? parseInt(taskDuration, 10) : undefined;
    const newTask: CustomPlanTask = {
      id: generateId('task'),
      title: titleTrim,
      description: taskDesc.trim() || undefined,
      duration: durationNum && durationNum > 0 ? durationNum : undefined,
      priority: taskPriority,
      order: tasks.length,
      completed: false,
    };
    setTasks((prev) => [...prev, newTask]);
    setTaskTitle('');
    setTaskDuration('');
    setTaskDesc('');
    setTaskPriority('medium');
  };

  const removeTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id).map((t, i) => ({ ...t, order: i })));
  };

  const validateForm = () => {
    if (!title.trim()) {
      Alert.alert('提示', '请填写计划名称');
      return false;
    }
    if (!description.trim()) {
      Alert.alert('提示', '请填写计划目标/说明');
      return false;
    }
    if (endDate && dayjs(endDate).isBefore(dayjs(startDate))) {
      Alert.alert('提示', '结束日期不能早于开始日期');
      return false;
    }
    return true;
  };

  const savePlan = async () => {
    if (!validateForm()) return;
    try {
      await CustomPlanStorage.addPlan({
        title: title.trim(),
        description: description.trim(),
        category,
        type: planType,
        priority,
        color,
        startDate,
        endDate: endDate || undefined,
        reminderTime: reminderTime || undefined,
        repeatDays: repeatDays.length > 0 ? repeatDays : undefined,
        tasks,
      });
      await loadPlans();
      setView('list');
      resetForm();
    } catch (e) {
      Alert.alert('保存失败', '请重试');
    }
  };

  const handleCheckIn = async (plan: CustomPlan) => {
    const checked = await CustomPlanCheckInStorage.toggleCheckIn(plan.id);
    const fresh = await CustomPlanStorage.getById(plan.id);
    if (fresh) {
      setSelectedPlan(fresh);
      setProgressMap((prev) => ({ ...prev, [fresh.id]: calculateCustomPlanProgress(fresh) }));
      setPlans((prev) => prev.map((p) => (p.id === fresh.id ? fresh : p)));
    }
    if (checked) {
      Alert.alert('打卡成功', '继续保持，你正在靠近目标！');
    }
  };

  const handleTaskToggle = async (planId: string, taskId: string) => {
    await CustomPlanTaskStorage.toggleTaskComplete(planId, taskId);
    const fresh = await CustomPlanStorage.getById(planId);
    if (fresh) {
      setSelectedPlan(fresh);
      setProgressMap((prev) => ({ ...prev, [fresh.id]: calculateCustomPlanProgress(fresh) }));
      setPlans((prev) => prev.map((p) => (p.id === fresh.id ? fresh : p)));
    }
  };

  const deletePlan = async (plan: CustomPlan) => {
    Alert.alert('删除计划', `确定删除「${plan.title}」吗？`, [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: async () => {
          await CustomPlanStorage.deletePlan(plan.id);
          await loadPlans();
          setView('list');
        },
      },
    ]);
  };

  // ==================== 渲染 ====================

  const renderHeader = (titleText: string, onBack?: () => void) => (
    <View style={styles.header}>
      <TouchableOpacity
        onPress={onBack || (() => router.back())}
        style={styles.backBtn}
      >
        <Ionicons name="chevron-back" size={26} color={theme.text} />
      </TouchableOpacity>
      <ThemedText style={styles.title}>{titleText}</ThemedText>
    </View>
  );

  const renderPlanCard = (plan: CustomPlan) => {
    const progress = progressMap[plan.id] || calculateCustomPlanProgress(plan);
    const cat = getCategoryInfo(plan.category);
    const pri = getPriorityInfo(plan.priority);
    const today = dayjs().format('YYYY-MM-DD');
    const checkedToday = plan.checkInDates.includes(today);

    return (
      <TouchableOpacity
        key={plan.id}
        activeOpacity={0.8}
        style={[styles.planCard, { backgroundColor: theme.cardBackground }]}
        onPress={() => openDetail(plan)}
      >
        <View style={styles.planCardTop}>
          <View style={[styles.planIconWrap, { backgroundColor: plan.color }]}>
            <FontAwesome6 name={cat.icon as any} size={20} color={cat.color} solid />
          </View>
          <View style={styles.planInfo}>
            <ThemedText style={styles.planTitle}>{plan.title}</ThemedText>
            <ThemedText style={styles.planMeta}>
              {cat.name} · {PLAN_TYPES.find((t) => t.id === plan.type)?.name}
            </ThemedText>
          </View>
          <View style={[styles.priorityTag, { backgroundColor: pri.color + '20' }]}>
            <Text style={[styles.priorityText, { color: pri.color }]}>{pri.name}</Text>
          </View>
        </View>

        <ThemedText style={styles.planDesc} numberOfLines={2}>
          {plan.description}
        </ThemedText>

        <View style={styles.progressRow}>
          <View style={styles.progressItem}>
            <ThemedText style={styles.progressValue}>{progress.completionRate}%</ThemedText>
            <ThemedText style={styles.progressLabel}>任务完成</ThemedText>
          </View>
          <View style={styles.progressItem}>
            <ThemedText style={styles.progressValue}>{progress.consistencyRate}%</ThemedText>
            <ThemedText style={styles.progressLabel}>坚持率</ThemedText>
          </View>
          <View style={styles.progressItem}>
            <ThemedText style={styles.progressValue}>{progress.streak}</ThemedText>
            <ThemedText style={styles.progressLabel}>连续天数</ThemedText>
          </View>
        </View>

        <View style={styles.progressBarBg}>
          <View
            style={[
              styles.progressBarFill,
              { width: `${progress.completionRate}%`, backgroundColor: cat.color },
            ]}
          />
        </View>

        <View style={styles.planCardFooter}>
          <ThemedText style={styles.dateText}>
            {formatDate(plan.startDate)}
            {plan.endDate ? ` ~ ${formatDate(plan.endDate)}` : ' 开始'}
          </ThemedText>
          <TouchableOpacity
            style={[
              styles.checkInBtn,
              { backgroundColor: checkedToday ? cat.color : '#E5E7EB' },
            ]}
            onPress={() => handleCheckIn(plan)}
          >
            <Text style={{ color: checkedToday ? '#fff' : '#6B7280', fontWeight: '700', fontSize: 13 }}>
              {checkedToday ? '已打卡' : '打卡'}
            </Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  const renderList = () => (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
    >
      <TouchableOpacity
        style={[styles.createCard, { backgroundColor: theme.primary }]}
        activeOpacity={0.85}
        onPress={openCreate}
      >
        <View style={styles.createIconWrap}>
          <FontAwesome6 name="plus" size={24} color={theme.primary} solid />
        </View>
        <View style={styles.createInfo}>
          <ThemedText style={styles.createTitle}>导入自定义计划</ThemedText>
          <ThemedText style={styles.createDesc}>
            填写目标、任务、时间，开启专属计划
          </ThemedText>
        </View>
        <FontAwesome6 name="chevron-right" size={18} color="#fff" />
      </TouchableOpacity>

      {plans.length === 0 && !loading && (
        <View style={styles.emptyState}>
          <FontAwesome6 name="clipboard-list" size={48} color="#D1D5DB" solid />
          <ThemedText style={styles.emptyTitle}>还没有自定义计划</ThemedText>
          <ThemedText style={styles.emptyDesc}>
            点击上方按钮创建你的第一个计划
          </ThemedText>
        </View>
      )}

      {plans.map(renderPlanCard)}
    </ScrollView>
  );

  const renderForm = () => (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={{ flex: 1 }}
    >
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={[styles.section, { backgroundColor: theme.cardBackground }]}>
          <ThemedText style={styles.sectionTitle}>基本信息</ThemedText>
          <View style={styles.field}>
            <ThemedText style={styles.label}>计划名称 *</ThemedText>
            <TextInput
              style={[styles.input, { backgroundColor: theme.backgroundRoot, color: theme.text }]}
              placeholder="例如：30天雅思备考计划"
              placeholderTextColor="#9CA3AF"
              value={title}
              onChangeText={setTitle}
            />
          </View>
          <View style={styles.field}>
            <ThemedText style={styles.label}>计划目标 / 说明 *</ThemedText>
            <TextInput
              style={[styles.textArea, { backgroundColor: theme.backgroundRoot, color: theme.text }]}
              placeholder="描述你想达成的目标、为什么要做这件事..."
              placeholderTextColor="#9CA3AF"
              multiline
              numberOfLines={4}
              value={description}
              onChangeText={setDescription}
            />
          </View>
        </View>

        <View style={[styles.section, { backgroundColor: theme.cardBackground }]}>
          <ThemedText style={styles.sectionTitle}>分类与类型</ThemedText>
          <ThemedText style={styles.label}>计划分类</ThemedText>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {CUSTOM_PLAN_CATEGORIES.map((cat) => {
              const selected = category === cat.id;
              return (
                <TouchableOpacity
                  key={cat.id}
                  style={[
                    styles.categoryChip,
                    {
                      backgroundColor: selected ? cat.color : theme.backgroundRoot,
                      borderColor: selected ? cat.color : 'transparent',
                    },
                  ]}
                  onPress={() => setCategory(cat.id as CustomPlanCategory)}
                >
                  <FontAwesome6
                    name={cat.icon as any}
                    size={14}
                    color={selected ? '#fff' : cat.color}
                    solid
                    style={{ marginRight: 6 }}
                  />
                  <Text style={{ color: selected ? '#fff' : theme.text, fontWeight: '600' }}>
                    {cat.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <ThemedText style={[styles.label, { marginTop: 16 }]}>计划类型</ThemedText>
          <View style={styles.typeRow}>
            {PLAN_TYPES.map((type) => {
              const selected = planType === type.id;
              return (
                <TouchableOpacity
                  key={type.id}
                  style={[
                    styles.typeCard,
                    { backgroundColor: selected ? theme.primary : theme.backgroundRoot },
                  ]}
                  onPress={() => setPlanType(type.id)}
                >
                  <FontAwesome6
                    name={type.icon as any}
                    size={18}
                    color={selected ? '#fff' : theme.text}
                    solid
                  />
                  <Text
                    style={[
                      styles.typeCardTitle,
                      { color: selected ? '#fff' : theme.text },
                    ]}
                  >
                    {type.name}
                  </Text>
                  <Text
                    style={[
                      styles.typeCardDesc,
                      { color: selected ? 'rgba(255,255,255,0.8)' : '#9CA3AF' },
                    ]}
                  >
                    {type.desc}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <ThemedText style={[styles.label, { marginTop: 16 }]}>优先级</ThemedText>
          <View style={styles.priorityRow}>
            {CUSTOM_PLAN_PRIORITIES.map((p) => {
              const selected = priority === p.id;
              return (
                <TouchableOpacity
                  key={p.id}
                  style={[
                    styles.priorityCard,
                    { backgroundColor: selected ? p.color : theme.backgroundRoot },
                  ]}
                  onPress={() => setPriority(p.id as CustomPlanPriority)}
                >
                  <Text style={{ color: selected ? '#fff' : p.color, fontWeight: '700' }}>
                    {p.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={[styles.section, { backgroundColor: theme.cardBackground }]}>
          <ThemedText style={styles.sectionTitle}>时间与提醒</ThemedText>
          <View style={styles.dateRow}>
            <View style={[styles.field, { flex: 1 }]}>
              <ThemedText style={styles.label}>开始日期</ThemedText>
              <TextInput
                style={[styles.input, { backgroundColor: theme.backgroundRoot, color: theme.text }]}
                value={startDate}
                onChangeText={setStartDate}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#9CA3AF"
              />
            </View>
            <View style={[styles.field, { flex: 1 }]}>
              <ThemedText style={styles.label}>结束日期（可选）</ThemedText>
              <TextInput
                style={[styles.input, { backgroundColor: theme.backgroundRoot, color: theme.text }]}
                value={endDate}
                onChangeText={setEndDate}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#9CA3AF"
              />
            </View>
          </View>

          <View style={styles.field}>
            <ThemedText style={styles.label}>提醒时间（可选）</ThemedText>
            <TextInput
              style={[styles.input, { backgroundColor: theme.backgroundRoot, color: theme.text }]}
              value={reminderTime}
              onChangeText={setReminderTime}
              placeholder="例如：08:00"
              placeholderTextColor="#9CA3AF"
            />
          </View>

          <ThemedText style={styles.label}>重复日期（可选）</ThemedText>
          <View style={styles.weekDayRow}>
            {WEEK_DAYS.map((day, index) => {
              const selected = repeatDays.includes(index);
              return (
                <TouchableOpacity
                  key={index}
                  style={[
                    styles.weekDayChip,
                    { backgroundColor: selected ? theme.primary : theme.backgroundRoot },
                  ]}
                  onPress={() => toggleRepeatDay(index)}
                >
                  <Text style={{ color: selected ? '#fff' : theme.text, fontWeight: '600' }}>
                    {day}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <ThemedText style={[styles.label, { marginTop: 16 }]}>主题色</ThemedText>
          <View style={styles.colorRow}>
            {CUSTOM_PLAN_COLORS.map((c) => (
              <TouchableOpacity
                key={c}
                style={[
                  styles.colorCircle,
                  { backgroundColor: c },
                  color === c && styles.colorCircleSelected,
                ]}
                onPress={() => setColor(c)}
              />
            ))}
          </View>
        </View>

        <View style={[styles.section, { backgroundColor: theme.cardBackground }]}>
          <ThemedText style={styles.sectionTitle}>任务清单</ThemedText>
          <ThemedText style={styles.label}>任务名称</ThemedText>
          <TextInput
            style={[styles.input, { backgroundColor: theme.backgroundRoot, color: theme.text }]}
            placeholder="例如：背诵50个单词"
            placeholderTextColor="#9CA3AF"
            value={taskTitle}
            onChangeText={setTaskTitle}
          />

          <View style={styles.dateRow}>
            <View style={[styles.field, { flex: 1 }]}>
              <ThemedText style={styles.label}>预估时长（分钟）</ThemedText>
              <TextInput
                style={[styles.input, { backgroundColor: theme.backgroundRoot, color: theme.text }]}
                placeholder="30"
                placeholderTextColor="#9CA3AF"
                keyboardType="numeric"
                value={taskDuration}
                onChangeText={setTaskDuration}
              />
            </View>
            <View style={[styles.field, { flex: 1 }]}>
              <ThemedText style={styles.label}>优先级</ThemedText>
              <View style={styles.taskPriorityRow}>
                {CUSTOM_PLAN_PRIORITIES.map((p) => (
                  <TouchableOpacity
                    key={p.id}
                    style={[
                      styles.taskPriorityChip,
                      { backgroundColor: taskPriority === p.id ? p.color : theme.backgroundRoot },
                    ]}
                    onPress={() => setTaskPriority(p.id as CustomPlanPriority)}
                  >
                    <Text style={{ color: taskPriority === p.id ? '#fff' : p.color, fontSize: 12, fontWeight: '600' }}>
                      {p.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>

          <View style={styles.field}>
            <ThemedText style={styles.label}>任务备注（可选）</ThemedText>
            <TextInput
              style={[styles.input, { backgroundColor: theme.backgroundRoot, color: theme.text }]}
              placeholder="补充说明..."
              placeholderTextColor="#9CA3AF"
              value={taskDesc}
              onChangeText={setTaskDesc}
            />
          </View>

          <TouchableOpacity
            style={[styles.addTaskBtn, { backgroundColor: theme.primary }]}
            onPress={addTask}
          >
            <FontAwesome6 name="plus" size={16} color="#fff" solid />
            <Text style={styles.addTaskBtnText}>添加任务</Text>
          </TouchableOpacity>

          {tasks.length > 0 && (
            <View style={styles.taskList}>
              {tasks.map((task, index) => (
                <View key={task.id} style={styles.taskItem}>
                  <View style={styles.taskItemLeft}>
                    <View style={styles.taskIndexCircle}>
                      <Text style={styles.taskIndexText}>{index + 1}</Text>
                    </View>
                    <View style={styles.taskItemContent}>
                      <Text style={styles.taskItemTitle}>{task.title}</Text>
                      {task.description ? (
                        <Text style={styles.taskItemDesc}>{task.description}</Text>
                      ) : null}
                      <View style={styles.taskItemMeta}>
                        <Text style={[styles.taskItemBadge, { color: getPriorityInfo(task.priority).color }]}>
                          {getPriorityInfo(task.priority).name}优先级
                        </Text>
                        {task.duration ? (
                          <Text style={styles.taskItemBadge}>约 {task.duration} 分钟</Text>
                        ) : null}
                      </View>
                    </View>
                  </View>
                  <TouchableOpacity onPress={() => removeTask(task.id)}>
                    <FontAwesome6 name="trash-can" size={18} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}
        </View>

        <TouchableOpacity
          style={[styles.saveBtn, { backgroundColor: theme.primary }]}
          onPress={savePlan}
        >
          <Text style={styles.saveBtnText}>保存计划</Text>
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );

  const renderDetail = () => {
    if (!selectedPlan) return null;
    const progress = progressMap[selectedPlan.id] || calculateCustomPlanProgress(selectedPlan);
    const cat = getCategoryInfo(selectedPlan.category);
    const today = dayjs().format('YYYY-MM-DD');
    const checkedToday = selectedPlan.checkInDates.includes(today);

    return (
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={[styles.detailHeader, { backgroundColor: selectedPlan.color }]}>
          <View style={styles.detailHeaderTop}>
            <View style={[styles.detailIconWrap, { backgroundColor: '#fff' }]}>
              <FontAwesome6 name={cat.icon as any} size={28} color={cat.color} solid />
            </View>
            <View style={styles.detailHeaderActions}>
              <TouchableOpacity
                style={styles.detailActionBtn}
                onPress={() => deletePlan(selectedPlan)}
              >
                <FontAwesome6 name="trash-can" size={18} color="#EF4444" />
              </TouchableOpacity>
            </View>
          </View>
          <Text style={[styles.detailTitle, { color: '#2A2A2A' }]}>{selectedPlan.title}</Text>
          <Text style={[styles.detailDesc, { color: '#4A4A4A' }]}>{selectedPlan.description}</Text>
        </View>

        <View style={styles.detailStatsRow}>
          <View style={[styles.detailStatCard, { backgroundColor: theme.cardBackground }]}>
            <Text style={[styles.detailStatValue, { color: cat.color }]}>{progress.completionRate}%</Text>
            <Text style={styles.detailStatLabel}>任务完成</Text>
          </View>
          <View style={[styles.detailStatCard, { backgroundColor: theme.cardBackground }]}>
            <Text style={[styles.detailStatValue, { color: cat.color }]}>{progress.consistencyRate}%</Text>
            <Text style={styles.detailStatLabel}>坚持率</Text>
          </View>
          <View style={[styles.detailStatCard, { backgroundColor: theme.cardBackground }]}>
            <Text style={[styles.detailStatValue, { color: cat.color }]}>{progress.streak}</Text>
            <Text style={styles.detailStatLabel}>连续天数</Text>
          </View>
        </View>

        <View style={[styles.section, { backgroundColor: theme.cardBackground }]}>
          <ThemedText style={styles.sectionTitle}>计划信息</ThemedText>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>类型</Text>
            <Text style={styles.infoValue}>
              {PLAN_TYPES.find((t) => t.id === selectedPlan.type)?.name}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>时间</Text>
            <Text style={styles.infoValue}>
              {formatDate(selectedPlan.startDate)} - {formatDate(selectedPlan.endDate)}
            </Text>
          </View>
          {selectedPlan.reminderTime ? (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>提醒</Text>
              <Text style={styles.infoValue}>每天 {selectedPlan.reminderTime}</Text>
            </View>
          ) : null}
          {selectedPlan.repeatDays && selectedPlan.repeatDays.length > 0 ? (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>重复</Text>
              <Text style={styles.infoValue}>
                周{selectedPlan.repeatDays.map((d) => WEEK_DAYS[d]).join('、')}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={[styles.section, { backgroundColor: theme.cardBackground }]}>
          <View style={styles.detailSectionHeader}>
            <ThemedText style={styles.sectionTitle}>今日任务</ThemedText>
            <Text style={[styles.detailProgressText, { color: cat.color }]}>
              {progress.completedTasks}/{progress.totalTasks}
            </Text>
          </View>

          {selectedPlan.tasks.length === 0 ? (
            <Text style={styles.emptyTaskText}>还没有添加任务</Text>
          ) : (
            selectedPlan.tasks.map((task) => (
              <TouchableOpacity
                key={task.id}
                style={styles.detailTaskItem}
                onPress={() => handleTaskToggle(selectedPlan.id, task.id)}
                activeOpacity={0.7}
              >
                <View
                  style={[
                    styles.detailCheckBox,
                    { borderColor: task.completed ? cat.color : '#D1D5DB' },
                    task.completed && { backgroundColor: cat.color },
                  ]}
                >
                  {task.completed && <FontAwesome6 name="check" size={12} color="#fff" solid />}
                </View>
                <View style={styles.detailTaskContent}>
                  <Text
                    style={[
                      styles.detailTaskTitle,
                      { color: theme.text },
                      task.completed && { textDecorationLine: 'line-through', opacity: 0.5 },
                    ]}
                  >
                    {task.title}
                  </Text>
                  {task.description ? (
                    <Text style={styles.detailTaskDesc}>{task.description}</Text>
                  ) : null}
                  <View style={styles.detailTaskMeta}>
                    <Text style={[styles.detailTaskBadge, { color: getPriorityInfo(task.priority).color }]}>
                      {getPriorityInfo(task.priority).name}优先级
                    </Text>
                    {task.duration ? (
                      <Text style={styles.detailTaskBadge}>约 {task.duration} 分钟</Text>
                    ) : null}
                  </View>
                </View>
              </TouchableOpacity>
            )))
          }
        </View>

        <TouchableOpacity
          style={[
            styles.detailCheckInBtn,
            { backgroundColor: checkedToday ? '#E5E7EB' : cat.color },
          ]}
          onPress={() => handleCheckIn(selectedPlan)}
        >
          <FontAwesome6
            name={checkedToday ? 'check-double' : 'check'}
            size={20}
            color={checkedToday ? '#6B7280' : '#fff'}
            solid
            style={{ marginRight: 8 }}
          />
          <Text style={{ color: checkedToday ? '#6B7280' : '#fff', fontSize: 16, fontWeight: '700' }}>
            {checkedToday ? '今日已打卡' : '今日打卡'}
          </Text>
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>
    );
  };

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
      {view === 'list' && renderHeader('自定义计划', () => router.back())}
      {view === 'form' && renderHeader('导入计划', () => setView('list'))}
      {view === 'detail' && renderHeader('计划详情', () => setView('list'))}

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      ) : (
        <>
          {view === 'list' && renderList()}
          {view === 'form' && renderForm()}
          {view === 'detail' && renderDetail()}
        </>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  backBtn: { padding: 4 },
  title: { fontSize: 24, fontWeight: '800' },
  scrollContent: { padding: 16, paddingBottom: 40 },
  loadingWrap: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  // 列表
  createCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    borderRadius: 22,
    marginBottom: 16,
    gap: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 4,
  },
  createIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 20,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  createInfo: { flex: 1 },
  createTitle: { fontSize: 18, fontWeight: '800', color: '#fff', marginBottom: 4 },
  createDesc: { fontSize: 13, color: 'rgba(255,255,255,0.9)', lineHeight: 18 },

  emptyState: { alignItems: 'center', marginTop: 60, paddingHorizontal: 20 },
  emptyTitle: { fontSize: 18, fontWeight: '700', marginTop: 16, marginBottom: 6 },
  emptyDesc: { fontSize: 14, opacity: 0.5, textAlign: 'center' },

  planCard: {
    borderRadius: 20,
    padding: 16,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  planCardTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  planIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  planInfo: { flex: 1 },
  planTitle: { fontSize: 17, fontWeight: '700', marginBottom: 3 },
  planMeta: { fontSize: 12, opacity: 0.5 },
  priorityTag: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  priorityText: { fontSize: 12, fontWeight: '700' },
  planDesc: { fontSize: 13, opacity: 0.6, lineHeight: 19, marginBottom: 14 },
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 12,
  },
  progressItem: { alignItems: 'center' },
  progressValue: { fontSize: 18, fontWeight: '800' },
  progressLabel: { fontSize: 11, opacity: 0.5, marginTop: 2 },
  progressBarBg: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#E5E7EB',
    overflow: 'hidden',
    marginBottom: 12,
  },
  progressBarFill: { height: '100%', borderRadius: 3 },
  planCardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dateText: { fontSize: 12, opacity: 0.5 },
  checkInBtn: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 12 },

  // 表单
  section: {
    borderRadius: 20,
    padding: 16,
    marginBottom: 14,
  },
  sectionTitle: { fontSize: 17, fontWeight: '700', marginBottom: 14 },
  field: { marginBottom: 12 },
  label: { fontSize: 13, fontWeight: '600', opacity: 0.7, marginBottom: 6 },
  input: {
    height: 46,
    borderRadius: 14,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  textArea: {
    minHeight: 90,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    textAlignVertical: 'top',
  },
  chipRow: { flexDirection: 'row', gap: 10, paddingVertical: 4 },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  typeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  typeCard: {
    flex: 1,
    minWidth: '45%',
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
  },
  typeCardTitle: { fontSize: 14, fontWeight: '700', marginTop: 8 },
  typeCardDesc: { fontSize: 11, marginTop: 3 },
  priorityRow: { flexDirection: 'row', gap: 10 },
  priorityCard: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 10,
    alignItems: 'center',
  },
  dateRow: { flexDirection: 'row', gap: 12 },
  weekDayRow: { flexDirection: 'row', gap: 8 },
  weekDayChip: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  colorRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  colorCircle: { width: 32, height: 32, borderRadius: 16 },
  colorCircleSelected: { borderWidth: 3, borderColor: '#2A2A2A' },
  taskPriorityRow: { flexDirection: 'row', gap: 8 },
  taskPriorityChip: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: 'center',
  },
  addTaskBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    paddingVertical: 12,
    marginTop: 8,
    gap: 8,
  },
  addTaskBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  taskList: { marginTop: 16 },
  taskItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  taskItemLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  taskIndexCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#E5E7EB',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  taskIndexText: { fontSize: 12, fontWeight: '700', color: '#6B7280' },
  taskItemContent: { flex: 1 },
  taskItemTitle: { fontSize: 15, fontWeight: '600', color: '#2A2A2A' },
  taskItemDesc: { fontSize: 12, color: '#9CA3AF', marginTop: 2 },
  taskItemMeta: { flexDirection: 'row', gap: 8, marginTop: 4 },
  taskItemBadge: { fontSize: 11, color: '#9CA3AF' },
  saveBtn: {
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },

  // 详情
  detailHeader: {
    borderRadius: 24,
    padding: 20,
    marginBottom: 16,
  },
  detailHeaderTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  detailIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  detailHeaderActions: { flexDirection: 'row', gap: 10 },
  detailActionBtn: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  detailTitle: { fontSize: 22, fontWeight: '800', marginBottom: 8 },
  detailDesc: { fontSize: 14, lineHeight: 21, opacity: 0.8 },
  detailStatsRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  detailStatCard: {
    flex: 1,
    borderRadius: 18,
    padding: 16,
    alignItems: 'center',
  },
  detailStatValue: { fontSize: 22, fontWeight: '800' },
  detailStatLabel: { fontSize: 12, color: '#6B7280', marginTop: 4 },
  detailSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  detailProgressText: { fontSize: 15, fontWeight: '700' },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  infoLabel: { fontSize: 14, color: '#6B7280' },
  infoValue: { fontSize: 14, fontWeight: '600', color: '#2A2A2A' },
  emptyTaskText: { fontSize: 14, color: '#9CA3AF', textAlign: 'center', paddingVertical: 20 },
  detailTaskItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  detailCheckBox: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  detailTaskContent: { flex: 1 },
  detailTaskTitle: { fontSize: 15, fontWeight: '600' },
  detailTaskDesc: { fontSize: 12, color: '#9CA3AF', marginTop: 2 },
  detailTaskMeta: { flexDirection: 'row', gap: 8, marginTop: 4 },
  detailTaskBadge: { fontSize: 11, color: '#9CA3AF' },
  detailCheckInBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
    paddingVertical: 16,
    marginTop: 8,
  },
});
