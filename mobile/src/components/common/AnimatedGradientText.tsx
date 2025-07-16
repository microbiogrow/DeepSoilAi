import React, { useRef, useEffect } from 'react';
import { Text, StyleSheet, Animated } from 'react-native';
import MaskedView from '@react-native-masked-view/masked-view';
import LinearGradient from 'react-native-linear-gradient';
import { theme } from '../../theme';

interface AnimatedGradientTextProps {
  text: string;
  style?: any; // Allow style prop to be passed
}

const AnimatedGradientText: React.FC<AnimatedGradientTextProps> = ({ text, style }) => {
  const gradientAnim = useRef(new Animated.Value(0)).current;

  // Colors converted to a format that can be interpolated smoothly.
  // Using HSL values for better color transitions.
  const colors = [
    'hsl(271, 76%, 53%)', // accentPurple
    'hsl(163, 72%, 48%)', // success
    'hsl(212, 72%, 63%)', // primary
    'hsl(333, 82%, 56%)', // accentMagenta
    'hsl(271, 76%, 53%)', // back to accentPurple
  ];

  /*
  useEffect(() => {
    Animated.loop(
      Animated.timing(gradientAnim, {
        toValue: 1,
        duration: 8000, // Slowed down significantly for a subtle effect
        useNativeDriver: false, // Color animations are not supported by the native driver
      })
    ).start();
  }, [gradientAnim]);

  const color1 = gradientAnim.interpolate({
    inputRange: [0, 0.25, 0.5, 0.75, 1],
    outputRange: colors,
  });

  const color2 = gradientAnim.interpolate({
    inputRange: [0, 0.25, 0.5, 0.75, 1],
    outputRange: [...colors.slice(1), colors[0]], // Shift the colors for a gradient effect
  });
  */

  return (
    <MaskedView
      style={{ height: style?.fontSize ? style.fontSize * 1.5 : 60 }}
      maskElement={<Text style={[style, styles.maskText]}>{text}</Text>}
    >
      <LinearGradient
        colors={['#8A2BE2', '#00BFFF']} // Using static colors to prevent crash
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.gradient}
      />
    </MaskedView>
  );
};

const styles = StyleSheet.create({
  maskText: {
    backgroundColor: 'transparent',
  },
  gradient: {
    flex: 1,
  },
});

export default AnimatedGradientText; 