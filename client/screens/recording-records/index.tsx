import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  Alert,
  RefreshControl,
} from 'react-native';
import { FontAwesome6 } from '@expo/vector-icons';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { Screen } from '@/components/Screen';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useTheme } from '@/hooks/useTheme';
import { createStyles } from './styles';
import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEYS = {
  TOKEN: 'auth_token',
};

type RecordingRecord = {
  id: number;
  text: string;
  keywords: string[];
  mindmap: string;
  translation: string;
  targetLanguage: string;
  sourceLanguage?: string;
  duration?: number;
  audioUrl?: string;
  fileKey?: string;
  createdAt: string;
  updatedAt: string;
};

export default function RecordingRecordsScreen() {
  const { theme, isDark } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const router = useSafeRouter();

  const [records, setRecords] = useState<RecordingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // 加载录音记录列表
  const loadRecords = async () => {
    try {
      setLoading(true);
      
      // 获取 token
      const token = await AsyncStorage.getItem(STORAGE_KEYS.TOKEN);
      
      const response = await fetch(
        `${process.env.EXPO_PUBLIC_BACKEND_BASE_URL}/api/v1/records`,
        {
          headers: token ? {
            'Authorization': `Bearer ${token}`
          } : {}
        }
      );

      if (response.ok) {
        const data = await response.json();
        setRecords(data.data || []);
      } else {
        Alert.alert('错误', '加载录音记录失败');
      }
    } catch (error) {
      console.error('加载录音记录失败:', error);
      Alert.alert('错误', '加载录音记录失败');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // 删除记录
  const handleDelete = async (id: number) => {
    Alert.alert('确认删除', '确定要删除这条录音记录吗？', [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: async () => {
          try {
            const token = await AsyncStorage.getItem(STORAGE_KEYS.TOKEN);
            const response = await fetch(
              `${process.env.EXPO_PUBLIC_BACKEND_BASE_URL}/api/v1/records/${id}`,
              {
                method: 'DELETE',
                headers: token ? {
                  'Authorization': `Bearer ${token}`
                } : {}
              }
            );

            if (response.ok) {
              // 从列表中移除
              setRecords((prev) => prev.filter((r) => r.id !== id));
            } else {
              Alert.alert('错误', '删除失败');
            }
          } catch (error) {
            console.error('删除记录失败:', error);
            Alert.alert('错误', '删除失败');
          }
        },
      },
    ]);
  };

  // 下拉刷新
  const handleRefresh = () => {
    setRefreshing(true);
    loadRecords();
  };

  useEffect(() => {
    loadRecords();
  }, []);

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return '刚刚';
    if (diffMins < 60) return `${diffMins}分钟前`;
    if (diffHours < 24) return `${diffHours}小时前`;
    if (diffDays < 7) return `${diffDays}天前`;

    return date.toLocaleDateString('zh-CN');
  };

  const getPreviewText = (text: string) => {
    return text.length > 100 ? text.substring(0, 100) + '...' : text;
  };

  // 检查记录是否已处理
  const isProcessed = (record: RecordingRecord) => {
    return record.text && record.text.trim().length > 0;
  };

  return (
    <Screen backgroundColor={theme.backgroundRoot} statusBarStyle={isDark ? 'light' : 'dark'}>
      <View style={styles.header}>
        <ThemedText variant="h3" color={theme.textPrimary}>
          录音记录
        </ThemedText>
        <ThemedText variant="caption" color={theme.textSecondary}>
          共 {records.length} 条记录
        </ThemedText>
      </View>

      <ScrollView
        style={styles.scrollContainer}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={theme.primary} />
        }
      >
        {loading ? (
          <View style={styles.emptyContainer}>
            <ThemedText variant="body" color={theme.textMuted}>
              加载中...
            </ThemedText>
          </View>
        ) : records.length === 0 ? (
          <View style={styles.emptyContainer}>
            <FontAwesome6 name="microphone-slash" size={64} color={theme.textMuted} />
            <ThemedText variant="body" color={theme.textMuted} style={styles.emptyText}>
              暂无录音记录
            </ThemedText>
            <ThemedText variant="caption" color={theme.textSecondary} style={styles.emptyHint}>
              点击&ldquo;会议/课程记录&rdquo;开始录音
            </ThemedText>
          </View>
        ) : (
          records.map((record) => (
            <TouchableOpacity
              key={record.id}
              style={styles.shadowDark}
              onPress={() => router.push('/recording-record', { id: record.id })}
              activeOpacity={0.7}
            >
              <View style={styles.shadowLight}>
                <View style={styles.recordHeader}>
                  <View style={styles.recordHeaderLeft}>
                    <FontAwesome6 name="clock" size={16} color={theme.textMuted} />
                    <ThemedText variant="caption" color={theme.textMuted}>
                      {formatDate(record.createdAt)}
                    </ThemedText>
                    {!isProcessed(record) && (
                      <View style={styles.unprocessedTag}>
                        <ThemedText variant="small" color="#FFFFFF">
                          未处理
                        </ThemedText>
                      </View>
                    )}
                  </View>
                  <TouchableOpacity
                    onPress={(e) => {
                      e.stopPropagation();
                      handleDelete(record.id);
                    }}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <FontAwesome6 name="trash-can" size={18} color="#FF4444" />
                  </TouchableOpacity>
                </View>

                <View style={styles.recordBody}>
                  {isProcessed(record) ? (
                    <ThemedText variant="body" color={theme.textPrimary} numberOfLines={3}>
                      {getPreviewText(record.text)}
                    </ThemedText>
                  ) : (
                    <ThemedText variant="body" color={theme.textMuted} numberOfLines={3}>
                      点击处理录音，转换为文本、关键词和翻译
                    </ThemedText>
                  )}
                </View>

                {isProcessed(record) && (
                  <View style={styles.recordFooter}>
                    <View style={styles.keywordsContainer}>
                      {record.keywords.slice(0, 3).map((keyword, index) => (
                        <View key={index} style={styles.keywordTag}>
                          <ThemedText variant="small" color={theme.primary}>
                            {keyword}
                          </ThemedText>
                        </View>
                      ))}
                      {record.keywords.length > 3 && (
                        <ThemedText variant="small" color={theme.textMuted}>
                          +{record.keywords.length - 3}
                        </ThemedText>
                      )}
                    </View>
                    <FontAwesome6 name="chevron-right" size={16} color={theme.textMuted} />
                  </View>
                )}
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}
