import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Switch, Alert, ActivityIndicator,
} from 'react-native';
import { FontAwesome6 } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { useSkin } from '@/contexts/SkinContext';
import { useFontSize } from '@/contexts/FontSizeContext';

const API_BASE_URL = process.env.EXPO_PUBLIC_BACKEND_BASE_URL || 'http://localhost:9091';

interface BackupRecord {
  id: number;
  file_name: string;
  file_size: number;
  backup_type: string;
  created_at: string;
}

export default function BackupScreen() {
  const router = useSafeRouter();
  const { palette } = useSkin();
  const { scale } = useFontSize();
  const s = useMemo(() => makeStyles(scale), [scale]);

  const [autoBackup, setAutoBackup] = useState(false);
  const [backupInterval, setBackupInterval] = useState('weekly');
  const [backupPath, setBackupPath] = useState('./backups');
  const [records, setRecords] = useState<BackupRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [configRes, recordsRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/v1/backup/config`),
        fetch(`${API_BASE_URL}/api/v1/backup/records`),
      ]);
      if (configRes.ok) {
        const c = await configRes.json();
        if (c.data) {
          setAutoBackup(c.data.auto_backup);
          setBackupInterval(c.data.backup_interval);
          setBackupPath(c.data.backup_path);
        }
      }
      if (recordsRes.ok) {
        const r = await recordsRes.json();
        setRecords(r.data || []);
      }
    } catch (e) {
      console.log('加载备份数据失败:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const saveConfig = async (auto: boolean, interval: string) => {
    try {
      await fetch(`${API_BASE_URL}/api/v1/backup/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ auto_backup: auto, backup_interval: interval, backup_path: backupPath }),
      });
    } catch (e) {
      console.log('保存配置失败:', e);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/backup/export`, { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        Toast.show({ type: 'success', text1: '备份成功', text2: `${data.file_name} (${formatSize(data.file_size)})` });
        loadData();
      } else {
        Toast.show({ type: 'error', text1: '备份失败' });
      }
    } catch (e) {
      Toast.show({ type: 'error', text1: '备份失败', text2: '请检查后端服务' });
    } finally {
      setExporting(false);
    }
  };

  const handleImport = () => {
    Alert.alert('导入恢复', '确定要从备份文件恢复数据吗？当前数据将被覆盖。', [
      { text: '取消', style: 'cancel' },
      {
        text: '确定导入',
        onPress: async () => {
          setImporting(true);
          try {
            // 先获取最新备份
            const exportRes = await fetch(`${API_BASE_URL}/api/v1/backup/export`, { method: 'POST' });
            if (exportRes.ok) {
              const exportData = await exportRes.json();
              const importRes = await fetch(`${API_BASE_URL}/api/v1/backup/import`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(exportData.data),
              });
              if (importRes.ok) {
                const result = await importRes.json();
                Toast.show({ type: 'success', text1: '恢复成功', text2: result.message });
              }
            }
          } catch (e) {
            Toast.show({ type: 'error', text1: '恢复失败' });
          } finally {
            setImporting(false);
          }
        },
      },
    ]);
  };

  const handleDelete = (id: number) => {
    Alert.alert('删除备份', '确定要删除这条备份记录吗？', [
      { text: '取消', style: 'cancel' },
      {
        text: '删除', style: 'destructive',
        onPress: async () => {
          try {
            await fetch(`${API_BASE_URL}/api/v1/backup/records/${id}`, { method: 'DELETE' });
            Toast.show({ type: 'success', text1: '已删除' });
            loadData();
          } catch (e) {
            Toast.show({ type: 'error', text1: '删除失败' });
          }
        },
      },
    ]);
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const formatDate = (s: string) => {
    if (!s) return '--';
    const d = new Date(s);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <SafeAreaView style={s.container}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color={palette.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
          <FontAwesome6 name="arrow-left" size={18} color="#333" />
        </TouchableOpacity>
        <Text style={s.headerTitle}>数据备份</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={s.scroll} showsVerticalScrollIndicator={false}>
        {/* ===== 本地备份 ===== */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>💾 本地备份</Text>
          <Text style={s.sectionSubtitle}>导出录音文件、转写文本和软件配置</Text>

          <TouchableOpacity style={[s.actionBtn, { backgroundColor: palette.primary }]} onPress={handleExport} disabled={exporting}>
            {exporting ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <FontAwesome6 name="download" size={16} color="#fff" />
            )}
            <Text style={s.actionBtnText}>{exporting ? '导出中...' : '导出备份数据'}</Text>
          </TouchableOpacity>

          <TouchableOpacity style={[s.actionBtn, s.importBtn]} onPress={handleImport} disabled={importing}>
            {importing ? (
              <ActivityIndicator size="small" color={palette.primary} />
            ) : (
              <FontAwesome6 name="upload" size={16} color={palette.primary} />
            )}
            <Text style={[s.actionBtnText, { color: palette.primary }]}>{importing ? '恢复中...' : '导入恢复数据'}</Text>
          </TouchableOpacity>
        </View>

        {/* ===== 自动备份 ===== */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>⏰ 自动备份</Text>

          <View style={s.switchItem}>
            <View style={s.switchLeft}>
              <FontAwesome6 name="clock-rotate-left" size={18} color="#F59E0B" />
              <View style={{ marginLeft: 12 }}>
                <Text style={s.switchLabel}>自动备份</Text>
                <Text style={s.switchHint}>定时自动备份数据</Text>
              </View>
            </View>
            <Switch
              value={autoBackup}
              onValueChange={(v) => { setAutoBackup(v); saveConfig(v, backupInterval); }}
              trackColor={{ false: '#DDD', true: palette.primary }}
              thumbColor="#fff"
            />
          </View>

          {autoBackup && (
            <View style={s.intervalRow}>
              <Text style={s.intervalLabel}>备份周期</Text>
              <View style={s.intervalBtns}>
                {[
                  { value: 'daily', label: '每日' },
                  { value: 'weekly', label: '每周' },
                ].map(item => (
                  <TouchableOpacity
                    key={item.value}
                    style={[s.intervalBtn, backupInterval === item.value && { backgroundColor: palette.primary, borderColor: palette.primary }]}
                    onPress={() => { setBackupInterval(item.value); saveConfig(autoBackup, item.value); }}
                  >
                    <Text style={[s.intervalBtnText, backupInterval === item.value && { color: '#fff' }]}>{item.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          <View style={s.pathRow}>
            <Text style={s.pathLabel}>存储路径</Text>
            <Text style={s.pathValue}>{backupPath}</Text>
          </View>
        </View>

        {/* ===== 备份记录 ===== */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>📋 备份记录</Text>

          {records.length === 0 ? (
            <View style={s.emptyBox}>
              <FontAwesome6 name="folder-open" size={36} color="#DDD" />
              <Text style={s.emptyText}>暂无备份记录</Text>
            </View>
          ) : (
            records.map(r => (
              <View key={r.id} style={s.recordItem}>
                <View style={s.recordLeft}>
                  <FontAwesome6 name="file-zipper" size={20} color="#F59E0B" />
                  <View style={{ marginLeft: 12, flex: 1 }}>
                    <Text style={s.recordName}>{r.file_name}</Text>
                    <Text style={s.recordMeta}>{formatDate(r.created_at)} · {formatSize(r.file_size)}</Text>
                  </View>
                </View>
                <TouchableOpacity onPress={() => handleDelete(r.id)} style={s.recordDelete}>
                  <FontAwesome6 name="trash-can" size={16} color="#EF4444" />
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

function makeStyles(scale: number) {
  const sz = (base: number) => Math.round(base * scale);
  return StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F5F7' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#fff',
    borderBottomWidth: 1, borderBottomColor: '#F0F0F0',
  },
  backBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: sz(18), fontWeight: 'bold', color: '#333' },
  scroll: { flex: 1 },
  section: {
    backgroundColor: '#fff', marginHorizontal: 16, marginTop: 16,
    borderRadius: 14, padding: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05, shadowRadius: 4, elevation: 2,
  },
  sectionTitle: { fontSize: sz(16), fontWeight: '700', color: '#1F2937', marginBottom: 4 },
  sectionSubtitle: { fontSize: sz(12), color: '#9CA3AF', marginBottom: 14 },

  actionBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingVertical: 14, borderRadius: 12, marginBottom: 10,
  },
  importBtn: { backgroundColor: '#FFF', borderWidth: 1, borderColor: '#E0E0E0' },
  actionBtnText: { fontSize: sz(15), color: '#fff', fontWeight: '600' },

  switchItem: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 14,
  },
  switchLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  switchLabel: { fontSize: sz(14), fontWeight: '500', color: '#333' },
  switchHint: { fontSize: sz(11), color: '#999', marginTop: 3 },

  intervalRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10 },
  intervalLabel: { fontSize: sz(14), color: '#666' },
  intervalBtns: { flexDirection: 'row', gap: 8 },
  intervalBtn: {
    paddingVertical: 8, paddingHorizontal: 18, borderRadius: 8,
    borderWidth: 1, borderColor: '#E0E0E0', backgroundColor: '#F8F8F8',
  },
  intervalBtnText: { fontSize: sz(13), color: '#666', fontWeight: '500' },

  pathRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, borderTopWidth: 1, borderTopColor: '#F3F4F6', marginTop: 4 },
  pathLabel: { fontSize: sz(14), color: '#666' },
  pathValue: { fontSize: sz(13), color: '#999', fontFamily: 'monospace' },

  emptyBox: { alignItems: 'center', paddingVertical: 30 },
  emptyText: { fontSize: sz(14), color: '#BBB', marginTop: 10 },

  recordItem: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#F3F4F6',
  },
  recordLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  recordName: { fontSize: sz(14), fontWeight: '500', color: '#333' },
  recordMeta: { fontSize: sz(12), color: '#999', marginTop: 3 },
  recordDelete: { padding: 8 },
});}
