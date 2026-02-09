import * as React from 'react';
import { useTheme } from '../theme/ThemeContext';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

function buildStyles(theme: ReturnType<typeof useTheme>, variant: ButtonVariant, size: ButtonSize, glow: boolean): React.CSSProperties {
  const accent = theme.colors.accent;
  const base: Record<ButtonVariant, React.CSSProperties> = {
    primary: {
      background: theme.colors.primary,
      color: theme.colors.text.primary,
      border: `1px solid ${theme.colors.border.primary}`,
    },
    secondary: {
      background: theme.colors.surface.primary,
      color: theme.colors.text.secondary,
      border: `1px solid ${theme.colors.border.secondary}`,
    },
    ghost: {
      background: 'transparent',
      color: theme.colors.text.primary,
      border: `1px solid transparent`,
    },
  };

  const sizes: Record<ButtonSize, React.CSSProperties> = {
    sm: { padding: `${theme.spacing.xs} ${theme.spacing.sm}`, fontSize: theme.typography.sizes.sm },
    md: { padding: `${theme.spacing.sm} ${theme.spacing.md}`, fontSize: theme.typography.sizes.md },
    lg: { padding: `${theme.spacing.md} ${theme.spacing.lg}`, fontSize: theme.typography.sizes.lg },
  };

  const glowShadow = glow ? `0 0 0 2px ${accent}55, 0 0 8px ${accent}66` : 'none';

  return {
    ...base[variant],
    ...sizes[size],
    borderRadius: theme.radii.md,
    lineHeight: Number(theme.typography.lineHeights.tight),
    fontWeight: 600,
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.xs,
    boxShadow: glowShadow,
  };
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ variant = 'primary' as ButtonVariant, size = 'md' as ButtonSize, style, children, ...rest }, ref) => {
  const theme = useTheme();
  const [hovered, setHovered] = React.useState(false);
  const [focused, setFocused] = React.useState(false);
  const glow = hovered || focused;

  return (
    <button
      ref={ref}
      style={{
        ...buildStyles(theme, variant, size, glow),
        ...style,
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...rest}
    >
      {children}
    </button>
  );
});

Button.displayName = 'Button';
