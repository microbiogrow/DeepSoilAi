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
  background: '#0D1117',   // Deep Space Black: A very dark charcoal
  cardBackground: 'rgba(22, 27, 34, 0.7)', // Semi-transparent dark slate

  // Text
  textPrimary: palette.slateExtraLight,
  textSecondary: '#8B949E', // Grey Matter: A medium grey for less important text
  textAccent: palette.electricCyan,
  textSuccess: palette.emerald,
  textError: palette.red,

  // Borders
  borderPrimary: 'rgba(74, 144, 226, 0.2)', // Faint blue border, tied to primary
  borderSuccess: palette.emeraldTransparent,
  borderCyan: palette.cyanTransparent,
  borderMagenta: palette.magentaTransparent,

  // Card Backgrounds
  cardEmerald: palette.emeraldTransparentDark,

  // Interactive Elements
  primary: '#4A90E2',      // Starlight Blue: The main professional blue for primary UI elements.
  secondary: '#50E3C2',     // Teal Accent: A muted, clean teal for secondary actions.
  tertiary: palette.slateLight,
  
  // Specific "Electric" Accents for a futuristic but mature feel
  accentPurple: '#a855f7',  // The vibrant purple for specific highlights.
  accentMagenta: '#ec4899', // A sharp magenta for special cases.
  
  // Status
  success: '#34D399',      // A clean green for success states
  successLight: palette.emeraldLight,
  warning: palette.amber,
  error: palette.magenta,
  danger: '#F85149',       // A clear but not overly bright red for errors

  // Status Backgrounds
  successBg: '#dcfce7',
  errorBg: '#fee2e2',
  successText: '#166534',
  errorText: '#991b1b',

  // Deprecating the old palette to move to the new one
  // old_primary: '#a855f7',
  // old_secondary: '#22d3ee',
  // old_background: '#0f172a',
  // ... keep others if they are abstract enough or remove
}; 