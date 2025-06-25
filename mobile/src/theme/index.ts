import { colors, palette } from './colors';
import { spacing } from './spacing';
import { typography } from './typography';
import { getResponsiveValue } from '../utils/responsive';

export const theme = {
  colors,
  palette,
  spacing,
  typography,
  getResponsiveValue,
  // We can add other shared styles here, like borderRadius
  radius: {
    s: 4,
    m: 8,
    l: 12,
    xl: 16,
    xxl: 24,
    xxxl: 32,
  },
}; 