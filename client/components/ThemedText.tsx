import React from 'react';
import { Text, TextProps, TextStyle } from 'react-native';
import { useTheme } from '@/hooks/useTheme';
import { useFontSize } from '@/contexts/FontSizeContext';
import { Typography } from '@/constants/theme';

type TypographyVariant = keyof typeof Typography;

interface ThemedTextProps extends TextProps {
  variant?: TypographyVariant;
  color?: string;
}

export function ThemedText({
  variant = 'body',
  color,
  style,
  children,
  ...props
}: ThemedTextProps) {
  const { theme } = useTheme();
  const { scale } = useFontSize();
  const typographyStyle = Typography[variant];

  const textStyle: TextStyle = {
    ...typographyStyle,
    fontSize: typographyStyle.fontSize ? Math.round(typographyStyle.fontSize * scale) : undefined,
    lineHeight: typographyStyle.lineHeight ? Math.round(typographyStyle.lineHeight * scale) : undefined,
    color: color ?? theme.textPrimary,
  };

  return (
    <Text style={[textStyle, style]} {...props}>
      {children}
    </Text>
  );
}
