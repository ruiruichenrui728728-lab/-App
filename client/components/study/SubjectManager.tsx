import React, { useState, useEffect } from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ScrollView,
  Text,
  Alert,
} from 'react-native';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useTheme } from '@/hooks/useTheme';
import { Subject, DEFAULT_SUBJECTS } from '@/types/studyTask';
import { TaskStorage } from '@/utils/taskStorage';

// 预设颜色选项
const COLOR_OPTIONS = [
  '#74b9ff', // 蓝色
  '#a29bfe', // 紫色
  '#ffeaa7', // 黄色
  '#81ecec', // 青色
  '#fab1a0', // 桃色
  '#55efc4', // 绿色
  '#fd79a8', // 粉色
  '#fdcb6e', // 橙色
  '#6c5ce7', // 深紫
  '#b2bec3', // 灰色
  '#ff7675', // 红色
  '#00b894', // 深绿
];

interface SubjectManagerProps {
  visible: boolean;
  onClose: () => void;
  onSubjectsChange?: () => void;
}

export const SubjectManager: React.FC<SubjectManagerProps> = ({
  visible,
  onClose,
  onSubjectsChange,
}) => {
  const { theme } = useTheme();
  const [subjects, setSubjects] = useState<Subject[]>(DEFAULT_SUBJECTS);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [inputName, setInputName] = useState('');
  const [selectedColor, setSelectedColor] = useState(COLOR_OPTIONS[0]);

  useEffect(() => {
    if (visible) {
      loadSubjects();
    }
  }, [visible]);

  const loadSubjects = async () => {
    const list = await TaskStorage.getSubjects();
    setSubjects(list);
  };

  const handleAddSubject = async () => {
    if (!inputName.trim()) return;

    const newSubject: Subject = {
      id: Date.now().toString(),
      name: inputName.trim(),
      color: selectedColor,
    };

    await TaskStorage.addSubject(newSubject);
    await loadSubjects();
    setInputName('');
    setSelectedColor(COLOR_OPTIONS[0]);
    setShowAddModal(false);
    onSubjectsChange?.();
  };

  const handleEditSubject = async () => {
    if (!editingSubject || !inputName.trim()) return;

    await TaskStorage.updateSubject(editingSubject.id, {
      name: inputName.trim(),
      color: selectedColor,
    });
    await loadSubjects();
    setEditingSubject(null);
    setInputName('');
    setSelectedColor(COLOR_OPTIONS[0]);
    onSubjectsChange?.();
  };

  const handleDeleteSubject = async (subject: Subject) => {
    // 检查是否是默认科目
    if (parseInt(subject.id) <= 10) {
      Alert.alert('提示', '默认科目无法删除');
      return;
    }

    Alert.alert(
      '删除科目',
      `确定要删除科目"${subject.name}"吗？`,
      [
        { text: '取消', style: 'cancel' },
        {
          text: '删除',
          style: 'destructive',
          onPress: async () => {
            await TaskStorage.deleteSubject(subject.id);
            await loadSubjects();
            onSubjectsChange?.();
          },
        },
      ]
    );
  };

  const openEditModal = (subject: Subject) => {
    setEditingSubject(subject);
    setInputName(subject.name);
    setSelectedColor(subject.color);
  };

  const renderSubjectChip = (subject: Subject, isDefault: boolean) => {
    return (
      <View key={subject.id} style={styles.chipContainer}>
        <View
          style={[
            styles.chip,
            { backgroundColor: subject.color + '30', borderColor: subject.color },
          ]}
        >
          <View style={[styles.chipDot, { backgroundColor: subject.color }]} />
          <Text style={[styles.chipText, { color: theme.text }]}>{subject.name}</Text>
          {isDefault && (
            <Text style={[styles.defaultTag, { color: theme.secondaryText }]}>默认</Text>
          )}
        </View>
        <View style={styles.chipActions}>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => openEditModal(subject)}
          >
            <Text style={[styles.actionIcon, { color: theme.primary }]}>编辑</Text>
          </TouchableOpacity>
          {!isDefault && (
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => handleDeleteSubject(subject)}
            >
              <Text style={[styles.actionIcon, { color: '#ff7675' }]}>删除</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.container, { backgroundColor: theme.cardBackground }]}>
          <View style={styles.header}>
            <ThemedText style={styles.title}>科目管理</ThemedText>
            <TouchableOpacity onPress={onClose}>
              <ThemedText style={styles.closeBtn}>×</ThemedText>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <ThemedText style={styles.sectionTitle}>默认科目</ThemedText>
              </View>
              <View style={styles.chipList}>
                {subjects
                  .filter((s) => parseInt(s.id) <= 10)
                  .map((s) => renderSubjectChip(s, true))}
              </View>
            </View>

            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <ThemedText style={styles.sectionTitle}>自定义科目</ThemedText>
                <TouchableOpacity
                  style={[styles.addBtn, { backgroundColor: theme.primary }]}
                  onPress={() => setShowAddModal(true)}
                >
                  <Text style={styles.addBtnText}>+ 添加</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.chipList}>
                {subjects
                  .filter((s) => parseInt(s.id) > 10)
                  .map((s) => renderSubjectChip(s, false))}
                {subjects.filter((s) => parseInt(s.id) > 10).length === 0 && (
                  <Text style={[styles.emptyText, { color: theme.secondaryText }]}>
                    暂无自定义科目，点击上方"添加"创建
                  </Text>
                )}
              </View>
            </View>
          </ScrollView>

          {/* 添加/编辑科目 Modal */}
          <Modal
            visible={showAddModal || !!editingSubject}
            transparent
            animationType="fade"
            onRequestClose={() => {
              setShowAddModal(false);
              setEditingSubject(null);
              setInputName('');
            }}
          >
            <View style={styles.modalOverlay}>
              <View style={[styles.modalContent, { backgroundColor: theme.cardBackground }]}>
                <View style={styles.modalHeader}>
                  <ThemedText style={styles.modalTitle}>
                    {editingSubject ? '编辑科目' : '添加科目'}
                  </ThemedText>
                  <TouchableOpacity
                    onPress={() => {
                      setShowAddModal(false);
                      setEditingSubject(null);
                      setInputName('');
                    }}
                  >
                    <ThemedText style={styles.closeBtn}>×</ThemedText>
                  </TouchableOpacity>
                </View>

                <View style={styles.modalBody}>
                  <Text style={[styles.label, { color: theme.secondaryText }]}>科目名称</Text>
                  <TextInput
                    style={[
                      styles.input,
                      {
                        backgroundColor: theme.background,
                        color: theme.text,
                        borderColor: theme.border,
                      },
                    ]}
                    placeholder="输入科目名称"
                    placeholderTextColor={theme.secondaryText}
                    value={inputName}
                    onChangeText={setInputName}
                    maxLength={10}
                  />

                  <Text style={[styles.label, { color: theme.secondaryText, marginTop: 16 }]}>
                    选择颜色
                  </Text>
                  <View style={styles.colorGrid}>
                    {COLOR_OPTIONS.map((color) => (
                      <TouchableOpacity
                        key={color}
                        style={[
                          styles.colorOption,
                          { backgroundColor: color },
                          selectedColor === color && styles.colorSelected,
                        ]}
                        onPress={() => setSelectedColor(color)}
                      >
                        {selectedColor === color && (
                          <Text style={styles.colorCheck}>✓</Text>
                        )}
                      </TouchableOpacity>
                    ))}
                  </View>

                  <View style={styles.preview}>
                    <Text style={[styles.label, { color: theme.secondaryText }]}>预览</Text>
                    <View
                      style={[
                        styles.previewChip,
                        { backgroundColor: selectedColor + '30', borderColor: selectedColor },
                      ]}
                    >
                      <View style={[styles.chipDot, { backgroundColor: selectedColor }]} />
                      <Text style={[styles.chipText, { color: theme.text }]}>
                        {inputName || '科目名称'}
                      </Text>
                    </View>
                  </View>
                </View>

                <TouchableOpacity
                  style={[
                    styles.submitBtn,
                    {
                      backgroundColor: inputName.trim()
                        ? theme.primary
                        : theme.border,
                    },
                  ]}
                  onPress={editingSubject ? handleEditSubject : handleAddSubject}
                  disabled={!inputName.trim()}
                >
                  <Text style={styles.submitBtnText}>
                    {editingSubject ? '保存修改' : '添加科目'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  container: {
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
  title: {
    fontSize: 18,
    fontWeight: '600',
  },
  closeBtn: {
    fontSize: 28,
    opacity: 0.6,
  },
  content: {
    flex: 1,
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    opacity: 0.7,
  },
  addBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
  },
  addBtnText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  chipList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  chipContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  chipDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  chipText: {
    fontSize: 14,
    fontWeight: '500',
  },
  defaultTag: {
    fontSize: 10,
    marginLeft: 6,
    opacity: 0.7,
  },
  chipActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  actionIcon: {
    fontSize: 12,
    fontWeight: '500',
  },
  emptyText: {
    fontSize: 13,
    textAlign: 'center',
    paddingVertical: 20,
    width: '100%',
  },
  // Modal 样式
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 20,
    padding: 24,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  modalBody: {
    marginBottom: 20,
  },
  label: {
    fontSize: 13,
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
  },
  colorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 4,
  },
  colorOption: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  colorSelected: {
    borderWidth: 3,
    borderColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  colorCheck: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  preview: {
    marginTop: 20,
  },
  previewChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1.5,
    marginTop: 8,
  },
  submitBtn: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  submitBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
