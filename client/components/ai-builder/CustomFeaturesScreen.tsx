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
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useTheme } from '@/hooks/useTheme';
import { FontAwesome6 } from '@expo/vector-icons';

const API_BASE_URL = process.env.EXPO_PUBLIC_BACKEND_BASE_URL || 'http://localhost:9091';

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
  const insets = useSafeAreaInsets();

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

  // 获取 token
  const getAuthHeaders = () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  // 加载功能列表
  const loadFeatures = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/ai-builder/features`, {
        headers: getAuthHeaders(),
      });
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
  }, []);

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
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/ai-builder/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
        body: JSON.stringify({ prompt }),
      });

      if (response.ok) {
        const data = await response.json();
        setGeneratedFeature(data);
        setNewName(data.name);
        await loadFeatures();
        Alert.alert('成功', '智能指令已生成！');
      } else {
        Alert.alert('生成失败', '请稍后重试');
      }
    } catch (error) {
      console.error('Generate error:', error);
      Alert.alert('错误', '网络错误，请检查连接');
    } finally {
      setIsGenerating(false);
    }
  };

  // 删除功能
  const handleDelete = async (feature: CustomFeature) => {
    Alert.alert(
      '确认删除',
      `确定要删除「${feature.name}」吗？`,
      [
        { text: '取消', style: 'cancel' },
        {
          text: '删除',
          style: 'destructive',
          onPress: async () => {
            try {
              const response = await fetch(
                `${API_BASE_URL}/api/v1/ai-builder/features/${feature.id}`,
                {
                  method: 'DELETE',
                  headers: getAuthHeaders(),
                }
              );
              if (response.ok) {
                await loadFeatures();
                setShowDetailModal(false);
                Alert.alert('成功', '功能已删除');
              }
            } catch (error) {
              Alert.alert('错误', '删除失败');
            }
          },
        },
      ]
    );
  };

  // 使用功能
  const handleUseFeature = async (feature: CustomFeature) => {
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/v1/ai-builder/features/${feature.id}/use`,
        {
          method: 'POST',
          headers: getAuthHeaders(),
        }
      );
      if (response.ok) {
        const data = await response.json();
        Alert.alert(
          '功能已触发',
          `使用次数: ${data.usage_count}\n\n配置: ${JSON.stringify(data.config, null, 2)}`
        );
        await loadFeatures();
      }
    } catch (error) {
      Alert.alert('错误', '功能触发失败');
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

  // 获取类型信息
  const getTypeInfo = (type: string) => {
    return FEATURE_TYPE_MAP[type] || FEATURE_TYPE_MAP.custom;
  };

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <ThemedText style={styles.title}>🧩 AI 智能指令</ThemedText>
        <ThemedText style={styles.subtitle}>
          用自然语言创建专属功能，让 AI 帮你实现
        </ThemedText>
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
              {generatedFeature && (
                <View style={[styles.previewCard, { backgroundColor: theme.background }]}>
                  <ThemedText style={styles.previewTitle}>✅ 已生成</ThemedText>
                  <ThemedText style={styles.previewName}>{generatedFeature.name}</ThemedText>
                  <ThemedText style={styles.previewDesc}>
                    {generatedFeature.description}
                  </ThemedText>
                  <View style={styles.previewConfig}>
                    <ThemedText style={styles.configLabel}>配置预览：</ThemedText>
                    <Text style={styles.configText}>
                      {JSON.stringify(generatedFeature.generated_config, null, 2)}
                    </Text>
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

                  {/* 配置详情 */}
                  <View style={[styles.configSection, { backgroundColor: theme.background }]}>
                    <ThemedText style={styles.configTitle}>⚙️ 功能配置</ThemedText>
                    <Text style={styles.configDetail}>
                      {JSON.stringify(selectedFeature.generated_config, null, 2)}
                    </Text>
                  </View>

                  {/* 统计数据 */}
                  <View style={styles.statsRow}>
                    <View style={[styles.statCard, { backgroundColor: theme.background }]}>
                      <ThemedText style={styles.statValue}>{selectedFeature.usage_count}</ThemedText>
                      <ThemedText style={styles.statLabel}>使用次数</ThemedText>
                    </View>
                    <View style={[styles.statCard, { backgroundColor: theme.background }]}>
                      <ThemedText style={styles.statValue}>{selectedFeature.status}</ThemedText>
                      <ThemedText style={styles.statLabel}>状态</ThemedText>
                    </View>
                  </View>
                </ScrollView>

                {/* 底部操作 */}
                <View style={styles.bottomActions}>
                  <TouchableOpacity
                    style={[styles.actionBtn, styles.useBtn]}
                    onPress={() => handleUseFeature(selectedFeature)}
                  >
                    <FontAwesome6 name="play" size={18} color="#fff" />
                    <ThemedText style={styles.useBtnText}>使用</ThemedText>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionBtn, styles.deleteBtn]}
                    onPress={() => handleDelete(selectedFeature)}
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
    paddingHorizontal: 20,
    paddingVertical: 16,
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
  previewTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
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
  },
  previewConfig: {
    marginTop: 8,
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
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
  },
  configDetail: {
    fontSize: 12,
    opacity: 0.7,
    fontFamily: 'monospace',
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
