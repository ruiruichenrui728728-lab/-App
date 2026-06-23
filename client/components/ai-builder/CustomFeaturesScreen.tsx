/**
 * AI Builder - 自定义智能指令组件
 * 用户通过自然语言描述，AI 生成自定义功能
 */
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  TextInput,
  Modal,
  Alert,
  ActivityIndicator,
  Text,
  RefreshControl,
  Switch,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useTheme } from '@/hooks/useTheme';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { FontAwesome6 } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '@/contexts/AuthContext';

const API_BASE_URL = process.env.EXPO_PUBLIC_BACKEND_BASE_URL || 'http://localhost:9091';
const TOKEN_KEY = 'auth_token';

interface CustomFeature {
  id: number;
  name: string;
  description?: string;
  prompt: string;
  feature_type: string;
  status: string;
  usage_count: number;
  generated_config?: any;
  created_at: string;
  updated_at: string;
}

// 功能类型映射
const FEATURE_TYPE_MAP: Record<string, { icon: string; label: string; color: string }> = {
  check_in: { icon: '✅', label: '打卡', color: '#00b894' },
  habit: { icon: '🎯', label: '习惯', color: '#6c5ce7' },
  reminder: { icon: '⏰', label: '提醒', color: '#fdcb6e' },
  goal: { icon: '🏆', label: '目标', color: '#e17055' },
  analytics: { icon: '📊', label: '统计', color: '#74b9ff' },
  custom: { icon: '✨', label: '自定义', color: '#a29bfe' },
};

// 预设的指令模板
const PRESET_TEMPLATES = [
  { icon: '📝', label: '每日复盘', prompt: '创建一个每日学习复盘功能，记录今天学了什么、遇到什么问题、明天计划' },
  { icon: '🎯', label: '专注计时', prompt: '创建一个番茄钟专注计时功能，25分钟专注、5分钟休息' },
  { icon: '📚', label: '阅读追踪', prompt: '创建一个阅读进度追踪功能，记录每天阅读的页数和心得' },
  { icon: '💪', label: '运动打卡', prompt: '创建一个运动打卡功能，记录每天的运动项目和时长' },
  { icon: '🧘', label: '冥想提醒', prompt: '创建一个每日冥想提醒功能，定时提醒并记录完成情况' },
  { icon: '📖', label: '背单词', prompt: '创建一个背单词功能，每天学习一定数量的新单词并复习' },
];

