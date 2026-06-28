import { StyleSheet } from 'react-native';
import { Spacing, BorderRadius, Theme } from '@/constants/theme';

export const createStyles = (theme: Theme) => {
  return StyleSheet.create({
    scrollContent: {
      flexGrow: 1,
      paddingHorizontal: Spacing.lg,
      paddingTop: Spacing.xl,
      paddingBottom: 120,
    },
    header: {
      marginBottom: Spacing.xl,
    },
    headerContent: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
    },
    headerLeft: {
      flex: 1,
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
      marginLeft: Spacing.md,
    },
    shadowDark: {
      shadowColor: '#D1D9E6',
      shadowOffset: { width: 6, height: 6 },
      shadowOpacity: 0.7,
      shadowRadius: 8,
      borderRadius: 24,
      marginBottom: 16,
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
    recordingArea: {
      alignItems: 'center',
      paddingVertical: Spacing.xl,
    },
    recordButton: {
      width: 80,
      height: 80,
      borderRadius: 40,
      backgroundColor: '#FFFFFF',
      shadowColor: '#D1D9E6',
      shadowOffset: { width: 6, height: 6 },
      shadowOpacity: 0.7,
      shadowRadius: 8,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: Spacing.lg,
    },
    recordButtonActive: {
      backgroundColor: theme.primary,
    },
    recordingInfo: {
      alignItems: 'center',
    },
    statusText: {
      marginTop: Spacing.sm,
    },
    sectionTitle: {
      marginBottom: Spacing.md,
    },
    languageSelector: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: '#E8E8EB',
      borderRadius: 16,
      padding: Spacing.md,
      gap: Spacing.md,
    },
    languageInfo: {
      flex: 1,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.5)',
      justifyContent: 'flex-end',
    },
    modalContent: {
      backgroundColor: '#F0F0F3',
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      maxHeight: '70%',
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: Spacing.lg,
      borderBottomWidth: 1,
      borderBottomColor: '#D1D9E6',
    },
    languageList: {
      padding: Spacing.md,
    },
    languageItem: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: Spacing.md,
      borderRadius: 12,
      marginBottom: Spacing.sm,
    },
    languageItemSelected: {
      backgroundColor: `rgba(108, 99, 255, 0.1)`,
    },
    sectionHeader: {
      marginTop: Spacing.xl,
      marginBottom: Spacing.md,
    },
    keywordsContainer: {
      flexDirection: 'row',
      flexWrap: 'wrap',
    },
    keywordTag: {
      backgroundColor: `rgba(108, 99, 255, 0.1)`,
      borderRadius: 9999,
      paddingHorizontal: 14,
      paddingVertical: 6,
      marginRight: Spacing.sm,
      marginBottom: Spacing.sm,
    },
    segmentItem: {
      marginBottom: Spacing.md,
      paddingBottom: Spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: '#D1D9E6',
    },
    sectionHeaderContent: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    recordingIndicator: {
      width: 24,
      height: 24,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pulsingDot: {
      width: 12,
      height: 12,
      borderRadius: 6,
      backgroundColor: '#FF4444',
    },
    realtimeContainer: {
      minHeight: 200,
      padding: 0,
    },
    emptyRealtime: {
      flex: 1,
      minHeight: 200,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emptyHint: {
      fontSize: 18,
      fontWeight: '600',
      marginBottom: 8,
    },
    emptySubHint: {
      fontSize: 14,
      opacity: 0.7,
    },
    realtimeScroll: {
      flex: 1,
      maxHeight: 300,
    },
    realtimeScrollContent: {
      padding: Spacing.md,
    },
    liveIndicator: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: Spacing.md,
      paddingVertical: Spacing.sm,
      marginBottom: Spacing.sm,
    },
    segmentItemLatest: {
      backgroundColor: `rgba(108, 99, 255, 0.05)`,
      borderRadius: 12,
      padding: Spacing.md,
      marginBottom: Spacing.sm,
      borderLeftWidth: 3,
      borderLeftColor: theme.primary,
    },
    segmentText: {
      lineHeight: 22,
    },
    interimItem: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      marginTop: Spacing.sm,
      paddingHorizontal: Spacing.md,
      paddingVertical: Spacing.sm,
      backgroundColor: `rgba(108, 99, 255, 0.08)`,
      borderRadius: 12,
    },
    interimText: {
      flex: 1,
      lineHeight: 22,
      fontStyle: 'italic',
    },
    // AI 对话样式
    chatContainer: {
      borderRadius: 16,
      overflow: 'hidden',
      maxHeight: 380,
    },
    quickQuestions: {
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    quickQuestionChip: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 16,
      marginRight: 8,
    },
    chatHistory: {
      maxHeight: 200,
      padding: 12,
    },
    chatEmpty: {
      alignItems: 'center',
      paddingVertical: 16,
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
      backgroundColor: '#FFFFFF',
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
    // 处理中卡片
    processingCard: {
      marginTop: Spacing.lg,
    },
    processingContainer: {
      alignItems: 'center',
      paddingVertical: 40,
    },
    processingSpinner: {
      width: 48,
      height: 48,
      borderRadius: 24,
      borderWidth: 4,
      borderColor: '#E8E8EB',
      borderTopColor: theme.primary,
    },
    // 结果选项卡
    resultTabs: {
      flexDirection: 'row',
      marginTop: Spacing.lg,
      backgroundColor: '#E8E8EB',
      borderRadius: 16,
      padding: 4,
    },
    resultTab: {
      flex: 1,
      flexDirection: 'column',
      alignItems: 'center',
      paddingVertical: 8,
      borderRadius: 12,
      gap: 4,
    },
    resultTabActive: {
      backgroundColor: '#FFFFFF',
      shadowColor: '#D1D9E6',
      shadowOffset: { width: 1, height: 1 },
      shadowOpacity: 0.3,
      shadowRadius: 3,
    },
    resultTabLabel: {
      fontSize: 11,
    },
    resultSectionTitle: {
      marginBottom: Spacing.md,
    },
    resultText: {
      lineHeight: 24,
    },
  });
};
