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
  Pressable,
} from 'react-native';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useTheme } from '@/hooks/useTheme';
import {
  MicroHabit,
  MICRO_HABIT_COLORS,
  MICRO_HABIT_CATEGORIES,
} from '@/types/studyTask';
import { MicroHabitStorage } from '@/utils/microHabitStorage';

interface MicroHabitManagerProps {
  visible: boolean;
  onClose: () => void;
  onHabitsChange?: () => void;
  editingHabit?: MicroHabit | null;
  onEditHabit?: (habit: MicroHabit) => void;
}

export const MicroHabitManager: React.FC<MicroHabitManagerProps> = ({
  visible,
  onClose,
  onHabitsChange,
  editingHabit,
  onEditHabit,
}) => {
  const { theme } = useTheme();
  const [habits, setHabits] = useState<MicroHabit[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [inputName, setInputName] = useState('');
  const [selectedColor, setSelectedColor] = useState(MICRO_HABIT_COLORS[0]);
  const [selectedCategory, setSelectedCategory] = useState(MICRO_HABIT_CATEGORIES[0].id);

  useEffect(() => {
    if (visible) {
      loadHabits();
    }
  }, [visible]);

  useEffect(() => {
    if (editingHabit) {
      setInputName(editingHabit.name);
      setSelectedColor(editingHabit.color);
      setSelectedCategory(editingHabit.category);
      setShowAddModal(true);
    }
  }, [editingHabit]);

  const loadHabits = async () => {
    const list = await MicroHabitStorage.getHabits();
    setHabits(list);
  };

  const handleAddHabit = async () => {
    if (!inputName.trim()) return;

    if (editingHabit) {
      // 编辑
      await MicroHabitStorage.updateHabit(editingHabit.id, {
        name: inputName.trim(),
        color: selectedColor,
        category: selectedCategory,
      });
    } else {
      // 添加
      await MicroHabitStorage.addHabit({
        name: inputName.trim(),
        color: selectedColor,
        category: selectedCategory,
      });
    }

    await loadHabits();
    resetForm();
    setShowAddModal(false);
    onHabitsChange?.();
  };

  const handleEditHabit = (habit: MicroHabit) => {
    onEditHabit?.(habit);
  };

  const handleDeleteHabit = async (habit: MicroHabit) => {
    Alert.alert(
      '删除确认',
      `确定要删除习惯"${habit.name}"吗？`,
      [
        { text: '取消', style: 'cancel' },
        {
          text: '删除',
          style: 'destructive',
          onPress: async () => {
            await MicroHabitStorage.deleteHabit(habit.id);
            await loadHabits();
            onHabitsChange?.();
          },
        },
      ]
    );
  };

  const resetForm = () => {
    setInputName('');
    setSelectedColor(MICRO_HABIT_COLORS[0]);
    setSelectedCategory(MICRO_HABIT_CATEGORIES[0].id);
    onEditHabit?.(null);
  };

  const getCategoryInfo = (categoryId: string) => {
    return MICRO_HABIT_CATEGORIES.find((c) => c.id === categoryId) || MICRO_HABIT_CATEGORIES[0];
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <ThemedView style={styles.container}>
        {/* 头部 */}
        <View style={styles.header}>
          <ThemedText style={styles.title}>微习惯管理</ThemedText>
          <TouchableOpacity onPress={onClose}>
            <ThemedText style={styles.closeBtn}>✕</ThemedText>
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
          {habits.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyIcon}>🌱</Text>
              <ThemedText style={styles.emptyText}>还没有养成任何习惯</ThemedText>
              <ThemedText style={styles.emptySubtext}>点击下方按钮开始培养好习惯</ThemedText>
            </View>
          ) : (
            habits.map((habit) => {
              const category = getCategoryInfo(habit.category);
              return (
                <View
                  key={habit.id}
                  style={[styles.habitItem, { borderLeftColor: habit.color }]}
                >
                  <View style={styles.habitInfo}>
                    <View style={[styles.habitIcon, { backgroundColor: habit.color + '20' }]}>
                      <Text style={styles.habitIconText}>{category.icon}</Text>
                    </View>
                    <View style={styles.habitDetails}>
                      <ThemedText style={styles.habitName}>{habit.name}</ThemedText>
                      <ThemedText style={styles.habitMeta}>
                        {category.name} · 已打卡{habit.completedDates.length}天
                      </ThemedText>
                    </View>
                  </View>
                  <View style={styles.habitActions}>
                    <TouchableOpacity
                      style={styles.actionBtn}
                      onPress={() => handleEditHabit(habit)}
                    >
                      <Text style={styles.actionIcon}>✏️</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.actionBtn}
                      onPress={() => handleDeleteHabit(habit)}
                    >
                      <Text style={styles.actionIcon}>🗑️</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>

        {/* 添加按钮 */}
        <TouchableOpacity
          style={[styles.addButton, { backgroundColor: theme.primary }]}
          onPress={() => {
            resetForm();
            setShowAddModal(true);
          }}
        >
          <Text style={styles.addButtonText}>+ 添加新习惯</Text>
        </TouchableOpacity>

        {/* 添加/编辑弹窗 */}
        <Modal visible={showAddModal} transparent animationType="fade" onRequestClose={() => {
          setShowAddModal(false);
          resetForm();
        }}>
          <Pressable
            style={styles.modalOverlay}
            onPress={(e) => {
              // 阻止事件冒泡到外部
              if (e.target === e.currentTarget) {
                setShowAddModal(false);
                resetForm();
              }
            }}
          >
            <Pressable
              style={[styles.modalContent, { backgroundColor: theme.cardBackground }]}
              onClick={(e) => e.stopPropagation()}
            >
              <ThemedText style={styles.modalTitle}>
                {editingHabit ? '编辑习惯' : '添加新习惯'}
              </ThemedText>

              {/* 习惯名称 */}
              <View style={styles.inputGroup}>
                <ThemedText style={styles.inputLabel}>习惯名称</ThemedText>
                <TextInput
                  style={[styles.textInput, { backgroundColor: theme.background, color: theme.text }]}
                  placeholder="例如：每天喝水"
                  placeholderTextColor={theme.text + '60'}
                  value={inputName}
                  onChangeText={setInputName}
                  maxLength={20}
                />
              </View>

              {/* 颜色选择 */}
              <View style={styles.inputGroup}>
                <ThemedText style={styles.inputLabel}>选择颜色</ThemedText>
                <View style={styles.colorGrid}>
                  {MICRO_HABIT_COLORS.map((color) => (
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
              </View>

              {/* 分类选择 */}
              <View style={styles.inputGroup}>
                <ThemedText style={styles.inputLabel}>选择分类</ThemedText>
                <View style={styles.categoryGrid}>
                  {MICRO_HABIT_CATEGORIES.map((cat) => (
                    <TouchableOpacity
                      key={cat.id}
                      style={[
                        styles.categoryOption,
                        { backgroundColor: theme.background },
                        selectedCategory === cat.id && { backgroundColor: theme.primary + '20', borderColor: theme.primary },
                      ]}
                      onPress={() => setSelectedCategory(cat.id)}
                    >
                      <Text style={styles.categoryIcon}>{cat.icon}</Text>
                      <ThemedText
                        style={[
                          styles.categoryName,
                          selectedCategory === cat.id && { color: theme.primary },
                        ]}
                      >
                        {cat.name}
                      </ThemedText>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* 操作按钮 */}
              <View style={styles.modalButtons}>
                <TouchableOpacity
                  style={[styles.cancelButton, { backgroundColor: theme.background }]}
                  onPress={() => {
                    setShowAddModal(false);
                    resetForm();
                  }}
                >
                  <ThemedText style={styles.cancelButtonText}>取消</ThemedText>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.confirmButton, { backgroundColor: theme.primary }]}
                  onPress={handleAddHabit}
                >
                  <Text style={styles.confirmButtonText}>
                    {editingHabit ? '保存' : '添加'}
                  </Text>
                </TouchableOpacity>
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      </ThemedView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.1)',
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
  },
  closeBtn: {
    fontSize: 20,
    opacity: 0.6,
  },
  list: {
    flex: 1,
    paddingHorizontal: 16,
  },
  emptyState: {
    alignItems: 'center',
    paddingTop: 60,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  emptyText: {
    fontSize: 16,
    opacity: 0.8,
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    opacity: 0.5,
  },
  habitItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 12,
    marginVertical: 6,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.03)',
    borderLeftWidth: 4,
  },
  habitInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  habitIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  habitIconText: {
    fontSize: 18,
  },
  habitDetails: {
    flex: 1,
  },
  habitName: {
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 4,
  },
  habitMeta: {
    fontSize: 13,
    opacity: 0.6,
  },
  habitActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionBtn: {
    padding: 8,
  },
  actionIcon: {
    fontSize: 16,
  },
  addButton: {
    margin: 16,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  addButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 16,
    padding: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 20,
  },
  inputGroup: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 10,
    opacity: 0.8,
  },
  textInput: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 10,
    fontSize: 16,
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
    justifyContent: 'center',
    alignItems: 'center',
  },
  colorSelected: {
    borderWidth: 3,
    borderColor: '#fff',
  },
  colorCheck: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 14,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  categoryOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  categoryIcon: {
    fontSize: 16,
    marginRight: 6,
  },
  categoryName: {
    fontSize: 14,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 10,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
  },
  confirmButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  confirmButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
