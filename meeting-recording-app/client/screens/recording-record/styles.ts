import { StyleSheet } from 'react-native';
import { Spacing, BorderRadius, Theme } from '@/constants/theme';

export const createStyles = (theme: Theme) => {
  return StyleSheet.create({
    container: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
    },
    scrollContainer: {
      flex: 1,
    },
    scrollContent: {
      padding: Spacing.lg,
      paddingBottom: 120,
    },
    headerActions: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: Spacing.lg,
      paddingTop: Spacing.xl,
      paddingBottom: Spacing.md,
    },
    headerButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: '#FFFFFF',
      shadowColor: '#D1D9E6',
      shadowOffset: { width: 2, height: 2 },
      shadowOpacity: 0.3,
      shadowRadius: 4,
      justifyContent: 'center',
      alignItems: 'center',
    },
    statusContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: 'rgba(255, 149, 0, 0.1)',
      borderRadius: 12,
      padding: Spacing.md,
      marginBottom: Spacing.lg,
    },
    statusText: {
      marginLeft: Spacing.sm,
      flex: 1,
    },
    actionButtonsContainer: {
      flexDirection: 'row',
      gap: Spacing.md,
      marginBottom: Spacing.xl,
    },
    actionButton: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: Spacing.md,
      borderRadius: 16,
      gap: Spacing.sm,
    },
    actionButtonPrimary: {
      backgroundColor: theme.primary,
      shadowColor: theme.primary,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 8,
      elevation: 4,
    },
    actionButtonSecondary: {
      backgroundColor: '#FFFFFF',
      shadowColor: '#D1D9E6',
      shadowOffset: { width: 2, height: 2 },
      shadowOpacity: 0.3,
      shadowRadius: 4,
    },
    actionButtonDisabled: {
      opacity: 0.5,
    },
    actionButtonText: {
      fontSize: 14,
      fontWeight: '600',
    },
    section: {
      marginBottom: Spacing.xl,
    },
    sectionHeader: {
      marginBottom: Spacing.md,
    },
    sectionHeaderContent: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    shadowDark: {
      shadowColor: '#D1D9E6',
      shadowOffset: { width: 6, height: 6 },
      shadowOpacity: 0.7,
      shadowRadius: 8,
      borderRadius: 24,
    },
    shadowLight: {
      shadowColor: '#FFFFFF',
      shadowOffset: { width: -6, height: -6 },
      shadowOpacity: 0.9,
      shadowRadius: 8,
      backgroundColor: '#F0F0F3',
      borderRadius: 24,
      padding: 20,
    },
    textInput: {
      fontSize: 16,
      lineHeight: 24,
      color: '#000000',
      minHeight: 100,
      textAlignVertical: 'top',
    },
    mindmapInput: {
      minHeight: 150,
      fontFamily: 'monospace',
    },
    languageButtons: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: Spacing.sm,
      marginBottom: Spacing.md,
    },
    languageButton: {
      backgroundColor: '#E8E8EB',
      borderRadius: 16,
      paddingHorizontal: 14,
      paddingVertical: 8,
    },
    languageButtonActive: {
      backgroundColor: theme.primary,
    },
    languageButtonDisabled: {
      opacity: 0.5,
    },
    translatingContainer: {
      alignItems: 'center',
      paddingVertical: Spacing.lg,
    },
    translatingText: {
      marginTop: Spacing.md,
      fontSize: 16,
      fontWeight: '600',
    },
    translationResult: {
      fontSize: 18,
      lineHeight: 28,
      color: '#000000',
    },
    // 录音播放器样式
    audioPlayerContainer: {
      marginBottom: Spacing.xl,
    },
    audioPlayer: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: '#FFFFFF',
      borderRadius: 24,
      padding: 16,
      shadowColor: '#D1D9E6',
      shadowOffset: { width: 6, height: 6 },
      shadowOpacity: 0.7,
      shadowRadius: 8,
    },
    playButton: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: theme.primary,
      justifyContent: 'center',
      alignItems: 'center',
    },
    progressContainer: {
      flex: 1,
      marginHorizontal: 16,
    },
    progressBar: {
      height: 6,
      backgroundColor: '#E8E8EB',
      borderRadius: 3,
      overflow: 'hidden',
    },
    progressFill: {
      height: '100%',
      backgroundColor: theme.primary,
      borderRadius: 3,
    },
    timeContainer: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: 4,
    },
    downloadAudioButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: '#F0F0F3',
      justifyContent: 'center',
      alignItems: 'center',
    },
    // 对话样式
    chatContainer: {
      marginTop: 12,
      borderRadius: 12,
      overflow: 'hidden',
      maxHeight: 400,
    },
    chatHistory: {
      maxHeight: 280,
      padding: 12,
    },
    chatEmpty: {
      alignItems: 'center',
      paddingVertical: 20,
    },
    chatMessage: {
      maxWidth: '80%',
      padding: 10,
      borderRadius: 12,
      marginBottom: 8,
    },
    chatUserMessage: {
      backgroundColor: theme.primary,
      alignSelf: 'flex-end',
      borderBottomRightRadius: 4,
    },
    chatAssistantMessage: {
      backgroundColor: theme.background,
      alignSelf: 'flex-start',
      borderBottomLeftRadius: 4,
    },
    chatInputContainer: {
      flexDirection: 'row',
      padding: 8,
      gap: 8,
    },
    chatInput: {
      flex: 1,
      borderRadius: 20,
      paddingHorizontal: 16,
      paddingVertical: 10,
      fontSize: 15,
    },
    chatSendButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      justifyContent: 'center',
      alignItems: 'center',
    },
    sectionTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    chatSubtitle: {
      marginTop: 4,
      fontSize: 14,
    },
    // 导入到学习任务弹窗样式
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    importModal: {
      width: '85%',
      borderRadius: 20,
      padding: 24,
    },
    importModalTitle: {
      fontSize: 20,
      fontWeight: '600',
      color: '#000',
      textAlign: 'center',
      marginBottom: 8,
    },
    importModalSubtitle: {
      textAlign: 'center',
      marginBottom: 20,
    },
    importField: {
      marginBottom: 16,
    },
    importInput: {
      marginTop: 8,
      borderWidth: 1,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 15,
    },
    importTags: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      marginTop: 8,
      gap: 8,
    },
    importTag: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 16,
    },
    importButtons: {
      flexDirection: 'row',
      gap: 12,
      marginTop: 8,
    },
    importButton: {
      flex: 1,
      paddingVertical: 14,
      borderRadius: 12,
      alignItems: 'center',
    },
  });
};