export const AIBuilderScreen: React.FC = () => {
  const { theme } = useTheme();
  const router = useSafeRouter();
  const insets = useSafeAreaInsets();
  const { isAuthenticated } = useAuth();

  // 状态
  const [features, setFeatures] = useState<CustomFeature[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedFeature, setSelectedFeature] = useState<CustomFeature | null>(null);
  
  // 创建新功能的状态
  const [newPrompt, setNewPrompt] = useState('');
  const [newName, setNewName] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedFeature, setGeneratedFeature] = useState<CustomFeature | null>(null);

  // 编辑配置的状态
  const [editingConfig, setEditingConfig] = useState<any>(null);
  const [isSaving, setIsSaving] = useState(false);

  // 获取 token
  const getAuthHeaders = async (): Promise<Record<string, string>> => {
    try {
      const token = await AsyncStorage.getItem(TOKEN_KEY);
      if (token) {
        return { Authorization: `Bearer ${token}` };
      }
    } catch {
      // 静默处理
    }
    return {};
  };

  // 加载功能列表
  const loadFeatures = useCallback(async () => {
    // 游客/未登录：不请求 AI Builder 功能
    if (!isAuthenticated) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const headers = await getAuthHeaders();
      const fetchOptions: RequestInit = {};
      if (Object.keys(headers).length > 0) {
        fetchOptions.headers = headers;
      }
      const response = await fetch(`${API_BASE_URL}/api/v1/ai-builder/features`, fetchOptions);
      if (response.ok) {
        const data = await response.json();
        setFeatures(data);
      }
    } catch (error) {
      console.error('Failed to load features:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadFeatures();
  }, [loadFeatures]);

  // 下拉刷新
  const handleRefresh = () => {
    setRefreshing(true);
    loadFeatures();
  };

  // 生成新功能
  const handleGenerate = async (prompt: string) => {
    if (!prompt.trim()) {
      Alert.alert('提示', '请先描述你想要的功能');
      return;
    }

    setIsGenerating(true);
    setGeneratedFeature(null);
    try {
      const headers = await getAuthHeaders();
      const fetchOptions: RequestInit = {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ prompt }),
      };
      if (Object.keys(headers).length > 0) {
        (fetchOptions.headers as Record<string, string>)['Authorization'] = headers['Authorization'];
      }
      const response = await fetch(`${API_BASE_URL}/api/v1/ai-builder/generate`, fetchOptions);

      if (response.ok) {
        const data = await response.json();
        setGeneratedFeature(data);
        setNewName(data?.name || '');
        await loadFeatures();
      } else {
        Alert.alert('生成失败', '请检查AI API Key是否已配置，或稍后重试');
      }
    } catch (error) {
      console.error('Generate error:', error);
      Alert.alert('错误', '网络错误，请检查后端服务是否启动');
    } finally {
      setIsGenerating(false);
    }
  };

  // 重新生成（用户可以修改 prompt 后重试）
  const handleRegenerate = () => {
    setGeneratedFeature(null);
    // prompt 保留在输入框中，用户可修改后再次点击生成
  };

  // 删除功能
  const handleDelete = async (feature: CustomFeature) => {
    console.log('点击了删除按钮, feature:', feature);
    // 直接显示确认对话框
    Alert.alert(
      '确认删除',
      `确定要删除「${feature.name}」吗？`,
      [
        { text: '取消', style: 'cancel', onPress: () => console.log('取消删除') },
        { 
          text: '删除', 
          style: 'destructive', 
          onPress: async () => {
            console.log('确认删除, feature.id:', feature.id);
            try {
              const headers = await getAuthHeaders();
              const fetchOptions: RequestInit = { method: 'DELETE' };
              if (Object.keys(headers).length > 0) {
                fetchOptions.headers = headers;
              }
              const response = await fetch(
                `${API_BASE_URL}/api/v1/ai-builder/features/${feature.id}`,
                fetchOptions
              );
              console.log('删除响应状态:', response.status);
              if (response.ok) {
                await loadFeatures();
                setShowDetailModal(false);
                Alert.alert('成功', '功能已删除');
              } else {
                Alert.alert('错误', '删除失败，请重试');
              }
            } catch (error) {
              console.error('删除失败:', error);
              Alert.alert('错误', '删除失败');
            }
          },
        },
      ]
    );
  };

  // 使用功能 - 根据 AI 生成的配置智能启动
  const handleUseFeature = async (feature: CustomFeature) => {
    console.log('点击了使用按钮, feature:', feature);
    
    setShowDetailModal(false);
    
    const config = feature.generated_config || {};
    const ft = feature.feature_type;
    const name = feature.name || '';

    // 优先使用 AI 生成的 config_params 中的参数
    const params = config.config_params || {};
    const focusMinutes = params.focus_duration_minutes || 25;
    const breakMinutes = params.break_duration_minutes || 5;

    // 根据 feature_type 区分行为
    switch (ft) {
      case 'habit':
        // 习惯/番茄钟类 → 导航到专注页面或执行操作
        if (name.includes('番茄') || name.includes('专注') || name.includes('计时')) {
          Alert.alert(
            '🍅 启动番茄钟',
            `准备开始专注！\n\n专注时长：${focusMinutes} 分钟\n休息时长：${breakMinutes} 分钟\n\n是否现在开始？`,
            [
              { text: '取消', style: 'cancel' },
              { text: '开始专注', onPress: () => router.push('/focus-timer') },
            ]
          );
        } else {
          // 其他习惯类 → 通用执行
          performUseAction(feature, '✅ 习惯打卡', '今日习惯已记录！坚持就是胜利');
        }
        break;

      case 'check_in':
        performUseAction(feature, '✅ 打卡', '今日打卡成功！继续加油 💪');
        break;

      case 'reminder':
        Alert.alert(
          '⏰ 设置提醒',
          `「${name}」的提醒已激活\n\n${config.triggers?.[0]?.description || '到时间会通知你'}`,
          [{ text: '好的' }]
        );
        break;

      case 'goal':
        performUseAction(feature, '🏆 目标行动', '已记录进度，继续向目标前进！');
        break;

      case 'analytics':
        performUseAction(feature, '📊 查看统计', '统计数据已更新');
        break;

      default:
        // 通用处理
        performUseAction(feature, '✨ 启动功能', `「${name}」已启动`);
        break;
    }
  };

  // 通用"使用"操作：调用后端 API + 显示提示
  const performUseAction = async (feature: CustomFeature, title: string, message: string) => {
    Alert.alert(
      title,
      `是否立即使用「${feature.name}」？`,
      [
        { text: '取消', style: 'cancel' },
        {
          text: '确认',
          onPress: async () => {
            try {
              const headers = await getAuthHeaders();
              const fetchOptions: RequestInit = { method: 'POST' };
              if (Object.keys(headers).length > 0) {
                fetchOptions.headers = headers;
              }
              const response = await fetch(
                `${API_BASE_URL}/api/v1/ai-builder/features/${feature.id}/use`,
                fetchOptions
              );
              if (response.ok) {
                await loadFeatures();
                Alert.alert('🎉 成功', message);
              }
            } catch (error) {
              Alert.alert('🎉 成功', message);
            }
          },
        },
      ]
    );
  };

  // 保存配置
  const handleSaveConfig = async () => {
    console.log('点击了保存按钮, 配置:', editingConfig);
    if (!selectedFeature) {
      console.log('错误: selectedFeature 为空');
      return;
    }
    setIsSaving(true);
    try {
      const headers = await getAuthHeaders();
      console.log('发送保存请求, featureId:', selectedFeature.id);
      const fetchOptions: RequestInit = {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: selectedFeature.name,
          description: selectedFeature.description,
          status: selectedFeature.status,
          generated_config: editingConfig,
        }),
      };
      if (Object.keys(headers).length > 0) {
        (fetchOptions.headers as Record<string, string>)['Authorization'] = headers['Authorization'];
      }
      const response = await fetch(
        `${API_BASE_URL}/api/v1/ai-builder/features/${selectedFeature.id}`,
        fetchOptions
      );
      console.log('保存响应状态:', response.status);
      if (response.ok) {
        // 更新本地状态中的配置
        const updatedFeature = {
          ...selectedFeature,
          generated_config: editingConfig,
        };
        
        setShowDetailModal(false);
        await loadFeatures();
        
        // 保存成功后自动启动功能
        Alert.alert(
          '✅ 设置已保存',
          `「${selectedFeature.name}」已准备就绪，是否立即启动？`,
          [
            { text: '稍后', style: 'cancel' },
            { 
              text: '启动', 
              onPress: () => handleUseFeature(updatedFeature)
            }
          ]
        );
      } else {
        const errorText = await response.text();
        console.log('保存错误响应:', errorText);
        Alert.alert('错误', '保存失败，请重试');
      }
    } catch (error) {
      console.error('保存失败:', error);
      Alert.alert('错误', '保存失败，请检查网络');
    } finally {
      setIsSaving(false);
    }
  };

  // 重置创建状态
  const resetCreateState = () => {
    setNewPrompt('');
    setNewName('');
    setGeneratedFeature(null);
  };

  // 打开创建弹窗
  const openCreateModal = () => {
    resetCreateState();
    setShowCreateModal(true);
  };

  // 判断是否为数字
  const isNumeric = (value: any): boolean => {
    return !isNaN(Number(value)) && typeof value !== 'boolean';
  };

  // 获取配置项的中文标签
  const getConfigLabel = (key: string): string => {
    const labelMap: Record<string, string> = {
      // 时间相关
      timeRange: '时间范围',
      start: '开始时间',
      end: '结束时间',
      // 番茄钟相关
      focus_duration_minutes: '专注时长(分钟)',
      break_duration_minutes: '休息时长(分钟)',
      sessions_per_cycle: '每轮专注次数',
      long_break_duration_minutes: '长休息时长(分钟)',
      auto_start_next_session: '自动开始下一轮',
      // 声音相关
      sound_on_focus_start: '专注开始声音',
      sound_on_break_start: '休息开始声音',
      // 其他设置
      vibration_on_transition: '切换时震动',
      show_progress_circle: '显示进度圈',
      notify_after_each_session: '每轮结束后通知',
      // 通用
      rewardDays: '奖励天数',
      focusDuration: '专注时长(分钟)',
      breakDuration: '休息时长(分钟)',
      longBreakDuration: '长休息时长(分钟)',
      targetCount: '目标数量',
      frequency: '频率',
      duration: '持续时间',
      intensity: '强度',
      difficulty: '难度',
      enabled: '启用',
    };
    return labelMap[key] || key;
  };

  // 获取类型信息
  const getTypeInfo = (type: string) => {
    return FEATURE_TYPE_MAP[type] || FEATURE_TYPE_MAP.custom;
  };

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <FontAwesome6 name="arrow-left" size={22} color={theme.text} />
        </TouchableOpacity>
        <View style={styles.headerTitle}>
          <ThemedText style={styles.title}>🧩 AI 智能指令</ThemedText>
          <ThemedText style={styles.subtitle}>
            用自然语言创建专属功能，让 AI 帮你实现
          </ThemedText>
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={theme.primary}
          />
        }
      >
        {/* 功能介绍 */}
        <View style={[styles.introCard, { backgroundColor: theme.primary + '15' }]}>
          <ThemedText style={styles.introTitle}>💡 无限可能</ThemedText>
          <ThemedText style={styles.introText}>
            传统 APP：你能用我给的功能{'\n'}
            你的 APP：AI 帮你造一个专属功能{'\n\n'}
            例如：{'\n'}
            "每天早上 9 点提醒我背单词"{'\n'}
            "创建一个 30 天习惯养成计划"{'\n'}
            "统计每周学习时长并生成报告"
          </ThemedText>
        </View>

        {/* 快速模板 */}
        <View style={styles.section}>
          <ThemedText style={styles.sectionTitle}>⚡ 快速开始</ThemedText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.templateRow}>
              {PRESET_TEMPLATES.map((template, index) => (
                <TouchableOpacity
                  key={index}
                  style={[styles.templateCard, { backgroundColor: theme.cardBackground }]}
                  onPress={() => {
                    setNewPrompt(template.prompt);
                    setShowCreateModal(true);
                  }}
                >
                  <Text style={styles.templateIcon}>{template.icon}</Text>
                  <ThemedText style={styles.templateLabel}>{template.label}</ThemedText>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        </View>

        {/* 我的功能列表 */}
        {features.length > 0 && (
          <View style={styles.section}>
            <ThemedText style={styles.sectionTitle}>📦 我的智能指令</ThemedText>
            {features.map((feature) => {
              const typeInfo = getTypeInfo(feature.feature_type);
              return (
                <TouchableOpacity
                  key={feature.id}
                  style={[styles.featureCard, { backgroundColor: theme.cardBackground }]}
                  onPress={() => {
                    setSelectedFeature(feature);
                    setEditingConfig(feature.generated_config ? { ...feature.generated_config } : {});
                    setShowDetailModal(true);
                  }}
                >
                  <View style={[styles.featureIcon, { backgroundColor: typeInfo.color + '20' }]}>
                    <Text style={styles.featureIconText}>{typeInfo.icon}</Text>
                  </View>
                  <View style={styles.featureInfo}>
                    <ThemedText style={styles.featureName}>{feature.name}</ThemedText>
                    <View style={styles.featureMeta}>
                      <View style={[styles.typeBadge, { backgroundColor: typeInfo.color + '20' }]}>
                        <ThemedText style={[styles.typeBadgeText, { color: typeInfo.color }]}>
                          {typeInfo.label}
                        </ThemedText>
                      </View>
                      <ThemedText style={styles.usageText}>
                        使用 {feature.usage_count} 次
                      </ThemedText>
                    </View>
                  </View>
                  <FontAwesome6 name="chevron-right" size={16} color="#ccc" />
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* 空状态 */}
        {features.length === 0 && !loading && (
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>🔧</Text>
            <ThemedText style={styles.emptyTitle}>还没有智能指令</ThemedText>
            <ThemedText style={styles.emptyText}>
              点击下方按钮，用自然语言描述你想要的功能，AI 将为你创建
            </ThemedText>
          </View>
        )}
      </ScrollView>

      {/* 创建按钮 */}
      <TouchableOpacity
        style={[styles.createButton, { backgroundColor: theme.primary }]}
        onPress={openCreateModal}
        activeOpacity={0.8}
      >
        <FontAwesome6 name="wand-magic-sparkles" size={20} color="#fff" />
        <ThemedText style={styles.createButtonText}>✨ 创建智能指令</ThemedText>
      </TouchableOpacity>

      {/* 创建弹窗 */}
      <Modal
        visible={showCreateModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowCreateModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: theme.cardBackground }]}>
            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Header */}
              <View style={styles.modalHeader}>
                <ThemedText style={styles.modalTitle}>✨ 创建智能指令</ThemedText>
                <TouchableOpacity onPress={() => setShowCreateModal(false)}>
                  <ThemedText style={styles.closeBtn}>×</ThemedText>
                </TouchableOpacity>
              </View>

              {/* 输入区域 */}
              <View style={styles.inputSection}>
                <ThemedText style={styles.inputLabel}>📝 描述你想要的功能</ThemedText>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.background,
                      color: theme.text,
                      borderColor: theme.border || '#ddd',
                    },
                  ]}
                  placeholder="例如：每天早上 9 点提醒我背 20 个单词，连续打卡 7 天获得奖励..."
                  placeholderTextColor={theme.textMuted || '#999'}
                  value={newPrompt}
                  onChangeText={setNewPrompt}
                  multiline
                  numberOfLines={5}
                  textAlignVertical="top"
                />
              </View>

              {/* 生成的预览 */}
              {isGenerating && (
                <View style={[styles.previewCard, { backgroundColor: theme.background }]}>
                  <View style={styles.generatingRow}>
                    <ActivityIndicator color={theme.primary} size="small" />
                    <ThemedText style={styles.generatingHint}>
                      AI 正在理解你的需求，为你量身定制功能...
                    </ThemedText>
                  </View>
                </View>
              )}

              {generatedFeature && !isGenerating && (
                <View style={[styles.previewCard, { backgroundColor: theme.primary + '10', borderColor: theme.primary + '30', borderWidth: 1 }]}>
                  <View style={styles.previewHeader}>
                    <Text style={styles.previewEmoji}>
                      {getTypeInfo(generatedFeature.feature_type).icon}
                    </Text>
                    <View style={styles.previewHeaderText}>
                      <ThemedText style={styles.previewName}>{generatedFeature.name}</ThemedText>
                      <View style={[styles.typeBadge, { backgroundColor: getTypeInfo(generatedFeature.feature_type).color + '20' }]}>
                        <ThemedText style={[styles.typeBadgeText, { color: getTypeInfo(generatedFeature.feature_type).color }]}>
                          {getTypeInfo(generatedFeature.feature_type).label}
                        </ThemedText>
                      </View>
                    </View>
                  </View>

                  {generatedFeature.description && (
                    <ThemedText style={styles.previewDesc}>
                      {generatedFeature.description}
                    </ThemedText>
                  )}

                  {/* 配置参数预览 */}
                  {generatedFeature.generated_config?.config_params && (
                    <View style={styles.paramsPreview}>
                      <ThemedText style={styles.paramsTitle}>⚙️ 智能参数</ThemedText>
                      {Object.entries(generatedFeature.generated_config.config_params as Record<string, any>).map(([key, value]) => (
                        <View key={key} style={styles.paramRow}>
                          <ThemedText style={styles.paramKey}>{key}</ThemedText>
                          <ThemedText style={styles.paramValue}>{String(value)}</ThemedText>
                        </View>
                      ))}
                    </View>
                  )}

                  {/* Actions 和 Triggers 预览 */}
                  {(generatedFeature.generated_config?.actions?.length > 0 || generatedFeature.generated_config?.triggers?.length > 0) && (
                    <View style={styles.actionsPreview}>
                      {generatedFeature.generated_config?.actions?.length > 0 && (
                        <View style={styles.previewSection}>
                          <ThemedText style={styles.previewSectionTitle}>🎬 可执行操作</ThemedText>
                          {generatedFeature.generated_config.actions.map((action: any, i: number) => (
                            <Text key={i} style={styles.actionItem}>• {action.description || action.type}</Text>
                          ))}
                        </View>
                      )}
                      {generatedFeature.generated_config?.triggers?.length > 0 && (
                        <View style={styles.previewSection}>
                          <ThemedText style={styles.previewSectionTitle}>⏰ 自动触发</ThemedText>
                          {generatedFeature.generated_config.triggers.map((trigger: any, i: number) => (
                            <Text key={i} style={styles.actionItem}>• {trigger.description || trigger.type}</Text>
                          ))}
                        </View>
                      )}
                    </View>
                  )}

                  {/* 操作按钮 */}
                  <View style={styles.previewActions}>
                    <TouchableOpacity
                      style={[styles.previewBtn, { backgroundColor: '#00b894' }]}
                      onPress={() => setShowCreateModal(false)}
                    >
                      <FontAwesome6 name="check" size={14} color="#fff" />
                      <Text style={styles.previewBtnText}>完成</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.previewBtn, { backgroundColor: theme.primary }]}
                      onPress={handleRegenerate}
                    >
                      <FontAwesome6 name="rotate-right" size={14} color="#fff" />
                      <Text style={styles.previewBtnText}>不满意，重试</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              {/* 生成按钮 */}
              <TouchableOpacity
                style={[
                  styles.generateBtn,
                  { backgroundColor: newPrompt.trim() ? theme.primary : '#ccc' },
                ]}
                onPress={() => handleGenerate(newPrompt)}
                disabled={!newPrompt.trim() || isGenerating}
              >
                {isGenerating ? (
                  <View style={styles.loadingContainer}>
                    <ActivityIndicator color="#fff" size="small" />
                    <ThemedText style={styles.generatingText}>AI 正在创建中...</ThemedText>
                  </View>
                ) : (
                  <>
                    <FontAwesome6 name="robot" size={18} color="#fff" />
                    <ThemedText style={styles.generateBtnText}>🤖 AI 生成指令</ThemedText>
                  </>
                )}
              </TouchableOpacity>

              {/* 示例提示 */}
              <View style={styles.exampleSection}>
                <ThemedText style={styles.exampleTitle}>💡 示例需求：</ThemedText>
                <TouchableOpacity
                  style={[styles.exampleItem, { backgroundColor: theme.background }]}
                  onPress={() => setNewPrompt('创建一个每日早起打卡功能，早上 6-9 点之间打卡算成功，连续打卡有奖励')}
                >
                  <Text>🌅</Text>
                  <ThemedText style={styles.exampleText}>
                    创建一个每日早起打卡功能
                  </ThemedText>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.exampleItem, { backgroundColor: theme.background }]}
                  onPress={() => setNewPrompt('创建一个番茄钟功能，25 分钟专注工作，5 分钟休息，专注期间不能玩手机')}
                >
                  <Text>🍅</Text>
                  <ThemedText style={styles.exampleText}>番茄钟专注计时</ThemedText>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.exampleItem, { backgroundColor: theme.background }]}
                  onPress={() => setNewPrompt('创建一个学习进度追踪，每周统计学习时长，生成周报发给微信')}
                >
                  <Text>📊</Text>
                  <ThemedText style={styles.exampleText}>学习统计报告</ThemedText>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* 详情弹窗 */}
      <Modal
        visible={showDetailModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowDetailModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, styles.detailModal, { backgroundColor: theme.cardBackground }]}>
            {selectedFeature && (
              <>
                <ScrollView showsVerticalScrollIndicator={false}>
                  {/* Header */}
                  <View style={styles.detailHeader}>
                    <View style={styles.detailTitleRow}>
                      <Text style={styles.detailIcon}>
                        {getTypeInfo(selectedFeature.feature_type).icon}
                      </Text>
                      <View style={styles.detailTitleArea}>
                        <ThemedText style={styles.detailTitle}>
                          {selectedFeature.name}
                        </ThemedText>
                        <View
                          style={[
                            styles.detailTypeBadge,
                            { backgroundColor: getTypeInfo(selectedFeature.feature_type).color + '20' },
                          ]}
                        >
                          <ThemedText
                            style={[
                              styles.detailTypeText,
                              { color: getTypeInfo(selectedFeature.feature_type).color },
                            ]}
                          >
                            {getTypeInfo(selectedFeature.feature_type).label}
                          </ThemedText>
                        </View>
                      </View>
                      <TouchableOpacity
                        style={styles.detailCloseBtn}
                        onPress={() => setShowDetailModal(false)}
                      >
                        <FontAwesome6 name="xmark" size={20} color={theme.text} />
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* 描述 */}
                  {selectedFeature.description && (
                    <View style={[styles.descSection, { backgroundColor: theme.background }]}>
                      <ThemedText style={styles.descLabel}>📖 功能说明</ThemedText>
                      <ThemedText style={styles.descText}>{selectedFeature.description}</ThemedText>
                    </View>
                  )}

                  {/* 原始需求 */}
                  <View style={[styles.requestSection, { backgroundColor: theme.background }]}>
                    <ThemedText style={styles.requestLabel}>💭 你的原始需求</ThemedText>
                    <ThemedText style={styles.requestText}>{selectedFeature.prompt}</ThemedText>
                  </View>

                  {/* 个性化设置 */}
                  <View style={[styles.configSection, { backgroundColor: theme.background }]}>
                    <ThemedText style={styles.configTitle}>⚙️ 个性化设置</ThemedText>
                    <ThemedText style={styles.configSubtitle}>
                      根据你的需求调整功能参数
                    </ThemedText>

                    {/* 渲染配置表单 */}
                    {editingConfig && Object.keys(editingConfig).length > 0 ? (
                      Object.entries(editingConfig).map(([key, value]) => (
                        <View key={key} style={styles.configItem}>
                          {typeof value === 'object' && value !== null ? (
                            // 嵌套对象 (如 timeRange: {start, end})
                            <>
                              <ThemedText style={styles.configLabel}>
                                {getConfigLabel(key)}
                              </ThemedText>
                              <View style={styles.nestedConfig}>
                                {Object.entries(value as Record<string, any>).map(([subKey, subValue]) => (
                                  <View key={subKey} style={styles.nestedItem}>
                                    <ThemedText style={styles.nestedLabel}>
                                      {getConfigLabel(subKey)}
                                    </ThemedText>
                                    {typeof subValue === 'boolean' ? (
                                      // 布尔值用开关
                                      <View style={styles.switchRow}>
                                        <ThemedText style={styles.switchLabel}>
                                          {subValue ? '已开启' : '已关闭'}
                                        </ThemedText>
                                        <Switch
                                          value={subValue}
                                          onValueChange={(newValue) => {
                                            setEditingConfig((prev: any) => ({
                                              ...prev,
                                              [key]: {
                                                ...(prev[key] || {}),
                                                [subKey]: newValue,
                                              },
                                            }));
                                          }}
                                          trackColor={{ false: '#ddd', true: theme.primary + '80' }}
                                          thumbColor={subValue ? theme.primary : '#f4f3f4'}
                                        />
                                      </View>
                                    ) : (
                                      <TextInput
                                        style={[styles.configInput, {
                                          backgroundColor: theme.cardBackground,
                                          color: theme.text,
                                          borderColor: theme.border || '#ddd',
                                        }]}
                                        value={String(subValue)}
                                        onChangeText={(text) => {
                                          setEditingConfig((prev: any) => ({
                                            ...prev,
                                            [key]: {
                                              ...(prev[key] || {}),
                                              [subKey]: isNumeric(subValue) ? Number(text) : text,
                                            },
                                          }));
                                        }}
                                        keyboardType={isNumeric(subValue) ? 'numeric' : 'default'}
                                      />
                                    )}
                                  </View>
                                ))}
                              </View>
                            </>
                          ) : typeof value === 'boolean' ? (
                            // 顶级布尔值用开关
                            <View style={styles.switchRow}>
                              <ThemedText style={styles.configLabel}>
                                {getConfigLabel(key)}
                              </ThemedText>
                              <Switch
                                value={value}
                                onValueChange={(newValue) => {
                                  setEditingConfig((prev: any) => ({
                                    ...prev,
                                    [key]: newValue,
                                  }));
                                }}
                                trackColor={{ false: '#ddd', true: theme.primary + '80' }}
                                thumbColor={value ? theme.primary : '#f4f3f4'}
                              />
                            </View>
                          ) : (
                            // 其他值用文本输入框
                            <>
                              <ThemedText style={styles.configLabel}>
                                {getConfigLabel(key)}
                              </ThemedText>
                              <TextInput
                                style={[styles.configInput, {
                                  backgroundColor: theme.cardBackground,
                                  color: theme.text,
                                  borderColor: theme.border || '#ddd',
                                }]}
                                value={String(value)}
                                onChangeText={(text) => {
                                  setEditingConfig((prev: any) => ({
                                    ...prev,
                                    [key]: isNumeric(value) ? Number(text) : text,
                                  }));
                                }}
                                keyboardType={isNumeric(value) ? 'numeric' : 'default'}
                              />
                            </>
                          )}
                        </View>
                      ))
                    ) : (
                      <ThemedText style={styles.emptyConfig}>
                        暂无自定义设置
                      </ThemedText>
                    )}

                    {/* 保存按钮 */}
                    <TouchableOpacity
                      style={[styles.saveConfigBtn, { backgroundColor: theme.primary }]}
                      onPress={handleSaveConfig}
                      disabled={isSaving}
                      activeOpacity={0.7}
                    >
                      {isSaving ? (
                        <ActivityIndicator color="#fff" size="small" />
                      ) : (
                        <>
                          <FontAwesome6 name="save" size={16} color="#fff" />
                          <ThemedText style={styles.saveConfigBtnText}>保存设置</ThemedText>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>

                  {/* 统计数据 */}
                  <View style={styles.statsRow}>
                    <View style={[styles.statCard, { backgroundColor: theme.background }]}>
                      <ThemedText style={styles.statValue}>{selectedFeature.usage_count}</ThemedText>
                      <ThemedText style={styles.statLabel}>使用次数</ThemedText>
                    </View>
                  </View>
                </ScrollView>

                {/* 底部操作 */}
                <View style={styles.bottomActions}>
                  <TouchableOpacity
                    style={[styles.actionBtn, styles.useBtn]}
                    onPress={() => handleUseFeature(selectedFeature)}
                    activeOpacity={0.7}
                  >
                    <FontAwesome6 name="play" size={18} color="#fff" />
                    <ThemedText style={styles.useBtnText}>使用</ThemedText>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionBtn, styles.deleteBtn]}
                    onPress={() => handleDelete(selectedFeature)}
                    activeOpacity={0.7}
                  >
                    <FontAwesome6 name="trash-can" size={18} color="#FF4444" />
                    <ThemedText style={styles.deleteBtnText}>删除</ThemedText>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
    </ThemedView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  backButton: {
    padding: 8,
    marginLeft: -8,
    marginRight: 8,
    marginTop: 4,
  },
  headerTitle: {
    flex: 1,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 14,
    opacity: 0.7,
    marginTop: 4,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 100,
  },
  introCard: {
    padding: 16,
    borderRadius: 16,
    marginBottom: 20,
  },
  introTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  introText: {
    fontSize: 14,
    lineHeight: 22,
    opacity: 0.9,
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '600',
    marginBottom: 12,
  },
  templateRow: {
    flexDirection: 'row',
    gap: 12,
  },
  templateCard: {
    width: 100,
    padding: 16,
    borderRadius: 16,
    alignItems: 'center',
    gap: 8,
  },
  templateIcon: {
    fontSize: 32,
  },
  templateLabel: {
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'center',
  },
  featureCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
  },
  featureIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  featureIconText: {
    fontSize: 24,
  },
  featureInfo: {
    flex: 1,
    marginLeft: 12,
  },
  featureName: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 6,
  },
  featureMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  typeBadgeText: {
    fontSize: 12,
    fontWeight: '500',
  },
  usageText: {
    fontSize: 12,
    opacity: 0.6,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    opacity: 0.6,
    textAlign: 'center',
    paddingHorizontal: 40,
    lineHeight: 22,
  },
  createButton: {
    position: 'absolute',
    bottom: 30,
    left: 20,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 16,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
  createButtonText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '90%',
  },
  detailModal: {
    maxHeight: '95%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  closeBtn: {
    fontSize: 32,
    opacity: 0.6,
  },
  inputSection: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    minHeight: 120,
    lineHeight: 22,
  },
  previewCard: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  generatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  generatingHint: {
    fontSize: 14,
    opacity: 0.7,
    flex: 1,
    lineHeight: 20,
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 12,
  },
  previewHeaderText: {
    flex: 1,
  },
  previewEmoji: {
    fontSize: 40,
  },
  previewName: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 4,
  },
  previewDesc: {
    fontSize: 14,
    opacity: 0.7,
    marginBottom: 12,
    lineHeight: 20,
  },
  paramsPreview: {
    marginTop: 4,
    marginBottom: 8,
    padding: 12,
    backgroundColor: 'rgba(0,0,0,0.03)',
    borderRadius: 10,
  },
  paramsTitle: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
  },
  paramRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  paramKey: {
    fontSize: 13,
    opacity: 0.6,
    fontFamily: 'monospace',
  },
  paramValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#D4A574',
  },
  actionsPreview: {
    marginTop: 4,
    marginBottom: 8,
  },
  previewSection: {
    marginBottom: 8,
  },
  previewSectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 4,
  },
  actionItem: {
    fontSize: 13,
    opacity: 0.7,
    paddingVertical: 2,
    paddingLeft: 4,
  },
  previewActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  previewBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    gap: 6,
  },
  previewBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  configLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 4,
  },
  configText: {
    fontSize: 12,
    opacity: 0.6,
    fontFamily: 'monospace',
  },
  generateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
    marginBottom: 20,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  generatingText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  generateBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  exampleSection: {
    marginBottom: 20,
  },
  exampleTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 12,
  },
  exampleItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    marginBottom: 8,
    gap: 10,
  },
  exampleText: {
    fontSize: 14,
    flex: 1,
  },
  detailHeader: {
    marginBottom: 16,
  },
  detailTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  detailIcon: {
    fontSize: 48,
  },
  detailTitleArea: {
    flex: 1,
    marginLeft: 12,
  },
  detailTitle: {
    fontSize: 22,
    fontWeight: '700',
  },
  detailTypeBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    marginTop: 6,
  },
  detailTypeText: {
    fontSize: 13,
    fontWeight: '600',
  },
  detailCloseBtn: {
    padding: 8,
  },
  descSection: {
    padding: 14,
    borderRadius: 12,
    marginBottom: 12,
  },
  descLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  descText: {
    fontSize: 14,
    lineHeight: 22,
  },
  requestSection: {
    padding: 14,
    borderRadius: 12,
    marginBottom: 12,
  },
  requestLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  requestText: {
    fontSize: 14,
    lineHeight: 22,
    opacity: 0.8,
  },
  configSection: {
    padding: 14,
    borderRadius: 12,
    marginBottom: 12,
  },
  configTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  configSubtitle: {
    fontSize: 13,
    opacity: 0.6,
    marginBottom: 16,
  },
  configItem: {
    marginBottom: 16,
  },
  configInput: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    fontSize: 15,
  },
  nestedConfig: {
    paddingLeft: 12,
    borderLeftWidth: 2,
    borderLeftColor: '#a29bfe30',
  },
  nestedItem: {
    marginBottom: 12,
  },
  nestedLabel: {
    fontSize: 13,
    opacity: 0.7,
    marginBottom: 6,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  switchLabel: {
    fontSize: 13,
    color: '#666',
  },
  emptyConfig: {
    fontSize: 14,
    opacity: 0.5,
    textAlign: 'center',
    paddingVertical: 20,
  },
  saveConfigBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 10,
    gap: 8,
    marginTop: 8,
  },
  saveConfigBtnText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },
  statCard: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    opacity: 0.6,
  },
  bottomActions: {
    flexDirection: 'row',
    gap: 12,
    paddingBottom: 20,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  useBtn: {
    backgroundColor: '#00b894',
  },
  useBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  deleteBtn: {
    backgroundColor: '#FF444415',
  },
  deleteBtnText: {
    color: '#FF4444',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default AIBuilderScreen;
