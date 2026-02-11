import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CalendarEventService } from '../services/api/calendarEventService';
import { CreateCalendarEvent, CalendarEventEntityType } from '../types';

const QUERY_KEY = 'calendarEvents';

/**
 * Hook to fetch all calendar events for the current user.
 */
export function useCalendarEvents() {
  return useQuery({
    queryKey: [QUERY_KEY],
    queryFn: async () => {
      const response = await CalendarEventService.getCalendarEvents();
      if (!response.success) {
        throw new Error(response.error?.message || 'Failed to fetch calendar events');
      }
      return response.data || [];
    },
  });
}

/**
 * Hook to fetch calendar events within a specific date range.
 */
export function useCalendarEventsByDateRange(startDate: string, endDate: string) {
  return useQuery({
    queryKey: [QUERY_KEY, 'dateRange', startDate, endDate],
    queryFn: async () => {
      const response = await CalendarEventService.getEventsByDateRange(startDate, endDate);
      if (!response.success) {
        throw new Error(response.error?.message || 'Failed to fetch events by date range');
      }
      return response.data || [];
    },
    enabled: !!startDate && !!endDate,
  });
}

/**
 * Hook to fetch calendar events related to a specific entity.
 */
export function useCalendarEventsByEntity(entityType: CalendarEventEntityType, entityId: string) {
  return useQuery({
    queryKey: [QUERY_KEY, 'entity', entityType, entityId],
    queryFn: async () => {
      const response = await CalendarEventService.getEventsByEntity(entityType, entityId);
      if (!response.success) {
        throw new Error(response.error?.message || 'Failed to fetch events by entity');
      }
      return response.data || [];
    },
    enabled: !!entityType && !!entityId,
  });
}

/**
 * Hook to create a new calendar event.
 */
export function useCreateCalendarEvent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (eventData: CreateCalendarEvent) => {
      const response = await CalendarEventService.createEvent(eventData);
      if (!response.success) {
        throw new Error(response.error?.message || 'Failed to create calendar event');
      }
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}

/**
 * Hook to delete a calendar event.
 */
export function useDeleteCalendarEvent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (eventId: string) => {
      const response = await CalendarEventService.deleteEvent(eventId);
      if (!response.success) {
        throw new Error(response.error?.message || 'Failed to delete calendar event');
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}

/**
 * Hook for auto-logging compost activities.
 * Call this after successful compost operations to automatically create activity events.
 */
export function useLogCompostActivity() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: {
      pileId: string;
      pileName: string;
      eventType: 'PILE_CREATED' | 'PILE_TURNED' | 'PILE_STAGE_CHANGED' | 
                 'TEMPERATURE_READING_LOGGED' | 'MOISTURE_READING_LOGGED' | 'COMPOST_APPLIED';
      metadata?: Record<string, any>;
    }) => {
      const response = await CalendarEventService.logCompostActivity(
        params.pileId,
        params.pileName,
        params.eventType,
        params.metadata
      );
      if (!response.success) {
        console.warn('Failed to log compost activity:', response.error);
        // Don't throw - activity logging should be non-blocking
      }
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}

/**
 * Hook for auto-logging sample activities.
 * Call this after successful sample operations to automatically create activity events.
 */
export function useLogSampleActivity() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: {
      sampleId: string;
      sampleName: string;
      eventType: 'SAMPLE_CREATED' | 'CORE_ADDED' | 'FRAME_ANALYZED';
      metadata?: Record<string, any>;
    }) => {
      const response = await CalendarEventService.logSampleActivity(
        params.sampleId,
        params.sampleName,
        params.eventType,
        params.metadata
      );
      if (!response.success) {
        console.warn('Failed to log sample activity:', response.error);
        // Don't throw - activity logging should be non-blocking
      }
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}

/**
 * Hook for auto-logging garden activities.
 * Call this after successful garden operations to automatically create activity events.
 */
export function useLogGardenActivity() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: {
      entityId: string;
      entityName: string;
      entityType: CalendarEventEntityType;
      eventType: 'GARDEN_CREATED' | 'PLANT_ADDED' | 'PLANT_HARVESTED';
      metadata?: Record<string, any>;
    }) => {
      const response = await CalendarEventService.logGardenActivity(
        params.entityId,
        params.entityName,
        params.entityType,
        params.eventType,
        params.metadata
      );
      if (!response.success) {
        console.warn('Failed to log garden activity:', response.error);
        // Don't throw - activity logging should be non-blocking
      }
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}
