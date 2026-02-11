import React, { useMemo } from 'react';
import {
  ScrollView,
  View,
  Text,
  ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
  SectionList,
} from 'react-native';
import { theme } from '../../theme';
import { useCalendarEvents } from '../../hooks/useCalendarEvents';
import { CalendarEvent, CalendarEventType } from '../../types';
import Card from '../../components/common/Card';

// Event type icons and colors
const EVENT_CONFIG: Record<CalendarEventType, { icon: string; color: string }> = {
  'PILE_CREATED': { icon: '♻️', color: '#22c55e' },
  'PILE_TURNED': { icon: '🔄', color: '#3b82f6' },
  'PILE_STAGE_CHANGED': { icon: '📊', color: '#8b5cf6' },
  'TEMPERATURE_READING_LOGGED': { icon: '🌡️', color: '#ef4444' },
  'MOISTURE_READING_LOGGED': { icon: '💧', color: '#0ea5e9' },
  'SAMPLE_CREATED': { icon: '🧪', color: '#f59e0b' },
  'CORE_ADDED': { icon: '📍', color: '#10b981' },
  'FRAME_ANALYZED': { icon: '🔬', color: '#6366f1' },
  'GARDEN_CREATED': { icon: '🌱', color: '#22c55e' },
  'PLANT_ADDED': { icon: '🌿', color: '#84cc16' },
  'PLANT_HARVESTED': { icon: '🌾', color: '#f97316' },
  'COMPOST_APPLIED': { icon: '🪴', color: '#14b8a6' },
  'GENERAL_LOG_ENTRY': { icon: '📝', color: '#64748b' },
};

const getEventConfig = (eventType?: CalendarEventType) => {
  return eventType ? EVENT_CONFIG[eventType] : { icon: '📝', color: '#64748b' };
};

const formatDate = (dateStr: string) => {
  const date = new Date(dateStr);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  
  if (date.toDateString() === today.toDateString()) {
    return 'Today';
  } else if (date.toDateString() === yesterday.toDateString()) {
    return 'Yesterday';
  }
  
  return date.toLocaleDateString('en-US', { 
    weekday: 'short', 
    month: 'short', 
    day: 'numeric' 
  });
};

interface EventItemProps {
  event: CalendarEvent;
  onPress?: () => void;
}

const EventItem: React.FC<EventItemProps> = ({ event, onPress }) => {
  const config = getEventConfig(event.event_type);
  
  return (
    <TouchableOpacity 
      style={styles.eventItem} 
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={[styles.eventIcon, { backgroundColor: `${config.color}20` }]}>
        <Text style={styles.iconText}>{config.icon}</Text>
      </View>
      <View style={styles.eventContent}>
        <Text style={styles.eventTitle}>{event.title}</Text>
        {event.description && (
          <Text style={styles.eventDescription} numberOfLines={2}>
            {event.description}
          </Text>
        )}
        <Text style={styles.eventSource}>
          {event.source === 'mobile_app_auto' ? 'Auto-logged' : event.source}
        </Text>
      </View>
      <View style={styles.eventTime}>
        <Text style={styles.timeText}>
          {new Date(event.created_at).toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
          })}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

