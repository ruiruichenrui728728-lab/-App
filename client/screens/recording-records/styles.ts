import { StyleSheet } from 'react-native';
import { Spacing, BorderRadius, Theme } from '@/constants/theme';

export const createStyles = (theme: Theme) => {
  return StyleSheet.create({
    container: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
    },
    header: {
      paddingHorizontal: Spacing.lg,
      paddingTop: Spacing.xl,
      paddingBottom: Spacing.md,
    },
    scrollContainer: {
      flex: 1,
    },
    scrollContent: {
      padding: Spacing.lg,
      paddingBottom: 120,
    },
    shadowDark: {
      shadowColor: '#D1D9E6',
      shadowOffset: { width: 6, height: 6 },
      shadowOpacity: 0.7,
      shadowRadius: 8,
      borderRadius: 24,
      marginBottom: 16,
      position: 'relative',
    },
    cardContainer: {
      marginBottom: 16,
    },
    deleteButton: {
      position: 'absolute',
      top: 8,
      right: 8,
      zIndex: 10,
      backgroundColor: '#F0F0F3',
      padding: 8,
      borderRadius: 20,
      minWidth: 36,
      minHeight: 36,
      justifyContent: 'center',
      alignItems: 'center',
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
    emptyContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      paddingVertical: Spacing['6xl'],
    },
    emptyText: {
      marginTop: Spacing.lg,
      fontSize: 16,
    },
    emptyHint: {
      marginTop: Spacing.sm,
    },
    emptyButton: {
      marginTop: Spacing.xl,
      paddingHorizontal: Spacing['2xl'],
      paddingVertical: Spacing.md,
      borderRadius: BorderRadius.full,
    },
    recordHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: Spacing.md,
    },
    recordHeaderLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: Spacing.xs,
    },
    recordBody: {
      marginBottom: Spacing.md,
    },
    recordFooter: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    keywordsContainer: {
      flexDirection: 'row',
      flexWrap: 'wrap',
    },
    keywordTag: {
      backgroundColor: `rgba(108, 99, 255, 0.1)`,
      borderRadius: 9999,
      paddingHorizontal: 12,
      paddingVertical: 4,
      marginRight: Spacing.xs,
      marginBottom: Spacing.xs,
    },
    unprocessedTag: {
      backgroundColor: '#FF9500',
      borderRadius: 9999,
      paddingHorizontal: 8,
      paddingVertical: 2,
      marginLeft: Spacing.xs,
    },
    audioIndicator: {
      backgroundColor: 'rgba(212, 165, 116, 0.2)',
      borderRadius: 9999,
      paddingHorizontal: 8,
      paddingVertical: 2,
      marginLeft: Spacing.xs,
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
    textInput: {
      fontSize: 16,
      lineHeight: 24,
      color: '#000000',
      minHeight: 100,
      textAlignVertical: 'top',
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
  });
};
