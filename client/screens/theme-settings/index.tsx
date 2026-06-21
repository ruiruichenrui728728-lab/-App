/**
 * 主题换肤页面
 * 预设低饱和度主题 + 自定义图片 + 模糊度调节 + 颜色调节
 */
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { FontAwesome6 } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import * as ImagePicker from 'expo-image-picker';
import Toast from 'react-native-toast-message';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSkin, PRESET_THEMES, DEFAULT_SKIN } from '@/contexts/SkinContext';

// 可调节的颜色预设（用于自定义颜色滑块）
const COLOR_PRESETS = [
  '#E8C5C0', '#D4A0A0', // 红
  '#F0D5B8', '#E0B888', // 橙
  '#FDE8B6', '#FDCB6E', // 黄
  '#C8DFC5', '#A8C8A0', // 绿
  '#C0D8D4', '#A0C0B8', // 青
  '#C5D0E0', '#A0B0C8', // 蓝
  '#D5C8E0', '#B8A8C8', // 紫
  '#E0D0C0', '#D0B898', // 棕
  '#E0E0E0', '#C0C0C0', // 灰
  '#F5E0E0', '#E8C0C0', // 粉
];

export default function ThemeSettingsScreen() {
  const router = useSafeRouter();
  const { skin, setPresetTheme, setCustomImage, setBlurRadius, setCustomColor, resetToDefault } = useSkin();

  const [previewMode, setPreviewMode] = useState<'preset' | 'custom'>(skin.type);

  // 自定义模式的状态
  const [customImageUri, setCustomImageUri] = useState<string | null>(skin.customImageUri);
  const [blurRadius, setLocalBlurRadius] = useState(skin.blurRadius);
  const [color1, setColor1] = useState(skin.customColors[0]);
  const [color2, setColor2] = useState(skin.customColors[1]);

  useEffect(() => {
    setPreviewMode(skin.type);
    setCustomImageUri(skin.customImageUri);
    setLocalBlurRadius(skin.blurRadius);
    setColor1(skin.customColors[0]);
    setColor2(skin.customColors[1]);
  }, [skin]);

  // 选择预设主题
  const handlePresetSelect = (presetId: string) => {
    setPreviewMode('preset');
    setPresetTheme(presetId);
    Toast.show({ type: 'success', text1: '主题已切换' });
  };

  // 上传自定义图片
  const pickCustomImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('提示', '需要相册权限才能选择图片');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [16, 9],
        quality: 0.8,
      });
      if (!result.canceled && result.assets[0]) {
        const uri = result.assets[0].uri;
        setCustomImageUri(uri);
        setPreviewMode('custom');
        setCustomImage(uri);
        Toast.show({ type: 'success', text1: '图片已上传' });
      }
    } catch (e) {
      console.error('选择图片失败:', e);
    }
  };

  // 调节模糊度
  const handleBlurChange = (radius: number) => {
    setLocalBlurRadius(radius);
    setBlurRadius(radius);
  };

  // 调节颜色
  const handleColorChange = (index: 0 | 1, color: string) => {
    if (index === 0) setColor1(color);
    else setColor2(color);
    setCustomColor(index, color);
    setPreviewMode('custom');
  };

  // 重置
  const handleReset = () => {
    resetToDefault();
    setPreviewMode('preset');
    setCustomImageUri(null);
    setLocalBlurRadius(0);
    setColor1(DEFAULT_SKIN.customColors[0]);
    setColor2(DEFAULT_SKIN.customColors[1]);
    Toast.show({ type: 'success', text1: '已恢复默认主题' });
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* ===== 顶部预览区 ===== */}
        <View style={styles.previewSection}>
          <View style={styles.previewBox}>
            {previewMode === 'custom' && customImageUri ? (
              <>
                <Image source={{ uri: customImageUri }} style={styles.previewBg} blurRadius={blurRadius} />
                {blurRadius > 0 && Platform.OS === 'ios' && (
                  <BlurView intensity={blurRadius} style={StyleSheet.absoluteFill} tint="light" />
                )}
              </>
            ) : (
              <LinearGradient
                colors={previewMode === 'preset'
                  ? (PRESET_THEMES.find((t) => t.id === skin.presetId)?.colors || DEFAULT_SKIN.customColors)
                  : skin.customColors}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.previewBg}
              />
            )}
            <View style={styles.previewOverlay}>
              {/* 模拟头像 */}
              <View style={styles.previewAvatarRow}>
                <View style={styles.previewAvatar}>
                  <FontAwesome6 name="user" size={24} color="#D4A853" />
                </View>
                <View>
                  <Text style={styles.previewName}>用户名</Text>
                  <Text style={styles.previewSub}>预览效果</Text>
                </View>
              </View>
              {/* 返回按钮 */}
              <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
                <FontAwesome6 name="chevron-left" size={16} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* ===== 预设主题 ===== */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>预设主题</Text>
          <View style={styles.presetGrid}>
            {PRESET_THEMES.map((preset) => (
              <TouchableOpacity
                key={preset.id}
                style={[styles.presetItem, skin.type === 'preset' && skin.presetId === preset.id && styles.presetItemActive]}
                onPress={() => handlePresetSelect(preset.id)}
                activeOpacity={0.7}
              >
                <LinearGradient
                  colors={preset.colors}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.presetPreview}
                >
                  {skin.type === 'preset' && skin.presetId === preset.id && (
                    <FontAwesome6 name="check" size={16} color="#fff" />
                  )}
                </LinearGradient>
                <Text style={[styles.presetName, skin.type === 'preset' && skin.presetId === preset.id && styles.presetNameActive]}>
                  {preset.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* ===== 自定义背景 ===== */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>自定义背景</Text>
          <TouchableOpacity style={styles.uploadBtn} onPress={pickCustomImage} activeOpacity={0.7}>
            <FontAwesome6 name="image" size={20} color="#666" />
            <Text style={styles.uploadText}>
              {customImageUri ? '更换图片' : '上传图片'}
            </Text>
          </TouchableOpacity>

          {/* 模糊度调节 */}
          <View style={styles.sliderSection}>
            <View style={styles.sliderLabelRow}>
              <Text style={styles.sliderLabel}>模糊度</Text>
              <Text style={styles.sliderValue}>{blurRadius}</Text>
            </View>
            <View style={styles.sliderTrack}>
              <View style={styles.sliderLine} />
              <View style={[styles.sliderFill, { width: `${(blurRadius / 50) * 100}%` }]} />
              {[0, 5, 10, 15, 20, 30, 50].map((val) => {
                const leftPercent = (val / 50) * 100;
                return (
                  <TouchableOpacity
                    key={val}
                    style={[
                      styles.sliderDot,
                      { left: `${leftPercent}%`, marginLeft: val === 0 ? 0 : val === 50 ? -16 : -8 },
                      blurRadius === val && styles.sliderDotActive,
                    ]}
                    onPress={() => handleBlurChange(val)}
                  />
                );
              })}
            </View>
          </View>

          {/* 颜色调节 */}
          <View style={styles.sliderSection}>
            <Text style={styles.sliderLabel}>主题颜色</Text>
            <View style={styles.colorRow}>
              <View style={styles.colorPickerCol}>
                <Text style={styles.colorLabel}>左色</Text>
                <View style={[styles.colorPreview, { backgroundColor: color1 }]} />
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.colorList}>
                  {COLOR_PRESETS.map((c, i) => (
                    <TouchableOpacity
                      key={`c1-${i}`}
                      style={[styles.colorDot, { backgroundColor: c }, color1 === c && styles.colorDotActive]}
                      onPress={() => handleColorChange(0, c)}
                    />
                  ))}
                </ScrollView>
              </View>
              <View style={styles.colorPickerCol}>
                <Text style={styles.colorLabel}>右色</Text>
                <View style={[styles.colorPreview, { backgroundColor: color2 }]} />
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.colorList}>
                  {COLOR_PRESETS.map((c, i) => (
                    <TouchableOpacity
                      key={`c2-${i}`}
                      style={[styles.colorDot, { backgroundColor: c }, color2 === c && styles.colorDotActive]}
                      onPress={() => handleColorChange(1, c)}
                    />
                  ))}
                </ScrollView>
              </View>
            </View>
          </View>
        </View>

        {/* ===== 重置按钮 ===== */}
        <TouchableOpacity style={styles.resetBtn} onPress={handleReset} activeOpacity={0.7}>
          <FontAwesome6 name="rotate-left" size={14} color="#EF4444" />
          <Text style={styles.resetText}>恢复默认主题</Text>
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F7',
  },
  scroll: {
    flex: 1,
  },

  // ===== 预览区 =====
  previewSection: {
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 16,
    overflow: 'hidden',
  },
  previewBox: {
    height: 180,
    position: 'relative',
    borderRadius: 16,
    overflow: 'hidden',
  },
  previewBg: {
    ...StyleSheet.absoluteFillObject,
  },
  previewOverlay: {
    flex: 1,
    justifyContent: 'space-between',
    padding: 20,
  },
  previewAvatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  previewAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FDF3D0',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.8)',
  },
  previewName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    textShadowColor: 'rgba(0,0,0,0.3)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  previewSub: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.8)',
  },
  backBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(0,0,0,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ===== 预设主题 =====
  section: {
    backgroundColor: '#FFF',
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 14,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#333',
    marginBottom: 14,
  },
  presetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  presetItem: {
    alignItems: 'center',
    width: '22%',
    flexGrow: 1,
    maxWidth: '23%',
  },
  presetItemActive: {},
  presetPreview: {
    width: 56,
    height: 56,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  presetName: {
    fontSize: 11,
    color: '#666',
    textAlign: 'center',
  },
  presetNameActive: {
    color: '#D4A853',
    fontWeight: '600',
  },

  // ===== 自定义上传 =====
  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: '#F8F8F8',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#EEE',
    borderStyle: 'dashed',
  },
  uploadText: {
    fontSize: 14,
    color: '#666',
  },

  // ===== 模糊度滑块 =====
  sliderSection: {
    marginTop: 20,
  },
  sliderLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sliderLabel: {
    fontSize: 13,
    color: '#666',
    fontWeight: '500',
  },
  sliderValue: {
    fontSize: 13,
    color: '#D4A853',
    fontWeight: '600',
  },
  sliderTrack: {
    height: 20,
    justifyContent: 'center',
    position: 'relative',
  },
  sliderLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: '#EEE',
    borderRadius: 2,
  },
  sliderFill: {
    position: 'absolute',
    left: 0,
    height: 4,
    backgroundColor: '#D4A853',
    borderRadius: 2,
  },
  sliderDot: {
    position: 'absolute',
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#DDD',
    borderWidth: 2,
    borderColor: '#FFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
    zIndex: 1,
  },
  sliderDotActive: {
    backgroundColor: '#D4A853',
    width: 20,
    height: 20,
    borderRadius: 10,
  },

  // ===== 颜色选择 =====
  colorRow: {
    flexDirection: 'row',
    gap: 12,
  },
  colorPickerCol: {
    flex: 1,
  },
  colorLabel: {
    fontSize: 11,
    color: '#999',
    marginBottom: 6,
  },
  colorPreview: {
    width: '100%',
    height: 28,
    borderRadius: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#EEE',
  },
  colorList: {
    flexDirection: 'row',
  },
  colorDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    marginRight: 6,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  colorDotActive: {
    borderColor: '#333',
    transform: [{ scale: 1.15 }],
  },

  // ===== 重置按钮 =====
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 20,
    paddingVertical: 14,
    backgroundColor: '#FFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#FEE2E2',
  },
  resetText: {
    fontSize: 14,
    color: '#EF4444',
    fontWeight: '500',
  },
});
