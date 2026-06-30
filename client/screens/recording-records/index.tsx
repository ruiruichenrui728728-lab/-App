import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  View, ScrollView, TouchableOpacity, Alert, RefreshControl,
  TextInput, Modal, Text,
} from 'react-native';
import { FontAwesome6 } from '@expo/vector-icons';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { useFocusEffect } from 'expo-router';
import { Screen } from '@/components/Screen';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useTheme } from '@/hooks/useTheme';
import { createStyles } from './styles';
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from '@/contexts/AuthContext';

const STORAGE_KEYS = { TOKEN: 'auth_token' };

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
  fileSize?: number;
  title?: string;
  createdAt: string;
  updatedAt: string;
};

export default function RecordingRecordsScreen() {
  const { theme, isDark } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const router = useSafeRouter();
  const { isAuthenticated } = useAuth();

  const isMountedRef = useRef(true);
  useEffect(() => { isMountedRef.current = true; return () => { isMountedRef.current = false; }; }, []);

  const [records, setRecords] = useState<RecordingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTime, setFilterTime] = useState('all'); // all / today / week / month
  const [showFilter, setShowFilter] = useState(false);
  const [playingId, setPlayingId] = useState<number | null>(null);
  const [renamingId, setRenamingId] = useState<number | null>(null);
  const [renameText, setRenameText] = useState('');

  const loadRecords = async () => {
    try {
      if (!isMountedRef.current || !isAuthenticated) { setLoading(false); setRefreshing(false); return; }
      setLoading(true);
      const token = await AsyncStorage.getItem(STORAGE_KEYS.TOKEN);
      if (!isMountedRef.current) return;
      const response = await fetch(
        `${process.env.EXPO_PUBLIC_BACKEND_BASE_URL}/api/v1/records`,
        { headers: token ? { 'Authorization': `Bearer ${token}` } : {} }
      );
      if (!isMountedRef.current) return;
      if (response.ok) {
        const data = await response.json();
        if (isMountedRef.current) setRecords(data?.data || []);
      }
    } catch (error) {
      console.error('加载录音记录失败:', error);
    } finally {
      if (isMountedRef.current) { setLoading(false); setRefreshing(false); }
    }
  };

  const handleDelete = async (id: number) => {
    if (!isAuthenticated) { Alert.alert('提示', '请先登录'); return; }
    setTimeout(() => {
      Alert.alert('确认删除', '确定要删除这条录音记录吗？', [
        { text: '取消', style: 'cancel' },
        {
          text: '删除', style: 'destructive',
          onPress: async () => {
            setDeletingId(id);
            try {
              const token = await AsyncStorage.getItem(STORAGE_KEYS.TOKEN);
              const response = await fetch(
                `${process.env.EXPO_PUBLIC_BACKEND_BASE_URL}/api/v1/records/${id}`,
                { method: 'DELETE', headers: token ? { 'Authorization': `Bearer ${token}` } : {} }
              );
              if (response.ok) setRecords(prev => prev.filter(r => r.id !== id));
              else Alert.alert('错误', '删除失败');
            } catch (error) { Alert.alert('错误', '删除失败'); }
            finally { setDeletingId(null); }
          },
        },
      ]);
    }, 100);
  };

  const handleRename = (id: number, currentTitle: string) => {
    setRenamingId(id);
    setRenameText(currentTitle || `录音记录 #${id}`);
  };

  const confirmRename = (id: number) => {
    setRecords(prev => prev.map(r => r.id === id ? { ...r, title: renameText } : r));
    setRenamingId(null);
  };

  const handleRefresh = () => { setRefreshing(true); loadRecords(); };

  useFocusEffect(useCallback(() => { loadRecords(); }, [isAuthenticated]));

  // 筛选逻辑
  const filteredRecords = useMemo(() => {
    let result = [...records];
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(r =>
        (r.title || '').toLowerCase().includes(q) ||
        (r.text || '').toLowerCase().includes(q)
      );
    }
    if (filterTime !== 'all') {
      const now = Date.now();
      const ranges: Record<string, number> = { today: 86400000, week: 604800000, month: 2592000000 };
      const cutoff = now - (ranges[filterTime] || 0);
      result = result.filter(r => new Date(r.createdAt).getTime() > cutoff);
    }
    return result;
  }, [records, searchQuery, filterTime]);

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

  const formatDuration = (seconds?: number) => {
    if (!seconds) return '--:--';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const formatSize = (bytes?: number) => {
    if (!bytes) return '--';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1048576).toFixed(1)} MB`;
  };

  const getPreviewText = (text: string) => text.length > 80 ? text.substring(0, 80) + '...' : text;

  const isProcessed = (record: RecordingRecord) => record.text && record.text.trim().length > 0;

  return (
    <Screen backgroundColor={theme.backgroundRoot} statusBarStyle={isDark ? 'light' : 'dark'}>
      {/* Header */}
      <View style={[styles.header, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}>
        <View>
          <ThemedText variant="h3" color={theme.textPrimary}>录音记录</ThemedText>
          <ThemedText variant="caption" color={theme.textSecondary}>
            共 {records.length} 条记录{searchQuery ? ` · 筛选 ${filteredRecords.length} 条` : ''}
          </ThemedText>
        </View>
        <TouchableOpacity onPress={() => setShowFilter(!showFilter)} style={{ padding: 8 }}>
          <FontAwesome6 name="filter" size={18} color={showFilter ? theme.primary : theme.textSecondary} />
        </TouchableOpacity>
      </View>

      {/* 筛选栏 */}
      {showFilter && (
        <View style={{ paddingHorizontal: 16, paddingBottom: 8, flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', borderRadius: 10, paddingHorizontal: 12, height: 38 }}>
            <FontAwesome6 name="magnifying-glass" size={14} color="#999" />
            <TextInput
              style={{ flex: 1, marginLeft: 8, fontSize: 14, color: '#333' }}
              placeholder="按标题/内容搜索..."
              placeholderTextColor="#BBB"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery ? (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <FontAwesome6 name="circle-xmark" size={14} color="#CCC" />
              </TouchableOpacity>
            ) : null}
          </View>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {[
              { key: 'all', label: '全部' },
              { key: 'today', label: '今天' },
              { key: 'week', label: '本周' },
              { key: 'month', label: '本月' },
            ].map(f => (
              <TouchableOpacity
                key={f.key}
                style={{
                  paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8,
                  backgroundColor: filterTime === f.key ? theme.primary : '#FFF',
                }}
                onPress={() => setFilterTime(f.key)}
              >
                <Text style={{ fontSize: 12, color: filterTime === f.key ? '#FFF' : '#666' }}>{f.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      <ScrollView
        style={styles.scrollContainer}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={theme.primary} />}
      >
        {loading ? (
          <View style={styles.emptyContainer}>
            <ThemedText variant="body" color={theme.textMuted}>加载中...</ThemedText>
          </View>
        ) : filteredRecords.length === 0 ? (
          <View style={styles.emptyContainer}>
            <FontAwesome6 name="microphone-slash" size={64} color={theme.textMuted} />
            <ThemedText variant="body" color={theme.textMuted} style={{ marginTop: 16 }}>
              {searchQuery ? '无匹配记录' : isAuthenticated ? '暂无录音记录' : '请先登录'}
            </ThemedText>
            {!isAuthenticated && (
              <TouchableOpacity style={{ marginTop: 16, backgroundColor: theme.primary, paddingHorizontal: 24, paddingVertical: 10, borderRadius: 20 }}
                onPress={() => router.push('/profile')}>
                <ThemedText variant="body" color="#FFF">去登录</ThemedText>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          filteredRecords.map((record) => (
            <View key={record.id} style={styles.cardContainer}>
              {/* 操作按钮行 */}
              <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 6, marginBottom: 4 }}>
                {/* 播放/暂停 */}
                <TouchableOpacity style={{ padding: 6 }} onPress={() => setPlayingId(playingId === record.id ? null : record.id)}>
                  <FontAwesome6 name={playingId === record.id ? 'pause' : 'play'} size={16} color={theme.primary} />
                </TouchableOpacity>
                {/* 下载 */}
                <TouchableOpacity style={{ padding: 6 }}>
                  <FontAwesome6 name="download" size={16} color="#10B981" />
                </TouchableOpacity>
                {/* 重命名 */}
                <TouchableOpacity style={{ padding: 6 }} onPress={() => handleRename(record.id, record.title || '')}>
                  <FontAwesome6 name="pen" size={16} color="#F59E0B" />
                </TouchableOpacity>
                {/* 删除 */}
                <TouchableOpacity style={{ padding: 6 }} onPress={() => handleDelete(record.id)} disabled={deletingId === record.id}>
                  <FontAwesome6 name={deletingId === record.id ? 'spinner' : 'trash-can'} size={16} color="#EF4444" />
                </TouchableOpacity>
              </View>

              {/* 重命名输入框 */}
              {renamingId === record.id && (
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 8 }}>
                  <TextInput
                    style={{ flex: 1, backgroundColor: '#F0F0F3', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, fontSize: 14 }}
                    value={renameText}
                    onChangeText={setRenameText}
                    autoFocus
                  />
                  <TouchableOpacity onPress={() => confirmRename(record.id)} style={{ padding: 6 }}>
                    <FontAwesome6 name="check" size={18} color="#10B981" />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setRenamingId(null)} style={{ padding: 6 }}>
                    <FontAwesome6 name="xmark" size={18} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              )}

              <TouchableOpacity
                style={styles.shadowDark}
                onPress={() => { if (deletingId === null) router.push('/recording-record', { id: record.id }); }}
                activeOpacity={0.7}
              >
                <View style={styles.shadowLight}>
                  {/* 标题 */}
                  <Text style={{ fontSize: 15, fontWeight: '700', color: '#1F2937', marginBottom: 6 }}>
                    {record.title || `录音记录 #${record.id}`}
                  </Text>

                  {/* 元信息 */}
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <FontAwesome6 name="clock" size={12} color="#9CA3AF" />
                      <Text style={{ fontSize: 12, color: '#9CA3AF' }}>{formatDate(record.createdAt)}</Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <FontAwesome6 name="hourglass-half" size={12} color="#9CA3AF" />
                      <Text style={{ fontSize: 12, color: '#9CA3AF' }}>{formatDuration(record.duration)}</Text>
                    </View>
                    {record.fileSize ? (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <FontAwesome6 name="weight-hanging" size={12} color="#9CA3AF" />
                        <Text style={{ fontSize: 12, color: '#9CA3AF' }}>{formatSize(record.fileSize)}</Text>
                      </View>
                    ) : null}
                    {!isProcessed(record) && (
                      <View style={{ backgroundColor: '#FF9500', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 }}>
                        <Text style={{ fontSize: 11, color: '#FFF' }}>未处理</Text>
                      </View>
                    )}
                    {record.fileKey && (
                      <View style={{ backgroundColor: 'rgba(91,143,249,0.15)', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 }}>
                        <FontAwesome6 name="volume-high" size={12} color="#5B8FF9" />
                      </View>
                    )}
                  </View>

                  {/* 转写预览 */}
                  <View style={{ backgroundColor: '#F8F9FA', borderRadius: 8, padding: 10, marginBottom: 8 }}>
                    {isProcessed(record) ? (
                      <Text style={{ fontSize: 13, color: '#374151', lineHeight: 18 }} numberOfLines={3}>
                        {getPreviewText(record.text)}
                      </Text>
                    ) : (
                      <Text style={{ fontSize: 13, color: '#9CA3AF' }}>点击处理录音，转换为文本和关键词</Text>
                    )}
                  </View>

                  {/* 关键词 */}
                  {isProcessed(record) && (() => {
                    const parsedKeywords: string[] = Array.isArray(record.keywords)
                      ? record.keywords
                      : (() => { try { return JSON.parse(record.keywords || '[]'); } catch { return []; } })();
                    return parsedKeywords.length > 0 ? (
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                        {parsedKeywords.slice(0, 4).map((kw, i) => (
                          <View key={i} style={{ backgroundColor: 'rgba(91,143,249,0.1)', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 3 }}>
                            <Text style={{ fontSize: 11, color: '#5B8FF9' }}>{kw}</Text>
                          </View>
                        ))}
                        {parsedKeywords.length > 4 && (
                          <Text style={{ fontSize: 11, color: '#9CA3AF', alignSelf: 'center' }}>+{parsedKeywords.length - 4}</Text>
                        )}
                      </View>
                    ) : null;
                  })()}
                </View>
              </TouchableOpacity>
            </View>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}
