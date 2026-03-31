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
  });
};
