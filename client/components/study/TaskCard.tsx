import React from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  Modal,
  TextInput,
  ScrollView,
} from 'react-native';
import { ThemedText } from '@/components/ThemedText';
import { useTheme } from '@/hooks/useTheme';
import { StudyTask, DIFFICULTY_CONFIG } from '@/types/studyTask';

interface TaskCardProps {
  task: StudyTask;
  onStatusChange: (status: StudyTask['status'], studyContent?: string) => void;
  onDelete: () => void;
}

export const TaskCard: React.FC<TaskCardProps> = ({
  task,
  onStatusChange,
  onDelete,
}) => {
  const { theme } = useTheme();
  const difficulty = DIFFICULTY_CONFIG[task.difficulty];
  const [showContentModal, setShowContentModal] = React.useState(false);
  const [editContent, setEditContent] = React.useState(task.studyContent || '');

  const getStatusIcon = (status: StudyTask['status']) => {
    switch (status) {
      case 'pending':
        return '○';
      case 'in_progress':
        return '◐';
      case 'completed':
        return '●';
    }
  };

  // pending 状态使用特殊的图标表示可点击完成
  const getPendingIcon = () => '✓';
  const getPendingColor = () => theme.primary;

  const getStatusColor = (status: StudyTask['status']) => {
    switch (status) {
      case 'pending':
        return '#b2bec3';
      case 'in_progress':
        return theme.primary;
      case 'completed':
        return '#00b894';
    }
  };

  const cycleStatus = () => {
    if (task.status === 'pending') {
      // pending 状态：直接完成
      onStatusChange('completed');
    } else if (task.status === 'in_progress') {
      // in_progress 状态：显示学习内容编辑弹窗
      setShowContentModal(true);
    } else {
      // completed 状态：取消完成，回到 pending
      onStatusChange('pending');
    }
  };

  // 获取点击状态按钮时的提示文本
  const getStatusHint = () => {
    if (task.status === 'pending') {
      return '点击完成';
    } else if (task.status === 'in_progress') {
      return '点击完成';
    } else {
      return '点击取消';
    }
  };

  const handleComplete = () => {
    onStatusChange('completed', editContent);
    setShowContentModal(false);
  };

  return (
    <>
      <View style={[styles.card, { backgroundColor: theme.cardBackground }]}>
        <TouchableOpacity
          style={[
            styles.statusButton,
            task.status === 'pending' && styles.pendingStatusButton,
            task.status === 'pending' && { borderColor: theme.primary },
          ]}
          onPress={cycleStatus}
          activeOpacity={0.7}
        >
          <ThemedText
            style={[
              styles.statusIcon,
              { color: getStatusColor(task.status) },
              task.status === 'pending' && { color: theme.primary },
            ]}
          >
            {task.status === 'pending' ? getPendingIcon() : getStatusIcon(task.status)}
          </ThemedText>
          {/* 悬停提示 */}
          {task.status === 'pending' && (
            <View style={[styles.tapHint, { backgroundColor: theme.primary }]}>
              <ThemedText style={styles.tapHintText}>完成</ThemedText>
            </View>
          )}
        </TouchableOpacity>

        <View style={styles.content}>
          <ThemedText
            style={[
              styles.title,
              task.status === 'completed' && styles.completedTitle,
            ]}
            numberOfLines={1}
          >
            {task.title}
          </ThemedText>

          <View style={styles.metaRow}>
            <View style={[styles.subjectBadge, { backgroundColor: theme.primary + '20' }]}>
              <ThemedText style={[styles.subjectText, { color: theme.primary }]}>
                {task.subject}
              </ThemedText>
            </View>

            <View style={[styles.difficultyBadge, { backgroundColor: difficulty.color + '30' }]}>
              <ThemedText style={[styles.difficultyText, { color: difficulty.color }]}>
                {difficulty.label}
              </ThemedText>
            </View>

            <ThemedText style={styles.timeText}>
              ⏱ {task.estimatedTime}分钟
            </ThemedText>
          </View>

          <View style={styles.bottomMeta}>
            {task.isDaily && (
              <View style={[styles.dailyBadge, { backgroundColor: '#fdcb6e30' }]}>
                <ThemedText style={[styles.dailyText, { color: '#fdcb6e' }]}>
                  每日任务
                </ThemedText>
              </View>
            )}
            {task.studyContent && (
              <TouchableOpacity
                style={[styles.notesBadge, { backgroundColor: '#6c5ce720' }]}
                onPress={() => setShowContentModal(true)}
              >
                <ThemedText style={[styles.notesText, { color: '#6c5ce7' }]}>
                  📝 已有笔记
                </ThemedText>
              </TouchableOpacity>
            )}
          </View>
        </View>

        <TouchableOpacity
          style={styles.deleteButton}
          onPress={onDelete}
          activeOpacity={0.7}
        >
          <ThemedText style={styles.deleteText}>×</ThemedText>
        </TouchableOpacity>

        {/* Done 邮戳标记 - 仅已完成任务显示 */}
        {task.status === 'completed' && (
          <View style={styles.doneStamp}>
            <ThemedText style={styles.doneStampText}>Done</ThemedText>
            <ThemedText style={styles.doneStampStar}>★</ThemedText>
          </View>
        )}
      </View>

      {/* 学习内容编辑弹窗 */}
      <Modal
        visible={showContentModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowContentModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: theme.cardBackground }]}>
            <View style={styles.modalHeader}>
              <ThemedText style={styles.modalTitle}>记录学习内容</ThemedText>
              <TouchableOpacity onPress={() => setShowContentModal(false)}>
                <ThemedText style={styles.closeButton}>×</ThemedText>
              </TouchableOpacity>
            </View>
            
            <ThemedText style={styles.taskNameLabel}>{task.title}</ThemedText>
            
            <ScrollView style={styles.contentScroll}>
              <TextInput
                style={[
                  styles.contentInput,
                  {
                    backgroundColor: theme.background,
                    color: theme.text,
                    borderColor: theme.border,
                  },
                ]}
                placeholder="记录今天学到的知识点、笔记或疑问..."
                placeholderTextColor={theme.secondaryText}
                value={editContent}
                onChangeText={setEditContent}
                multiline
                numberOfLines={6}
                textAlignVertical="top"
              />
              
              {task.status !== 'in_progress' && (
                <ThemedText style={styles.hintText}>
                  提示：完成任务后，系统会根据艾宾浩斯记忆曲线自动安排复习提醒
                </ThemedText>
              )}
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.cancelBtn]}
                onPress={() => setShowContentModal(false)}
              >
                <ThemedText style={styles.cancelBtnText}>取消</ThemedText>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, styles.saveBtn]}
                onPress={handleComplete}
              >
                <ThemedText style={styles.saveBtnText}>
                  {task.status === 'in_progress' ? '完成任务' : '保存笔记'}
                </ThemedText>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 16,
    paddingBottom: 20,
    marginHorizontal: 16,
    marginVertical: 6,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  statusButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 4,
  },
  pendingStatusButton: {
    borderWidth: 2,
    backgroundColor: 'transparent',
  },
  statusIcon: {
    fontSize: 22,
  },
  tapHint: {
    position: 'absolute',
    bottom: -28,
    left: '50%',
    marginLeft: -24,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  tapHintText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
  },
  content: {
    flex: 1,
    marginLeft: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 8,
  },
  completedTitle: {
    textDecorationLine: 'line-through',
    opacity: 0.6,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  subjectBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  subjectText: {
    fontSize: 12,
    fontWeight: '500',
  },
  difficultyBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  difficultyText: {
    fontSize: 12,
    fontWeight: '500',
  },
  timeText: {
    fontSize: 12,
    opacity: 0.7,
  },
  dailyBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginTop: 8,
  },
  dailyText: {
    fontSize: 11,
    fontWeight: '600',
  },
  bottomMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  notesBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  notesText: {
    fontSize: 11,
    fontWeight: '600',
  },
  deleteButton: {
    width: 28,
    height: 28,
    justifyContent: 'center',
    alignItems: 'center',
  },
  deleteText: {
    fontSize: 24,
    color: '#e17055',
    fontWeight: '300',
  },
  // Done 邮戳样式
  doneStamp: {
    position: 'absolute',
    right: 12,
    top: 12,
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(180, 180, 180, 0.15)',
    borderWidth: 2,
    borderColor: 'rgba(180, 180, 180, 0.4)',
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
    transform: [{ rotate: '-12deg' }],
  },
  doneStampText: {
    fontSize: 12,
    fontWeight: '700',
    color: 'rgba(150, 150, 150, 0.8)',
    letterSpacing: 1,
  },
  doneStampStar: {
    position: 'absolute',
    top: 4,
    fontSize: 8,
    color: 'rgba(180, 180, 180, 0.6)',
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  closeButton: {
    fontSize: 28,
    opacity: 0.6,
  },
  taskNameLabel: {
    fontSize: 14,
    opacity: 0.7,
    marginBottom: 12,
  },
  contentScroll: {
    marginBottom: 16,
  },
  contentInput: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    minHeight: 150,
    textAlignVertical: 'top',
  },
  hintText: {
    fontSize: 13,
    color: '#6c5ce7',
    marginTop: 12,
    lineHeight: 20,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
  },
  modalBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  cancelBtn: {
    backgroundColor: 'rgba(0,0,0,0.05)',
  },
  cancelBtnText: {
    fontSize: 15,
    fontWeight: '500',
  },
  saveBtn: {
    backgroundColor: '#6c5ce7',
  },
  saveBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#fff',
  },
});
