// src/theme/colors.ts

export const palette = {
  // Primary Colors
  electricPurple: '#a855f7',
  electricCyan: '#22d3ee',
  
  // Gradients & Accents
  gradientStart: '#22d3ee', // Same as electricCyan
  gradientMid: '#2eb8f2',
  gradientEnd: '#3b82f6',

  // Neutrals & Greys
  slateDark: '#0f172a',
  slateSemiDark: '#1e293b',
  slateBase: '#334155',
  slateLight: '#64748b',
  slateLighter: '#94a3b8',
  slateExtraLight: '#cbd5e1',
  white: '#ffffff',
  
  // Semantic Colors
  emerald: '#10b981',
  emeraldLight: '#22c55e',
  amber: '#f59e0b',
  magenta: '#ec4899',
  red: '#dc2626',

  // Transparent Variants
  slateTransparent: 'rgba(51, 65, 85, 0.5)',
  slateTransparentLight: 'rgba(51, 65, 85, 0.3)',
  purpleTransparent: 'rgba(168, 85, 247, 0.2)',
  emeraldTransparentDark: 'rgba(6, 78, 59, 0.5)',
  emeraldTransparent: 'rgba(16, 185, 129, 0.3)',
  cyanTransparent: 'rgba(34, 211, 238, 0.2)',
  magentaTransparent: 'rgba(217, 70, 239, 0.2)',
};

export const colors = {
  // General
  background: palette.slateDark,
  cardBackground: palette.slateTransparent,

  // Text
  textPrimary: palette.slateExtraLight,
  textSecondary: palette.slateLighter,
  textAccent: palette.electricCyan,
  textSuccess: palette.emerald,
  textError: palette.red,

  // Borders
  borderPrimary: palette.purpleTransparent,
  borderSuccess: palette.emeraldTransparent,
  borderCyan: palette.cyanTransparent,
  borderMagenta: palette.magentaTransparent,

  // Card Backgrounds
  cardEmerald: palette.emeraldTransparentDark,

  // Interactive Elements
  primary: palette.electricPurple,
  secondary: palette.electricCyan,
  tertiary: palette.slateLight,
  
  // Status
  success: palette.emerald,
  successLight: palette.emeraldLight,
  warning: palette.amber,
  error: palette.magenta,
  danger: palette.red,

  // Status Backgrounds
  successBg: '#dcfce7',
  errorBg: '#fee2e2',
  successText: '#166534',
  errorText: '#991b1b',
}; 