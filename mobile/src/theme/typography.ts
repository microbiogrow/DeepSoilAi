import { getResponsiveFontSize } from '../../utils/responsive'; // We'll create this utility next

export const typography = {
  // We can define font families here if we add custom fonts
  // fontFamily: {
  //   regular: 'YourFont-Regular',
  //   bold: 'YourFont-Bold',
  // },
  
  fontSizes: {
    xs: getResponsiveFontSize(11),
    s: getResponsiveFontSize(12),
    m: getResponsiveFontSize(14),
    l: getResponsiveFontSize(16),
    xl: getResponsiveFontSize(18),
    xxl: getResponsiveFontSize(24),
    xxxl: getResponsiveFontSize(32),
  },

  fontWeights: {
    light: '400',
    normal: '500',
    semiBold: '600',
    bold: '700',
  },
}; 