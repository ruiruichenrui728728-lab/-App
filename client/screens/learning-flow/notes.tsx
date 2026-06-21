/**
 * 全链路学习流 - 笔记列表页面
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Alert,
  TextInput,
  Modal,
  ActivityIndicator,
  Image,
  ScrollView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { ThemedView } from '../../components/ThemedView';
import { ThemedText } from '../../components/ThemedText';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../contexts/AuthContext';
import { NotesApi, Note } from '../../utils/learningApi';

// 显眼的紫色主题色
const ACCENT_COLOR = '#6c5ce7';
const ACCENT_LIGHT = '#a29bfe';

export default function NotesScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const { isAuthenticated } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState<Note[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [images, setImages] = useState<string[]>([]); // 图片 URI 列表
  const [creating, setCreating] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeResult, setAnalyzeResult] = useState<{
    summary: string;
    cardsCount: number;
    keywords: string[];
  } | null>(null);

  // 获取笔记列表
  const fetchNotes = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }

    try {
      const data = await NotesApi.getList(0, 50);
      setNotes(data);
    } catch (error) {
      console.error('获取笔记失败:', error);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    fetchNotes();
  }, [fetchNotes]);

  // 刷新
  const onRefresh = async () => {
    setRefreshing(true);
    await fetchNotes();
    setRefreshing(false);
  };

  // 请求相机权限
  const requestCameraPermission = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('提示', '需要相机权限才能拍照');
      return false;
    }
    return true;
  };

  // 请求相册权限
  const requestMediaLibraryPermission = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('提示', '需要相册权限才能选择图片');
      return false;
    }
    return true;
  };

  // 拍照
  const handleTakePhoto = async () => {
    const hasPermission = await requestCameraPermission();
    if (!hasPermission) return;

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      setImages([...images, result.assets[0].uri]);
    }
  };

  // 从相册选择
  const handlePickImage = async () => {
    const hasPermission = await requestMediaLibraryPermission();
    if (!hasPermission) return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      setImages([...images, result.assets[0].uri]);
    }
  };

  // 删除图片
  const handleRemoveImage = (index: number) => {
    const newImages = images.filter((_, i) => i !== index);
    setImages(newImages);
  };

  // 显示图片选择选项
  const showImagePickerOptions = () => {
    Alert.alert(
      '添加图片',
      '选择图片来源',
      [
        { text: '拍照', onPress: handleTakePhoto },
        { text: '从相册选择', onPress: handlePickImage },
        { text: '取消', style: 'cancel' },
      ]
    );
  };

  // 创建笔记 + 自动 AI 分析
  const handleCreateNote = async () => {
    if (!isAuthenticated) {
      Alert.alert('提示', '请先登录后再创建笔记');
      return;
    }

    if (!newTitle.trim()) {
      Alert.alert('提示', '请填写标题');
      return;
    }

    if (!newContent.trim() && images.length === 0) {
      Alert.alert('提示', '请填写内容或添加图片');
      return;
    }

    setCreating(true);
    setIsAnalyzing(true);
    try {
      // 构建内容：文本 + 图片描述
      let fullContent = newContent.trim();
      if (images.length > 0) {
        const imageCount = images.length;
        fullContent += `\n\n[包含 ${imageCount} 张图片，请在后续查看]`;
      }

      // 一键创建笔记 + AI 分析
      const result = await NotesApi.createAndAnalyze({
        title: newTitle.trim(),
        content: fullContent,
      });
      
      setShowCreateModal(false);
      setNewTitle('');
      setNewContent('');
      setImages([]);
      
      // 展示分析结果
      setAnalyzeResult({
        summary: result.analysis.summary,
        cardsCount: result.analysis.cards_count,
        keywords: result.analysis.keywords,
      });
      
      await fetchNotes();
      
      Alert.alert(
        '✨ 笔记创建成功！',
        `AI 已自动分析完成，生成了 ${result.analysis.cards_count} 张知识卡片`,
        [
          { text: '查看卡片', onPress: () => router.push('/learning-flow/cards') },
          { text: '好的', style: 'cancel' },
        ]
      );
    } catch (error: any) {
      Alert.alert('创建失败', error.message || '请稍后重试');
      console.error('创建笔记错误:', error);
    } finally {
      setCreating(false);
      setIsAnalyzing(false);
    }
  };

  // 关闭弹窗时重置状态
  const handleCloseModal = () => {
    setShowCreateModal(false);
    setNewTitle('');
    setNewContent('');
    setImages([]);
  };

  // AI 分析笔记
  const handleAnalyze = async (note: Note) => {
    if (note.is_processed) {
      Alert.alert('提示', '该笔记已经分析过了');
      return;
    }

    try {
      await NotesApi.analyze(note.id);
      await fetchNotes();
      Alert.alert('成功', 'AI 分析完成！');
    } catch (error: any) {
      Alert.alert('分析失败', error.message || '请稍后重试');
    }
  };

  // 删除笔记
  const handleDelete = async (note: Note) => {
    Alert.alert('确认删除', `确定要删除笔记"${note.title}"吗？`, [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: async () => {
          try {
            await NotesApi.delete(note.id);
            await fetchNotes();
          } catch (error: any) {
            Alert.alert('删除失败', error.message || '请稍后重试');
          }
        },
      },
    ]);
  };

  // 渲染图片项
  const renderImageItem = (uri: string, index: number) => (
    <View key={index} style={styles.imageItem}>
      <Image source={{ uri }} style={styles.imagePreview} />
      <TouchableOpacity
        style={styles.removeImageBtn}
        onPress={() => handleRemoveImage(index)}
      >
        <Ionicons name="close-circle" size={24} color="#E74C3C" />
      </TouchableOpacity>
    </View>
  );

  // 渲染笔记项
  const renderItem = ({ item }: { item: Note }) => (
    <TouchableOpacity
      style={[styles.noteCard, { backgroundColor: theme.cardBackground }]}
      onPress={() => router.push(`/learning-flow/notes/${item.id}`)}
    >
      <View style={styles.noteHeader}>
        <ThemedText style={styles.noteTitle} numberOfLines={1}>{item.title}</ThemedText>
        <View style={[styles.statusBadge, { 
          backgroundColor: item.is_processed ? '#4ECDC420' : '#FFE66D20' 
        }]}>
          <Text style={{ 
            color: item.is_processed ? '#4ECDC4' : '#FFE66D',
            fontSize: 12,
          }}>
            {item.is_processed ? '已分析' : '待分析'}
          </Text>
        </View>
      </View>
      <ThemedText style={styles.noteContent} numberOfLines={2}>{item.content}</ThemedText>
      {item.keywords && item.keywords.length > 0 && (
        <View style={styles.keywords}>
          {item.keywords.slice(0, 3).map((kw, idx) => (
            <View key={idx} style={[styles.keywordBadge, { backgroundColor: ACCENT_LIGHT + '40' }]}>
              <Text style={[styles.keywordText, { color: ACCENT_COLOR }]}>{kw}</Text>
            </View>
          ))}
        </View>
      )}
      <View style={styles.noteFooter}>
        <Text style={styles.noteDate}>
          {new Date(item.created_at).toLocaleDateString()}
        </Text>
        <View style={styles.noteActions}>
          <TouchableOpacity onPress={() => handleAnalyze(item)} style={styles.actionBtn}>
            <Ionicons name="bulb" size={20} color="#FFE66D" />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => handleDelete(item)} style={styles.actionBtn}>
            <Ionicons name="trash-outline" size={20} color="#E74C3C" />
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <ThemedView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={ACCENT_COLOR} />
        </View>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      {/* 顶部导航栏 */}
      <View style={[styles.header, { backgroundColor: theme.cardBackground }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={theme.text} />
        </TouchableOpacity>
        <ThemedText style={styles.headerTitle}>记笔记</ThemedText>
        <View style={styles.headerRight} />
      </View>

      {/* 笔记列表 */}
      <FlatList
        data={notes}
        keyExtractor={(item) => item.id.toString()}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="document-text-outline" size={64} color={theme.border} />
            <ThemedText style={styles.emptyText}>暂无笔记</ThemedText>
            <ThemedText style={styles.emptySubText}>点击下方按钮创建第一篇笔记</ThemedText>
          </View>
        }
      />

      {/* 创建笔记按钮 - 使用显眼的紫色 */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => setShowCreateModal(true)}
      >
        <Ionicons name="add" size={28} color="#fff" />
      </TouchableOpacity>

      {/* 创建笔记弹窗 */}
      <Modal visible={showCreateModal} animationType="slide" transparent={false}>
        <View style={[styles.modalContainer, { backgroundColor: theme.background }]}>
          <View style={[styles.modalContent, { backgroundColor: theme.background }]}>
            <View style={styles.modalHeader}>
              <ThemedText style={[styles.modalTitle, { color: ACCENT_COLOR }]}>创建笔记</ThemedText>
              <TouchableOpacity onPress={handleCloseModal}>
                <Ionicons name="close" size={24} color={theme.text} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <TextInput
                style={[styles.input, { 
                  backgroundColor: theme.cardBackground, 
                  color: theme.text,
                  borderColor: theme.border,
                }]}
                placeholder="标题"
                placeholderTextColor={theme.border}
                value={newTitle}
                onChangeText={setNewTitle}
              />
              
              <TextInput
                style={[styles.textArea, { 
                  backgroundColor: theme.cardBackground, 
                  color: theme.text,
                  borderColor: theme.border,
                }]}
                placeholder="内容（可输入课堂笔记、老师讲的要点等）"
                placeholderTextColor={theme.border}
                value={newContent}
                onChangeText={setNewContent}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
              />

              {/* 图片上传区域 */}
              <View style={styles.imageSection}>
                <View style={styles.imageSectionHeader}>
                  <Text style={styles.imageSectionTitle}>添加图片</Text>
                  <Text style={styles.imageSectionHint}>支持 PPT 截图、课堂照片等</Text>
                </View>
                
                {/* 图片预览区域 */}
                {images.length > 0 && (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.imagesScrollView}>
                    {images.map((uri, index) => renderImageItem(uri, index))}
                  </ScrollView>
                )}
                
                {/* 添加图片按钮 */}
                <View style={styles.imageButtons}>
                  <TouchableOpacity
                    style={styles.imageButton}
                    onPress={handleTakePhoto}
                  >
                    <View style={[styles.imageButtonIcon, { backgroundColor: ACCENT_LIGHT + '40' }]}>
                      <Ionicons name="camera" size={24} color={ACCENT_COLOR} />
                    </View>
                    <Text style={styles.imageButtonText}>拍照</Text>
                  </TouchableOpacity>
                  
                  <TouchableOpacity
                    style={styles.imageButton}
                    onPress={handlePickImage}
                  >
                    <View style={[styles.imageButtonIcon, { backgroundColor: ACCENT_LIGHT + '40' }]}>
                      <Ionicons name="images" size={24} color={ACCENT_COLOR} />
                    </View>
                    <Text style={styles.imageButtonText}>相册</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <TouchableOpacity
                style={[styles.createButton, { backgroundColor: ACCENT_COLOR }]}
                onPress={handleCreateNote}
                disabled={creating}
              >
                {creating ? (
                  <View style={styles.createButtonContent}>
                    <ActivityIndicator color="#fff" size="small" />
                    <Text style={styles.createButtonText}>
                      {isAnalyzing ? 'AI 分析中...' : '创建中...'}
                    </Text>
                  </View>
                ) : (
                  <View style={styles.createButtonContent}>
                    <Ionicons name="create-outline" size={20} color="#fff" />
                    <Text style={styles.createButtonText}>创建笔记</Text>
                  </View>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.05)',
  },
  backButton: {
    padding: 8,
    marginLeft: -8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    flex: 1,
    textAlign: 'center',
  },
  headerRight: {
    width: 40,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    padding: 16,
    paddingBottom: 100,
  },
  noteCard: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
  },
  noteHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  noteTitle: {
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  noteContent: {
    fontSize: 14,
    opacity: 0.7,
    marginBottom: 8,
    lineHeight: 20,
  },
  keywords: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  keywordBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  keywordText: {
    fontSize: 12,
  },
  noteFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  noteDate: {
    fontSize: 12,
    opacity: 0.5,
  },
  noteActions: {
    flexDirection: 'row',
    gap: 12,
  },
  actionBtn: {
    padding: 4,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 100,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 16,
  },
  emptySubText: {
    fontSize: 14,
    opacity: 0.6,
    marginTop: 8,
  },
  // 显眼的紫色按钮
  fab: {
    position: 'absolute',
    bottom: 90,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: ACCENT_COLOR,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 6,
    shadowColor: ACCENT_COLOR,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
  },
  modalContainer: {
    flex: 1,
  },
  modalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '85%',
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
  input: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    marginBottom: 12,
  },
  textArea: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    marginBottom: 16,
    minHeight: 100,
  },
  // 图片上传区域
  imageSection: {
    marginBottom: 20,
  },
  imageSectionHeader: {
    marginBottom: 12,
  },
  imageSectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  imageSectionHint: {
    fontSize: 12,
    opacity: 0.6,
  },
  imagesScrollView: {
    marginBottom: 12,
  },
  imageItem: {
    marginRight: 12,
    position: 'relative',
  },
  imagePreview: {
    width: 100,
    height: 100,
    borderRadius: 12,
  },
  removeImageBtn: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: '#fff',
    borderRadius: 12,
  },
  imageButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  imageButton: {
    flex: 1,
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: ACCENT_LIGHT,
    borderStyle: 'dashed',
  },
  imageButtonIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  imageButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: ACCENT_COLOR,
  },
  // 创建按钮
  createButton: {
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 20,
  },
  createButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  createButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
});
