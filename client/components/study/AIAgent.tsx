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
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useTheme } from '@/hooks/useTheme';
import { StudyTask, DEFAULT_SUBJECTS } from '@/types/studyTask';
import dayjs from 'dayjs';

interface TaskItem {
  title: string;
  subject: string;
  difficulty: 'easy' | 'medium' | 'hard';
  estimatedTime: number;
  isDaily: boolean;
}

interface AIAgentProps {
  visible: boolean;
  onClose: () => void;
  onTasksGenerated: (tasks: TaskItem[]) => void;
}

// 使用环境变量或默认地址
const API_BASE_URL = process.env.EXPO_PUBLIC_BACKEND_BASE_URL || 'http://localhost:5000';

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

      const data = await response.json();

      if (data.success && data.tasks) {
        setGeneratedTasks(data.tasks);
      } else {
        setError(data.error || '生成失败，请重试');
      }
    } catch (err) {
      console.error('AI generation error:', err);
      setError('网络错误，请检查连接后重试');
    } finally {
      setIsLoading(false);
    }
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
            <View style={styles.headerTitle}>
              <ThemedText style={styles.aiIcon}>🤖</ThemedText>
              <ThemedText style={styles.title}>AI 计划助手</ThemedText>
            </View>
            <TouchableOpacity onPress={handleClose}>
              <ThemedText style={styles.closeButton}>×</ThemedText>
            </TouchableOpacity>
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
                <ThemedText style={styles.sectionLabel}>✨ 生成的待办事项</ThemedText>
                {generatedTasks.map((task, index) => (
                  <View
                    key={index}
                    style={[styles.taskPreview, { backgroundColor: theme.background }]}
                  >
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
  taskPreview: {
    padding: 14,
    borderRadius: 12,
    marginBottom: 10,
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
