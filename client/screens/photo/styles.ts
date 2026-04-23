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
    modeSelector: {
      flexDirection: 'row',
      backgroundColor: '#E8E8EB',
      borderRadius: 16,
      padding: 4,
    },
    modeButton: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 12,
      borderRadius: 12,
      gap: 8,
    },
    modeButtonActive: {
      backgroundColor: theme.primary,
    },
    modeButtonText: {
      fontWeight: '600',
    },
    languageSelector: {
      backgroundColor: '#E8E8EB',
      borderRadius: 16,
      padding: Spacing.md,
      marginTop: Spacing.md,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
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
    previewImage: {
      width: '100%',
      height: 300,
      borderRadius: 16,
      resizeMode: 'contain',
      marginBottom: Spacing.lg,
    },
    placeholder: {
      height: 300,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: Spacing.lg,
    },
    placeholderText: {
      marginTop: Spacing.md,
    },
    buttonContainer: {
      flexDirection: 'row',
      justifyContent: 'space-around',
    },
    actionButton: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderRadius: 12,
      backgroundColor: '#FFFFFF',
      gap: 8,
    },
    processButton: {
      backgroundColor: theme.primary,
    },
    processButtonDisabled: {
      opacity: 0.6,
    },
    buttonText: {
      fontWeight: '600',
    },
    sectionHeader: {
      marginTop: Spacing.xl,
      marginBottom: Spacing.md,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    // 生成题目相关样式
    knowledgeInput: {
      marginTop: Spacing.md,
      marginBottom: Spacing.md,
    },
    knowledgeTextInput: {
      marginTop: 8,
      borderWidth: 1,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 15,
      backgroundColor: '#FFFFFF',
    },
    downloadButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 14,
      borderRadius: 16,
      marginBottom: Spacing.lg,
      gap: 8,
    },
    downloadButtonText: {
      fontWeight: '600',
    },
    questionCard: {
      backgroundColor: '#F0F0F3',
      borderRadius: 16,
      marginBottom: 12,
      overflow: 'hidden',
      shadowColor: '#D1D9E6',
      shadowOffset: { width: 4, height: 4 },
      shadowOpacity: 0.5,
      shadowRadius: 6,
    },
    questionHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: 16,
    },
    questionTitleContainer: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 8,
    },
    questionTypeBadge: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
    },
    questionTitle: {
      flex: 1,
      fontWeight: '500',
    },
    optionsContainer: {
      paddingHorizontal: 16,
      paddingBottom: 12,
    },
    optionText: {
      marginBottom: 4,
    },
    answerContainer: {
      padding: 16,
      borderTopWidth: 1,
      borderTopColor: '#E8E8EB',
    },
    loadingAnswer: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    answerHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginBottom: 8,
    },
    answerLabel: {
      fontWeight: '600',
    },
    // 生成题目按钮
    generateButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 14,
      borderRadius: 16,
      marginTop: 16,
      gap: 8,
    },
    generateButtonText: {
      fontWeight: '600',
    },
    retryButton: {
      paddingHorizontal: 24,
      paddingVertical: 12,
      borderRadius: 12,
      marginTop: 16,
    },
  });
};
