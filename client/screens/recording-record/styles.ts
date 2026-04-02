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
