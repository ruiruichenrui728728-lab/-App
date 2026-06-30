/**
 * 主题换肤页面 - 增强版
 * 预设主题 + 自定义配色 + 界面预览 + 字体设置
 */
import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Image, Alert, Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { FontAwesome6 } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import * as ImagePicker from 'expo-image-picker';
import Toast from 'react-native-toast-message';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { useSkin, PRESET_THEMES, DEFAULT_SKIN } from '@/contexts/SkinContext';
import { useFontSize, FONT_SIZE_MIN, FONT_SIZE_MAX, FONT_SIZE_DEFAULT } from '@/contexts/FontSizeContext';

// 扩展预设主题
const EXTENDED_PRESETS = [
  { id: 'white', name: '浅白', colors: ['#FFFFFF', '#F5F5F5'], type: 'preset' },
  { id: 'grey', name: '简约灰', colors: ['#E8E8E8', '#C8C8C8'], type: 'preset' },
  { id: 'dark', name: '深色模式', colors: ['#2D2D2D', '#1A1A1A'], type: 'preset' },
  { id: 'macaron', name: '马卡龙', colors: ['#FFDEE9', '#B5FFFC'], type: 'preset' },
  ...PRESET_THEMES.map(t => ({ ...t, type: 'preset' })),
];

const FONT_WEIGHTS = [
  { value: '400', label: '常规' },
  { value: '500', label: '中等' },
  { value: '600', label: '半粗' },
  { value: '700', label: '粗体' },
];

const FONT_SIZE_PRESETS = [
  { value: 14, label: '小' },
  { value: 16, label: '标准' },
  { value: 18, label: '大' },
  { value: 22, label: '特大' },
];

const COLOR_PRESETS = [
  '#FFECAE', '#B3E6DB', '#B1D9A0', '#79BD6E',
  '#E8C5C0', '#D4A0A0', '#F0D5B8', '#E0B888', '#FDE8B6', '#FDCB6E',
  '#C8DFC5', '#A8C8A0', '#C0D8D4', '#A0C0B8', '#C5D0E0', '#A0B0C8',
  '#D5C8E0', '#B8A8C8', '#E0D0C0', '#D0B898', '#E0E0E0', '#C0C0C0',
  '#F5E0E0', '#E8C0C0',
];

