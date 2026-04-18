import React, { useState, useEffect } from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ScrollView,
  Platform,
  Text,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { ThemedText } from '@/components/ThemedText';
import { useTheme } from '@/hooks/useTheme';
import {
  DEFAULT_SUBJECTS,
  DIFFICULTY_CONFIG,
  StudyTask,
  ReviewMode,
  CUSTOM_REVIEW_OPTIONS,
  REVIEW_MODE_CONFIG,
  formatMinutesToLabel,
  TimeUnit,
  TIME_UNIT_CONFIG,
  convertToMinutes,
  Subject,
  PlanPeriod,
  PLAN_PERIOD_CONFIG,
  getDefaultDueDate,
} from '@/types/studyTask';
import { TaskStorage } from '@/utils/taskStorage';
import { SubjectManager } from './SubjectManager';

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
    reviewMode: ReviewMode;
    customReviewCycles?: number[];
    planPeriod: PlanPeriod;
    dueDate?: Date;
  }) => void;
  initialData?: Partial<{
    title: string;
    subject: string;
    difficulty: StudyTask['difficulty'];
    estimatedTime: number;
    isDaily: boolean;
    studyContent?: string;
    reviewMode: ReviewMode;
    customReviewCycles?: number[];
    planPeriod: PlanPeriod;
    dueDate?: Date;
  }>;
  onSubjectsChange?: () => void;
}

