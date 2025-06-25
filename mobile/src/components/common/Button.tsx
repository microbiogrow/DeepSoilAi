import React from 'react';
import { TouchableOpacity, Text, StyleSheet, TouchableOpacityProps, View } from 'react-native';
import { theme } from '../../theme';

interface ButtonProps extends TouchableOpacityProps {
  title: string;
  variant?: 'primary' | 'action' | 'login';
  icon?: React.ReactNode;
}

const Button: React.FC<ButtonProps> = ({ title, variant = 'primary', icon, style, ...props }) => {
  const buttonStyle = [
    styles.base,
    variant === 'primary' && styles.primaryButton,
    variant === 'action' && styles.actionButton,
    variant === 'login' && styles.loginButton,
    style,
  ];

  const textStyle = [
    styles.textBase,
    variant === 'primary' && styles.primaryButtonText,
    variant === 'action' && styles.actionText,
    variant === 'login' && styles.loginButtonText,
  ];

  return (
    <TouchableOpacity style={buttonStyle} {...props}>
      {icon && <View style={styles.iconContainer}>{icon}</View>}
      <Text style={textStyle}>{title}</Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  base: {
    borderRadius: theme.getResponsiveValue(theme.radius.m, theme.radius.l, theme.radius.xl),
    padding: theme.getResponsiveValue(12, 16, 20),
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 8,
  },
  textBase: {
    fontSize: theme.typography.fontSizes.l,
    fontWeight: theme.typography.fontWeights.bold as '700',
  },
  primaryButton: {
    backgroundColor: theme.colors.primary,
    shadowColor: theme.colors.primary,
  },
  primaryButtonText: {
    color: theme.colors.textPrimary,
  },
  actionButton: {
    backgroundColor: theme.palette.slateTransparentLight,
    width: '48%',
    minHeight: theme.getResponsiveValue(70, 80, 90),
    borderWidth: 1,
    borderColor: theme.colors.borderPrimary,
    shadowColor: theme.colors.primary,
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 3,
    marginBottom: theme.getResponsiveValue(theme.spacing.s, theme.spacing.m, theme.spacing.l),
    flexDirection: 'column', // For icon on top of text
  },
  actionText: {
    fontSize: theme.typography.fontSizes.s,
    fontWeight: theme.typography.fontWeights.semiBold as '600',
    color: theme.colors.textPrimary,
    textAlign: 'center',
  },
  loginButton: {
    backgroundColor: '#7c3aed',
    paddingVertical: theme.getResponsiveValue(16, 20, 24),
    paddingHorizontal: theme.getResponsiveValue(32, 40, 48),
    borderWidth: 1,
    borderColor: 'rgba(168,85,247,0.5)',
    shadowColor: '#a855f7',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 15,
    elevation: 6,
    marginBottom: theme.spacing.xl,
  },
  loginButtonText: {
    color: '#ffffff',
    fontSize: theme.typography.fontSizes.l,
    fontWeight: theme.typography.fontWeights.semiBold as '600',
    textShadowColor: '#a855f7',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 4,
  },
  iconContainer: {
    marginRight: theme.spacing.s,
  }
});

export default Button; 