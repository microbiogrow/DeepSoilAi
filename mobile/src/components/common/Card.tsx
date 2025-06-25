import React from 'react';
import { View, Text, StyleSheet, ViewProps, TextProps } from 'react-native';
import { theme } from '../../theme';

interface CardProps extends ViewProps {
  children: React.ReactNode;
}

// A versatile Card component with Title and Text sub-components.
// This allows for flexible composition, e.g., <Card><Card.Title>...</Card.Title></Card>
const Card: React.FC<CardProps> & { Title: React.FC<TextProps>; Text: React.FC<TextProps> } = ({ children, style, ...props }) => {
  return (
    <View style={[styles.card, style]} {...props}>
      {children}
    </View>
  );
};

// Sub-component for the main title within a Card
const Title: React.FC<TextProps> = ({ children, style, ...props }) => {
    return <Text style={[styles.cardTitle, style]} {...props}>{children}</Text>;
}

// Sub-component for general body text within a Card
const CardText: React.FC<TextProps> = ({ children, style, ...props }) => {
    return <Text style={[styles.cardText, style]} {...props}>{children}</Text>;
}

// Attach the sub-components to the main Card component
Card.Title = Title;
Card.Text = CardText;


const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.cardBackground,
    borderRadius: theme.getResponsiveValue(theme.radius.m, theme.radius.l, theme.radius.xl),
    padding: theme.getResponsiveValue(theme.spacing.m, theme.spacing.l, theme.spacing.xl),
    marginBottom: theme.getResponsiveValue(theme.spacing.s, theme.spacing.m, theme.spacing.l),
    borderWidth: 1,
    borderColor: theme.colors.borderPrimary,
    shadowColor: theme.colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.15,
    shadowRadius: 15,
    elevation: 5,
  },
  cardTitle: {
    fontSize: theme.typography.fontSizes.xl,
    fontWeight: theme.typography.fontWeights.semiBold as '600',
    color: theme.colors.textAccent,
    marginBottom: theme.getResponsiveValue(theme.spacing.s, theme.spacing.m, theme.spacing.l),
    textShadowColor: theme.colors.textAccent,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 4,
  },
  cardText: {
    fontSize: theme.typography.fontSizes.m,
    color: theme.colors.textPrimary,
    lineHeight: theme.getResponsiveValue(18, 20, 22),
  },
});

export default Card; 