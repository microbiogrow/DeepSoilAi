import * as React from 'react';
import { designTokens } from '../tokens/tokens';

export type Theme = {
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    background: { primary: string; secondary: string; tertiary: string };
    surface: { primary: string; secondary: string; tertiary: string };
    text: { primary: string; secondary: string; tertiary: string; inverse: string };
    border: { primary: string; secondary: string };
  };
  typography: {
    fontFamily: string;
    sizes: { xs: string; sm: string; md: string; lg: string; xl: string };
    lineHeights: { tight: string; normal: string; relaxed: string };
  };
  spacing: { xs: string; sm: string; md: string; lg: string; xl: string; xxl: string };
  radii: { sm: string; md: string; lg: string; xl: string };
  shadows: { sm: string; md: string; lg: string; xl: string };
};

function tokensToTheme(): Theme {
  return {
    colors: {
      primary: designTokens.color.primary.value,
      secondary: designTokens.color.secondary.value,
      accent: designTokens.color.accent.value,
      background: {
        primary: designTokens.color.background.primary.value,
        secondary: designTokens.color.background.secondary.value,
        tertiary: designTokens.color.background.tertiary.value,
      },
      surface: {
        primary: designTokens.color.surface.primary.value,
        secondary: designTokens.color.surface.secondary.value,
        tertiary: designTokens.color.surface.tertiary.value,
      },
      text: {
        primary: designTokens.color.text.primary.value,
        secondary: designTokens.color.text.secondary.value,
        tertiary: designTokens.color.text.tertiary.value,
        inverse: designTokens.color.text.inverse.value,
      },
      border: {
        primary: designTokens.color.border.primary.value,
        secondary: designTokens.color.border.secondary.value,
      },
    },
    typography: {
      fontFamily: designTokens.typography.fontFamily.value,
      sizes: {
        xs: designTokens.typography.sizes.xs.value,
        sm: designTokens.typography.sizes.sm.value,
        md: designTokens.typography.sizes.md.value,
        lg: designTokens.typography.sizes.lg.value,
        xl: designTokens.typography.sizes.xl.value,
      },
      lineHeights: {
        tight: designTokens.typography.lineHeights.tight.value,
        normal: designTokens.typography.lineHeights.normal.value,
        relaxed: designTokens.typography.lineHeights.relaxed.value,
      },
    },
    spacing: {
      xs: designTokens.spacing.xs.value,
      sm: designTokens.spacing.sm.value,
      md: designTokens.spacing.md.value,
      lg: designTokens.spacing.lg.value,
      xl: designTokens.spacing.xl.value,
      xxl: designTokens.spacing.xxl.value,
    },
    radii: {
      sm: designTokens.radii.sm.value,
      md: designTokens.radii.md.value,
      lg: designTokens.radii.lg.value,
      xl: designTokens.radii.xl.value,
    },
    shadows: {
      sm: designTokens.shadows.sm.value,
      md: designTokens.shadows.md.value,
      lg: designTokens.shadows.lg.value,
      xl: designTokens.shadows.xl.value,
    },
  };
}

const ThemeContext = React.createContext<Theme>(tokensToTheme());

export const ThemeProvider: React.FC<{ theme?: Theme; children: React.ReactNode }> = ({ theme, children }) => {
  return (
    <ThemeContext.Provider value={theme || tokensToTheme()}>{children}</ThemeContext.Provider>
  );
};

export function useTheme(): Theme {
  return React.useContext(ThemeContext);
}
