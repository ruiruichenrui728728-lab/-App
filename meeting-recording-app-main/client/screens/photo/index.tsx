import React, { useState, useMemo } from 'react';
import {
  View,
  TouchableOpacity,
  ScrollView,
  Alert,
  Image,
  Modal,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { FontAwesome6 } from '@expo/vector-icons';
import { useTheme } from '@/hooks/useTheme';
import { Screen } from '@/components/Screen';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { createStyles } from './styles';
import { createFormDataFile } from '@/utils';

type RecognitionResult = {
  ocrText: string;
  searchAnswer?: string;
  translation?: string;
};

const TARGET_LANGUAGES = [
  { code: 'zh-CN', name: '中文' },
  { code: 'en-US', name: '英语' },
  { code: 'ja-JP', name: '日语' },
  { code: 'ko-KR', name: '韩语' },
  { code: 'es-ES', name: '西班牙语' },
  { code: 'fr-FR', name: '法语' },
  { code: 'de-DE', name: '德语' },
  { code: 'it-IT', name: '意大利语' },
  { code: 'ru-RU', name: '俄语' },
  { code: 'pt-BR', name: '葡萄牙语' },
  { code: 'ar-SA', name: '阿拉伯语' },
  { code: 'hi-IN', name: '印地语' },
];

export default function PhotoRecognitionScreen() {
  const { theme, isDark } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const [imageUri, setImageUri] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [mode, setMode] = useState<'search' | 'translate'>('search');
  const [result, setResult] = useState<RecognitionResult | null>(null);

  const [targetLanguage, setTargetLanguage] = useState('en-US');
  const [showTargetLangModal, setShowTargetLangModal] = useState(false);

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('需要权限', '请授予相册权限');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      setImageUri(result.assets[0].uri);
      setResult(null);
    }
  };

  const takePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('需要权限', '请授予相机权限');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: false,
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      setImageUri(result.assets[0].uri);
      setResult(null);
    }
  };

  const handleProcess = async () => {
    if (!imageUri) {
      Alert.alert('提示', '请先选择或拍摄图片');
      return;
    }

    setIsProcessing(true);

    try {
      const formData = new FormData();
      const file = await createFormDataFile(
        imageUri,
        `photo_${Date.now()}.jpg`,
        'image/jpeg'
      );
      formData.append('file', file as any);
      formData.append('mode', mode);
      formData.append('targetLanguage', targetLanguage);

      /**
       * 服务端文件：server/src/routes/photo.ts
       * 接口：POST /api/v1/photo/recognize
       * Body 参数：file: File, mode: 'search' | 'translate'
       */
      const response = await fetch(
        `${process.env.EXPO_PUBLIC_BACKEND_BASE_URL}/api/v1/photo/recognize`,
        {
          method: 'POST',
          body: formData,
        }
      );

      if (!response.ok) {
        throw new Error('识别失败');
      }

      const data = await response.json();
      setResult(data);
    } catch (error) {
      console.error('识别失败:', error);
      Alert.alert('错误', '识别失败，请重试');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <Screen backgroundColor={theme.backgroundRoot} statusBarStyle={isDark ? 'light' : 'dark'}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <ThemedView level="root" style={styles.header}>
          <ThemedText variant="h3" color={theme.textPrimary}>
            拍照识别
          </ThemedText>
          <ThemedText variant="caption" color={theme.textSecondary}>
            拍照或选择图片，进行搜题或翻译
          </ThemedText>
        </ThemedView>

        <View style={styles.shadowDark}>
          <View style={styles.shadowLight}>
            <View style={styles.modeSelector}>
              <TouchableOpacity
                style={[
                  styles.modeButton,
                  mode === 'search' && styles.modeButtonActive,
                ]}
                onPress={() => setMode('search')}
              >
                <FontAwesome6
                  name="magnifying-glass"
                  size={20}
                  color={mode === 'search' ? '#FFFFFF' : theme.textMuted}
                />
                <ThemedText
                  variant="small"
                  color={mode === 'search' ? '#FFFFFF' : theme.textMuted}
                  style={styles.modeButtonText}
                >
                  搜题
                </ThemedText>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.modeButton,
                  mode === 'translate' && styles.modeButtonActive,
                ]}
                onPress={() => setMode('translate')}
              >
                <FontAwesome6
                  name="language"
                  size={20}
                  color={mode === 'translate' ? '#FFFFFF' : theme.textMuted}
                />
                <ThemedText
                  variant="small"
                  color={mode === 'translate' ? '#FFFFFF' : theme.textMuted}
                  style={styles.modeButtonText}
                >
                  翻译
                </ThemedText>
              </TouchableOpacity>
            </View>

            {mode === 'translate' && (
              <TouchableOpacity
                style={styles.languageSelector}
                onPress={() => setShowTargetLangModal(true)}
                disabled={isProcessing}
              >
                <ThemedText variant="caption" color={theme.textSecondary}>
                  翻译为
                </ThemedText>
                <ThemedText variant="body" color={theme.textPrimary}>
                  {TARGET_LANGUAGES.find(l => l.code === targetLanguage)?.name}
                </ThemedText>
                <FontAwesome6 name="chevron-down" size={16} color={theme.textMuted} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        <View style={styles.shadowDark}>
          <View style={styles.shadowLight}>
            {imageUri ? (
              <Image source={{ uri: imageUri }} style={styles.previewImage} />
            ) : (
              <View style={styles.placeholder}>
                <FontAwesome6
                  name="image"
                  size={64}
                  color={theme.textMuted}
                />
                <ThemedText
                  variant="body"
                  color={theme.textMuted}
                  style={styles.placeholderText}
                >
                  请选择或拍摄图片
                </ThemedText>
              </View>
            )}

            <View style={styles.buttonContainer}>
              <TouchableOpacity
                style={styles.actionButton}
                onPress={pickImage}
                disabled={isProcessing}
              >
                <FontAwesome6 name="image" size={20} color={theme.primary} />
                <ThemedText
                  variant="small"
                  color={theme.primary}
                  style={styles.buttonText}
                >
                  相册
                </ThemedText>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionButton}
                onPress={takePhoto}
                disabled={isProcessing}
              >
                <FontAwesome6 name="camera" size={20} color={theme.primary} />
                <ThemedText
                  variant="small"
                  color={theme.primary}
                  style={styles.buttonText}
                >
                  拍照
                </ThemedText>
              </TouchableOpacity>

              {imageUri && (
                <TouchableOpacity
                  style={[
                    styles.actionButton,
                    styles.processButton,
                    isProcessing && styles.processButtonDisabled,
                  ]}
                  onPress={handleProcess}
                  disabled={isProcessing}
                >
                  <FontAwesome6
                    name={isProcessing ? 'spinner' : 'check'}
                    size={20}
                    color="#FFFFFF"
                  />
                  <ThemedText
                    variant="small"
                    color="#FFFFFF"
                    style={styles.buttonText}
                  >
                    {isProcessing ? '识别中' : mode === 'search' ? '搜题' : '翻译'}
                  </ThemedText>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>

        {result && (
          <>
            <ThemedView level="root" style={styles.sectionHeader}>
              <ThemedText variant="h4" color={theme.textPrimary}>
                识别文本
              </ThemedText>
            </ThemedView>

            <View style={styles.shadowDark}>
              <View style={styles.shadowLight}>
                <ThemedText variant="body" color={theme.textPrimary}>
                  {result.ocrText}
                </ThemedText>
              </View>
            </View>

            {mode === 'search' && result.searchAnswer && (
              <>
                <ThemedView level="root" style={styles.sectionHeader}>
                  <ThemedText variant="h4" color={theme.textPrimary}>
                    搜索答案
                  </ThemedText>
                </ThemedView>

                <View style={styles.shadowDark}>
                  <View style={styles.shadowLight}>
                    <ThemedText variant="body" color={theme.textPrimary}>
                      {result.searchAnswer}
                    </ThemedText>
                  </View>
                </View>
              </>
            )}

            {mode === 'translate' && result.translation && (
              <>
                <ThemedView level="root" style={styles.sectionHeader}>
                  <ThemedText variant="h4" color={theme.textPrimary}>
                    翻译结果
                  </ThemedText>
                </ThemedView>

                <View style={styles.shadowDark}>
                  <View style={styles.shadowLight}>
                    <ThemedText variant="body" color={theme.textPrimary}>
                      {result.translation}
                    </ThemedText>
                  </View>
                </View>
              </>
            )}
          </>
        )}
      </ScrollView>

      <Modal
        visible={showTargetLangModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowTargetLangModal(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowTargetLangModal(false)}
        >
          <View style={styles.modalContent}>
            <ThemedView level="root" style={styles.modalHeader}>
              <ThemedText variant="h4" color={theme.textPrimary}>
                选择翻译目标语言
              </ThemedText>
              <TouchableOpacity onPress={() => setShowTargetLangModal(false)}>
                <FontAwesome6 name="xmark" size={24} color={theme.textPrimary} />
              </TouchableOpacity>
            </ThemedView>

            <ScrollView style={styles.languageList}>
              {TARGET_LANGUAGES.map((lang) => (
                <TouchableOpacity
                  key={lang.code}
                  style={[
                    styles.languageItem,
                    targetLanguage === lang.code && styles.languageItemSelected,
                  ]}
                  onPress={() => {
                    setTargetLanguage(lang.code);
                    setShowTargetLangModal(false);
                  }}
                >
                  <ThemedText
                    variant="body"
                    color={targetLanguage === lang.code ? theme.primary : theme.textPrimary}
                  >
                    {lang.name}
                  </ThemedText>
                  {targetLanguage === lang.code && (
                    <FontAwesome6 name="check" size={18} color={theme.primary} />
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </Screen>
  );
}
