import React, { useState } from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ScrollView,
  Platform,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { ThemedText } from '@/components/ThemedText';
import { useTheme } from '@/hooks/useTheme';
import { DEFAULT_SUBJECTS, DIFFICULTY_CONFIG, StudyTask } from '@/types/studyTask';

interface TaskFormProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (task: {
    title: string;
    subject: string;
    difficulty: StudyTask['difficulty'];
    estimatedTime: number;
    isDaily: boolean;
    studyContent?: string;
  }) => void;
  initialData?: Partial<{
    title: string;
    subject: string;
    difficulty: StudyTask['difficulty'];
    estimatedTime: number;
    isDaily: boolean;
    studyContent?: string;
  }>;
}

export const TaskForm: React.FC<TaskFormProps> = ({
  visible,
  onClose,
  onSubmit,
  initialData,
}) => {
  const { theme } = useTheme();
  const [title, setTitle] = useState(initialData?.title || '');
  const [subject, setSubject] = useState(initialData?.subject || DEFAULT_SUBJECTS[0].name);
  const [difficulty, setDifficulty] = useState<StudyTask['difficulty']>(
    initialData?.difficulty || 'medium'
  );
  const [estimatedTime, setEstimatedTime] = useState(
    initialData?.estimatedTime?.toString() || '30'
  );
  const [isDaily, setIsDaily] = useState(initialData?.isDaily || false);
  const [studyContent, setStudyContent] = useState(initialData?.studyContent || '');

  const handleSubmit = () => {
    if (!title.trim()) return;
    
    onSubmit({
      title: title.trim(),
      subject,
      difficulty,
      estimatedTime: parseInt(estimatedTime, 10) || 30,
      isDaily,
      studyContent: studyContent.trim() || undefined,
    });

    // 重置表单
    setTitle('');
    setSubject(DEFAULT_SUBJECTS[0].name);
    setDifficulty('medium');
    setEstimatedTime('30');
    setIsDaily(false);
    setStudyContent('');
    onClose();
  };

  const timeOptions = [15, 30, 45, 60, 90, 120];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={[styles.modalContent, { backgroundColor: theme.cardBackground }]}>
          <View style={styles.header}>
            <ThemedText style={styles.headerTitle}>新建学习任务</ThemedText>
            <TouchableOpacity onPress={onClose}>
              <ThemedText style={styles.closeButton}>×</ThemedText>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.form} showsVerticalScrollIndicator={false}>
            {/* 任务标题 */}
            <View style={styles.inputGroup}>
              <ThemedText style={styles.label}>任务名称</ThemedText>
              <TextInput
                style={[
                  styles.textInput,
                  {
                    backgroundColor: theme.background,
                    color: theme.text,
                    borderColor: theme.border,
                  },
                ]}
                placeholder="例如：完成第三章练习题"
                placeholderTextColor={theme.secondaryText}
                value={title}
                onChangeText={setTitle}
              />
            </View>

            {/* 科目选择 */}
            <View style={styles.inputGroup}>
              <ThemedText style={styles.label}>科目</ThemedText>
              <View style={[styles.pickerContainer, { backgroundColor: theme.background, borderColor: theme.border }]}>
                <Picker
                  selectedValue={subject}
                  onValueChange={setSubject}
                  style={{ color: theme.text }}
                  dropdownIconColor={theme.text}
                >
                  {DEFAULT_SUBJECTS.map((s) => (
                    <Picker.Item key={s.id} label={s.name} value={s.name} />
                  ))}
                </Picker>
              </View>
            </View>

            {/* 难度选择 */}
            <View style={styles.inputGroup}>
              <ThemedText style={styles.label}>难度</ThemedText>
              <View style={styles.difficultyRow}>
                {(['easy', 'medium', 'hard'] as const).map((d) => (
                  <TouchableOpacity
                    key={d}
                    style={[
                      styles.difficultyButton,
                      {
                        backgroundColor:
                          difficulty === d
                            ? DIFFICULTY_CONFIG[d].color + '30'
                            : theme.background,
                        borderColor:
                          difficulty === d
                            ? DIFFICULTY_CONFIG[d].color
                            : theme.border,
                      },
                    ]}
                    onPress={() => setDifficulty(d)}
                  >
                    <ThemedText
                      style={[
                        styles.difficultyText,
                        { color: difficulty === d ? DIFFICULTY_CONFIG[d].color : theme.text },
                      ]}
                    >
                      {DIFFICULTY_CONFIG[d].label}
                    </ThemedText>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* 预计时间 */}
            <View style={styles.inputGroup}>
              <ThemedText style={styles.label}>预计时间（分钟）</ThemedText>
              <View style={styles.timeRow}>
                {timeOptions.map((time) => (
                  <TouchableOpacity
                    key={time}
                    style={[
                      styles.timeButton,
                      {
                        backgroundColor:
                          estimatedTime === time.toString()
                            ? theme.primary + '30'
                            : theme.background,
                        borderColor:
                          estimatedTime === time.toString()
                            ? theme.primary
                            : theme.border,
                      },
                    ]}
                    onPress={() => setEstimatedTime(time.toString())}
                  >
                    <ThemedText
                      style={[
                        styles.timeText,
                        {
                          color:
                            estimatedTime === time.toString()
                              ? theme.primary
                              : theme.text,
                        },
                      ]}
                    >
                      {time}
                    </ThemedText>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* 学习内容记录 */}
            <View style={styles.inputGroup}>
              <ThemedText style={styles.label}>学习内容记录（可选）</ThemedText>
              <TextInput
                style={[
                  styles.textInput,
                  styles.textArea,
                  {
                    backgroundColor: theme.background,
                    color: theme.text,
                    borderColor: theme.border,
                  },
                ]}
                placeholder="记录今天学到的知识点、笔记或疑问..."
                placeholderTextColor={theme.secondaryText}
                value={studyContent}
                onChangeText={setStudyContent}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
              />
            </View>

            {/* 每日任务开关 */}
            <TouchableOpacity
              style={styles.switchRow}
              onPress={() => setIsDaily(!isDaily)}
              activeOpacity={0.7}
            >
              <ThemedText style={styles.switchLabel}>设为每日任务</ThemedText>
              <View
                style={[
                  styles.switch,
                  {
                    backgroundColor: isDaily ? theme.primary : theme.border,
                  },
                ]}
              >
                <View
                  style={[
                    styles.switchThumb,
                    {
                      transform: [{ translateX: isDaily ? 20 : 0 }],
                    },
                  ]}
                />
              </View>
            </TouchableOpacity>
          </ScrollView>

          {/* 提交按钮 */}
          <TouchableOpacity
            style={[
              styles.submitButton,
              {
                backgroundColor: title.trim() ? theme.primary : theme.border,
              },
            ]}
            onPress={handleSubmit}
            disabled={!title.trim()}
          >
            <ThemedText style={styles.submitText}>创建任务</ThemedText>
          </TouchableOpacity>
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
    marginBottom: 20,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  closeButton: {
    fontSize: 28,
    opacity: 0.6,
  },
  form: {
    marginBottom: 16,
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 8,
    opacity: 0.8,
  },
  textInput: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
  },
  pickerContainer: {
    borderWidth: 1,
    borderRadius: 12,
    overflow: 'hidden',
  },
  difficultyRow: {
    flexDirection: 'row',
    gap: 12,
  },
  difficultyButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  difficultyText: {
    fontSize: 14,
    fontWeight: '500',
  },
  timeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  timeButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  timeText: {
    fontSize: 14,
    fontWeight: '500',
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  switchLabel: {
    fontSize: 16,
  },
  switch: {
    width: 50,
    height: 30,
    borderRadius: 15,
    padding: 2,
  },
  switchThumb: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#fff',
  },
  submitButton: {
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  submitText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
