import * as React from 'react';
import { useTheme } from '../theme/ThemeContext';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, style, ...rest }, ref) => {
    const theme = useTheme();
    const [focused, setFocused] = React.useState(false);

    const baseStyle: React.CSSProperties = {
      width: '100%',
      color: theme.colors.text.primary,
      background: theme.colors.surface.secondary,
      border: `1px solid ${theme.colors.border.primary}`,
      borderRadius: theme.radii.md,
      padding: `${theme.spacing.sm} ${theme.spacing.md}`,
      fontSize: theme.typography.sizes.md,
      lineHeight: theme.typography.lineHeights.normal,
      outline: 'none',
      boxShadow: focused ? `0 0 0 2px ${theme.colors.accent}55` : 'none',
    };

    const labelStyle: React.CSSProperties = {
      display: 'block',
      marginBottom: theme.spacing.xs,
      color: theme.colors.text.secondary,
      fontSize: theme.typography.sizes.sm,
    };

    const errorStyle: React.CSSProperties = {
      marginTop: theme.spacing.xs,
      color: theme.colors.text.tertiary,
      fontSize: theme.typography.sizes.sm,
    };

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: theme.spacing.xs }}>
        {label ? <label style={labelStyle}>{label}</label> : null}
        <input
          ref={ref}
          style={{ ...baseStyle, ...style }}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          {...rest}
        />
        {error ? <span style={errorStyle}>{error}</span> : null}
      </div>
    );
  }
);

Input.displayName = 'Input';
