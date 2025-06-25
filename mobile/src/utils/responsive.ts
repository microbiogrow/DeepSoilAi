import { Dimensions } from 'react-native';

const { width: screenWidth } = Dimensions.get('window');

// Responsive breakpoints
const isSmallScreen = screenWidth < 375; // e.g., iPhone SE
const isMediumScreen = screenWidth >= 375 && screenWidth < 414; // e.g., standard iPhones
const isLargeScreen = screenWidth >= 414; // e.g., iPhone Plus/Max

/**
 * Returns a value based on the screen size.
 * @param small The value for small screens.
 * @param medium The value for medium screens.
 * @param large The value for large screens.
 * @returns The appropriate value for the current screen size.
 */
export const getResponsiveValue = <T>(small: T, medium: T, large: T): T => {
  if (isSmallScreen) return small;
  if (isMediumScreen) return medium;
  return large;
};

/**
 * Returns a responsive font size based on a base size.
 * @param base The base font size for medium screens.
 * @returns The adjusted font size for the current screen.
 */
export const getResponsiveFontSize = (base: number): number => {
  return getResponsiveValue(base - 2, base, base + 1);
}; 