export const TaskForm: React.FC<TaskFormProps> = ({
  visible,
  onClose,
  onSubmit,
  initialData,
  onSubjectsChange,
}) => {
  const { theme } = useTheme();
  const [subjects, setSubjects] = useState<Subject[]>(DEFAULT_SUBJECTS);
  const [showSubjectManager, setShowSubjectManager] = useState(false);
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
  const [reviewMode, setReviewMode] = useState<ReviewMode>(
    initialData?.reviewMode || 'ebbinghaus'
  );
  const [customCycles, setCustomCycles] = useState<number[]>(
    initialData?.customReviewCycles || [30, 1440, 4320] // 默认：30分钟、1天、3天
  );
  const [planPeriod, setPlanPeriod] = useState<PlanPeriod>(
    initialData?.planPeriod || 'daily'
  );
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [customValue, setCustomValue] = useState(1);
  const [customUnit, setCustomUnit] = useState<TimeUnit>('days');

  // 加载科目列表
  useEffect(() => {
    loadSubjects();
  }, []);

  const loadSubjects = async () => {
    const list = await TaskStorage.getSubjects();
    setSubjects(list);
  };

  // 确保当前选中的科目存在
  useEffect(() => {
    if (!subjects.find((s) => s.name === subject)) {
      setSubject(subjects[0]?.name || DEFAULT_SUBJECTS[0].name);
    }
  }, [subjects]);

  // 切换自定义复习周期
  const toggleCustomCycle = (value: number) => {
    if (customCycles.includes(value)) {
      // 至少保留一个周期
      if (customCycles.length > 1) {
        setCustomCycles(customCycles.filter((c) => c !== value));
      }
    } else {
      setCustomCycles([...customCycles, value].sort((a, b) => a - b));
    }
  };

  // 添加自定义周期
  const handleAddCustomCycle = () => {
    const minutes = convertToMinutes(customValue, customUnit);
    if (!customCycles.includes(minutes)) {
      setCustomCycles([...customCycles, minutes].sort((a, b) => a - b));
    }
    setShowCustomModal(false);
    setCustomValue(1);
    setCustomUnit('days');
  };

  // 获取自定义周期的预览文本
  const getCustomCyclePreview = () => {
    const minutes = convertToMinutes(customValue, customUnit);
    return formatMinutesToLabel(minutes);
  };

  const handleSubmit = () => {
    if (!title.trim()) return;
    
    const dueDate = getDefaultDueDate(planPeriod);
    
    onSubmit({
      title: title.trim(),
      subject,
      difficulty,
      estimatedTime: parseInt(estimatedTime, 10) || 30,
      isDaily,
      studyContent: studyContent.trim() || undefined,
      reviewMode,
      customReviewCycles: reviewMode === 'custom' ? customCycles : undefined,
      planPeriod,
      dueDate,
    });

    // 重置表单
    setTitle('');
    setSubject(DEFAULT_SUBJECTS[0].name);
    setDifficulty('medium');
    setEstimatedTime('30');
    setIsDaily(false);
    setStudyContent('');
    setReviewMode('ebbinghaus');
    setCustomCycles([30, 1440, 4320]);
    setPlanPeriod('daily');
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
              <View style={styles.labelRow}>
                <ThemedText style={styles.label}>科目</ThemedText>
                <TouchableOpacity onPress={() => setShowSubjectManager(true)}>
                  <Text style={[styles.manageLink, { color: theme.primary }]}>管理科目</Text>
                </TouchableOpacity>
              </View>
              <View style={[styles.pickerContainer, { backgroundColor: theme.background, borderColor: theme.border }]}>
                <Picker
                  selectedValue={subject}
                  onValueChange={(val) => setSubject(val as string)}
                  style={{ color: theme.text }}
                  dropdownIconColor={theme.text}
                >
                  {subjects.map((s) => (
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

            {/* 计划周期选择 */}
            <View style={styles.inputGroup}>
              <ThemedText style={styles.label}>计划周期</ThemedText>
              <View style={styles.periodSelector}>
                {(Object.keys(PLAN_PERIOD_CONFIG) as PlanPeriod[]).map((period) => {
                  const config = PLAN_PERIOD_CONFIG[period];
                  const isSelected = planPeriod === period;
                  return (
                    <TouchableOpacity
                      key={period}
                      style={[
                        styles.periodButton,
                        {
                          backgroundColor: isSelected ? config.color + '20' : theme.background,
                          borderColor: isSelected ? config.color : theme.border,
                        },
                      ]}
                      onPress={() => setPlanPeriod(period)}
                    >
                      <Text style={styles.periodIcon}>{config.icon}</Text>
                      <ThemedText
                        style={[
                          styles.periodLabel,
                          { color: isSelected ? config.color : theme.text },
                        ]}
                      >
                        {config.label.replace('计划', '')}
                      </ThemedText>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* 复习模式选择 */}
            <View style={styles.inputGroup}>
              <ThemedText style={styles.label}>复习提醒模式</ThemedText>
              <View style={styles.reviewModeContainer}>
                {/* 艾宾浩斯记忆曲线 */}
                <TouchableOpacity
                  style={[
                    styles.reviewModeButton,
                    {
                      backgroundColor:
                        reviewMode === 'ebbinghaus'
                          ? REVIEW_MODE_CONFIG.ebbinghaus.color + '20'
                          : theme.background,
                      borderColor:
                        reviewMode === 'ebbinghaus'
                          ? REVIEW_MODE_CONFIG.ebbinghaus.color
                          : theme.border,
                    },
                  ]}
                  onPress={() => setReviewMode('ebbinghaus')}
                >
                  <Text style={styles.reviewModeIcon}>
                    {REVIEW_MODE_CONFIG.ebbinghaus.icon}
                  </Text>
                  <View style={styles.reviewModeTextContainer}>
                    <Text
                      style={[
                        styles.reviewModeLabel,
                        {
                          color:
                            reviewMode === 'ebbinghaus'
                              ? REVIEW_MODE_CONFIG.ebbinghaus.color
                              : theme.text,
                        },
                      ]}
                    >
                      {REVIEW_MODE_CONFIG.ebbinghaus.label}
                    </Text>
                    <Text style={[styles.reviewModeDesc, { color: theme.secondaryText }]}>
                      科学复习周期
                    </Text>
                  </View>
                </TouchableOpacity>

                {/* 自定义周期 */}
                <TouchableOpacity
                  style={[
                    styles.reviewModeButton,
                    {
                      backgroundColor:
                        reviewMode === 'custom'
                          ? REVIEW_MODE_CONFIG.custom.color + '20'
                          : theme.background,
                      borderColor:
                        reviewMode === 'custom'
                          ? REVIEW_MODE_CONFIG.custom.color
                          : theme.border,
                    },
                  ]}
                  onPress={() => setReviewMode('custom')}
                >
                  <Text style={styles.reviewModeIcon}>
                    {REVIEW_MODE_CONFIG.custom.icon}
                  </Text>
                  <View style={styles.reviewModeTextContainer}>
                    <Text
                      style={[
                        styles.reviewModeLabel,
                        {
                          color:
                            reviewMode === 'custom'
                              ? REVIEW_MODE_CONFIG.custom.color
                              : theme.text,
                        },
                      ]}
                    >
                      {REVIEW_MODE_CONFIG.custom.label}
                    </Text>
                    <Text style={[styles.reviewModeDesc, { color: theme.secondaryText }]}>
                      自由选择周期
                    </Text>
                  </View>
                </TouchableOpacity>
              </View>

              {/* 艾宾浩斯说明 */}
              {reviewMode === 'ebbinghaus' && (
                <View style={[styles.reviewInfoBox, { backgroundColor: REVIEW_MODE_CONFIG.ebbinghaus.color + '10' }]}>
                  <Text style={[styles.reviewInfoText, { color: REVIEW_MODE_CONFIG.ebbinghaus.color }]}>
                    20分钟 → 1小时 → 8小时 → 1天 → 2天 → 6天 → 31天
                  </Text>
                </View>
              )}

              {/* 自定义周期选择器 */}
              {reviewMode === 'custom' && (
                <View style={styles.customCycleContainer}>
                  <Text style={[styles.customCycleTitle, { color: theme.secondaryText }]}>
                    选择复习时间点（可多选）：
                  </Text>
                  <View style={styles.cycleGrid}>
                    {CUSTOM_REVIEW_OPTIONS.map((option) => {
                      const isSelected = customCycles.includes(option.value);
                      return (
                        <TouchableOpacity
                          key={option.value}
                          style={[
                            styles.cycleChip,
                            {
                              backgroundColor: isSelected
                                ? REVIEW_MODE_CONFIG.custom.color + '30'
                                : theme.background,
                              borderColor: isSelected
                                ? REVIEW_MODE_CONFIG.custom.color
                                : theme.border,
                            },
                          ]}
                          onPress={() => toggleCustomCycle(option.value)}
                        >
                          <Text
                            style={[
                              styles.cycleChipText,
                              {
                                color: isSelected
                                  ? REVIEW_MODE_CONFIG.custom.color
                                  : theme.text,
                              },
                            ]}
                          >
                            {option.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                    {/* 其它自定义选项 */}
                    <TouchableOpacity
                      style={[
                        styles.cycleChip,
                        styles.customCycleChip,
                        {
                          backgroundColor: theme.background,
                          borderColor: REVIEW_MODE_CONFIG.custom.color,
                          borderStyle: 'dashed',
                        },
                      ]}
                      onPress={() => setShowCustomModal(true)}
                    >
                      <Text
                        style={[
                          styles.cycleChipText,
                          { color: REVIEW_MODE_CONFIG.custom.color },
                        ]}
                      >
                        + 其它
                      </Text>
                    </TouchableOpacity>
                  </View>
                  {customCycles.length > 0 && (
                    <View style={[styles.selectedCyclesBox, { backgroundColor: theme.background }]}>
                      <Text style={[styles.selectedCyclesLabel, { color: theme.secondaryText }]}>
                        已选择：
                      </Text>
                      <Text style={[styles.selectedCyclesText, { color: REVIEW_MODE_CONFIG.custom.color }]}>
                        {customCycles.map((c) => formatMinutesToLabel(c)).join(' → ')}
                      </Text>
                    </View>
                  )}
                </View>
              )}
            </View>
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

          {/* 自定义周期输入 Modal */}
          <Modal
            visible={showCustomModal}
            transparent
            animationType="fade"
            onRequestClose={() => setShowCustomModal(false)}
          >
            <View style={styles.customModalOverlay}>
              <View style={[styles.customModalContent, { backgroundColor: theme.cardBackground }]}>
                <View style={styles.customModalHeader}>
                  <ThemedText style={styles.customModalTitle}>自定义复习周期</ThemedText>
                  <TouchableOpacity onPress={() => setShowCustomModal(false)}>
                    <ThemedText style={styles.closeButton}>×</ThemedText>
                  </TouchableOpacity>
                </View>

                <View style={styles.customModalBody}>
                  <Text style={[styles.customModalLabel, { color: theme.secondaryText }]}>
                    设置复习间隔时间
                  </Text>

                  <View style={styles.pickerRow}>
                    {/* 数字选择 */}
                    <View style={[styles.pickerBox, { backgroundColor: theme.background, borderColor: theme.border }]}>
                      <Picker
                        selectedValue={customValue}
                        onValueChange={(val) => setCustomValue(val as number)}
                        style={{ color: theme.text }}
                        dropdownIconColor={theme.text}
                      >
                        {Array.from({ length: 30 }, (_, i) => i + 1).map((num) => (
                          <Picker.Item key={num} label={num.toString()} value={num} />
                        ))}
                      </Picker>
                    </View>

                    {/* 单位选择 */}
                    <View style={[styles.pickerBox, { backgroundColor: theme.background, borderColor: theme.border }]}>
                      <Picker
                        selectedValue={customUnit}
                        onValueChange={(val) => setCustomUnit(val as TimeUnit)}
                        style={{ color: theme.text }}
                        dropdownIconColor={theme.text}
                      >
                        {(Object.keys(TIME_UNIT_CONFIG) as TimeUnit[]).map((unit) => (
                          <Picker.Item
                            key={unit}
                            label={TIME_UNIT_CONFIG[unit].label}
                            value={unit}
                          />
                        ))}
                      </Picker>
                    </View>
                  </View>

                  {/* 预览 */}
                  <View style={[styles.customPreviewBox, { backgroundColor: REVIEW_MODE_CONFIG.custom.color + '15' }]}>
                    <Text style={[styles.customPreviewText, { color: REVIEW_MODE_CONFIG.custom.color }]}>
                      预览：{getCustomCyclePreview()}
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  style={[
                    styles.customModalButton,
                    { backgroundColor: REVIEW_MODE_CONFIG.custom.color },
                  ]}
                  onPress={handleAddCustomCycle}
                >
                  <Text style={styles.customModalButtonText}>添加此周期</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>

          {/* 科目管理 Modal */}
          <SubjectManager
            visible={showSubjectManager}
            onClose={() => setShowSubjectManager(false)}
            onSubjectsChange={() => {
              loadSubjects();
              onSubjectsChange?.();
            }}
          />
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
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  manageLink: {
    fontSize: 13,
    fontWeight: '500',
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
  // 计划周期选择样式
  periodSelector: {
    flexDirection: 'row',
    gap: 10,
  },
  periodButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  periodIcon: {
    fontSize: 20,
    marginBottom: 4,
  },
  periodLabel: {
    fontSize: 12,
    fontWeight: '600',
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
  // 复习模式选择样式
  reviewModeContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  reviewModeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  reviewModeIcon: {
    fontSize: 24,
    marginRight: 8,
  },
  reviewModeTextContainer: {
    flex: 1,
  },
  reviewModeLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  reviewModeDesc: {
    fontSize: 11,
    marginTop: 2,
  },
  reviewInfoBox: {
    padding: 10,
    borderRadius: 8,
    marginTop: 4,
  },
  reviewInfoText: {
    fontSize: 12,
    textAlign: 'center',
  },
  // 自定义周期选择样式
  customCycleContainer: {
    marginTop: 8,
  },
  customCycleTitle: {
    fontSize: 13,
    marginBottom: 10,
  },
  cycleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  cycleChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
  },
  cycleChipText: {
    fontSize: 13,
    fontWeight: '500',
  },
  selectedCyclesBox: {
    marginTop: 12,
    padding: 10,
    borderRadius: 8,
  },
  selectedCyclesLabel: {
    fontSize: 12,
    marginBottom: 4,
  },
  selectedCyclesText: {
    fontSize: 13,
    fontWeight: '500',
  },
  // 自定义周期 chip 样式
  customCycleChip: {
    borderStyle: 'dashed',
  },
  // 自定义 Modal 样式
  customModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  customModalContent: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 20,
    padding: 24,
  },
  customModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  customModalTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  customModalBody: {
    marginBottom: 20,
  },
  customModalLabel: {
    fontSize: 14,
    marginBottom: 12,
  },
  pickerRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  pickerBox: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    overflow: 'hidden',
  },
  customPreviewBox: {
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  customPreviewText: {
    fontSize: 16,
    fontWeight: '600',
  },
  customModalButton: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  customModalButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
