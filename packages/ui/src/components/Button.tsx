import * as React from 'react';
import { colors, radii, spacing, typography } from '../tokens';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const variantStyles: Record<ButtonVariant, React.CSSProperties> = {
  primary: {
    background: colors.primary[600],
    color: colors.white,
    border: `1px solid ${colors.primary[700]}`,
  },
  secondary: {
    background: colors.neutral[50],
    color: colors.neutral[900],
    border: `1px solid ${colors.neutral[300]}`,
  },
  ghost: {
    background: 'transparent',
    color: colors.neutral[900],
    border: `1px solid transparent`,
  },
};

const sizeStyles: Record<ButtonSize, React.CSSProperties> = {
  sm: { padding: `${spacing[1]} ${spacing[2]}`, fontSize: typography.sizes.sm },
  md: { padding: `${spacing[2]} ${spacing[3]}`, fontSize: typography.sizes.md },
  lg: { padding: `${spacing[3]} ${spacing[4]}`, fontSize: typography.sizes.lg },
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', style, children, ...rest }, ref) => {
    return (
      <button
        ref={ref}
        style={{
          ...variantStyles[variant],
          ...sizeStyles[size],
          borderRadius: radii.md,
          lineHeight: 1.2,
          fontWeight: 600,
          cursor: 'pointer',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: spacing[1],
          ...style,
        }}
        {...rest}
      >
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
