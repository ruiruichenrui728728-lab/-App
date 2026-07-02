import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
  Modal,
  Platform,
  KeyboardAvoidingView,
  ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { FontAwesome6 } from '@expo/vector-icons';
import Toast from 'react-native-toast-message';
import * as ImagePicker from 'expo-image-picker';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { useAuth } from '@/contexts/AuthContext';
import { useSkin } from '@/contexts/SkinContext';
import { useFontSize } from '@/contexts/FontSizeContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';

const API_BASE_URL = process.env.EXPO_PUBLIC_BACKEND_BASE_URL || 'http://localhost:9091';

// 本地头像和封面 key（与 profile 页面一致）
const USER_AVATAR_KEY = 'user_avatar_uri';
const USER_COVER_KEY = 'user_cover_uri';

interface ProfileForm {
  username: string;
  bio: string;
  gender: string;
  birthday: string;
  location: string;
}

const GENDER_OPTIONS = [
  { key: 'male', label: '男', icon: 'mars' as const },
  { key: 'female', label: '女', icon: 'venus' as const },
  { key: 'other', label: '保密', icon: 'genderless' as const },
];

export default function EditProfileScreen() {
  const router = useSafeRouter();
  const { user, token, updateUser } = useAuth();
  const { palette } = useSkin();
  const { scale } = useFontSize();
  const s = useMemo(() => makeStyles(scale), [scale]);

  const [form, setForm] = useState<ProfileForm>({
    username: '',
    bio: '',
    gender: '',
    birthday: '',
    location: '',
  });

  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [coverUri, setCoverUri] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [showGenderModal, setShowGenderModal] = useState(false);
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [showCoverModal, setShowCoverModal] = useState(false);
  const [showBirthdayModal, setShowBirthdayModal] = useState(false);
  // 生日滚轮临时状态
  const [tempYear, setTempYear] = useState(new Date().getFullYear());
  const [tempMonth, setTempMonth] = useState(1);
  const [tempDay, setTempDay] = useState(1);
  // 滚轮 ScrollView ref
  const yearScrollRef = useRef<ScrollView>(null);
  const monthScrollRef = useRef<ScrollView>(null);
  const dayScrollRef = useRef<ScrollView>(null);

  // 初始化表单
  useEffect(() => {
    if (user) {
      setForm({
        username: user.username || '',
        bio: user.bio || '',
        gender: user.gender || '',
        birthday: user.birthday || '',
        location: user.location || '',
      });
      // 初始化生日临时状态
      if (user.birthday) {
        const parts = user.birthday.split('-');
        if (parts.length === 3) {
          setTempYear(parseInt(parts[0]));
          setTempMonth(parseInt(parts[1]));
          setTempDay(parseInt(parts[2]));
        }
      }
    }
    // 加载本地头像和封面
    Promise.all([
      AsyncStorage.getItem(USER_AVATAR_KEY),
      AsyncStorage.getItem(USER_COVER_KEY),
    ]).then(([avatar, cover]) => {
      if (avatar) setAvatarUri(avatar);
      if (cover) setCoverUri(cover);
    });
  }, [user]);

  // 打开生日选择弹窗
  const openBirthdayModal = () => {
    let y: number, m: number, d: number;
    if (form.birthday) {
      const parts = form.birthday.split('-');
      if (parts.length === 3) {
        y = parseInt(parts[0]);
        m = parseInt(parts[1]);
        d = parseInt(parts[2]);
      } else {
        const now = new Date();
        y = now.getFullYear();
        m = now.getMonth() + 1;
        d = now.getDate();
      }
    } else {
      const now = new Date();
      y = now.getFullYear();
      m = now.getMonth() + 1;
      d = now.getDate();
    }
    setTempYear(y);
    setTempMonth(m);
    setTempDay(d);
    setShowBirthdayModal(true);

    // 延迟滚动到选中位置（等待 Modal 渲染完成）
    setTimeout(() => {
      const currentYear = new Date().getFullYear();
      const yearIndex = y - (currentYear - 80);
      yearScrollRef.current?.scrollTo({ y: yearIndex * 40, animated: false });
      monthScrollRef.current?.scrollTo({ y: (m - 1) * 40, animated: false });
      dayScrollRef.current?.scrollTo({ y: (d - 1) * 40, animated: false });
    }, 100);
  };

  // 确认生日选择
  const confirmBirthday = () => {
    const monthStr = String(tempMonth).padStart(2, '0');
    const dayStr = String(tempDay).padStart(2, '0');
    setForm({ ...form, birthday: `${tempYear}-${monthStr}-${dayStr}` });
    setShowBirthdayModal(false);
  };

  // 获取某年某月的天数
  const getDaysInMonth = (year: number, month: number) => {
    return new Date(year, month, 0).getDate();
  };

  // 资料完成度计算
  const completionPercent = useCallback(() => {
    let filled = 0;
    const fields: (keyof ProfileForm)[] = ['username', 'bio', 'gender', 'birthday', 'location'];
    fields.forEach((f) => {
      if (form[f] && form[f].trim()) filled++;
    });
    if (avatarUri) filled++;
    return Math.round((filled / (fields.length + 1)) * 100);
  }, [form, avatarUri]);

  // 选择头像 - 拍照或相册
  const pickAvatar = async (useCamera: boolean) => {
    setShowAvatarModal(false);
    try {
      if (useCamera) {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('提示', '需要相机权限才能拍照');
          return;
        }
      } else {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('提示', '需要相册权限才能选择照片');
          return;
        }
      }

      const result = useCamera
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.8,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.8,
          });

      if (!result.canceled && result.assets[0]) {
        const uri = result.assets[0].uri;
        setAvatarUri(uri);
        await AsyncStorage.setItem(USER_AVATAR_KEY, uri);
        Toast.show({ type: 'success', text1: '头像更新成功' });
      }
    } catch (error) {
      console.error('选择头像失败:', error);
      Toast.show({ type: 'error', text1: '选择头像失败，请重试' });
    }
  };

  // 选择封面 - 拍照或相册
  const pickCover = async (useCamera: boolean) => {
    setShowCoverModal(false);
    try {
      if (useCamera) {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('提示', '需要相机权限才能拍照');
          return;
        }
      } else {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('提示', '需要相册权限才能选择封面');
          return;
        }
      }

      const result = useCamera
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            aspect: [16, 9],
            quality: 0.8,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            aspect: [16, 9],
            quality: 0.8,
          });

      if (!result.canceled && result.assets[0]) {
        const uri = result.assets[0].uri;
        setCoverUri(uri);
        await AsyncStorage.setItem(USER_COVER_KEY, uri);
        Toast.show({ type: 'success', text1: '封面更新成功' });
      }
    } catch (error) {
      console.error('选择封面失败:', error);
      Toast.show({ type: 'error', text1: '选择封面失败，请重试' });
    }
  };

  // 保存资料
  const handleSave = async () => {
    if (!token) {
      Toast.show({ type: 'error', text1: '请先登录' });
      return;
    }
    if (!form.username.trim()) {
      Toast.show({ type: 'error', text1: '请输入用户名' });
      return;
    }

    setIsSaving(true);
    try {
      const body: Record<string, string | null> = {};
      if (form.username !== user?.username) body.username = form.username.trim();
      if (form.bio !== (user?.bio || '')) body.bio = form.bio.trim();
      if (form.gender !== (user?.gender || '')) body.gender = form.gender;
      if (form.birthday !== (user?.birthday || '')) body.birthday = form.birthday;
      if (form.location !== (user?.location || '')) body.location = form.location.trim();

      // 头像和封面已经实时保存到 AsyncStorage，这里检查表单是否有变更
      if (Object.keys(body).length === 0) {
        Toast.show({ type: 'info', text1: '没有修改任何内容' });
        setIsSaving(false);
        return;
      }

      const response = await fetch(`${API_BASE_URL}/api/v1/auth/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        Toast.show({ type: 'error', text1: '保存失败', text2: data.message || '请稍后重试' });
        setIsSaving(false);
        return;
      }

      // 更新本地状态
      if (data.data) {
        updateUser({
          username: data.data.username,
          bio: data.data.bio,
          gender: data.data.gender,
          birthday: data.data.birthday,
          location: data.data.location,
          avatar_url: data.data.avatar_url,
          cover_url: data.data.cover_url,
        } as any);
      }

      // 保存头像
      if (avatarUri) {
        await AsyncStorage.setItem(USER_AVATAR_KEY, avatarUri);
      }

      Toast.show({ type: 'success', text1: '资料更新成功' });
      router.back();
    } catch (error) {
      console.error('保存资料失败:', error);
      Toast.show({ type: 'error', text1: '网络错误，请稍后重试' });
    } finally {
      setIsSaving(false);
    }
  };

  // 渲染表单行
  const renderFormRow = (
    label: string,
    placeholder: string,
    value: string,
    onChangeText: (text: string) => void,
    options?: { icon?: string; multiline?: boolean; keyboardType?: 'default' | 'numeric'; rightElement?: React.ReactNode }
  ) => (
    <View style={s.formRow}>
      <Text style={s.formLabel}>{label}</Text>
      {options?.rightElement ? (
        <TouchableOpacity style={s.formInputRow} onPress={() => options.rightElement}>
          <Text style={[s.formInputText, !value && s.formPlaceholder]}>
            {value || placeholder}
          </Text>
          <FontAwesome6 name="chevron-right" size={12} color="#C0C0C0" />
        </TouchableOpacity>
      ) : (
        <TextInput
          style={[
            s.formInput,
            options?.multiline && s.formInputMultiline,
          ]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#C0C0C0"
          multiline={options?.multiline}
          keyboardType={options?.keyboardType || 'default'}
        />
      )}
      {options?.icon && (
        <FontAwesome6 name={options.icon as any} size={12} color="#C0C0C0" style={s.formIcon} />
      )}
    </View>
  );

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <KeyboardAvoidingView
        style={s.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView style={s.scroll} showsVerticalScrollIndicator={false}>
          {/* ===== 顶部封面区域 ===== */}
          <View style={s.coverSection}>
            {/* 封面背景 */}
            <View style={s.coverContainer}>
              {coverUri ? (
                <Image source={{ uri: coverUri }} style={s.coverImage} />
              ) : (
                <LinearGradient
                  colors={palette.gradientColors}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={s.coverGradient}
                />
              )}

              {/* 顶部操作栏 */}
              <View style={s.coverTopBar}>
                <TouchableOpacity style={s.backBtn} onPress={() => router.back()}>
                  <FontAwesome6 name="chevron-left" size={16} color="#fff" />
                </TouchableOpacity>
                <TouchableOpacity style={s.changeCoverBtn} onPress={() => setShowCoverModal(true)}>
                  <FontAwesome6 name="camera" size={12} color="#fff" />
                  <Text style={s.changeCoverText}>更换封面</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* 头像 - 居中覆盖在封面上 */}
            <View style={s.avatarSection}>
              <TouchableOpacity onPress={() => setShowAvatarModal(true)} activeOpacity={0.8}>
                <View style={s.avatarWrapper}>
                  {avatarUri ? (
                    <Image source={{ uri: avatarUri }} style={s.avatar} />
                  ) : (
                    <View style={[s.avatar, s.avatarPlaceholder, { backgroundColor: palette.accentLight }]}>
                      <FontAwesome6 name="user" size={40} color={palette.primary} />
                    </View>
                  )}
                  <View style={[s.avatarBadge, { backgroundColor: palette.primary }]}>
                    <FontAwesome6 name="camera" size={10} color="#fff" />
                  </View>
                </View>
                <Text style={[s.changeAvatarText, { color: palette.primary }]}>更换头像</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* ===== 资料完成度 ===== */}
          <View style={s.completionSection}>
            <View style={s.completionRow}>
              <Text style={s.completionLabel}>资料完成度</Text>
              <Text style={[s.completionPercent, { color: palette.primary }]}>{completionPercent()}%</Text>
            </View>
            <View style={s.progressBarBg}>
              <View style={[s.progressBarFill, { width: `${completionPercent()}%`, backgroundColor: palette.primary }]} />
            </View>
          </View>

          {/* ===== 信息表单 ===== */}
          <View style={s.formSection}>
            <Text style={s.sectionTitle}>基本信息</Text>

            {renderFormRow('名字', '请输入你的名字', form.username, (text) =>
              setForm({ ...form, username: text })
            )}

            {renderFormRow('简介', '介绍一下自己吧', form.bio, (text) =>
              setForm({ ...form, bio: text }),
              { multiline: true }
            )}

            {/* 性别 */}
            <View style={s.formRow}>
              <Text style={s.formLabel}>性别</Text>
              <TouchableOpacity
                style={s.formInputRow}
                onPress={() => setShowGenderModal(true)}
              >
                <Text style={[s.formInputText, !form.gender && s.formPlaceholder]}>
                  {GENDER_OPTIONS.find((g) => g.key === form.gender)?.label || '请选择性别'}
                </Text>
                <FontAwesome6 name="chevron-right" size={12} color="#C0C0C0" />
              </TouchableOpacity>
            </View>

            {/* 生日 - 点击选择 */}
            <View style={s.formRow}>
              <Text style={s.formLabel}>生日</Text>
              <TouchableOpacity
                style={s.formInputRow}
                onPress={openBirthdayModal}
              >
                <Text style={[s.formInputText, !form.birthday && s.formPlaceholder]}>
                  {form.birthday || '请选择生日'}
                </Text>
                <FontAwesome6 name="chevron-right" size={12} color="#C0C0C0" />
              </TouchableOpacity>
            </View>

            {renderFormRow('所在地', '请输入所在地', form.location, (text) =>
              setForm({ ...form, location: text })
            )}
          </View>

          {/* ===== 保存按钮 ===== */}
          <TouchableOpacity
            style={[s.saveBtn, { backgroundColor: palette.primary, shadowColor: palette.primary }, isSaving && s.saveBtnDisabled]}
            onPress={handleSave}
            disabled={isSaving}
            activeOpacity={0.8}
          >
            {isSaving ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={s.saveBtnText}>保存</Text>
            )}
          </TouchableOpacity>

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* ===== 性别选择弹窗 ===== */}
      <Modal
        visible={showGenderModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowGenderModal(false)}
      >
        <TouchableOpacity
          style={s.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowGenderModal(false)}
        >
          <View style={s.modalContent}>
            <Text style={s.modalTitle}>选择性别</Text>
            {GENDER_OPTIONS.map((opt) => (
              <TouchableOpacity
                key={opt.key}
                style={[
                  s.modalOption,
                  form.gender === opt.key && { backgroundColor: palette.accentLight },
                ]}
                onPress={() => {
                  setForm({ ...form, gender: opt.key });
                  setShowGenderModal(false);
                }}
              >
                <FontAwesome6
                  name={opt.icon}
                  size={18}
                  color={form.gender === opt.key ? palette.primary : '#666'}
                />
                <Text
                  style={[
                    s.modalOptionText,
                    form.gender === opt.key && { color: palette.primary, fontWeight: '500' as const },
                  ]}
                >
                  {opt.label}
                </Text>
                {form.gender === opt.key && (
                  <FontAwesome6 name="check" size={16} color={palette.primary} style={{ marginLeft: 'auto' }} />
                )}
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              style={s.modalCancelBtn}
              onPress={() => setShowGenderModal(false)}
            >
              <Text style={s.modalCancelText}>取消</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* ===== 头像选择弹窗 ===== */}
      <Modal
        visible={showAvatarModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAvatarModal(false)}
      >
        <TouchableOpacity
          style={s.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowAvatarModal(false)}
        >
          <View style={s.modalContent}>
            <Text style={s.modalTitle}>更换头像</Text>
            <TouchableOpacity
              style={s.pickOption}
              onPress={() => pickAvatar(true)}
            >
              <FontAwesome6 name="camera" size={20} color="#666" />
              <Text style={s.pickOptionText}>拍照</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={s.pickOption}
              onPress={() => pickAvatar(false)}
            >
              <FontAwesome6 name="image" size={20} color="#666" />
              <Text style={s.pickOptionText}>从相册选择</Text>
            </TouchableOpacity>
            {avatarUri && (
              <TouchableOpacity
                style={[s.pickOption, s.pickOptionLast]}
                onPress={async () => {
                  setShowAvatarModal(false);
                  setAvatarUri(null);
                  await AsyncStorage.removeItem(USER_AVATAR_KEY);
                  Toast.show({ type: 'success', text1: '头像已移除' });
                }}
              >
                <FontAwesome6 name="trash" size={20} color="#EF4444" />
                <Text style={[s.pickOptionText, { color: '#EF4444' }]}>移除头像</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[s.pickOption, s.pickOptionLast]}
              onPress={() => setShowAvatarModal(false)}
            >
              <Text style={[s.pickOptionText, { color: '#999' }]}>取消</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* ===== 封面选择弹窗 ===== */}
      <Modal
        visible={showCoverModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCoverModal(false)}
      >
        <TouchableOpacity
          style={s.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowCoverModal(false)}
        >
          <View style={s.modalContent}>
            <Text style={s.modalTitle}>更换封面</Text>
            <TouchableOpacity
              style={s.pickOption}
              onPress={() => pickCover(true)}
            >
              <FontAwesome6 name="camera" size={20} color="#666" />
              <Text style={s.pickOptionText}>拍照</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={s.pickOption}
              onPress={() => pickCover(false)}
            >
              <FontAwesome6 name="image" size={20} color="#666" />
              <Text style={s.pickOptionText}>从相册选择</Text>
            </TouchableOpacity>
            {coverUri && (
              <TouchableOpacity
                style={[s.pickOption, s.pickOptionLast]}
                onPress={async () => {
                  setShowCoverModal(false);
                  setCoverUri(null);
                  await AsyncStorage.removeItem(USER_COVER_KEY);
                  Toast.show({ type: 'success', text1: '已恢复默认封面' });
                }}
              >
                <FontAwesome6 name="trash" size={20} color="#EF4444" />
                <Text style={[s.pickOptionText, { color: '#EF4444' }]}>恢复默认</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[s.pickOption, s.pickOptionLast]}
              onPress={() => setShowCoverModal(false)}
            >
              <Text style={[s.pickOptionText, { color: '#999' }]}>取消</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* ===== 生日滚轮选择弹窗 ===== */}
      <Modal
        visible={showBirthdayModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowBirthdayModal(false)}
      >
        <TouchableOpacity
          style={s.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowBirthdayModal(false)}
        >
          <View
            style={s.modalContent}
            onStartShouldSetResponder={() => true}
          >
            <Text style={s.modalTitle}>选择生日</Text>

            {/* 年月日滚轮 */}
            <View style={s.birthdayPicker}>
              {/* 年 */}
              <View style={s.pickerColumn}>
                <Text style={s.pickerColumnLabel}>年</Text>
                <ScrollView
                  ref={yearScrollRef}
                  style={s.pickerScroll}
                  showsVerticalScrollIndicator={false}
                  snapToInterval={40}
                  decelerationRate="fast"
                  onScrollEndDrag={(e) => {
                    const y = e.nativeEvent.contentOffset.y;
                    const index = Math.round(y / 40);
                    const currentYear = new Date().getFullYear();
                    const year = currentYear - 80 + index;
                    if (year >= currentYear - 80 && year <= currentYear) {
                      setTempYear(year);
                      const maxDay = getDaysInMonth(year, tempMonth);
                      if (tempDay > maxDay) setTempDay(maxDay);
                    }
                  }}
                  onMomentumScrollEnd={(e) => {
                    const y = e.nativeEvent.contentOffset.y;
                    const index = Math.round(y / 40);
                    const currentYear = new Date().getFullYear();
                    const year = currentYear - 80 + index;
                    if (year >= currentYear - 80 && year <= currentYear) {
                      setTempYear(year);
                      const maxDay = getDaysInMonth(year, tempMonth);
                      if (tempDay > maxDay) setTempDay(maxDay);
                    }
                  }}
                >
                  <View style={{ height: 120 }} />
                  {Array.from({ length: 100 }, (_, i) => {
                    const currentYear = new Date().getFullYear();
                    const year = currentYear - 80 + i;
                    if (year > currentYear) return null;
                    const isSelected = year === tempYear;
                    return (
                      <View key={year} style={[s.pickerItem, isSelected && { backgroundColor: palette.accentLight, borderRadius: 8 }]}>
                        <Text style={[s.pickerItemText, isSelected && { fontSize: Math.round(20 * scale), color: palette.primary, fontWeight: 'bold' as const }]}>
                          {year}
                        </Text>
                      </View>
                    );
                  })}
                  <View style={{ height: 120 }} />
                </ScrollView>
              </View>

              {/* 月 */}
              <View style={s.pickerColumn}>
                <Text style={s.pickerColumnLabel}>月</Text>
                <ScrollView
                  ref={monthScrollRef}
                  style={s.pickerScroll}
                  showsVerticalScrollIndicator={false}
                  snapToInterval={40}
                  decelerationRate="fast"
                  onScrollEndDrag={(e) => {
                    const y = e.nativeEvent.contentOffset.y;
                    const index = Math.round(y / 40);
                    const month = index + 1;
                    if (month >= 1 && month <= 12) {
                      setTempMonth(month);
                      const maxDay = getDaysInMonth(tempYear, month);
                      if (tempDay > maxDay) setTempDay(maxDay);
                    }
                  }}
                  onMomentumScrollEnd={(e) => {
                    const y = e.nativeEvent.contentOffset.y;
                    const index = Math.round(y / 40);
                    const month = index + 1;
                    if (month >= 1 && month <= 12) {
                      setTempMonth(month);
                      const maxDay = getDaysInMonth(tempYear, month);
                      if (tempDay > maxDay) setTempDay(maxDay);
                    }
                  }}
                >
                  <View style={{ height: 120 }} />
                  {Array.from({ length: 12 }, (_, i) => {
                    const month = i + 1;
                    const isSelected = month === tempMonth;
                    return (
                      <View key={month} style={[s.pickerItem, isSelected && { backgroundColor: palette.accentLight, borderRadius: 8 }]}>
                        <Text style={[s.pickerItemText, isSelected && { fontSize: Math.round(20 * scale), color: palette.primary, fontWeight: 'bold' as const }]}>
                          {String(month).padStart(2, '0')}
                        </Text>
                      </View>
                    );
                  })}
                  <View style={{ height: 120 }} />
                </ScrollView>
              </View>

              {/* 日 */}
              <View style={s.pickerColumn}>
                <Text style={s.pickerColumnLabel}>日</Text>
                <ScrollView
                  ref={dayScrollRef}
                  style={s.pickerScroll}
                  showsVerticalScrollIndicator={false}
                  snapToInterval={40}
                  decelerationRate="fast"
                  onScrollEndDrag={(e) => {
                    const y = e.nativeEvent.contentOffset.y;
                    const index = Math.round(y / 40);
                    const day = index + 1;
                    const maxDay = getDaysInMonth(tempYear, tempMonth);
                    if (day >= 1 && day <= maxDay) {
                      setTempDay(day);
                    }
                  }}
                  onMomentumScrollEnd={(e) => {
                    const y = e.nativeEvent.contentOffset.y;
                    const index = Math.round(y / 40);
                    const day = index + 1;
                    const maxDay = getDaysInMonth(tempYear, tempMonth);
                    if (day >= 1 && day <= maxDay) {
                      setTempDay(day);
                    }
                  }}
                >
                  <View style={{ height: 120 }} />
                  {Array.from({ length: getDaysInMonth(tempYear, tempMonth) }, (_, i) => {
                    const day = i + 1;
                    const isSelected = day === tempDay;
                    return (
                      <View key={day} style={[s.pickerItem, isSelected && { backgroundColor: palette.accentLight, borderRadius: 8 }]}>
                        <Text style={[s.pickerItemText, isSelected && { fontSize: Math.round(20 * scale), color: palette.primary, fontWeight: 'bold' as const }]}>
                          {String(day).padStart(2, '0')}
                        </Text>
                      </View>
                    );
                  })}
                  <View style={{ height: 120 }} />
                </ScrollView>
              </View>
            </View>

            {/* 按钮行 */}
            <View style={s.birthdayBtnRow}>
              <TouchableOpacity
                style={s.birthdayCancelBtn}
                onPress={() => setShowBirthdayModal(false)}
              >
                <Text style={s.birthdayCancelText}>取消</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.birthdayConfirmBtn, { backgroundColor: palette.primary }]}
                onPress={confirmBirthday}
              >
                <Text style={s.birthdayConfirmText}>确定</Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

const makeStyles = (scale: number) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F7',
  },
  flex: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },

  // ===== 封面区域 =====
  coverSection: {
    position: 'relative',
  },
  coverContainer: {
    height: 200,
    position: 'relative',
  },
  coverGradient: {
    flex: 1,
  },
  coverImage: {
    flex: 1,
    resizeMode: 'cover',
  },
  coverTopBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 50 : 16,
    paddingBottom: 8,
  },
  backBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(0,0,0,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  changeCoverBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  changeCoverText: {
    color: '#fff',
    fontSize: Math.round(12 * scale),
  },

  // ===== 头像区域 =====
  avatarSection: {
    alignItems: 'center',
    marginTop: -50,
    marginBottom: 16,
  },
  avatarWrapper: {
    position: 'relative',
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 3,
    borderColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 4,
  },
  avatar: {
    width: 90,
    height: 90,
    borderRadius: 45,
  },
  avatarPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  changeAvatarText: {
    fontSize: Math.round(12 * scale),
    marginTop: 8,
    textAlign: 'center',
  },

  // ===== 完成度 =====
  completionSection: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  completionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  completionLabel: {
    fontSize: Math.round(14 * scale),
    color: '#333',
    fontWeight: '500',
  },
  completionPercent: {
    fontSize: Math.round(14 * scale),
    fontWeight: 'bold',
  },
  progressBarBg: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#F0F0F0',
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },

  // ===== 表单 =====
  formSection: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    borderRadius: 12,
    padding: 4,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: Math.round(13 * scale),
    color: '#999',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 6,
  },
  formRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#F0F0F0',
  },
  formLabel: {
    fontSize: Math.round(15 * scale),
    color: '#333',
    width: 70,
  },
  formInput: {
    flex: 1,
    fontSize: Math.round(15 * scale),
    color: '#333',
    textAlign: 'right',
    padding: 0,
  },
  formInputMultiline: {
    minHeight: 44,
    textAlignVertical: 'center',
  },
  formInputRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
  },
  formInputText: {
    fontSize: Math.round(15 * scale),
    color: '#333',
  },
  formPlaceholder: {
    color: '#C0C0C0',
  },
  formIcon: {
    marginLeft: 8,
  },

  // ===== 保存按钮 =====
  saveBtn: {
    marginHorizontal: 16,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  saveBtnDisabled: {
    opacity: 0.6,
  },
  saveBtnText: {
    fontSize: Math.round(16 * scale),
    color: '#fff',
    fontWeight: '600',
  },

  // ===== 性别弹窗 =====
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 20,
    paddingBottom: Platform.OS === 'ios' ? 34 : 20,
    paddingHorizontal: 20,
  },
  modalTitle: {
    fontSize: Math.round(16 * scale),
    fontWeight: '600',
    color: '#333',
    textAlign: 'center',
    marginBottom: 16,
  },
  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  modalOptionActive: {
    backgroundColor: '#FDF3D0',
  },
  modalOptionText: {
    fontSize: Math.round(15 * scale),
    color: '#333',
  },
  modalOptionTextActive: {
    color: '#D4A853',
    fontWeight: '500',
  },
  modalCancelBtn: {
    marginTop: 8,
    paddingVertical: 14,
    borderRadius: 10,
    backgroundColor: '#F5F5F5',
    alignItems: 'center',
  },
  modalCancelText: {
    fontSize: Math.round(15 * scale),
    color: '#999',
  },

  // ===== 图片选择弹窗选项（头像/封面共用） =====
  pickOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
  },
  pickOptionLast: {
    borderBottomWidth: 0,
    justifyContent: 'center',
    marginTop: 4,
  },
  pickOptionText: {
    fontSize: Math.round(15 * scale),
    color: '#333',
  },

  // ===== 生日滚轮选择器 =====
  birthdayPicker: {
    flexDirection: 'row',
    height: 200,
    marginBottom: 16,
  },
  pickerColumn: {
    flex: 1,
    alignItems: 'center',
  },
  pickerColumnLabel: {
    fontSize: Math.round(12 * scale),
    color: '#999',
    marginBottom: 4,
  },
  pickerScroll: {
    flex: 1,
    width: '100%',
  },
  pickerItem: {
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pickerItemSelected: {
    borderRadius: 8,
  },
  pickerItemText: {
    fontSize: Math.round(16 * scale),
    color: '#999',
  },
  pickerItemTextSelected: {
    fontSize: Math.round(20 * scale),
    fontWeight: 'bold',
  },
  birthdayBtnRow: {
    flexDirection: 'row',
    gap: 12,
  },
  birthdayCancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F5F5F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  birthdayCancelText: {
    fontSize: Math.round(15 * scale),
    color: '#666',
    fontWeight: '500',
  },
  birthdayConfirmBtn: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  birthdayConfirmText: {
    fontSize: Math.round(15 * scale),
    color: '#fff',
    fontWeight: '600',
  },
});