export default function ThemeSettingsScreen() {
  const router = useSafeRouter();
  const { skin, setPresetTheme, setCustomImage, setBlurRadius, setCustomColor, resetToDefault } = useSkin();
  const { fontSize, setFontSize, resetFontSize } = useFontSize();

  const [previewMode, setPreviewMode] = useState<'preset' | 'custom'>(skin.type);
  const [customImageUri, setCustomImageUri] = useState<string | null>(skin.customImageUri);
  const [blurRadius, setLocalBlurRadius] = useState(skin.blurRadius);
  const [color1, setColor1] = useState(skin.customColors[0]);
  const [color2, setColor2] = useState(skin.customColors[1]);
  const [fontWeight, setFontWeight] = useState('400');

  useEffect(() => {
    setPreviewMode(skin.type);
    setCustomImageUri(skin.customImageUri);
    setLocalBlurRadius(skin.blurRadius);
    setColor1(skin.customColors[0]);
    setColor2(skin.customColors[1]);
  }, [skin]);

  const handlePresetSelect = (presetId: string) => {
    setPreviewMode('preset');
    setPresetTheme(presetId);
    Toast.show({ type: 'success', text1: '主题已切换' });
  };

  const pickCustomImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') { Alert.alert('提示', '需要相册权限'); return; }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'], allowsEditing: true, aspect: [16, 9], quality: 0.8,
      });
      if (!result.canceled && result.assets[0]) {
        const uri = result.assets[0].uri;
        setCustomImageUri(uri); setPreviewMode('custom'); setCustomImage(uri);
        Toast.show({ type: 'success', text1: '图片已上传' });
      }
    } catch (e) { console.error('选择图片失败:', e); }
  };

  const handleBlurChange = (radius: number) => { setLocalBlurRadius(radius); setBlurRadius(radius); };
  const handleColorChange = (index: 0 | 1, color: string) => {
    if (index === 0) setColor1(color); else setColor2(color);
    setCustomColor(index, color); setPreviewMode('custom');
  };
  const handleReset = () => {
    resetToDefault(); setPreviewMode('preset'); setCustomImageUri(null);
    setLocalBlurRadius(0); setColor1(DEFAULT_SKIN.customColors[0]); setColor2(DEFAULT_SKIN.customColors[1]);
    Toast.show({ type: 'success', text1: '已恢复默认主题' });
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* ===== 预览窗 ===== */}
        <View style={styles.previewSection}>
          <View style={styles.previewBox}>
            {previewMode === 'custom' && customImageUri ? (
              <>
                <Image source={{ uri: customImageUri }} style={styles.previewBg} blurRadius={blurRadius} />
                {blurRadius > 0 && Platform.OS === 'ios' && <BlurView intensity={blurRadius} style={StyleSheet.absoluteFill} tint="light" />}
              </>
            ) : (
              <LinearGradient
                colors={(
                  previewMode === 'preset'
                    ? (EXTENDED_PRESETS.find(t => t.id === skin.presetId)?.colors || DEFAULT_SKIN.customColors)
                    : skin.customColors
                ) as [string, string]}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                style={styles.previewBg}
              />
            )}
            <View style={styles.previewOverlay}>
              <Text style={styles.previewLabel}>界面预览</Text>
              <View style={styles.previewAvatarRow}>
                <View style={styles.previewAvatar}>
                  <FontAwesome6 name="user" size={24} color="#D4A853" />
                </View>
                <View>
                  <Text style={styles.previewName}>用户名</Text>
                  <Text style={styles.previewSub}>实时预览效果</Text>
                </View>
              </View>
              {/* 模拟卡片 */}
              <View style={styles.previewCards}>
                <View style={styles.previewCard}><Text style={styles.previewCardText}>卡片 1</Text></View>
                <View style={styles.previewCard}><Text style={styles.previewCardText}>卡片 2</Text></View>
                <View style={styles.previewCard}><Text style={styles.previewCardText}>卡片 3</Text></View>
              </View>
              <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
                <FontAwesome6 name="chevron-left" size={16} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* ===== 预设主题 ===== */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>🎨 预设主题</Text>
          <View style={styles.presetGrid}>
            {EXTENDED_PRESETS.map((preset) => (
              <TouchableOpacity
                key={preset.id}
                style={[styles.presetItem, skin.type === 'preset' && skin.presetId === preset.id && styles.presetItemActive]}
                onPress={() => handlePresetSelect(preset.id)}
                activeOpacity={0.7}
              >
                <LinearGradient colors={preset.colors as [string, string]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.presetPreview}>
                  {skin.type === 'preset' && skin.presetId === preset.id && <FontAwesome6 name="check" size={14} color="#fff" />}
                </LinearGradient>
                <Text style={[styles.presetName, skin.type === 'preset' && skin.presetId === preset.id && styles.presetNameActive]}>
                  {preset.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* ===== 自定义配色 ===== */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>🎯 自定义配色</Text>
          <TouchableOpacity style={styles.uploadBtn} onPress={pickCustomImage} activeOpacity={0.7}>
            <FontAwesome6 name="image" size={18} color="#666" />
            <Text style={styles.uploadText}>{customImageUri ? '更换图片' : '上传背景图片'}</Text>
          </TouchableOpacity>

          {/* 模糊度 */}
          <View style={styles.sliderSection}>
            <View style={styles.sliderLabelRow}>
              <Text style={styles.sliderLabel}>背景模糊度</Text>
              <Text style={styles.sliderValue}>{blurRadius}</Text>
            </View>
            <View style={styles.sliderTrack}>
              <View style={styles.sliderLine} />
              <View style={[styles.sliderFill, { width: `${(blurRadius / 50) * 100}%` }]} />
              {[0, 5, 10, 15, 20, 30, 50].map(val => (
                <TouchableOpacity key={val} style={[styles.sliderDot, { left: `${(val / 50) * 100}%`, marginLeft: val === 0 ? 0 : val === 50 ? -16 : -8 }, blurRadius === val && styles.sliderDotActive]} onPress={() => handleBlurChange(val)} />
              ))}
            </View>
          </View>

          {/* 颜色选择 */}
          <View style={styles.sliderSection}>
            <Text style={styles.sliderLabel}>主题颜色</Text>
            <View style={styles.colorRow}>
              <View style={styles.colorPickerCol}>
                <Text style={styles.colorLabel}>主色调</Text>
                <View style={[styles.colorPreview, { backgroundColor: color1 }]} />
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.colorList}>
                  {COLOR_PRESETS.map((c, i) => (
                    <TouchableOpacity key={`c1-${i}`} style={[styles.colorDot, { backgroundColor: c }, color1 === c && styles.colorDotActive]} onPress={() => handleColorChange(0, c)} />
                  ))}
                </ScrollView>
              </View>
              <View style={styles.colorPickerCol}>
                <Text style={styles.colorLabel}>文字色</Text>
                <View style={[styles.colorPreview, { backgroundColor: color2 }]} />
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.colorList}>
                  {COLOR_PRESETS.map((c, i) => (
                    <TouchableOpacity key={`c2-${i}`} style={[styles.colorDot, { backgroundColor: c }, color2 === c && styles.colorDotActive]} onPress={() => handleColorChange(1, c)} />
                  ))}
                </ScrollView>
              </View>
            </View>
          </View>
        </View>

        {/* ===== 字体设置 ===== */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>🔤 字体设置</Text>

          {/* 字体大小滑块 */}
          <View style={styles.fontSizeSection}>
            <View style={styles.fontSizeHeader}>
              <Text style={styles.fontLabel}>字体大小</Text>
              <Text style={styles.fontSizeValue}>{fontSize}px</Text>
            </View>

            {/* 预览 */}
            <View style={styles.fontSizePreviewBox}>
              <Text style={[styles.fontSizePreviewText, { fontSize }]}>
                预览文字效果 Preview
              </Text>
            </View>

            {/* 滑块 */}
            <View style={styles.fontSliderContainer}>
              <View style={styles.fontSliderTrackBg} />
              <View style={[styles.fontSliderTrackFill, { width: `${((fontSize - FONT_SIZE_MIN) / (FONT_SIZE_MAX - FONT_SIZE_MIN)) * 100}%` }]} />
              {FONT_SIZE_PRESETS.map((item) => {
                const dotPercent = ((item.value - FONT_SIZE_MIN) / (FONT_SIZE_MAX - FONT_SIZE_MIN)) * 100;
                const isActive = fontSize >= item.value;
                return (
                  <TouchableOpacity
                    key={item.value}
                    style={[
                      styles.fontSliderDot,
                      { left: `${dotPercent}%` },
                      isActive && styles.fontSliderDotActive,
                    ]}
                    onPress={() => setFontSize(item.value)}
                  />
                );
              })}
              <View style={[styles.fontSliderThumb, { left: `${((fontSize - FONT_SIZE_MIN) / (FONT_SIZE_MAX - FONT_SIZE_MIN)) * 100}%` }]} />
            </View>

            {/* 步进和预设 */}
            <View style={styles.fontSizeControls}>
              <TouchableOpacity
                style={styles.fontStepBtn}
                onPress={() => setFontSize(Math.max(FONT_SIZE_MIN, fontSize - 1))}
              >
                <FontAwesome6 name="minus" size={13} color="#666" />
              </TouchableOpacity>

              {FONT_SIZE_PRESETS.map(p => (
                <TouchableOpacity
                  key={p.value}
                  style={[styles.fontPresetBtn, fontSize === p.value && styles.fontPresetBtnActive]}
                  onPress={() => setFontSize(p.value)}
                >
                  <Text style={[styles.fontPresetText, fontSize === p.value && styles.fontPresetTextActive]}>
                    {p.label}
                  </Text>
                </TouchableOpacity>
              ))}

              <TouchableOpacity
                style={styles.fontStepBtn}
                onPress={() => setFontSize(Math.min(FONT_SIZE_MAX, fontSize + 1))}
              >
                <FontAwesome6 name="plus" size={13} color="#666" />
              </TouchableOpacity>

              <TouchableOpacity style={styles.fontResetBtn} onPress={resetFontSize}>
                <FontAwesome6 name="rotate-left" size={12} color="#999" />
              </TouchableOpacity>
            </View>
          </View>

          {/* 字重 */}
          <View style={styles.fontRow}>
            <Text style={styles.fontLabel}>字重</Text>
            <View style={styles.fontOptions}>
              {FONT_WEIGHTS.map(f => (
                <TouchableOpacity key={f.value} style={[styles.fontOption, fontWeight === f.value && styles.fontOptionActive]} onPress={() => setFontWeight(f.value)}>
                  <Text style={[styles.fontOptionText, fontWeight === f.value && styles.fontOptionTextActive]}>{f.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        {/* ===== 按钮 ===== */}
        <View style={styles.btnRow}>
          <TouchableOpacity style={styles.resetBtn} onPress={handleReset} activeOpacity={0.7}>
            <FontAwesome6 name="rotate-left" size={14} color="#EF4444" />
            <Text style={styles.resetText}>恢复默认主题</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.applyBtn} onPress={() => Toast.show({ type: 'success', text1: '主题已应用' })} activeOpacity={0.7}>
            <FontAwesome6 name="check" size={14} color="#fff" />
            <Text style={styles.applyText}>一键应用</Text>
          </TouchableOpacity>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F5F7' },
  scroll: { flex: 1 },

  previewSection: { marginHorizontal: 16, marginTop: 16, borderRadius: 16, overflow: 'hidden' },
  previewBox: { height: 200, position: 'relative', borderRadius: 16, overflow: 'hidden' },
  previewBg: { ...StyleSheet.absoluteFillObject },
  previewOverlay: { flex: 1, justifyContent: 'space-between', padding: 20 },
  previewLabel: { fontSize: 12, color: 'rgba(255,255,255,0.7)', textAlign: 'right' },
  previewAvatarRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  previewAvatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#FDF3D0', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'rgba(255,255,255,0.8)' },
  previewName: { fontSize: 18, fontWeight: 'bold', color: '#fff', textShadowColor: 'rgba(0,0,0,0.3)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 },
  previewSub: { fontSize: 12, color: 'rgba(255,255,255,0.8)' },
  previewCards: { flexDirection: 'row', gap: 8 },
  previewCard: { flex: 1, backgroundColor: 'rgba(255,255,255,0.25)', borderRadius: 8, paddingVertical: 10, alignItems: 'center' },
  previewCardText: { fontSize: 12, color: '#fff' },
  backBtn: { position: 'absolute', top: 12, right: 12, width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(0,0,0,0.3)', alignItems: 'center', justifyContent: 'center' },

  section: { backgroundColor: '#FFF', marginHorizontal: 16, marginTop: 16, borderRadius: 14, padding: 16, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#1F2937', marginBottom: 14 },

  presetGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  presetItem: { alignItems: 'center', width: '22%', flexGrow: 1, maxWidth: '23%' },
  presetItemActive: {},
  presetPreview: { width: 52, height: 52, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 6, borderWidth: 2, borderColor: 'transparent' },
  presetName: { fontSize: 11, color: '#666', textAlign: 'center' },
  presetNameActive: { color: '#79BD6E', fontWeight: '600' },

  uploadBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 14, paddingHorizontal: 16, backgroundColor: '#F8F8F8', borderRadius: 12, borderWidth: 1, borderColor: '#EEE', borderStyle: 'dashed', marginBottom: 16 },
  uploadText: { fontSize: 14, color: '#666' },

  sliderSection: { marginTop: 16 },
  sliderLabelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sliderLabel: { fontSize: 13, color: '#666', fontWeight: '500' },
  sliderValue: { fontSize: 13, color: '#79BD6E', fontWeight: '600' },
  sliderTrack: { height: 20, justifyContent: 'center', position: 'relative' },
  sliderLine: { position: 'absolute', left: 0, right: 0, height: 4, backgroundColor: '#EEE', borderRadius: 2 },
  sliderFill: { position: 'absolute', left: 0, height: 4, backgroundColor: '#79BD6E', borderRadius: 2 },
  sliderDot: { position: 'absolute', width: 16, height: 16, borderRadius: 8, backgroundColor: '#DDD', borderWidth: 2, borderColor: '#FFF', zIndex: 1 },
  sliderDotActive: { backgroundColor: '#79BD6E', width: 20, height: 20, borderRadius: 10 },

  colorRow: { flexDirection: 'row', gap: 12 },
  colorPickerCol: { flex: 1 },
  colorLabel: { fontSize: 11, color: '#999', marginBottom: 6 },
  colorPreview: { width: '100%', height: 28, borderRadius: 8, marginBottom: 8, borderWidth: 1, borderColor: '#EEE' },
  colorList: { flexDirection: 'row' },
  colorDot: { width: 28, height: 28, borderRadius: 14, marginRight: 6, borderWidth: 2, borderColor: 'transparent' },
  colorDotActive: { borderColor: '#333', transform: [{ scale: 1.15 }] },

  fontRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10 },
  fontLabel: { fontSize: 14, color: '#666' },
  fontOptions: { flexDirection: 'row', gap: 8 },
  fontOption: { paddingVertical: 6, paddingHorizontal: 14, borderRadius: 8, borderWidth: 1, borderColor: '#E0E0E0', backgroundColor: '#F8F8F8' },
  fontOptionActive: { backgroundColor: '#6366F1', borderColor: '#6366F1' },
  fontOptionText: { fontSize: 13, color: '#666' },
  fontOptionTextActive: { color: '#fff', fontWeight: '600' },

  // 字体大小滑块样式
  fontSizeSection: { marginBottom: 8 },
  fontSizeHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  fontSizeValue: { fontSize: 20, fontWeight: 'bold', color: '#79BD6E' },
  fontSizePreviewBox: {
    backgroundColor: '#F9FAFB', borderRadius: 10, padding: 16,
    alignItems: 'center', marginBottom: 14, borderWidth: 1, borderColor: '#F0F0F0',
  },
  fontSizePreviewText: { color: '#333', fontWeight: '500' },
  fontSliderContainer: {
    height: 36, justifyContent: 'center', position: 'relative',
    marginBottom: 14,
  },
  fontSliderTrackBg: {
    position: 'absolute', left: 0, right: 0, height: 6,
    backgroundColor: '#E8E8E8', borderRadius: 3,
  },
  fontSliderTrackFill: {
    position: 'absolute', left: 0, height: 6, borderRadius: 3,
    backgroundColor: '#79BD6E',
  },
  fontSliderDot: {
    position: 'absolute', top: 12, width: 12, height: 12,
    borderRadius: 6, backgroundColor: '#D0D0D0',
    borderWidth: 2, borderColor: '#FFF', marginLeft: -6, zIndex: 2,
  },
  fontSliderDotActive: { backgroundColor: '#79BD6E', borderColor: '#79BD6E' },
  fontSliderThumb: {
    position: 'absolute', top: 6, width: 24, height: 24,
    borderRadius: 12, marginLeft: -12, zIndex: 3,
    backgroundColor: '#79BD6E', borderWidth: 3, borderColor: '#FFF',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2, shadowRadius: 4, elevation: 3,
  },
  fontSizeControls: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
  },
  fontStepBtn: {
    width: 32, height: 32, borderRadius: 16, backgroundColor: '#F5F5F5',
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: '#E0E0E0',
  },
  fontPresetBtn: {
    flex: 1, paddingVertical: 7, borderRadius: 8,
    borderWidth: 1, borderColor: '#E0E0E0',
    alignItems: 'center', backgroundColor: '#F8F8F8',
  },
  fontPresetBtnActive: { backgroundColor: '#79BD6E' + '15', borderColor: '#79BD6E' },
  fontPresetText: { fontSize: 12, color: '#666' },
  fontPresetTextActive: { color: '#79BD6E', fontWeight: '600' },
  fontResetBtn: {
    width: 32, height: 32, borderRadius: 16, backgroundColor: '#F5F5F5',
    alignItems: 'center', justifyContent: 'center',
  },

  btnRow: { flexDirection: 'row', gap: 12, marginHorizontal: 16, marginTop: 20 },
  resetBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 14, backgroundColor: '#FFF', borderWidth: 1, borderColor: '#FEE2E2' },
  resetText: { fontSize: 14, color: '#EF4444', fontWeight: '500' },
  applyBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 14, backgroundColor: '#79BD6E' },
  applyText: { fontSize: 14, color: '#fff', fontWeight: '600' },
});
