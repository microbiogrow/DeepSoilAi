/**
 * DeepSoilAI color palette.
 *
 * The mobile app intentionally mirrors the web frontend's dark theme
 * (`DSAI_frontend/src/app/globals.css` `.dark` block) so the two apps read as
 * one product. Values are the HSL tokens from the web translated to hex.
 *
 * Dark-only for now. The palette is kept as a named `darkColors` object so a
 * light palette and a persisted theme preference can be added later without
 * changing every consumer.
 */

export const darkColors = {
  // Actions / interactive accents
  primary: '#26c4d9', // web --primary (cyan)
  primaryLight: '#5cc8d6', // web --ring
  primaryDark: '#1b8898',

  // Secondary / highlight accents
  secondary: '#f09342', // web --brand-orange (warning + due-state accent)
  secondaryLight: '#ffb366',
  accent: '#34383d', // web dark --accent (gunmetal surface highlight)

  // Background and surfaces
  background: '#141414', // web --background (charcoal)
  surface: '#232629', // web --card (gunmetal)
  surfaceVariant: '#2f3337', // web --secondary

  // Text hierarchy
  text: '#f2f2f2', // web --foreground
  textSecondary: '#a6a6a6', // web --muted-foreground
  textMuted: '#7a7a7a',

  // Lines and inputs
  border: '#3b4045', // web --border
  divider: '#2a2e32', // web --input

  // Status colors
  error: '#e05252', // readable web --trend-down variant
  warning: '#f09342', // web --brand-orange
  success: '#33cc73', // web --brand-green
  info: '#5593f6', // web --brand-blue

  white: '#FFFFFF',
  black: '#000000',
  transparent: 'transparent',

  // Web brand palette — exposed for future components/parity
  brandCyan: '#25e6f4',
  brandPurple: '#935eed',
  brandBlue: '#5593f6',
  brandGreen: '#33cc73',
  brandMagenta: '#e467bb',
  brandOrange: '#f09342',
  brandGreenActiveBg: '#2d864a',
  brandGreenActiveFg: '#d5f6e0',

  trendUp: '#f5ab3d',
  trendDown: '#e05252',
  trendStable: '#b3bdcc',

  // Stage-specific colors, aligned to the web brand palette
  stageNew: '#b3bdcc',
  stagePrep: '#5593f6',
  stageActive: '#33cc73',
  stagePreCook: '#f09342',
  stageThermophilic: '#e05252',
  stageMesophilic: '#935eed',
  stageMaturation: '#b38bf2',
  stageFinished: '#22c55e',
} as const;

export const colors = darkColors;

export type ColorKey = keyof typeof darkColors;
