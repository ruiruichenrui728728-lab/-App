import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  TouchableOpacity,
  ScrollView,
  Alert,
  TextInput,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { FontAwesome6 } from '@expo/vector-icons';
import { useTheme } from '@/hooks/useTheme';
import { Screen } from '@/components/Screen';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { createStyles } from './styles';
import * as FileSystem from 'expo-file-system';
// 类型声明
declare module 'expo-file-system' {
  interface FileSystem {
    documentDirectory: string | null;
    EncodingType: {
      UTF8: string;
      Base64: string;
    };
  }
}
import * as Sharing from 'expo-sharing';
import { Document, Packer, Paragraph, TextRun, HeadingLevel } from 'docx';

type Question = {
  id: number;
  type: string;
  title: string;
  options: string[];
};

// 解析题目文本
function parseQuestions(text: string): Question[] {
  const questions: Question[] = [];
  const blocks = text.split(/\*\*题目\d+[：:]/);
  
  blocks.slice(1).forEach((block, index) => {
    const lines = block.trim().split('\n').filter(line => line.trim());
    if (lines.length === 0) return;
    
    const typeLine = lines[0];
    const typeMatch = typeLine.match(/([选择题|填空题|判断题|简答题]+)/);
    const type = typeMatch ? typeMatch[1] : '问答题';
    
    const contentLines: string[] = [];
    const options: string[] = [];
    
    for (const line of lines.slice(1)) {
      if (line.match(/^答案[：:]/) || line.match(/^答[：:]/)) {
        break;
      }
      if (line.match(/^[A-D][.、]/)) {
        options.push(line);
      } else if (line.trim()) {
        contentLines.push(line);
      }
    }
    
    if (contentLines.length > 0 || options.length > 0) {
      questions.push({
        id: index + 1,
        type,
        title: contentLines.join('\n'),
        options,
      });
    }
  });
  
  return questions;
}

