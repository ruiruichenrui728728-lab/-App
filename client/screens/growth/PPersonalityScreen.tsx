/**
 * P 人格专属页面 — 松弛灵活 · 创意激励模式
 *
 * 核心规则：
 * - 仅大标题分类，不细分时间轴
 * - 任务自带勾选框，点击完成
 * - 全部完成自动弹出情绪激励弹窗
 * - 强制同步展示【今日完成好处】+【心理预备】
 * - AI 生成计划时自动注入 P 人底层永久设定
 */
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  TextInput,
  Modal,
  Animated,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { FontAwesome6, Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/hooks/useTheme';
import { useSkin } from '@/contexts/SkinContext';
import { useFontSize } from '@/contexts/FontSizeContext';
import {
  PersonalityStorage,
  PPersonalityPlan,
  PCategory,
  PTask,
  P_PERSONALITY_SYSTEM_PROMPT,
  getRandomEmotionReward,
  EmotionReward,
} from '@/utils/personalityStorage';

// ==================== 本地 AI 生成 P 人计划 ====================

async function generateLocalPPlan(userInput: string): Promise<{
  categories: PCategory[];
  benefitsSummary: string;
  mentalPreparation: string;
  encouragement: string;
}> {
  // 根据用户输入智能匹配分类和任务
  const input = userInput.toLowerCase();
  const categories: PCategory[] = [];
  let catId = 0;

  // 检测学习相关
  if (input.includes('学习') || input.includes('复习') || input.includes('考试') || input.includes('作业') || input.includes('背') || input.includes('写')) {
    catId++;
    categories.push({
      id: `cat_${catId}`,
      title: '📚 学习充电站',
      icon: '📚',
      tasks: [
        { id: `task_${Date.now()}_${catId}_0`, title: '📖 梳理今日学习重点（快速浏览笔记）', completed: false, estimatedMinutes: 15, description: '不用太认真，翻翻就好', order: 0 },
        { id: `task_${Date.now()}_${catId}_1`, title: '✏️ 完成核心练习（选最想做的先来）', completed: false, estimatedMinutes: 45, description: '挑自己感兴趣的先做', order: 1 },
        { id: `task_${Date.now()}_${catId}_2`, title: '📝 整理今日错题/难点（拍照存起来也行）', completed: false, estimatedMinutes: 20, description: '轻松记录，不用手抄', order: 2 },
      ],
    });
  }

  // 检测创意相关
  if (input.includes('创意') || input.includes('设计') || input.includes('画') || input.includes('写') || input.includes('创作') || input.includes('灵感')) {
    catId++;
    categories.push({
      id: `cat_${catId}`,
      title: '🎨 创意灵感时刻',
      icon: '🎨',
      tasks: [
        { id: `task_${Date.now()}_${catId}_0`, title: '💡 收集今日灵感素材（随便逛逛 Pinterest/小红书）', completed: false, estimatedMinutes: 20, description: '灵感需要滋养', order: 0 },
        { id: `task_${Date.now()}_${catId}_1`, title: '✍️ 自由创作时间（画/写/设计，随心来）', completed: false, estimatedMinutes: 45, description: '不设限制，想做什么做什么', order: 1 },
        { id: `task_${Date.now()}_${catId}_2`, title: '🔍 整理创意素材库（保存你喜欢的东西）', completed: false, estimatedMinutes: 15, description: '建立你的灵感宝库', order: 2 },
      ],
    });
  }

  // 检测运动/健康相关
  if (input.includes('运动') || input.includes('锻炼') || input.includes('跑步') || input.includes('健身') || input.includes('瑜伽') || input.includes('健康')) {
    catId++;
    categories.push({
      id: `cat_${catId}`,
      title: '💪 活力充电站',
      icon: '💪',
      tasks: [
        { id: `task_${Date.now()}_${catId}_0`, title: '🧘 轻松拉伸（5分钟就够，不用勉强）', completed: false, estimatedMinutes: 5, description: '活动一下筋骨就好', order: 0 },
        { id: `task_${Date.now()}_${catId}_1`, title: '🚶 出门走走/室内活动（20分钟微运动）', completed: false, estimatedMinutes: 20, description: '呼吸新鲜空气', order: 1 },
        { id: `task_${Date.now()}_${catId}_2`, title: '💧 喝水打卡（今天喝够8杯了吗？）', completed: false, estimatedMinutes: 1, description: '小提醒', order: 2 },
      ],
    });
  }

  // 检测生活/日常
  if (input.includes('生活') || input.includes('日常') || input.includes('整理') || input.includes('打扫') || input.includes('收拾')) {
    catId++;
    categories.push({
      id: `cat_${catId}`,
      title: '🏠 生活小确幸',
      icon: '🏠',
      tasks: [
        { id: `task_${Date.now()}_${catId}_0`, title: '🧹 整理桌面/房间（放首歌边听边做）', completed: false, estimatedMinutes: 15, description: '整理环境=整理心情', order: 0 },
        { id: `task_${Date.now()}_${catId}_1`, title: '🛒 规划明日待办/购物清单', completed: false, estimatedMinutes: 10, description: '想到什么写什么', order: 1 },
        { id: `task_${Date.now()}_${catId}_2`, title: '📱 回复重要消息/处理琐事', completed: false, estimatedMinutes: 15, description: '集中处理，不用秒回', order: 2 },
      ],
    });
  }

  // 如果没有任何匹配，给通用分类
  if (categories.length === 0) {
    catId++;
    categories.push({
      id: `cat_${catId}`,
      title: '📚 学习充电站',
      icon: '📚',
      tasks: [
        { id: `task_${Date.now()}_${catId}_0`, title: '📖 复习今日知识点（快速浏览）', completed: false, estimatedMinutes: 20, description: '不用太较真，翻翻就好', order: 0 },
        { id: `task_${Date.now()}_${catId}_1`, title: '✏️ 完成核心练习', completed: false, estimatedMinutes: 45, description: '挑自己感兴趣的先来', order: 1 },
      ],
    });
    catId++;
    categories.push({
      id: `cat_${catId}`,
      title: '🧘 自我关怀时间',
      icon: '🧘',
      tasks: [
        { id: `task_${Date.now()}_${catId}_0`, title: '🚶 出门走走呼吸新鲜空气', completed: false, estimatedMinutes: 15, description: '换个环境换个心情', order: 0 },
        { id: `task_${Date.now()}_${catId}_1`, title: '💧 喝水+拉伸放松', completed: false, estimatedMinutes: 5, description: '身体也需要关爱', order: 1 },
      ],
    });
  }

  // 始终加一个"放松奖励"分类
  catId++;
  categories.push({
    id: `cat_${catId}`,
    title: '🎁 今日放松奖励',
    icon: '🎁',
    tasks: [
      { id: `task_${Date.now()}_${catId}_0`, title: '🎵 听一首喜欢的歌/看一集喜欢的剧', completed: false, estimatedMinutes: 30, description: '这是你应得的', order: 0 },
      { id: `task_${Date.now()}_${catId}_1`, title: '📱 刷一会儿社交媒体（不内疚版）', completed: false, estimatedMinutes: 20, description: '放松也是生产力的一部分', order: 1 },
    ],
  });

  // 生成利好总结
  const allTaskTitles = categories.flatMap(c => c.tasks.map(t => t.title));
  const benefitsSummary = `🌈 做完今天这些事，你会收获：
${allTaskTitles.slice(0, 3).map((t, i) => `  ✨ ${t.replace(/[🎨📚💪🏠🎁🧘💡✍️🔍🧹🛒📱📖✏️📝🚶💧🎵🧘]/g, '').trim()} → 满满的成就感`).join('\n')}
  
🎯 最重要的是：你用自己的节奏完成了所有事，不用被时间表绑架，证明灵活自由一样能搞定一切！今晚可以心安理得地享受属于自己的时间啦～`;

  const mentalPreparation = `💭 嘿，我知道你现在可能不太想动...没关系的！

深呼吸一下～今天不需要你像机器人一样按部就班。P人的超能力就是灵活！你不需要在8点整开始第一件事，9点半开始也没问题，甚至下午才开始也OK！

记住：你不需要一次做完所有事。挑一个最顺眼的开始，哪怕只是第一步，就已经赢了今天的50%。做不完也没关系，你比计划表重要得多。

来吧，就选一个最小的任务，点一下勾选框，咱们慢慢来～ 🦥✨`;

  const encouragements = [
    '🌈 放轻松，今天按照你的节奏来～',
    '🎈 不用急，你的灵活就是最大的优势！',
    '✨ 今天的目标不是完美，是开始～',
    '🦋 随心而动，做最自由的自己！',
    '🌟 你不需要时间表，你需要的是好心情！',
  ];
  const encouragement = encouragements[Math.floor(Math.random() * encouragements.length)];

  return { categories, benefitsSummary, mentalPreparation, encouragement };
}

// ==================== 组件 ====================

export default function PPersonalityScreen() {
  const { theme } = useTheme();
  const { palette } = useSkin();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [plan, setPlan] = useState<PPersonalityPlan | null>(null);
  const [progress, setProgress] = useState({ total: 0, completed: 0, percentage: 0 });
  const [loading, setLoading] = useState(true);

  // AI 生成弹窗
  const [showAIWizard, setShowAIWizard] = useState(false);
  const [userInput, setUserInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStep, setGenerationStep] = useState<'input' | 'generating' | 'done'>('input');

  // 情绪激励弹窗
  const [showReward, setShowReward] = useState(false);
  const [reward, setReward] = useState<EmotionReward | null>(null);
  const rewardAnim = useState(new Animated.Value(0))[0];

  // 展开/收起分类
  const [expandedCats, setExpandedCats] = useState<Set<string>>(new Set());

  // 动画
  const fadeAnim = useState(new Animated.Value(1))[0];
  const celebrateAnim = useState(new Animated.Value(1))[0];

  const loadPlan = useCallback(async () => {
    setLoading(true);
    const todayPlan = await PersonalityStorage.getPTodayPlan();
    setPlan(todayPlan);
    if (todayPlan) {
      setProgress(PersonalityStorage.getPPlanProgress(todayPlan));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadPlan();
  }, [loadPlan]);

  // 勾选任务
  const handleToggleTask = async (categoryId: string, taskId: string) => {
    if (!plan) return;

    // 小动画
    Animated.sequence([
      Animated.timing(celebrateAnim, { toValue: 1.1, duration: 80, useNativeDriver: true }),
      Animated.timing(celebrateAnim, { toValue: 1, duration: 120, useNativeDriver: true }),
    ]).start();

    await PersonalityStorage.togglePTask(plan.id, categoryId, taskId);
    const updatedPlan = await PersonalityStorage.getPTodayPlan();
    setPlan(updatedPlan);
    if (updatedPlan) {
      const prog = PersonalityStorage.getPPlanProgress(updatedPlan);
      setProgress(prog);

      // 检查是否全部完成
      if (prog.total > 0 && prog.completed === prog.total) {
        triggerReward();
      }
    }
  };

  // 触发激励弹窗
  const triggerReward = () => {
    const r = getRandomEmotionReward();
    setReward(r);
    setShowReward(true);
    Animated.spring(rewardAnim, {
      toValue: 1,
      friction: 5,
      tension: 40,
      useNativeDriver: true,
    }).start();
  };

  const closeReward = () => {
    Animated.timing(rewardAnim, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      setShowReward(false);
      rewardAnim.setValue(0);
    });
  };

  // AI 生成计划
  const handleAIGenerate = async () => {
    if (!userInput.trim()) return;
    setIsGenerating(true);
    setGenerationStep('generating');

    try {
      // 尝试调用后端
      const API_BASE_URL = (process.env as any).EXPO_PUBLIC_BACKEND_BASE_URL || 'http://localhost:9091';
      let aiResult = null;

      try {
        const response = await fetch(`${API_BASE_URL}/api/v1/ai/generate-tasks`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userInput: userInput.trim(),
            type: 'p_personality_plan',
            systemPrompt: P_PERSONALITY_SYSTEM_PROMPT,
          }),
        });
        if (response.ok) {
          const data = await response.json();
          if (data?.success && data?.plan) {
            aiResult = data.plan;
          }
        }
      } catch {
        // 后端不可用，使用本地生成
      }

      // 本地生成
      const localResult = aiResult || await generateLocalPPlan(userInput.trim());

      const today = new Date().toISOString().split('T')[0];
      const newPlan: PPersonalityPlan = {
        id: 'pplan_' + Date.now(),
        date: today,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        categories: localResult.categories,
        benefitsSummary: localResult.benefitsSummary,
        mentalPreparation: localResult.mentalPreparation,
        userInput: userInput.trim(),
        isAiGenerated: true,
      };

      await PersonalityStorage.savePPlan(newPlan);
      setPlan(newPlan);
      setProgress(PersonalityStorage.getPPlanProgress(newPlan));
      setGenerationStep('done');

      // 短暂显示成功，然后关闭
      setTimeout(() => {
        setShowAIWizard(false);
        setGenerationStep('input');
        setUserInput('');
      }, 1500);

    } catch (err) {
      Alert.alert('生成失败', '请稍后再试');
    } finally {
      setIsGenerating(false);
    }
  };

  // 切换分类展开
  const toggleCategory = (catId: string) => {
    setExpandedCats((prev) => {
      const next = new Set(prev);
      if (next.has(catId)) {
        next.delete(catId);
      } else {
        next.add(catId);
      }
      return next;
    });
  };

  // 重新生成
  const handleRegenerate = () => {
    setShowAIWizard(true);
    setGenerationStep('input');
    setUserInput(plan?.userInput || '');
  };

  // 今天日期
  const today = new Date();
  const dateStr = `${today.getFullYear()}年${today.getMonth() + 1}月${today.getDate()}日`;
  const weekDays = ['日', '一', '二', '三', '四', '五', '六'];

  // ==================== 渲染 ====================

  if (loading) {
    return (
      <View style={[s.container, { paddingTop: insets.top, justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#E8789A" />
      </View>
    );
  }

  return (
    <View style={[s.container, { backgroundColor: '#FFFAFD', paddingTop: insets.top }]}>
      {/* ===== 顶部导航 ===== */}
      <View style={s.navBar}>
        <TouchableOpacity onPress={() => router.back()} style={s.navBtn}>
          <Ionicons name="arrow-back" size={24} color="#E8789A" />
        </TouchableOpacity>
        <View style={s.navCenter}>
          <Text style={s.navTitle}>🎀 P人成长计划</Text>
          <Text style={s.navSubtitle}>松弛有度 · 随心而动</Text>
        </View>
        <TouchableOpacity onPress={handleRegenerate} style={s.navBtn}>
          <FontAwesome6 name="wand-magic-sparkles" size={20} color="#E8789A" />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scrollContent}>
        {!plan ? (
          // ===== 空状态 =====
          <View style={s.emptyState}>
            <Text style={s.emptyEmoji}>🦋</Text>
            <Text style={[s.emptyTitle, { color: theme.text }]}>还没有今日计划</Text>
            <Text style={[s.emptyDesc, { color: theme.textMuted }]}>
              让 AI 根据你的需求，生成一份松弛又完整的 P 人专属计划～{'\n'}
              没有时间压迫，只有温柔的提醒和满满的动力 ✨
            </Text>
            <TouchableOpacity
              style={s.generateBtn}
              onPress={() => { setShowAIWizard(true); setGenerationStep('input'); }}
            >
              <FontAwesome6 name="wand-magic-sparkles" size={20} color="#FFF" />
              <Text style={s.generateBtnText}>AI 生成今日计划</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* ===== 日期 + 进度 ===== */}
            <View style={s.dateCard}>
              <View>
                <Text style={s.dateText}>{dateStr}</Text>
                <Text style={s.dateWeek}>星期{weekDays[today.getDay()]} · P人节奏</Text>
              </View>
              <View style={s.progressRing}>
                <Text style={s.progressEmoji}>
                  {progress.percentage === 100 ? '🎉' : progress.percentage >= 50 ? '💪' : '🌱'}
                </Text>
                <Text style={s.progressText}>{progress.completed}/{progress.total}</Text>
                <View style={s.progressBarBg}>
                  <View style={[s.progressBarFill, { width: `${progress.percentage}%` }]} />
                </View>
              </View>
            </View>

            {/* ===== 心理预备板块（P人专属，强制展示） ===== */}
            <View style={s.mentalPrepCard}>
              <View style={s.mentalPrepHeader}>
                <Text style={s.mentalPrepIcon}>💭</Text>
                <Text style={s.mentalPrepTitle}>心理预备</Text>
              </View>
              <Text style={s.mentalPrepText}>{plan.mentalPreparation}</Text>
            </View>

            {/* ===== 大标题分类（不细分时间轴） ===== */}
            {plan.categories.map((category) => {
              const isExpanded = expandedCats.has(category.id);
              const catCompleted = category.tasks.filter(t => t.completed).length;
              const catTotal = category.tasks.length;

              return (
                <View key={category.id} style={s.categoryCard}>
                  <TouchableOpacity
                    style={s.categoryHeader}
                    onPress={() => toggleCategory(category.id)}
                    activeOpacity={0.7}
                  >
                    <View style={s.categoryTitleRow}>
                      <Text style={s.categoryIcon}>{category.icon}</Text>
                      <View style={s.categoryTitleArea}>
                        <Text style={s.categoryTitle}>{category.title}</Text>
                        <Text style={s.categoryProgress}>
                          {catCompleted}/{catTotal} 完成
                        </Text>
                      </View>
                    </View>
                    <View style={s.categoryRight}>
                      <View style={[s.categoryBadge, {
                        backgroundColor: catCompleted === catTotal ? '#E8F5E9' : '#FFF0F5',
                      }]}>
                        <Text style={[s.categoryBadgeText, {
                          color: catCompleted === catTotal ? '#4CAF50' : '#E8789A',
                        }]}>
                          {catCompleted === catTotal ? '✓ 搞定' : '进行中'}
                        </Text>
                      </View>
                      <FontAwesome6
                        name={isExpanded ? 'chevron-up' : 'chevron-down'}
                        size={14}
                        color="#CCB0C0"
                      />
                    </View>
                  </TouchableOpacity>

                  {/* 任务列表 */}
                  {isExpanded && (
                    <View style={s.taskList}>
                      {category.tasks.map((task) => (
                        <TouchableOpacity
                          key={task.id}
                          style={[s.taskItem, task.completed && s.taskItemDone]}
                          onPress={() => handleToggleTask(category.id, task.id)}
                          activeOpacity={0.6}
                        >
                          <View style={[s.taskCheckbox, {
                            backgroundColor: task.completed ? '#E8789A' : '#FFF',
                            borderColor: task.completed ? '#E8789A' : '#E8D0DA',
                          }]}>
                            {task.completed && (
                              <FontAwesome6 name="check" size={12} color="#FFF" />
                            )}
                          </View>
                          <View style={s.taskContent}>
                            <Text style={[s.taskTitle, {
                              textDecorationLine: task.completed ? 'line-through' : 'none',
                              color: task.completed ? '#B0A0AA' : '#4A3540',
                            }]}>
                              {task.title}
                            </Text>
                            {task.description && (
                              <Text style={s.taskDesc}>{task.description}</Text>
                            )}
                          </View>
                          {task.estimatedMinutes && (
                            <Text style={s.taskTime}>~{task.estimatedMinutes}min</Text>
                          )}
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </View>
              );
            })}

            {/* ===== 今日完成好处（P人专属，强制展示） ===== */}
            <View style={s.benefitsCard}>
              <View style={s.benefitsHeader}>
                <Text style={s.benefitsIcon}>🌈</Text>
                <Text style={s.benefitsTitle}>今日完成全部任务的专属利好</Text>
              </View>
              <Text style={s.benefitsText}>{plan.benefitsSummary}</Text>
            </View>

            {/* ===== 重新生成按钮 ===== */}
            <TouchableOpacity
              style={s.regenBtn}
              onPress={handleRegenerate}
            >
              <FontAwesome6 name="rotate" size={14} color="#E8789A" />
              <Text style={s.regenBtnText}>AI 重新规划</Text>
            </TouchableOpacity>

            <View style={{ height: 100 }} />
          </>
        )}
      </ScrollView>

      {/* ===== AI 生成弹窗 ===== */}
      <Modal visible={showAIWizard} animationType="slide" transparent>
        <KeyboardAvoidingView
          style={s.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={s.modalContent}>
            <View style={s.modalHandle} />

            {generationStep === 'input' && (
              <>
                <View style={s.wizardHeader}>
                  <Text style={s.wizardEmoji}>🪄</Text>
                  <Text style={s.wizardTitle}>AI 生成 P 人专属计划</Text>
                  <Text style={s.wizardSubtitle}>
                    告诉我你今天想做些什么，剩下的交给我～
                  </Text>
                </View>

                <TextInput
                  style={s.wizardInput}
                  placeholder="例如：今天想复习数学、画一幅画、运动一下..."
                  placeholderTextColor="#C0B0B8"
                  value={userInput}
                  onChangeText={setUserInput}
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                />

                {/* 快捷标签 */}
                <View style={s.quickTags}>
                  {['复习考试', '创作设计', '运动健身', '整理生活', '学习新技能'].map((tag) => (
                    <TouchableOpacity
                      key={tag}
                      style={[s.quickTag, {
                        backgroundColor: userInput === tag ? '#E8789A' : '#FFF0F5',
                      }]}
                      onPress={() => setUserInput(tag)}
                    >
                      <Text style={[s.quickTagText, {
                        color: userInput === tag ? '#FFF' : '#E8789A',
                      }]}>
                        {tag}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <TouchableOpacity
                  style={[s.wizardGenerateBtn, {
                    opacity: userInput.trim() ? 1 : 0.5,
                  }]}
                  onPress={handleAIGenerate}
                  disabled={!userInput.trim() || isGenerating}
                >
                  <FontAwesome6 name="wand-magic-sparkles" size={18} color="#FFF" />
                  <Text style={s.wizardGenerateBtnText}>一键生成 P 人计划</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={s.wizardCloseBtn}
                  onPress={() => setShowAIWizard(false)}
                >
                  <Text style={s.wizardCloseText}>取消</Text>
                </TouchableOpacity>
              </>
            )}

            {generationStep === 'generating' && (
              <View style={s.generatingContainer}>
                <Text style={s.generatingEmoji}>🦋</Text>
                <ActivityIndicator size="large" color="#E8789A" style={{ marginVertical: 24 }} />
                <Text style={s.generatingTitle}>正在为你定制松弛计划...</Text>
                <View style={s.generatingSteps}>
                  <Text style={s.generatingStep}>🎯 分析你的需求...</Text>
                  <Text style={s.generatingStep}>💡 匹配 P 人节奏...</Text>
                  <Text style={s.generatingStep}>✨ 生成专属激励...</Text>
                </View>
              </View>
            )}

            {generationStep === 'done' && (
              <View style={s.generatingContainer}>
                <Text style={s.doneEmoji}>✨</Text>
                <Text style={s.doneTitle}>计划生成完毕！</Text>
                <Text style={s.doneSubtitle}>属于你的松弛计划已就位 🎀</Text>
              </View>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ===== 全部完成激励弹窗 ===== */}
      {showReward && reward && (
        <Modal visible={showReward} transparent animationType="fade">
          <View style={s.rewardOverlay}>
            <Animated.View style={[s.rewardCard, {
              transform: [{ scale: rewardAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [0.5, 1],
              }) }],
              opacity: rewardAnim,
            }]}>
              {/* 撒花效果 */}
              <View style={s.confettiRow}>
                {['🎉', '✨', '🌟', '💖', '🎀', '🦋', '🌸', '💫'].map((emoji, i) => (
                  <Text key={i} style={[s.confetti, {
                    transform: [{ rotate: `${(i - 3.5) * 20}deg` }],
                  }]}>
                    {emoji}
                  </Text>
                ))}
              </View>

              <Text style={s.rewardTitle}>{reward.title}</Text>
              <Text style={s.rewardContent}>{reward.content}</Text>

              <View style={s.rewardStats}>
                <Text style={s.rewardStatText}>
                  今日完成 {progress.total} 项任务 · 达成率 100%
                </Text>
              </View>

              <TouchableOpacity
                style={s.rewardCloseBtn}
                onPress={closeReward}
              >
                <Text style={s.rewardCloseText}>太棒了，享受今天吧！ 🎉</Text>
              </TouchableOpacity>
            </Animated.View>
          </View>
        </Modal>
      )}
    </View>
  );
}

// ==================== 样式 ====================

const makeStyles = (scale: number) => StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingBottom: 40 },

  // 导航
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#FFE4E9',
  },
  navBtn: { padding: 8 },
  navCenter: { alignItems: 'center' },
  navTitle: { fontSize: Math.round(18 * scale), fontWeight: '800', color: '#D4607A' },
  navSubtitle: { fontSize: Math.round(11 * scale), color: '#E8789A', marginTop: 1 },

  // 空状态
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
    paddingTop: 80,
  },
  emptyEmoji: { fontSize: Math.round(64 * scale), marginBottom: 20 },
  emptyTitle: { fontSize: Math.round(22 * scale), fontWeight: '800', marginBottom: 10 },
  emptyDesc: { fontSize: Math.round(14 * scale), textAlign: 'center', lineHeight: 22, marginBottom: 30 },
  generateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#E8789A',
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 20,
    shadowColor: '#E8789A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  generateBtnText: { color: '#FFF', fontSize: Math.round(17 * scale), fontWeight: '700' },

  // 日期卡片
  dateCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 16,
    padding: 18,
    backgroundColor: '#FFF0F5',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#FFE4E9',
  },
  dateText: { fontSize: Math.round(20 * scale), fontWeight: '700', color: '#D4607A' },
  dateWeek: { fontSize: Math.round(12 * scale), color: '#E8789A', marginTop: 3 },
  progressRing: { alignItems: 'center', gap: 4 },
  progressEmoji: { fontSize: Math.round(22 * scale) },
  progressText: { fontSize: Math.round(14 * scale), fontWeight: '700', color: '#D4607A' },
  progressBarBg: {
    width: 60,
    height: 4,
    backgroundColor: '#FFE4E9',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: 4,
    backgroundColor: '#E8789A',
    borderRadius: 2,
  },

  // 心理预备板块
  mentalPrepCard: {
    marginHorizontal: 16,
    marginTop: 16,
    padding: 18,
    backgroundColor: '#FFFBFC',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#FFD6E0',
    borderStyle: 'dashed',
  },
  mentalPrepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  mentalPrepIcon: { fontSize: Math.round(20 * scale) },
  mentalPrepTitle: {
    fontSize: Math.round(16 * scale),
    fontWeight: '700',
    color: '#D4607A',
  },
  mentalPrepText: {
    fontSize: Math.round(14 * scale),
    lineHeight: 22,
    color: '#6A5060',
  },

  // 分类卡片
  categoryCard: {
    marginHorizontal: 16,
    marginTop: 12,
    backgroundColor: '#FFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#FFE4E9',
    overflow: 'hidden',
    shadowColor: '#E8789A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  categoryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  categoryTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  categoryIcon: { fontSize: Math.round(24 * scale) },
  categoryTitleArea: { gap: 2 },
  categoryTitle: { fontSize: Math.round(16 * scale), fontWeight: '700', color: '#4A3540' },
  categoryProgress: { fontSize: Math.round(12 * scale), color: '#B0A0AA' },
  categoryRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  categoryBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  categoryBadgeText: { fontSize: Math.round(11 * scale), fontWeight: '600' },

  // 任务列表
  taskList: {
    borderTopWidth: 1,
    borderTopColor: '#FFE4E9',
    paddingVertical: 8,
  },
  taskItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 12,
    paddingHorizontal: 16,
    gap: 12,
  },
  taskItemDone: {
    opacity: 0.55,
  },
  taskCheckbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  taskContent: { flex: 1 },
  taskTitle: { fontSize: Math.round(14 * scale), fontWeight: '600', lineHeight: 20 },
  taskDesc: { fontSize: Math.round(12 * scale), color: '#B0A0AA', marginTop: 3, lineHeight: 17 },
  taskTime: { fontSize: Math.round(11 * scale), color: '#D0B8C0', marginTop: 2 },

  // 今日好处
  benefitsCard: {
    marginHorizontal: 16,
    marginTop: 20,
    padding: 18,
    backgroundColor: '#FFF8E1',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#FFE082',
  },
  benefitsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  benefitsIcon: { fontSize: Math.round(20 * scale) },
  benefitsTitle: { fontSize: Math.round(16 * scale), fontWeight: '700', color: '#F9A825' },
  benefitsText: {
    fontSize: Math.round(13 * scale),
    lineHeight: 21,
    color: '#6A5530',
  },

  // 重新生成
  regenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 16,
    marginTop: 20,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: '#FFF0F5',
    gap: 8,
  },
  regenBtnText: { fontSize: Math.round(15 * scale), fontWeight: '600', color: '#E8789A' },

  // AI 生成弹窗
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingBottom: 40,
    minHeight: '50%',
  },
  modalHandle: {
    width: 40,
    height: 4,
    backgroundColor: '#E0D0D8',
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 12,
    marginBottom: 16,
  },
  wizardHeader: {
    alignItems: 'center',
    paddingHorizontal: 30,
    marginBottom: 20,
  },
  wizardEmoji: { fontSize: Math.round(48 * scale), marginBottom: 12 },
  wizardTitle: { fontSize: Math.round(20 * scale), fontWeight: '800', color: '#D4607A', marginBottom: 6 },
  wizardSubtitle: { fontSize: Math.round(14 * scale), color: '#B0A0AA', textAlign: 'center' },
  wizardInput: {
    marginHorizontal: 20,
    backgroundColor: '#FFF5F8',
    borderRadius: 16,
    padding: 16,
    fontSize: Math.round(15 * scale),
    color: '#4A3540',
    minHeight: 100,
    borderWidth: 1,
    borderColor: '#FFE4E9',
    lineHeight: 22,
  },
  quickTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 20,
    marginTop: 12,
  },
  quickTag: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
  },
  quickTagText: { fontSize: Math.round(13 * scale), fontWeight: '600' },
  wizardGenerateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 20,
    marginTop: 20,
    paddingVertical: 16,
    borderRadius: 18,
    backgroundColor: '#E8789A',
    gap: 10,
    shadowColor: '#E8789A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  wizardGenerateBtnText: { color: '#FFF', fontSize: Math.round(17 * scale), fontWeight: '700' },
  wizardCloseBtn: {
    alignItems: 'center',
    marginTop: 16,
    paddingVertical: 12,
  },
  wizardCloseText: { fontSize: Math.round(15 * scale), color: '#B0A0AA', fontWeight: '600' },

  // 生成中
  generatingContainer: {
    alignItems: 'center',
    paddingHorizontal: 30,
    paddingTop: 40,
  },
  generatingEmoji: { fontSize: Math.round(56 * scale) },
  generatingTitle: { fontSize: Math.round(18 * scale), fontWeight: '700', color: '#D4607A' },
  generatingSteps: {
    marginTop: 16,
    gap: 8,
  },
  generatingStep: { fontSize: Math.round(14 * scale), color: '#B0A0AA', textAlign: 'center' },
  doneEmoji: { fontSize: Math.round(56 * scale) },
  doneTitle: { fontSize: Math.round(22 * scale), fontWeight: '800', color: '#D4607A', marginTop: 16 },
  doneSubtitle: { fontSize: Math.round(14 * scale), color: '#B0A0AA', marginTop: 6 },

  // 激励弹窗
  rewardOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 30,
  },
  rewardCard: {
    backgroundColor: '#FFF',
    borderRadius: 28,
    padding: 30,
    alignItems: 'center',
    width: '100%',
    maxWidth: 340,
    shadowColor: '#E8789A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 8,
  },
  confettiRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 4,
    marginBottom: 16,
    flexWrap: 'wrap',
  },
  confetti: { fontSize: Math.round(22 * scale) },
  rewardTitle: {
    fontSize: Math.round(22 * scale),
    fontWeight: '800',
    color: '#D4607A',
    textAlign: 'center',
    marginBottom: 14,
    lineHeight: 30,
  },
  rewardContent: {
    fontSize: Math.round(15 * scale),
    color: '#6A5060',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 20,
  },
  rewardStats: {
    backgroundColor: '#FFF0F5',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 14,
    marginBottom: 20,
  },
  rewardStatText: { fontSize: Math.round(14 * scale), color: '#E8789A', fontWeight: '600' },
  rewardCloseBtn: {
    backgroundColor: '#E8789A',
    paddingVertical: 14,
    paddingHorizontal: 30,
    borderRadius: 18,
    shadowColor: '#E8789A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  rewardCloseText: { color: '#FFF', fontSize: Math.round(16 * scale), fontWeight: '700' },
});
