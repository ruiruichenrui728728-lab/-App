import React, { useState } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  ScrollView,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { FontAwesome6 } from '@expo/vector-icons';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useTheme } from '@/hooks/useTheme';
import { DEFAULT_SUBJECTS } from '@/types/studyTask';

interface TaskItem {
  id: string;
  title: string;
  subject: string;
  difficulty: 'easy' | 'medium' | 'hard';
  estimatedTime: number;
  isDaily: boolean;
  isPinned?: boolean;
}

interface AIAgentProps {
  visible: boolean;
  onClose: () => void;
  onTasksGenerated: (tasks: TaskItem[]) => void;
}

// 使用环境变量或默认地址
const API_BASE_URL = process.env.EXPO_PUBLIC_BACKEND_BASE_URL || 'http://localhost:9091';

export const AIAgent: React.FC<AIAgentProps> = ({
  visible,
  onClose,
  onTasksGenerated,
}) => {
  const { theme } = useTheme();
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [generatedTasks, setGeneratedTasks] = useState<TaskItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  
  // 编辑模式相关状态
  const [isEditMode, setIsEditMode] = useState(false);
  const [selectedTasks, setSelectedTasks] = useState<Set<string>>(new Set());

  const handleGenerate = async () => {
    if (!inputText.trim()) return;

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/ai/generate-tasks`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ userInput: inputText }),
      });

      if (!response.ok) {
        setError('服务异常，请稍后重试');
        return;
      }

      const data = await response.json();

      if (data?.success && data?.tasks) {
        // 为每个任务生成唯一ID
        const tasksWithId = data.tasks.map((task: TaskItem, index: number) => ({
          ...task,
          id: `task_${Date.now()}_${index}`,
          isPinned: false,
        }));
        setGeneratedTasks(tasksWithId);
      } else {
        setError(data?.error || '生成失败，请重试');
      }
    } catch (err) {
      console.error('AI generation error:', err);
      setError('网络错误，请检查连接后重试');
    } finally {
      setIsLoading(false);
    }
  };

  // 切换编辑模式
  const toggleEditMode = () => {
    if (isEditMode) {
      // 退出编辑模式时清空选择
      setSelectedTasks(new Set());
    }
    setIsEditMode(!isEditMode);
  };

  // 切换任务选择
  const toggleTaskSelection = (taskId: string) => {
    const newSelected = new Set(selectedTasks);
    if (newSelected.has(taskId)) {
      newSelected.delete(taskId);
    } else {
      newSelected.add(taskId);
    }
    setSelectedTasks(newSelected);
  };

  // 全选/取消全选
  const toggleSelectAll = () => {
    if (selectedTasks.size === generatedTasks.length) {
      setSelectedTasks(new Set());
    } else {
      setSelectedTasks(new Set(generatedTasks.map(t => t.id)));
    }
  };

  // 删除选中的任务
  const deleteSelectedTasks = () => {
    if (selectedTasks.size === 0) return;
    
    const remainingTasks = generatedTasks.filter(t => !selectedTasks.has(t.id));
    setGeneratedTasks(remainingTasks);
    setSelectedTasks(new Set());
    setIsEditMode(false);
  };

  // 置顶选中的任务
  const pinSelectedTasks = () => {
    if (selectedTasks.size === 0) return;
    
    const updatedTasks = generatedTasks.map(t => {
      if (selectedTasks.has(t.id)) {
        return { ...t, isPinned: true };
      }
      return t;
    });
    
    // 将置顶的任务排到前面
    updatedTasks.sort((a, b) => {
      if (a.isPinned && !b.isPinned) return -1;
      if (!a.isPinned && b.isPinned) return 1;
      return 0;
    });
    
    setGeneratedTasks(updatedTasks);
    setSelectedTasks(new Set());
    setIsEditMode(false);
  };

  // 删除单个任务
  const deleteTask = (taskId: string) => {
    const remainingTasks = generatedTasks.filter(t => t.id !== taskId);
    setGeneratedTasks(remainingTasks);
  };

  // 置顶单个任务
  const pinTask = (taskId: string) => {
    const taskIndex = generatedTasks.findIndex(t => t.id === taskId);
    if (taskIndex === -1) return;
    
    const updatedTasks = [...generatedTasks];
    updatedTasks[taskIndex] = { ...updatedTasks[taskIndex], isPinned: true };
    
    // 将置顶的任务排到前面
    updatedTasks.sort((a, b) => {
      if (a.isPinned && !b.isPinned) return -1;
      if (!a.isPinned && b.isPinned) return 1;
      return 0;
    });
    
    setGeneratedTasks(updatedTasks);
  };

  // 移动任务顺序（上移）
  const moveTaskUp = (taskId: string) => {
    const taskIndex = generatedTasks.findIndex(t => t.id === taskId);
    if (taskIndex <= 0) return;
    
    const updatedTasks = [...generatedTasks];
    [updatedTasks[taskIndex - 1], updatedTasks[taskIndex]] = 
    [updatedTasks[taskIndex], updatedTasks[taskIndex - 1]];
    setGeneratedTasks(updatedTasks);
  };

  // 移动任务顺序（下移）
  const moveTaskDown = (taskId: string) => {
    const taskIndex = generatedTasks.findIndex(t => t.id === taskId);
    if (taskIndex === -1 || taskIndex >= generatedTasks.length - 1) return;
    
    const updatedTasks = [...generatedTasks];
    [updatedTasks[taskIndex], updatedTasks[taskIndex + 1]] = 
    [updatedTasks[taskIndex + 1], updatedTasks[taskIndex]];
    setGeneratedTasks(updatedTasks);
  };

  const handleAddTasks = () => {
    if (generatedTasks.length > 0) {
      onTasksGenerated(generatedTasks);
      handleClose();
    }
  };

  const handleClose = () => {
    setInputText('');
    setGeneratedTasks([]);
    setError(null);
    setIsEditMode(false);
    setSelectedTasks(new Set());
    onClose();
  };

  // 获取学科颜色
  const getSubjectColor = (subjectName: string): string => {
    const subject = DEFAULT_SUBJECTS.find(s => s.name === subjectName);
    return subject?.color || '#6c5ce7';
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleClose}
    >
      <View style={styles.modalOverlay}>
        <View style={[styles.modalContent, { backgroundColor: theme.cardBackground }]}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity onPress={handleClose} style={styles.backButton}>
              <FontAwesome6 name="arrow-left" size={22} color={theme.text} />
            </TouchableOpacity>
            <View style={styles.headerTitle}>
              <ThemedText style={styles.aiIcon}>🤖</ThemedText>
              <ThemedText style={styles.title}>AI 问答</ThemedText>
            </View>
            <View style={styles.headerRight} />
          </View>

          {/* Description */}
          <View style={[styles.description, { backgroundColor: theme.primary + '15' }]}>
            <ThemedText style={styles.descriptionText}>
              告诉我你的学习计划或目标，我会帮你拆解成具体的待办事项
            </ThemedText>
          </View>

          <ScrollView 
            style={styles.scrollContent} 
            showsVerticalScrollIndicator={false}
          >
            {/* Input Section */}
            <View style={styles.inputSection}>
              <ThemedText style={styles.sectionLabel}>📝 输入你的计划</ThemedText>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: theme.background,
                    color: theme.text,
                    borderColor: theme.border || '#ddd',
                  },
                ]}
                placeholder="例如：我想这周学习高等数学，主要复习微分和积分"
                placeholderTextColor={theme.secondaryText || '#999'}
                value={inputText}
                onChangeText={setInputText}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
              />
            </View>

            {/* Generate Button */}
            <TouchableOpacity
              style={[
                styles.generateButton,
                { backgroundColor: inputText.trim() ? theme.primary : '#ccc' },
              ]}
              onPress={handleGenerate}
              disabled={!inputText.trim() || isLoading}
            >
              {isLoading ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <ThemedText style={styles.generateButtonText}>
                  🤖 生成待办事项
                </ThemedText>
              )}
            </TouchableOpacity>

            {/* Error Message */}
            {error && (
              <View style={[styles.errorContainer, { backgroundColor: '#ff6b6b20' }]}>
                <ThemedText style={[styles.errorText, { color: '#ff6b6b' }]}>
                  {error}
                </ThemedText>
              </View>
            )}

            {/* Generated Tasks Preview */}
            {generatedTasks.length > 0 && (
              <View style={styles.previewSection}>
                <View style={styles.sectionHeader}>
                  <ThemedText style={styles.sectionLabel}>
                    ✨ 生成的待办事项 ({generatedTasks.length})
                  </ThemedText>
                  
                  {/* 编辑模式按钮 */}
                  <TouchableOpacity
                    style={[
                      styles.editModeButton,
                      { backgroundColor: isEditMode ? theme.primary : theme.background }
                    ]}
                    onPress={toggleEditMode}
                  >
                    <FontAwesome6 
                      name={isEditMode ? "check" : "edit"} 
                      size={14} 
                      color={isEditMode ? "#fff" : theme.text} 
                    />
                    <ThemedText 
                      style={[
                        styles.editModeText,
                        { color: isEditMode ? "#fff" : theme.text }
                      ]}
                    >
                      {isEditMode ? '完成' : '编辑'}
                    </ThemedText>
                  </TouchableOpacity>
                </View>

                {/* 编辑模式工具栏 */}
                {isEditMode && selectedTasks.size > 0 && (
                  <View style={[styles.editToolbar, { backgroundColor: theme.background }]}>
                    <TouchableOpacity
                      style={styles.toolbarButton}
                      onPress={toggleSelectAll}
                    >
                      <FontAwesome6 name="check-double" size={16} color={theme.primary} />
                      <ThemedText style={[styles.toolbarText, { color: theme.primary }]}>
                        全选
                      </ThemedText>
                    </TouchableOpacity>
                    
                    <TouchableOpacity
                      style={styles.toolbarButton}
                      onPress={pinSelectedTasks}
                    >
                      <FontAwesome6 name="thumbtack" size={16} color="#f39c12" />
                      <ThemedText style={[styles.toolbarText, { color: '#f39c12' }]}>
                        置顶 ({selectedTasks.size})
                      </ThemedText>
                    </TouchableOpacity>
                    
                    <TouchableOpacity
                      style={styles.toolbarButton}
                      onPress={deleteSelectedTasks}
                    >
                      <FontAwesome6 name="trash-can" size={16} color="#e74c3c" />
                      <ThemedText style={[styles.toolbarText, { color: '#e74c3c' }]}>
                        删除 ({selectedTasks.size})
                      </ThemedText>
                    </TouchableOpacity>
                  </View>
                )}

                {generatedTasks.map((task, index) => (
                  <View
                    key={task.id}
                    style={[
                      styles.taskPreview, 
                      { 
                        backgroundColor: theme.background,
                        borderColor: selectedTasks.has(task.id) ? theme.primary : 'transparent',
                        borderWidth: selectedTasks.has(task.id) ? 2 : 0,
                      }
                    ]}
                  >
                    {/* 编辑模式：多选框 */}
                    {isEditMode && (
                      <TouchableOpacity
                        style={styles.checkbox}
                        onPress={() => toggleTaskSelection(task.id)}
                      >
                        <FontAwesome6 
                          name={selectedTasks.has(task.id) ? "check-square" : "square"} 
                          size={22} 
                          color={selectedTasks.has(task.id) ? theme.primary : theme.textMuted} 
                        />
                      </TouchableOpacity>
                    )}

                    {/* 置顶标识 */}
                    {task.isPinned && (
                      <View style={styles.pinnedBadge}>
                        <FontAwesome6 name="thumbtack" size={10} color="#f39c12" />
                      </View>
                    )}

                    <View style={styles.taskHeader}>
                      <View
                        style={[
                          styles.subjectBadge,
                          { backgroundColor: getSubjectColor(task.subject) + '30' },
                        ]}
                      >
                        <ThemedText
                          style={[
                            styles.subjectText,
                            { color: getSubjectColor(task.subject) },
                          ]}
                        >
                          {task.subject}
                        </ThemedText>
                      </View>
                      <View style={[styles.difficultyBadge]}>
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
                          {task.difficulty === 'easy'
                            ? '简单'
                            : task.difficulty === 'medium'
                            ? '中等'
                            : '困难'}
                        </ThemedText>
                      </View>
                    </View>
                    
                    <ThemedText style={styles.taskTitle}>{task.title}</ThemedText>
                    <View style={styles.taskMeta}>
                      <ThemedText style={styles.timeText}>
                        ⏱ {task.estimatedTime}分钟
                      </ThemedText>
                      {task.isDaily && (
                        <View style={[styles.dailyBadge]}>
                          <ThemedText style={styles.dailyText}>每日习惯</ThemedText>
                        </View>
                      )}
                    </View>

                    {/* 非编辑模式：操作按钮 */}
                    {!isEditMode && (
                      <View style={styles.taskActions}>
                        <TouchableOpacity
                          style={styles.actionButton}
                          onPress={() => moveTaskUp(task.id)}
                          disabled={index === 0}
                        >
                          <FontAwesome6 
                            name="chevron-up" 
                            size={14} 
                            color={index === 0 ? theme.textMuted : theme.text} 
                          />
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.actionButton}
                          onPress={() => moveTaskDown(task.id)}
                          disabled={index === generatedTasks.length - 1}
                        >
                          <FontAwesome6 
                            name="chevron-down" 
                            size={14} 
                            color={index === generatedTasks.length - 1 ? theme.textMuted : theme.text} 
                          />
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.actionButton}
                          onPress={() => pinTask(task.id)}
                          disabled={task.isPinned}
                        >
                          <FontAwesome6 
                            name="thumbtack" 
                            size={14} 
                            color={task.isPinned ? '#f39c12' : theme.textMuted} 
                          />
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.actionButton}
                          onPress={() => deleteTask(task.id)}
                        >
                          <FontAwesome6 name="trash-can" size={14} color="#e74c3c" />
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                ))}

                {/* Add Tasks Button */}
                <TouchableOpacity
                  style={[styles.addButton, { backgroundColor: theme.primary }]}
                  onPress={handleAddTasks}
                >
                  <ThemedText style={styles.addButtonText}>
                    ✓ 全部添加到待办清单
                  </ThemedText>
                </TouchableOpacity>
              </View>
            )}

            {/* Suggestions */}
            {generatedTasks.length === 0 && !isLoading && (
              <View style={styles.suggestions}>
                <ThemedText style={styles.suggestionsTitle}>💡 示例提示</ThemedText>
                <TouchableOpacity
                  style={[styles.suggestionItem, { backgroundColor: theme.background }]}
                  onPress={() => setInputText('我想每天早起背单词，保持连续学习英语的习惯')}
                >
                  <ThemedText style={styles.suggestionText}>
                    每天早起背英语单词
                  </ThemedText>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.suggestionItem, { backgroundColor: theme.background }]}
                  onPress={() => setInputText('这周要复习数学第一章到第三章，准备期末考试')}
                >
                  <ThemedText style={styles.suggestionText}>
                    复习数学第一章到第三章
                  </ThemedText>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.suggestionItem, { backgroundColor: theme.background }]}
                  onPress={() => setInputText('暑假想学Python编程，从基础开始')}
                >
                  <ThemedText style={styles.suggestionText}>
                    暑假学Python编程
                  </ThemedText>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '85%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  backButton: {
    padding: 8,
    marginLeft: -8,
  },
  headerRight: {
    width: 38,
  },
  headerTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  aiIcon: {
    fontSize: 24,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
  },
  closeButton: {
    fontSize: 32,
    opacity: 0.6,
  },
  description: {
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
  },
  descriptionText: {
    fontSize: 14,
    lineHeight: 20,
    opacity: 0.9,
  },
  scrollContent: {
    flexGrow: 1,
  },
  inputSection: {
    marginBottom: 16,
  },
  sectionLabel: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 8,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  editModeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  editModeText: {
    fontSize: 13,
    fontWeight: '500',
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    minHeight: 100,
    lineHeight: 22,
  },
  generateButton: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 16,
  },
  generateButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  errorContainer: {
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  errorText: {
    fontSize: 14,
    textAlign: 'center',
  },
  previewSection: {
    marginTop: 8,
  },
  editToolbar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 10,
    borderRadius: 10,
    marginBottom: 12,
  },
  toolbarButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  toolbarText: {
    fontSize: 13,
    fontWeight: '500',
  },
  taskPreview: {
    padding: 14,
    borderRadius: 12,
    marginBottom: 10,
    position: 'relative',
  },
  pinnedBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#f39c1215',
    padding: 4,
    borderRadius: 4,
  },
  checkbox: {
    position: 'absolute',
    left: 8,
    top: '50%',
    marginTop: -11,
  },
  taskHeader: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  subjectBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  subjectText: {
    fontSize: 12,
    fontWeight: '600',
  },
  difficultyBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: 'rgba(0,0,0,0.05)',
  },
  difficultyText: {
    fontSize: 12,
    fontWeight: '500',
  },
  taskTitle: {
    fontSize: 15,
    fontWeight: '500',
    marginBottom: 6,
  },
  taskMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  timeText: {
    fontSize: 12,
    opacity: 0.7,
  },
  dailyBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: '#fdcb6e30',
  },
  dailyText: {
    fontSize: 11,
    color: '#fdcb6e',
    fontWeight: '600',
  },
  taskActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.05)',
  },
  actionButton: {
    padding: 4,
  },
  addButton: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  addButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  suggestions: {
    marginTop: 16,
  },
  suggestionsTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 12,
    opacity: 0.7,
  },
  suggestionItem: {
    padding: 12,
    borderRadius: 10,
    marginBottom: 8,
  },
  suggestionText: {
    fontSize: 14,
    opacity: 0.8,
  },
});