export function ActivityScreen({ navigation }: any) {
  const { data: events = [], isLoading, error } = useCalendarEvents();

  // Group events by date
  const sections = useMemo(() => {
    const grouped = events.reduce((acc, event) => {
      const date = event.event_date;
      if (!acc[date]) {
        acc[date] = [];
      }
      acc[date].push(event);
      return acc;
    }, {} as Record<string, CalendarEvent[]>);

    // Sort dates descending (most recent first)
    return Object.keys(grouped)
      .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())
      .map(date => ({
        title: formatDate(date),
        data: grouped[date].sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        ),
      }));
  }, [events]);

  const handleEventPress = (event: CalendarEvent) => {
    // Navigate based on entity type
    if (event.related_entity_type === 'PILE' && event.related_entity_id) {
      navigation.navigate('Compost', {
        screen: 'CompostDetail',
        params: { pileId: event.related_entity_id },
      });
    } else if (event.related_entity_type === 'SAMPLE' && event.related_entity_id) {
      navigation.navigate('Samples', {
        screen: 'SampleDetail',
        params: { sampleId: event.related_entity_id },
      });
    } else if (event.related_entity_type === 'GARDEN' && event.related_entity_id) {
      navigation.navigate('Plants', {
        screen: 'GardenView',
        params: { id: event.related_entity_id },
      });
    }
  };

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={styles.loadingText}>Loading activity...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>
          {error instanceof Error ? error.message : 'Failed to load activity'}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.screenContainer}>
      <Card style={styles.headerCard}>
        <Card.Title>Activity Timeline</Card.Title>
        <Text style={styles.subtitle}>
          Your garden, compost, and sample activities are automatically tracked here.
        </Text>
      </Card>

      {sections.length === 0 ? (
        <Card style={styles.emptyCard}>
          <Text style={styles.emptyIcon}>📋</Text>
          <Text style={styles.emptyTitle}>No Activity Yet</Text>
          <Text style={styles.emptyDescription}>
            Start tracking your soil samples, compost piles, or garden activities. 
            Events will automatically appear here!
          </Text>
        </Card>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <EventItem event={item} onPress={() => handleEventPress(item)} />
          )}
          renderSectionHeader={({ section: { title } }) => (
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>{title}</Text>
            </View>
          )}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          stickySectionHeadersEnabled={true}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screenContainer: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.colors.background,
  },
  loadingText: {
    marginTop: theme.spacing.m,
    color: theme.colors.textSecondary,
    fontSize: theme.typography.fontSizes.m,
  },
  errorText: {
    color: theme.colors.textError,
    fontSize: theme.typography.fontSizes.m,
    textAlign: 'center',
    padding: theme.spacing.l,
  },
  headerCard: {
    margin: theme.spacing.m,
    marginBottom: 0,
  },
  subtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.fontSizes.s,
    marginTop: theme.spacing.xs,
  },
  listContent: {
    paddingBottom: theme.spacing.xl,
  },
  sectionHeader: {
    backgroundColor: theme.colors.background,
    paddingHorizontal: theme.spacing.m,
    paddingVertical: theme.spacing.s,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  sectionTitle: {
    color: theme.colors.textAccent,
    fontSize: theme.typography.fontSizes.m,
    fontWeight: theme.typography.fontWeights.semiBold as '600',
  },
  eventItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(51,65,85,0.3)',
    marginHorizontal: theme.spacing.m,
    marginVertical: theme.spacing.xs,
    padding: theme.spacing.m,
    borderRadius: theme.radius.m,
    borderWidth: 1,
    borderColor: 'rgba(168,85,247,0.1)',
  },
  eventIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: theme.spacing.m,
  },
  iconText: {
    fontSize: 20,
  },
  eventContent: {
    flex: 1,
  },
  eventTitle: {
    color: theme.colors.text,
    fontSize: theme.typography.fontSizes.m,
    fontWeight: theme.typography.fontWeights.medium as '500',
  },
  eventDescription: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.fontSizes.s,
    marginTop: 2,
  },
  eventSource: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.fontSizes.xs,
    marginTop: 4,
    fontStyle: 'italic',
  },
  eventTime: {
    marginLeft: theme.spacing.s,
  },
  timeText: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.fontSizes.xs,
  },
  emptyCard: {
    margin: theme.spacing.m,
    alignItems: 'center',
    paddingVertical: theme.spacing.xl,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: theme.spacing.m,
  },
  emptyTitle: {
    color: theme.colors.text,
    fontSize: theme.typography.fontSizes.l,
    fontWeight: theme.typography.fontWeights.semiBold as '600',
    marginBottom: theme.spacing.s,
  },
  emptyDescription: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.fontSizes.m,
    textAlign: 'center',
    paddingHorizontal: theme.spacing.l,
  },
});

export default ActivityScreen;