export default function QuestionGeneratorScreen() {
  const { material, imageUri } = useLocalSearchParams<{ material?: string; imageUri?: string }>();
  const { theme, isDark } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const [isGenerating, setIsGenerating] = useState(false);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [questionAnswers, setQuestionAnswers] = useState<Record<number, string>>({});
  const [expandedQuestions, setExpandedQuestions] = useState<Set<number>>(new Set());
  const [knowledgePoint, setKnowledgePoint] = useState('');
  const [isDownloading, setIsDownloading] = useState(false);

  // 初始生成题目
  useEffect(() => {
    generateQuestions();
  }, []);

  const generateQuestions = async () => {
    setIsGenerating(true);
    try {
      const formData = new FormData();
      formData.append('material', material || '');
      formData.append('mode', 'generate');

      const response = await fetch(
        `${process.env.EXPO_PUBLIC_BACKEND_BASE_URL}/api/v1/photo/generate-questions`,
        {
          method: 'POST',
          body: formData,
        }
      );

      if (response.ok) {
        const data = await response.json();
        const parsedQuestions = parseQuestions(data.questions || '');
        setQuestions(parsedQuestions);
      } else {
        // 如果API不存在，直接在本地解析
        const parsedQuestions = parseQuestions(material || '');
        setQuestions(parsedQuestions);
      }
    } catch (error) {
      console.error('生成题目失败:', error);
      Alert.alert('提示', '生成题目时出错');
    } finally {
      setIsGenerating(false);
    }
  };

  const toggleQuestion = (id: number) => {
    const newExpanded = new Set(expandedQuestions);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
      if (!questionAnswers[id]) {
        fetchAnswerForQuestion(id);
      }
    }
    setExpandedQuestions(newExpanded);
  };

  const fetchAnswerForQuestion = async (questionId: number) => {
    if (!material) return;
    
    try {
      const response = await fetch(
        `${process.env.EXPO_PUBLIC_BACKEND_BASE_URL}/api/v1/photo/generate-answer`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            question: questions.find(q => q.id === questionId)?.title || '',
            questionType: questions.find(q => q.id === questionId)?.type || '',
            material: material,
          }),
        }
      );
      
      if (response.ok) {
        const data = await response.json();
        setQuestionAnswers(prev => ({ ...prev, [questionId]: data.answer }));
      }
    } catch (error) {
      console.error('生成答案失败:', error);
    }
  };

  const handleDownloadExam = async () => {
    if (!questions.length) {
      Alert.alert('提示', '没有可下载的试卷');
      return;
    }

    setIsDownloading(true);
    try {
      const today = new Date();
      const dateStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
      const examTitle = knowledgePoint.trim() || '学习材料';
      const fileName = `${examTitle}_${dateStr}`;

      // 获取所有答案
      const answersMap: Record<number, string> = {};
      for (const q of questions) {
        if (questionAnswers[q.id]) {
          answersMap[q.id] = questionAnswers[q.id];
        } else {
          try {
            const response = await fetch(
              `${process.env.EXPO_PUBLIC_BACKEND_BASE_URL}/api/v1/photo/generate-answer`,
              {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  question: q.title,
                  questionType: q.type,
                  material: material,
                }),
              }
            );
            if (response.ok) {
              const data = await response.json();
              answersMap[q.id] = data.answer;
            }
          } catch (error) {
            answersMap[q.id] = '（暂无答案）';
          }
        }
      }

      // 创建Word文档
      const doc = new Document({
        sections: [{
          properties: {},
          children: [
            new Paragraph({
              text: fileName,
              heading: HeadingLevel.TITLE,
            }),
            new Paragraph({
              text: `生成日期：${dateStr}`,
              spacing: { after: 400 },
            }),
            // 题目部分
            new Paragraph({
              children: [new TextRun({ text: '第一部分：练习题目', bold: true, size: 28 })],
              spacing: { before: 200, after: 200 },
            }),
            ...questions.map((q, index) => [
              new Paragraph({
                children: [
                  new TextRun({ text: `${index + 1}. ${q.type}`, bold: true }),
                ],
                spacing: { before: 200, after: 50 },
              }),
              new Paragraph({
                text: q.title,
                spacing: { after: 50 },
              }),
              ...q.options.map(opt => 
                new Paragraph({ text: opt })
              ),
            ]).flat(),
            // 答案部分
            new Paragraph({
              children: [new TextRun({ text: '第二部分：参考答案', bold: true, size: 28 })],
              spacing: { before: 600, after: 200 },
            }),
            ...questions.map((q, index) => [
              new Paragraph({
                children: [
                  new TextRun({ text: `题目${index + 1}：`, bold: true }),
                ],
                spacing: { before: 200, after: 50 },
              }),
              new Paragraph({
                text: answersMap[q.id] || '（暂无答案）',
                spacing: { after: 200 },
              }),
            ]).flat(),
          ],
        }],
      });

      const blob = await Packer.toBase64String(doc);
      
      const fileUri = (FileSystem.documentDirectory || '') + `${fileName}.docx`;
      await FileSystem.writeAsStringAsync(fileUri, blob, {
        encoding: FileSystem.EncodingType.Base64 as any,
      });

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, {
          mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          dialogTitle: '分享试卷',
        });
      } else {
        Alert.alert('提示', '分享功能不可用');
      }
    } catch (error) {
      console.error('下载失败:', error);
      Alert.alert('错误', '下载失败，请重试');
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <Screen backgroundColor={theme.backgroundRoot} statusBarStyle={isDark ? 'light' : 'dark'}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <ThemedView level="root" style={styles.header}>
          <ThemedText variant="h3" color={theme.textPrimary}>
            生成练习题
          </ThemedText>
          <ThemedText variant="caption" color={theme.textSecondary}>
            基于识别内容生成练习题
          </ThemedText>
        </ThemedView>

        {/* 知识点输入 */}
        <View style={styles.knowledgeInput}>
          <ThemedText variant="caption" color={theme.textSecondary}>
            知识点名称（用于试卷命名）
          </ThemedText>
          <TextInput
            style={[styles.knowledgeTextInput, { borderColor: theme.border, color: theme.text, backgroundColor: '#FFFFFF' }]}
            value={knowledgePoint}
            onChangeText={setKnowledgePoint}
            placeholder="例如：三角函数、正弦定理..."
            placeholderTextColor={theme.textMuted}
          />
        </View>

        {/* 下载按钮 */}
        <TouchableOpacity
          style={[styles.downloadButton, { backgroundColor: theme.primary }]}
          onPress={handleDownloadExam}
          disabled={isDownloading || questions.length === 0}
        >
          <FontAwesome6
            name={isDownloading ? 'spinner' : 'download'}
            size={18}
            color="#FFFFFF"
          />
          <ThemedText variant="body" color="#FFFFFF" style={styles.downloadButtonText}>
            {isDownloading ? '生成中...' : '下载试卷（含答案）'}
          </ThemedText>
        </TouchableOpacity>

        {/* 题目列表 */}
        <ThemedView level="root" style={styles.sectionHeader}>
          <ThemedText variant="h4" color={theme.textPrimary}>
            {isGenerating ? '正在生成题目...' : `练习题目（共${questions.length}题）`}
          </ThemedText>
          {!isGenerating && questions.length > 0 && (
            <ThemedText variant="caption" color={theme.textSecondary}>
              点击题目查看答案
            </ThemedText>
          )}
        </ThemedView>

        {isGenerating ? (
          <View style={styles.shadowDark}>
            <View style={styles.shadowLight}>
              <View style={{ alignItems: 'center', paddingVertical: 40 }}>
                <FontAwesome6 name="spinner" size={32} color={theme.primary} />
                <ThemedText variant="body" color={theme.textSecondary} style={{ marginTop: 16 }}>
                  正在根据内容生成练习题...
                </ThemedText>
              </View>
            </View>
          </View>
        ) : questions.length === 0 ? (
          <View style={styles.shadowDark}>
            <View style={styles.shadowLight}>
              <View style={{ alignItems: 'center', paddingVertical: 40 }}>
                <FontAwesome6 name="exclamation-circle" size={32} color={theme.textMuted} />
                <ThemedText variant="body" color={theme.textSecondary} style={{ marginTop: 16 }}>
                  未能生成题目，请重试
                </ThemedText>
                <TouchableOpacity
                  style={[styles.retryButton, { backgroundColor: theme.primary }]}
                  onPress={generateQuestions}
                >
                  <ThemedText variant="body" color="#FFFFFF">重新生成</ThemedText>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        ) : (
          questions.map((question) => (
            <View key={question.id} style={styles.questionCard}>
              <TouchableOpacity
                style={styles.questionHeader}
                onPress={() => toggleQuestion(question.id)}
              >
                <View style={styles.questionTitleContainer}>
                  <View style={[styles.questionTypeBadge, { backgroundColor: theme.primary }]}>
                    <ThemedText variant="caption" color="#FFFFFF">
                      {question.type}
                    </ThemedText>
                  </View>
                  <ThemedText variant="body" color={theme.textPrimary} style={styles.questionTitle}>
                    {question.id}. {question.title.split('\n')[0]}
                  </ThemedText>
                </View>
                <FontAwesome6
                  name={expandedQuestions.has(question.id) ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color={theme.textMuted}
                />
              </TouchableOpacity>

              {question.options.length > 0 && (
                <View style={styles.optionsContainer}>
                  {question.options.map((opt, idx) => (
                    <ThemedText
                      key={idx}
                      variant="small"
                      color={theme.textSecondary}
                      style={styles.optionText}
                    >
                      {opt}
                    </ThemedText>
                  ))}
                </View>
              )}

              {expandedQuestions.has(question.id) && (
                <View style={[styles.answerContainer, { backgroundColor: theme.background }]}>
                  <View style={styles.answerHeader}>
                    <FontAwesome6 name="check-circle" size={16} color={theme.primary} />
                    <ThemedText variant="body" color={theme.primary} style={styles.answerLabel}>
                      答案与解析
                    </ThemedText>
                  </View>
                  <ThemedText variant="body" color={theme.textPrimary}>
                    {questionAnswers[question.id] || '（暂无答案）'}
                  </ThemedText>
                </View>
              )}
            </View>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}
