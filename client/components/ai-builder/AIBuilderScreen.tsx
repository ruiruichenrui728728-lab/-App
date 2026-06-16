import React, { useState, useEffect, useMemo, useCallback } from 'react';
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
import { useRouter } from 'expo-router';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useTheme } from '@/hooks/useTheme';
import { useTranslation } from '@/i18n';
import { 
  LearningModule, 
  LEARNING_MODULE_COLORS, 
  LEARNING_MODULE_ICONS,
  ModuleConfig,
  ModuleTask,
  GeneratedModuleResponse,
  GenerateModuleRequest,
} from '@/types/studyTask';
import { ModuleStorage } from '@/utils/moduleStorage';
import { FontAwesome6, Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/contexts/AuthContext';
import { useGuestMode } from '@/contexts/GuestModeContext';
import AsyncStorage from '@react-native-async-storage/async-storage';

const API_BASE_URL = process.env.EXPO_PUBLIC_BACKEND_BASE_URL || 'http://localhost:9091';
const TOKEN_KEY = 'auth_token';

export const AIBuilderScreen: React.FC = () => {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const { token } = useAuth();
  const { recordFeatureUsage } = useGuestMode();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  // 状态管理
  const [modules, setModules] = useState<LearningModule[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedModule, setSelectedModule] = useState<LearningModule | null>(null);
  
  // 编辑模式状态
  const [isEditMode, setIsEditMode] = useState(false);
  const [selectedModuleIds, setSelectedModuleIds] = useState<Set<string>>(new Set());
  
  // 创建新模块的状态
  const [newModuleName, setNewModuleName] = useState('');
  const [newModuleRequest, setNewModuleRequest] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [showTimeoutHint, setShowTimeoutHint] = useState(false);
  const [generatedModule, setGeneratedModule] = useState<Partial<LearningModule> | null>(null);
  const [selectedIcon, setSelectedIcon] = useState('📚');
  const [selectedColor, setSelectedColor] = useState(LEARNING_MODULE_COLORS[0]);

  // 加载模块列表
  const loadModules = useCallback(async () => {
    try {
      const loadedModules = await ModuleStorage.getModules();
      setModules(loadedModules);
    } catch (error) {
      console.error('Failed to load modules:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadModules();
  }, [loadModules]);

  // 生成超时提示
  useEffect(() => {
    if (isGenerating) {
      // 15秒后显示超时提示
      const hintTimer = setTimeout(() => {
        setShowTimeoutHint(true);
      }, 15000);

      return () => clearTimeout(hintTimer);
    } else {
      setShowTimeoutHint(false);
    }
  }, [isGenerating]);

  // 下拉刷新
  const handleRefresh = () => {
    setRefreshing(true);
    loadModules();
  };

  // 使用 AI 生成模块
  const handleGenerateWithAI = async () => {
    if (!newModuleRequest.trim()) {
      Alert.alert('提示', '请先描述你的学习需求');
      return;
    }

    // 检查游客模式 - 如果是第二次使用，需要登录
    const canUse = recordFeatureUsage('ai_builder');
    if (!canUse) {
      return; // 登录提示弹窗会自动显示
    }

    setIsGenerating(true);
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 60000);

      // 获取 token
      const authToken = token || await AsyncStorage.getItem(TOKEN_KEY);

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (authToken) {
        headers['Authorization'] = `Bearer ${authToken}`;
      }

      const response = await fetch(`${API_BASE_URL}/api/v1/ai-builder/generate`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          prompt: newModuleRequest,
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        Alert.alert('生成失败', '服务异常，请稍后重试');
        return;
      }

      const data = await response.json();

      if (data?.id) {
        // 根据后端返回的数据构建模块
        const config = data?.generated_config || {};
        setGeneratedModule({
          name: data?.name || '自定义功能',
          description: data?.description || newModuleRequest,
          icon: config?.icon || selectedIcon,
          color: config?.color || selectedColor,
          userRequest: newModuleRequest,
          tasks: config?.tasks || [],
          configs: config?.configs || [],
        });
        setNewModuleName(data?.name || '自定义功能');
        setSelectedIcon(config?.icon || selectedIcon);
        setSelectedColor(config?.color || selectedColor);
        Alert.alert('生成成功', '功能已生成，可以自定义后保存');
      } else {
        Alert.alert('生成失败', data?.detail || 'AI 生成学习模块失败，请重试');
      }
    } catch (error: any) {
      if (error.name === 'AbortError') {
        Alert.alert('超时', '请求超时，请重试');
      } else {
        console.error('Generate error:', error);
        Alert.alert('错误', '网络错误，请检查连接后重试');
      }
    } finally {
      setIsGenerating(false);
    }
  };

  // 保存生成的模块
  const handleSaveModule = async () => {
    if (!generatedModule || !newModuleName.trim()) {
      Alert.alert('提示', '请输入模块名称');
      return;
    }

    try {
      const newModule = await ModuleStorage.addModule({
        name: newModuleName.trim(),
        description: generatedModule.description || '',
        icon: selectedIcon,
        color: selectedColor,
        userRequest: generatedModule.userRequest || newModuleRequest,
        isActive: true,
        tasks: (generatedModule.tasks || []).map(t => ({
          id: `task_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          title: t.title || '',
          description: t.description,
          difficulty: t.difficulty || 'medium',
          estimatedTime: t.estimatedTime || 30,
          isCompleted: false,
          order: t.order || 0,
        })),
        configs: generatedModule.configs || [],
      });

      await loadModules();
      setShowCreateModal(false);
      setShowDetailModal(true);
      setSelectedModule(newModule);
      setGeneratedModule(null);
      setNewModuleRequest('');
      setNewModuleName('');

      Alert.alert('成功', '学习模块已创建！');
    } catch (error) {
      console.error('Save module error:', error);
      Alert.alert('错误', '保存失败，请重试');
    }
  };

  // 删除模块
  const handleDeleteModule = async (module: LearningModule) => {
    try {
      console.log('=== handleDeleteModule called ===');
      console.log('Module to delete:', module.id, module.name);
      
      // 先关闭 Modal
      setShowDetailModal(false);
      setSelectedModule(null);
      
      // 执行删除
      await ModuleStorage.deleteModule(module.id);
      console.log('Delete from storage completed');
      
      // 重新加载模块列表
      const remaining = await ModuleStorage.getModules();
      console.log('Remaining modules count:', remaining.length);
      setModules(remaining);
    } catch (error) {
      console.error('Delete module error:', error);
      Alert.alert('错误', '删除失败，请重试');
    }
  };

  // 删除按钮点击处理
  const onDeletePress = () => {
    console.log('=== onDeletePress called ===');
    if (selectedModule) {
      console.log('selectedModule:', selectedModule.id, selectedModule.name);
      Alert.alert(
        '确认删除',
        `确定要删除「${selectedModule.name}」吗？此操作不可恢复。`,
        [
          { text: '取消', style: 'cancel' },
          {
            text: '删除',
            style: 'destructive',
            onPress: () => {
              console.log('Delete confirmed');
              handleDeleteModule(selectedModule);
            },
          },
        ]
      );
    } else {
      console.log('selectedModule is null!');
    }
  };

  // 切换任务完成状态
  const handleToggleTask = async (taskId: string) => {
    if (!selectedModule) return;
    await ModuleStorage.toggleTaskComplete(selectedModule.id, taskId);
    const updated = await ModuleStorage.getModule(selectedModule.id);
    if (updated) {
      setSelectedModule(updated);
      await loadModules();
    }
  };

  // 删除任务
  const handleDeleteTask = async (task: ModuleTask) => {
    console.log('=== handleDeleteTask called ===');
    console.log('Task to delete:', task.id, task.title);
    if (!selectedModule) {
      console.log('selectedModule is null!');
      return;
    }
    
    await ModuleStorage.deleteTask(selectedModule.id, task.id);
    const updated = await ModuleStorage.getModule(selectedModule.id);
    if (updated) {
      setSelectedModule(updated);
      await loadModules();
    }
    console.log('Task deleted successfully');
  };

  // 保存配置
  const handleSaveConfigs = async () => {
    if (!selectedModule) return;
    try {
      await ModuleStorage.updateModuleConfigs(selectedModule.id, selectedModule.configs);
      await loadModules();
      Alert.alert('保存成功', '配置已更新');
    } catch (error) {
      console.error('Save configs error:', error);
      Alert.alert('保存失败', '请重试');
    }
  };

  // 打开详情
  const handleOpenDetail = (module: LearningModule) => {
    setSelectedModule(module);
    setShowDetailModal(true);
  };

  // 重置创建状态
  const resetCreateState = () => {
    setNewModuleRequest('');
    setNewModuleName('');
    setGeneratedModule(null);
    setSelectedIcon('📚');
    setSelectedColor(LEARNING_MODULE_COLORS[0]);
  };

  // 计算进度
  const getProgress = (module: LearningModule) => {
    if (module.tasks.length === 0) return 0;
    const completed = module.tasks.filter(t => t.isCompleted).length;
    return Math.round((completed / module.tasks.length) * 100);
  };

  // 切换编辑模式
  const toggleEditMode = () => {
    if (isEditMode) {
      // 退出编辑模式时清空选择
      setSelectedModuleIds(new Set());
    }
    setIsEditMode(!isEditMode);
  };

  // 切换模块选择
  const toggleModuleSelection = (moduleId: string) => {
    const newSet = new Set(selectedModuleIds);
    if (newSet.has(moduleId)) {
      newSet.delete(moduleId);
    } else {
      newSet.add(moduleId);
    }
    setSelectedModuleIds(newSet);
  };

  // 批量删除选中模块
  const handleBatchDelete = async () => {
    console.log('=== handleBatchDelete called ===');
    console.log('selectedModuleIds.size:', selectedModuleIds.size);
    if (selectedModuleIds.size === 0) {
      Alert.alert('提示', '请先选择要删除的模块');
      return;
    }
    
    console.log('=== DELETE CONFIRMED ===');
    for (const id of selectedModuleIds) {
      console.log('Deleting module:', id);
      await ModuleStorage.deleteModule(id);
    }
    await loadModules();
    setSelectedModuleIds(new Set());
    setIsEditMode(false);
    console.log('=== DELETE COMPLETED ===');
    Alert.alert('成功', `已删除 ${selectedModuleIds.size} 个模块`);
  };

  // 批量置顶选中模块
  const handleBatchPin = async () => {
    if (selectedModuleIds.size === 0) return;
    
    try {
      // 获取所有模块并重新排序
      const allModules = await ModuleStorage.getModules();
      const selectedModules = allModules.filter(m => selectedModuleIds.has(m.id));
      const otherModules = allModules.filter(m => !selectedModuleIds.has(m.id));
      
      // 将选中的模块移到最前面
      const reorderedModules = [...selectedModules, ...otherModules];
      
      // 更新每个模块的 order
      for (let i = 0; i < reorderedModules.length; i++) {
        await ModuleStorage.updateModuleOrder(reorderedModules[i].id, i);
      }
      
      await loadModules();
      setSelectedModuleIds(new Set());
      setIsEditMode(false);
      Alert.alert('成功', `已将 ${selectedModuleIds.size} 个模块置顶`);
    } catch (error) {
      console.error('Pin modules error:', error);
      Alert.alert('错误', '置顶失败，请重试');
    }
  };

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={theme.text} />
        </TouchableOpacity>
        <View style={styles.headerTitle}>
          <ThemedText style={styles.title}>🧠 AI 学习助手</ThemedText>
          <ThemedText style={styles.subtitle}>描述你的需求，AI 为你打造专属学习模块</ThemedText>
        </View>
        {modules.length > 0 && (
          <TouchableOpacity
            style={[styles.editButton, isEditMode && { backgroundColor: theme.primary }]}
            onPress={toggleEditMode}
          >
            <FontAwesome6 
              name={isEditMode ? 'xmark' : 'pencil'} 
              size={16} 
              color={isEditMode ? '#fff' : theme.primary} 
            />
            <ThemedText style={[styles.editButtonText, isEditMode && styles.editButtonTextActive]}>
              {isEditMode ? '取消' : '编辑'}
            </ThemedText>
          </TouchableOpacity>
        )}
      </View>

      {/* 编辑模式工具栏 */}
      {isEditMode && (
        <View style={[styles.editToolbar, { backgroundColor: theme.cardBackground }]}>
          <TouchableOpacity
            style={[styles.toolbarBtn, selectedModuleIds.size === 0 && styles.toolbarBtnDisabled]}
            onPress={handleBatchPin}
            disabled={selectedModuleIds.size === 0}
          >
            <FontAwesome6 name="arrow-up" size={16} color={selectedModuleIds.size === 0 ? '#999' : '#00b894'} />
            <ThemedText style={[styles.toolbarBtnText, { color: selectedModuleIds.size === 0 ? '#999' : '#00b894' }]}>
              置顶 {selectedModuleIds.size > 0 && `(${selectedModuleIds.size})`}
            </ThemedText>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.toolbarBtn, selectedModuleIds.size === 0 && styles.toolbarBtnDisabled]}
            onPress={handleBatchDelete}
            disabled={selectedModuleIds.size === 0}
          >
            <FontAwesome6 name="trash-can" size={16} color={selectedModuleIds.size === 0 ? '#999' : '#FF4444'} />
            <ThemedText style={[styles.toolbarBtnText, { color: selectedModuleIds.size === 0 ? '#999' : '#FF4444' }]}>
              删除 {selectedModuleIds.size > 0 && `(${selectedModuleIds.size})`}
            </ThemedText>
          </TouchableOpacity>
        </View>
      )}

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={theme.primary} />
        }
      >
        {/* 功能介绍卡片 */}
        <View style={[styles.introCard, { backgroundColor: theme.primary + '15' }]}>
          <ThemedText style={styles.introTitle}>💡 你的专属学习助手</ThemedText>
          <ThemedText style={styles.introText}>
            传统 APP：「你能用我给的功能」{'\n'}
            你的 APP：「AI 帮你造一个适合你的学习模块」
          </ThemedText>
        </View>

        {/* 已创建模块列表 */}
        {modules.length > 0 && (
          <View style={styles.section}>
            <ThemedText style={styles.sectionTitle}>📦 我的学习模块</ThemedText>
            {modules.map((module) => (
              <View
                key={module.id}
                style={styles.moduleCardRow}
              >
                {isEditMode && (
                  <TouchableOpacity
                    style={styles.selectCheck}
                    onPress={() => toggleModuleSelection(module.id)}
                  >
                    <FontAwesome6
                      name={selectedModuleIds.has(module.id) ? 'square-check' : 'square'}
                      size={24}
                      color={selectedModuleIds.has(module.id) ? theme.primary : theme.textMuted || '#999'}
                    />
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={[styles.moduleCard, { backgroundColor: theme.cardBackground }]}
                  onPress={() => isEditMode ? toggleModuleSelection(module.id) : handleOpenDetail(module)}
                  activeOpacity={0.7}
                >
                  <View style={styles.moduleHeader}>
                    <View style={[styles.moduleIcon, { backgroundColor: module.color + '30' }]}>
                      <Text style={styles.moduleIconText}>{module.icon}</Text>
                    </View>
                    <View style={styles.moduleInfo}>
                      <ThemedText style={styles.moduleName}>{module.name}</ThemedText>
                      <ThemedText style={styles.moduleMeta}>
                        {module.tasks.length} 个任务 · {getProgress(module)}% 完成
                      </ThemedText>
                    </View>
                  </View>
                  <View style={[styles.progressBar, { backgroundColor: theme.background }]}>
                    <View
                      style={[
                        styles.progressFill,
                        { backgroundColor: module.color, width: `${getProgress(module)}%` },
                      ]}
                    />
                  </View>
                  <ThemedText style={styles.moduleDesc} numberOfLines={2}>
                    {module.description || module.userRequest}
                  </ThemedText>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        {/* 空状态 */}
        {modules.length === 0 && !loading && (
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>🎓</Text>
            <ThemedText style={styles.emptyTitle}>还没有学习模块</ThemedText>
            <ThemedText style={styles.emptyText}>
              点击下方按钮，描述你的学习需求，AI 将为你创建专属学习模块
            </ThemedText>
          </View>
        )}
      </ScrollView>

      {/* 创建按钮 */}
      <TouchableOpacity
        style={[styles.createButton, { backgroundColor: theme.primary }]}
        onPress={() => {
          resetCreateState();
          setShowCreateModal(true);
        }}
        activeOpacity={0.8}
      >
        <FontAwesome6 name="wand-magic-sparkles" size={20} color="#fff" />
        <ThemedText style={styles.createButtonText}>✨ AI 创建学习模块</ThemedText>
      </TouchableOpacity>

      {/* 创建模块弹窗 */}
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
                <ThemedText style={styles.modalTitle}>🤖 AI 自建构学习模块</ThemedText>
                <TouchableOpacity onPress={() => setShowCreateModal(false)}>
                  <ThemedText style={styles.closeBtn}>×</ThemedText>
                </TouchableOpacity>
              </View>

              {/* 输入区域 */}
              <View style={styles.inputSection}>
                <ThemedText style={styles.inputLabel}>📝 描述你的学习需求</ThemedText>
                <TextInput
                  style={[
                    styles.input,
                    { backgroundColor: theme.background, color: theme.text, borderColor: theme.border || '#ddd' },
                  ]}
                  placeholder="例如：我想在三个月内学会 Python 编程，主要用于数据分析..."
                  placeholderTextColor={theme.textMuted || '#999'}
                  value={newModuleRequest}
                  onChangeText={setNewModuleRequest}
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                />
              </View>

              {/* AI 生成按钮 */}
              <TouchableOpacity
                style={[
                  styles.generateBtn,
                  { backgroundColor: newModuleRequest.trim() ? theme.primary : '#ccc' },
                ]}
                onPress={handleGenerateWithAI}
                disabled={!newModuleRequest.trim() || isGenerating}
              >
                {isGenerating ? (
                  <View style={styles.loadingContainer}>
                    <ActivityIndicator color="#fff" size="small" />
                    <ThemedText style={styles.generatingText}>AI 正在创建中...</ThemedText>
                    {showTimeoutHint && (
                      <View style={styles.timeoutHint}>
                        <ThemedText style={styles.timeoutHintText}>
                          ⏳ 请稍等，功能创建需要一些时间...
                        </ThemedText>
                      </View>
                    )}
                  </View>
                ) : (
                  <>
                    <FontAwesome6 name="robot" size={18} color="#fff" />
                    <ThemedText style={styles.generateBtnText}>🤖 AI 生成学习模块</ThemedText>
                  </>
                )}
              </TouchableOpacity>

              {/* 生成的模块预览 */}
              {generatedModule && (
                <View style={styles.previewSection}>
                  <ThemedText style={styles.previewTitle}>✨ 生成的模块预览</ThemedText>

                  {/* 模块名称 */}
                  <View style={styles.nameSection}>
                    <ThemedText style={styles.nameLabel}>模块名称</ThemedText>
                    <TextInput
                      style={[
                        styles.nameInput,
                        { backgroundColor: theme.background, color: theme.text, borderColor: theme.border || '#ddd' },
                      ]}
                      value={newModuleName}
                      onChangeText={setNewModuleName}
                      placeholder="输入模块名称"
                      placeholderTextColor={theme.textMuted || '#999'}
                    />
                  </View>

                  {/* 图标选择 */}
                  <View style={styles.iconSection}>
                    <ThemedText style={styles.nameLabel}>选择图标</ThemedText>
                    <View style={styles.iconGrid}>
                      {LEARNING_MODULE_ICONS.map((icon) => (
                        <TouchableOpacity
                          key={icon}
                          style={[
                            styles.iconOption,
                            { backgroundColor: theme.background },
                            selectedIcon === icon && { backgroundColor: selectedColor + '30', borderColor: selectedColor },
                          ]}
                          onPress={() => setSelectedIcon(icon)}
                        >
                          <Text style={styles.iconText}>{icon}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>

                  {/* 颜色选择 */}
                  <View style={styles.colorSection}>
                    <ThemedText style={styles.nameLabel}>选择颜色</ThemedText>
                    <View style={styles.colorGrid}>
                      {LEARNING_MODULE_COLORS.map((color) => (
                        <TouchableOpacity
                          key={color}
                          style={[
                            styles.colorOption,
                            { backgroundColor: color },
                            selectedColor === color && styles.colorSelected,
                          ]}
                          onPress={() => setSelectedColor(color)}
                        />
                      ))}
                    </View>
                  </View>

                  {/* 任务列表预览 */}
                  {generatedModule.tasks && generatedModule.tasks.length > 0 && (
                    <View style={styles.tasksPreview}>
                      <ThemedText style={styles.nameLabel}>
                        📋 生成的任务 ({generatedModule.tasks.length})
                      </ThemedText>
                      {generatedModule.tasks.map((task, index) => (
                        <View
                          key={index}
                          style={[styles.taskItem, { backgroundColor: theme.background }]}
                        >
                          <View style={styles.taskInfo}>
                            <Text style={styles.taskIcon}>
                              {task.difficulty === 'easy' ? '🟢' : task.difficulty === 'medium' ? '🟡' : '🔴'}
                            </Text>
                            <View style={styles.taskText}>
                              <ThemedText style={styles.taskTitle}>{task.title}</ThemedText>
                              <ThemedText style={styles.taskMeta}>⏱ {task.estimatedTime}分钟</ThemedText>
                            </View>
                          </View>
                        </View>
                      ))}
                    </View>
                  )}

                  {/* 保存按钮 */}
                  <TouchableOpacity
                    style={[styles.saveBtn, { backgroundColor: selectedColor }]}
                    onPress={handleSaveModule}
                  >
                    <ThemedText style={styles.saveBtnText}>✓ 确认创建模块</ThemedText>
                  </TouchableOpacity>
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* 模块详情弹窗 */}
      <Modal
        visible={showDetailModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowDetailModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, styles.detailModal, { backgroundColor: theme.cardBackground }]}>
            {selectedModule && (
              <>
              <ScrollView showsVerticalScrollIndicator={false}>
                {/* Header */}
                <View style={[styles.detailHeader, { backgroundColor: selectedModule.color + '20' }]}>
                  <Text style={styles.detailIcon}>{selectedModule.icon}</Text>
                  <View style={styles.detailTitleArea}>
                    <ThemedText style={styles.detailTitle}>{selectedModule.name}</ThemedText>
                    <ThemedText style={styles.detailSubtitle}>
                      {selectedModule.tasks.filter(t => t.isCompleted).length}/{selectedModule.tasks.length} 任务完成
                    </ThemedText>
                  </View>
                  <TouchableOpacity
                    style={styles.detailCloseBtn}
                    onPress={() => setShowDetailModal(false)}
                  >
                    <FontAwesome6 name="xmark" size={20} color={theme.text} />
                  </TouchableOpacity>
                </View>

                {/* 进度条 */}
                <View style={[styles.progressContainer, { backgroundColor: theme.background }]}>
                  <View style={styles.progressInfo}>
                    <ThemedText style={styles.progressLabel}>学习进度</ThemedText>
                    <ThemedText style={styles.progressPercent}>{getProgress(selectedModule)}%</ThemedText>
                  </View>
                  <View style={styles.progressBarLarge}>
                    <View
                      style={[
                        styles.progressFillLarge,
                        { backgroundColor: selectedModule.color, width: `${getProgress(selectedModule)}%` },
                      ]}
                    />
                  </View>
                </View>

                {/* 描述 */}
                {selectedModule.description && (
                  <View style={styles.descSection}>
                    <ThemedText style={styles.descLabel}>模块说明</ThemedText>
                    <ThemedText style={styles.descText}>{selectedModule.description}</ThemedText>
                  </View>
                )}

                {/* 原始需求 */}
                {selectedModule.userRequest && (
                  <View style={styles.requestSection}>
                    <ThemedText style={styles.requestLabel}>📝 你的原始需求</ThemedText>
                    <ThemedText style={styles.requestText}>{selectedModule.userRequest}</ThemedText>
                  </View>
                )}

                {/* 任务列表 */}
                <View style={styles.tasksSection}>
                  <ThemedText style={styles.tasksSectionTitle}>📋 学习任务</ThemedText>
                  {selectedModule.tasks.length === 0 ? (
                    <View style={[styles.noTasks, { backgroundColor: theme.background }]}>
                      <ThemedText style={styles.noTasksText}>暂无任务</ThemedText>
                    </View>
                  ) : (
                    selectedModule.tasks.map((task) => (
                      <View
                        key={task.id}
                        style={[
                          styles.taskCard,
                          { backgroundColor: theme.background },
                          task.isCompleted && styles.taskCompleted,
                        ]}
                      >
                        <TouchableOpacity
                          style={styles.taskCheck}
                          onPress={() => handleToggleTask(task.id)}
                        >
                          <FontAwesome6
                            name={task.isCompleted ? 'square-check' : 'square'}
                            size={24}
                            color={task.isCompleted ? '#00b894' : theme.textMuted || '#999'}
                          />
                        </TouchableOpacity>
                        <View style={styles.taskContent}>
                          <ThemedText
                            style={[
                              styles.taskCardTitle,
                              task.isCompleted && styles.taskTitleCompleted,
                            ]}
                          >
                            {task.title}
                          </ThemedText>
                          {task.description && (
                            <ThemedText style={styles.taskCardDesc}>{task.description}</ThemedText>
                          )}
                          <View style={styles.taskCardMeta}>
                            <View
                              style={[
                                styles.difficultyBadge,
                                {
                                  backgroundColor:
                                    task.difficulty === 'easy'
                                      ? '#00b89420'
                                      : task.difficulty === 'medium'
                                      ? '#fdcb6e20'
                                      : '#e1705520',
                                },
                              ]}
                            >
                              <ThemedText
                                style={[
                                  styles.difficultyText,
                                  {
                                    color:
                                      task.difficulty === 'easy'
                                        ? '#00b894'
                                        : task.difficulty === 'medium'
                                        ? '#fdcb6e'
                                        : '#e17055',
                                  },
                                ]}
                              >
                                {task.difficulty === 'easy' ? '简单' : task.difficulty === 'medium' ? '中等' : '困难'}
                              </ThemedText>
                            </View>
                            <ThemedText style={styles.timeText}>⏱ {task.estimatedTime}分钟</ThemedText>
                          </View>
                        </View>
                        <TouchableOpacity
                          style={styles.taskDelete}
                          onPress={(e) => {
                            e.stopPropagation();
                            e.preventDefault();
                            handleDeleteTask(task);
                          }}
                          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        >
                          <FontAwesome6 name="trash-can" size={16} color="#FF4444" />
                        </TouchableOpacity>
                      </View>
                    ))
                  )}
                </View>

                {/* 配置项区域 */}
                {selectedModule.configs && selectedModule.configs.length > 0 && (
                  <View style={styles.configsSection}>
                    <ThemedText style={styles.configsSectionTitle}>⚙️ 模块配置</ThemedText>
                    {selectedModule.configs.map((config, index) => (
                      <View key={config.key} style={[styles.configItem, { backgroundColor: theme.background }]}>
                        <View style={styles.configHeader}>
                          <ThemedText style={styles.configLabel}>{config.label}</ThemedText>
                          {config.description && (
                            <ThemedText style={styles.configDesc}>{config.description}</ThemedText>
                          )}
                        </View>
                        {config.type === 'text' && (
                          <TextInput
                            style={[styles.configInput, { color: theme.text, borderColor: theme.border || '#ddd' }]}
                            value={config.value}
                            onChangeText={(text) => {
                              const updatedModule = { ...selectedModule };
                              updatedModule.configs = [...(updatedModule.configs || [])];
                              updatedModule.configs[index] = { ...config, value: text };
                              setSelectedModule(updatedModule);
                            }}
                            placeholder="输入内容"
                            placeholderTextColor={theme.textMuted || '#999'}
                          />
                        )}
                        {config.type === 'number' && (
                          <TextInput
                            style={[styles.configInput, { color: theme.text, borderColor: theme.border || '#ddd' }]}
                            value={config.value}
                            onChangeText={(text) => {
                              const updatedModule = { ...selectedModule };
                              updatedModule.configs = [...(updatedModule.configs || [])];
                              updatedModule.configs[index] = { ...config, value: text.replace(/[^0-9]/g, '') };
                              setSelectedModule(updatedModule);
                            }}
                            placeholder="输入数字"
                            placeholderTextColor={theme.textMuted || '#999'}
                            keyboardType="numeric"
                          />
                        )}
                        {config.type === 'toggle' && (
                          <View style={styles.toggleContainer}>
                            <TouchableOpacity
                              style={[styles.toggleBtn, config.value === 'true' && styles.toggleActive, { backgroundColor: config.value === 'true' ? selectedModule.color : theme.background }]}
                              onPress={() => {
                                const updatedModule = { ...selectedModule };
                                updatedModule.configs = [...(updatedModule.configs || [])];
                                updatedModule.configs[index] = { ...config, value: config.value === 'true' ? 'false' : 'true' };
                                setSelectedModule(updatedModule);
                              }}
                            >
                              <ThemedText style={[styles.toggleText, config.value === 'true' && styles.toggleTextActive]}>
                                {config.value === 'true' ? '开启' : '关闭'}
                              </ThemedText>
                            </TouchableOpacity>
                          </View>
                        )}
                        {config.type === 'select' && config.options && (
                          <View style={styles.selectContainer}>
                            {config.options.map((option) => (
                              <TouchableOpacity
                                key={option}
                                style={[
                                  styles.selectOption,
                                  { borderColor: theme.border || '#ddd' },
                                  config.value === option && { backgroundColor: selectedModule.color + '30', borderColor: selectedModule.color },
                                ]}
                                onPress={() => {
                                  const updatedModule = { ...selectedModule };
                                  updatedModule.configs = [...(updatedModule.configs || [])];
                                  updatedModule.configs[index] = { ...config, value: option };
                                  setSelectedModule(updatedModule);
                                }}
                              >
                                <ThemedText style={[styles.selectOptionText, config.value === option && { color: selectedModule.color }]}>
                                  {option}
                                </ThemedText>
                              </TouchableOpacity>
                            ))}
                          </View>
                        )}
                      </View>
                    ))}
                    <TouchableOpacity
                      style={[styles.saveConfigBtn, { backgroundColor: selectedModule?.color ?? '#007AFF' }]}
                      onPress={() => handleSaveConfigs()}
                    >
                      <FontAwesome6 name="check" size={16} color="#fff" />
                      <ThemedText style={styles.saveConfigBtnText}>保存配置</ThemedText>
                    </TouchableOpacity>
                  </View>
                )}
              </ScrollView>
              </>
              )}
              
              {/* 底部操作 - 在 Modal Content 内部 */}
              <View style={styles.bottomActions}>
                <TouchableOpacity
                  style={[styles.actionBtn, styles.pinModuleBtn]}
                  onPress={async () => {
                    console.log('=== PIN BUTTON PRESSED ===');
                    try {
                      if (!selectedModule) return;
                      const allModules = await ModuleStorage.getModules();
                      const currentIndex = allModules.findIndex(m => m.id === selectedModule.id);
                      console.log('Current index:', currentIndex);
                      
                      if (currentIndex > 0) {
                        // 将当前模块移到最前面
                        const reordered = [
                          selectedModule,
                          ...allModules.filter(m => m.id !== selectedModule.id),
                        ];
                        console.log('Reordered modules count:', reordered.length);
                        for (let i = 0; i < reordered.length; i++) {
                          await ModuleStorage.updateModuleOrder(reordered[i].id, i);
                        }
                        await loadModules();
                        console.log('Pin completed');
                        Alert.alert('成功', '模块已置顶');
                      } else {
                        console.log('Already at top');
                        Alert.alert('提示', '该模块已在最顶部');
                      }
                    } catch (error) {
                      console.error('Pin module error:', error);
                      Alert.alert('错误', '置顶失败，请重试');
                    }
                  }}
                >
                  <FontAwesome6 name="arrow-up" size={18} color="#00b894" />
                  <ThemedText style={styles.pinModuleText}>置顶</ThemedText>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionBtn, styles.deleteModuleBtn]}
                  onPress={async () => {
                    console.log('=== DETAIL PAGE DELETE BUTTON PRESSED ===');
                    if (!selectedModule) {
                      console.log('selectedModule is null!');
                      return;
                    }
                    
                    console.log('Deleting from detail page:', selectedModule.id, selectedModule.name);
                    try {
                      await ModuleStorage.deleteModule(selectedModule.id);
                      console.log('Delete from storage successful');
                      setShowDetailModal(false);
                      setSelectedModule(null);
                      await loadModules();
                      console.log('Reload completed');
                      Alert.alert('成功', '模块已删除');
                    } catch (error) {
                      console.error('Detail page delete error:', error);
                      Alert.alert('错误', '删除失败，请重试');
                    }
                  }}
                >
                  <FontAwesome6 name="trash-can" size={18} color="#FF4444" />
                  <ThemedText style={styles.deleteModuleText}>删除</ThemedText>
                </TouchableOpacity>
              </View>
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
    gap: 4,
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
  moduleCardRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    marginBottom: 12,
  },
  moduleCard: {
    flex: 1,
    padding: 16,
    borderRadius: 16,
    marginRight: 8,
  },
  moduleCardWrapper: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
    position: 'relative',
  },
  moduleCardTouchable: {
    flex: 1,
  },
  moduleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  moduleIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  moduleIconText: {
    fontSize: 24,
  },
  moduleInfo: {
    flex: 1,
    marginLeft: 12,
  },
  moduleName: {
    fontSize: 17,
    fontWeight: '600',
  },
  moduleMeta: {
    fontSize: 13,
    opacity: 0.6,
    marginTop: 2,
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 4,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  editButtonText: {
    fontSize: 14,
    fontWeight: '500',
  },
  editButtonTextActive: {
    color: '#fff',
  },
  editToolbar: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 12,
    marginBottom: 8,
    gap: 16,
  },
  toolbarBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.05)',
  },
  toolbarBtnDisabled: {
    opacity: 0.5,
  },
  toolbarBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  selectCheck: {
    marginRight: 12,
    justifyContent: 'center',
  },
  progressBar: {
    height: 6,
    borderRadius: 3,
    marginBottom: 12,
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  moduleDesc: {
    fontSize: 14,
    opacity: 0.7,
    lineHeight: 20,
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
    minHeight: 100,
    lineHeight: 22,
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
    alignItems: 'center',
    gap: 6,
  },
  generatingText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  timeoutHint: {
    marginTop: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 8,
  },
  timeoutHintText: {
    color: '#fff',
    fontSize: 13,
  },
  generateBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  previewSection: {
    marginTop: 8,
  },
  previewTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 16,
  },
  nameSection: {
    marginBottom: 16,
  },
  nameLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
    opacity: 0.8,
  },
  nameInput: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    fontSize: 15,
  },
  iconSection: {
    marginBottom: 16,
  },
  iconGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  iconOption: {
    width: 44,
    height: 44,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  iconText: {
    fontSize: 22,
  },
  colorSection: {
    marginBottom: 16,
  },
  colorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  colorOption: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 3,
    borderColor: 'transparent',
  },
  colorSelected: {
    borderColor: '#333',
  },
  tasksPreview: {
    marginBottom: 16,
  },
  taskItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    marginBottom: 8,
  },
  taskInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  taskIcon: {
    fontSize: 16,
    marginRight: 10,
  },
  taskText: {
    flex: 1,
  },
  taskTitle: {
    fontSize: 14,
    fontWeight: '500',
  },
  taskMeta: {
    fontSize: 12,
    opacity: 0.6,
    marginTop: 2,
  },
  saveBtn: {
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  saveBtnText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '600',
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    marginBottom: 16,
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
  detailSubtitle: {
    fontSize: 14,
    opacity: 0.7,
    marginTop: 4,
  },
  detailCloseBtn: {
    padding: 8,
  },
  progressContainer: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  progressInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  progressLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  progressPercent: {
    fontSize: 14,
    fontWeight: '600',
    color: '#00b894',
  },
  progressBarLarge: {
    height: 8,
    backgroundColor: 'rgba(0,0,0,0.1)',
    borderRadius: 4,
  },
  progressFillLarge: {
    height: '100%',
    borderRadius: 4,
  },
  descSection: {
    marginBottom: 16,
  },
  descLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
    opacity: 0.8,
  },
  descText: {
    fontSize: 14,
    lineHeight: 22,
  },
  requestSection: {
    backgroundColor: 'rgba(0,0,0,0.03)',
    padding: 14,
    borderRadius: 12,
    marginBottom: 16,
  },
  requestLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  requestText: {
    fontSize: 14,
    opacity: 0.8,
    lineHeight: 22,
  },
  tasksSection: {
    marginBottom: 20,
  },
  tasksSectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  configsSection: {
    marginBottom: 20,
  },
  configsSectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  configItem: {
    padding: 14,
    borderRadius: 12,
    marginBottom: 10,
  },
  configHeader: {
    marginBottom: 10,
  },
  configLabel: {
    fontSize: 15,
    fontWeight: '500',
  },
  configDesc: {
    fontSize: 13,
    opacity: 0.7,
    marginTop: 4,
  },
  configInput: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    fontSize: 14,
  },
  toggleContainer: {
    marginTop: 4,
  },
  toggleBtn: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  toggleActive: {},
  toggleText: {
    fontSize: 14,
    fontWeight: '500',
  },
  toggleTextActive: {
    color: '#fff',
  },
  selectContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  selectOption: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1,
  },
  selectOptionText: {
    fontSize: 13,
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
  noTasks: {
    padding: 24,
    borderRadius: 12,
    alignItems: 'center',
  },
  noTasksText: {
    fontSize: 14,
    opacity: 0.6,
  },
  taskCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 14,
    borderRadius: 12,
    marginBottom: 10,
  },
  taskCompleted: {
    opacity: 0.7,
  },
  taskCheck: {
    marginRight: 12,
    marginTop: 2,
  },
  taskContent: {
    flex: 1,
  },
  taskCardTitle: {
    fontSize: 15,
    fontWeight: '500',
    marginBottom: 4,
  },
  taskTitleCompleted: {
    textDecorationLine: 'line-through',
    opacity: 0.6,
  },
  taskCardDesc: {
    fontSize: 13,
    opacity: 0.6,
    marginBottom: 8,
  },
  taskCardMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  difficultyBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  difficultyText: {
    fontSize: 12,
    fontWeight: '500',
  },
  timeText: {
    fontSize: 12,
    opacity: 0.6,
  },
  taskDelete: {
    padding: 8,
  },
  bottomActions: {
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
    marginHorizontal: 4,
  },
  pinModuleBtn: {
    backgroundColor: '#00b89415',
  },
  pinModuleText: {
    fontSize: 15,
    color: '#00b894',
    fontWeight: '600',
  },
  deleteModuleBtn: {
    backgroundColor: '#FF444415',
  },
  deleteModuleText: {
    fontSize: 15,
    color: '#FF4444',
  },
});

export default AIBuilderScreen;
