import React from 'react';
import { TouchableOpacity, Text, StyleSheet, TouchableOpacityProps, View } from 'react-native';
import { theme } from '../../theme';

interface ButtonProps extends TouchableOpacityProps {
  title: string;
  variant?: 'primary' | 'action' | 'login';
  icon?: React.ReactNode;
}

const Button: React.FC<ButtonProps> = ({ title, variant = 'primary', icon, style, ...props }) => {
  const variants = {
    primary: {
      container: {
        backgroundColor: theme.colors.primary,
        shadowColor: theme.colors.primary,
        shadowOpacity: 0.4,
        shadowRadius: 5,
      },
      text: {
        color: theme.colors.textPrimary,
      },
    },
    action: {
      container: {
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
      text: {
        fontSize: theme.typography.fontSizes.s,
        fontWeight: theme.typography.fontWeights.semiBold as '600',
        color: theme.colors.textPrimary,
        textAlign: 'center',
      },
    },
    login: {
      // A dark, sleek, futuristic button with a sharper, more subtle highlight
      container: {
        backgroundColor: 'rgba(17, 24, 39, 0.75)',
        borderWidth: 1,
        borderColor: theme.colors.primary,
        shadowColor: theme.colors.primary,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.5,
        shadowRadius: 6,
        elevation: 5,
      },
      text: {
        color: theme.colors.primary,
        fontWeight: theme.typography.fontWeights.semiBold as '600',
        textShadowColor: theme.colors.primary,
        textShadowOffset: { width: 0, height: 0 },
        textShadowRadius: 3,
      },
    },
  };

  const variantStyles = variants[variant] || variants.primary;

  const buttonStyle = [
    styles.base,
    variantStyles.container,
    style,
  ];

  const textStyle = [
    styles.textBase,
    variantStyles.text,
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
  iconContainer: {
    marginRight: theme.spacing.s,
  }
});

export default Button; 