import { apiClient } from '../../api/client';
import { API_ENDPOINTS } from '../../constants/api';
import {
  ApiResponse,
  CalendarEvent,
  CreateCalendarEvent,
  CalendarEventType,
  CalendarEventEntityType,
} from '../../types';

export class CalendarEventService {
  /**
   * Fetches the user's calendar events.
   * @returns A promise that resolves to the API response with a list of calendar events.
   */
  static async getCalendarEvents(): Promise<ApiResponse<CalendarEvent[]>> {
    try {
      console.log('Fetching calendar events...');
      const response = await apiClient.get<CalendarEvent[]>(API_ENDPOINTS.CALENDAR.LIST);
      
      if (response.success) {
        console.log('✅ Calendar events fetched successfully.');
      } else {
        console.error('❌ Failed to fetch calendar events:', response.error);
      }
      
      return response;
    } catch (error) {
      console.error('❌ Unexpected error fetching calendar events:', error);
      return {
        success: false,
        error: {
          message: 'An unexpected error occurred while fetching calendar events.',
          code: 'FETCH_ERROR',
        },
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Fetches calendar events within a date range.
   * @param startDate - Start date in YYYY-MM-DD format.
   * @param endDate - End date in YYYY-MM-DD format.
   * @returns A promise that resolves to the API response with calendar events.
   */
  static async getEventsByDateRange(startDate: string, endDate: string): Promise<ApiResponse<CalendarEvent[]>> {
    try {
      console.log(`Fetching events from ${startDate} to ${endDate}...`);
      const response = await apiClient.get<CalendarEvent[]>(
        API_ENDPOINTS.CALENDAR.BY_DATE_RANGE(startDate, endDate)
      );
      
      if (response.success) {
        console.log('✅ Events by date range fetched successfully.');
      } else {
        console.error('❌ Failed to fetch events by date range:', response.error);
      }
      
      return response;
    } catch (error) {
      console.error('❌ Unexpected error fetching events by date range:', error);
      return {
        success: false,
        error: {
          message: 'An unexpected error occurred while fetching events.',
          code: 'FETCH_ERROR',
        },
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Fetches calendar events related to a specific entity.
   * @param entityType - The type of entity (e.g., 'PILE', 'SAMPLE').
   * @param entityId - The ID of the entity.
   * @returns A promise that resolves to the API response with calendar events.
   */
  static async getEventsByEntity(
    entityType: CalendarEventEntityType, 
    entityId: string
  ): Promise<ApiResponse<CalendarEvent[]>> {
    try {
      console.log(`Fetching events for ${entityType} ${entityId}...`);
      const response = await apiClient.get<CalendarEvent[]>(
        API_ENDPOINTS.CALENDAR.BY_ENTITY(entityType, entityId)
      );
      
      if (response.success) {
        console.log('✅ Events by entity fetched successfully.');
      } else {
        console.error('❌ Failed to fetch events by entity:', response.error);
      }
      
      return response;
    } catch (error) {
      console.error('❌ Unexpected error fetching events by entity:', error);
      return {
        success: false,
        error: {
          message: 'An unexpected error occurred while fetching events.',
          code: 'FETCH_ERROR',
        },
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Creates a new calendar event.
   * @param eventData - The data for the new event.
   * @returns A promise that resolves to the API response with the created event.
   */
  static async createEvent(eventData: CreateCalendarEvent): Promise<ApiResponse<CalendarEvent>> {
    try {
      console.log('Creating calendar event...');
      const response = await apiClient.post<CalendarEvent>(
        API_ENDPOINTS.CALENDAR.CREATE, 
        eventData
      );
      
      if (response.success) {
        console.log(`✅ Calendar event "${eventData.title}" created successfully.`);
      } else {
        console.error('❌ Failed to create calendar event:', response.error);
      }
      
      return response;
    } catch (error) {
      console.error('❌ Unexpected error creating calendar event:', error);
      return {
        success: false,
        error: {
          message: 'An unexpected error occurred while creating the calendar event.',
          code: 'FETCH_ERROR',
        },
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Helper method to auto-create an activity event for compost actions.
   */
  static async logCompostActivity(
    pileId: string,
    pileName: string,
    eventType: CalendarEventType,
    metadata?: Record<string, any>
  ): Promise<ApiResponse<CalendarEvent>> {
    const eventTitles: Record<CalendarEventType, string> = {
      'PILE_CREATED': `Created compost pile: ${pileName}`,
      'PILE_TURNED': `Turned compost pile: ${pileName}`,
      'PILE_STAGE_CHANGED': `Stage changed for: ${pileName}`,
      'TEMPERATURE_READING_LOGGED': `Temperature logged for: ${pileName}`,
      'MOISTURE_READING_LOGGED': `Moisture logged for: ${pileName}`,
      'SAMPLE_CREATED': '',
      'CORE_ADDED': '',
      'FRAME_ANALYZED': '',
      'GARDEN_CREATED': '',
      'PLANT_ADDED': '',
      'PLANT_HARVESTED': '',
      'COMPOST_APPLIED': `Compost applied from: ${pileName}`,
      'GENERAL_LOG_ENTRY': `Activity for: ${pileName}`,
    };

    return this.createEvent({
      title: eventTitles[eventType] || `Compost activity: ${pileName}`,
      event_date: new Date().toISOString().split('T')[0],
      source: 'mobile_app_auto',
      related_entity_id: pileId,
      event_type: eventType,
      related_entity_type: 'PILE',
      metadata,
    });
  }

  /**
   * Helper method to auto-create an activity event for sample actions.
   */
  static async logSampleActivity(
    sampleId: string,
    sampleName: string,
    eventType: CalendarEventType,
    metadata?: Record<string, any>
  ): Promise<ApiResponse<CalendarEvent>> {
    const eventTitles: Record<string, string> = {
      'SAMPLE_CREATED': `Created sample: ${sampleName}`,
      'CORE_ADDED': `Core added to: ${sampleName}`,
      'FRAME_ANALYZED': `Frame analyzed for: ${sampleName}`,
    };

    return this.createEvent({
      title: eventTitles[eventType] || `Sample activity: ${sampleName}`,
      event_date: new Date().toISOString().split('T')[0],
      source: 'mobile_app_auto',
      related_entity_id: sampleId,
      event_type: eventType,
      related_entity_type: 'SAMPLE',
      metadata,
    });
  }

  /**
   * Helper method to auto-create an activity event for garden actions.
   */
  static async logGardenActivity(
    entityId: string,
    entityName: string,
    entityType: CalendarEventEntityType,
    eventType: CalendarEventType,
    metadata?: Record<string, any>
  ): Promise<ApiResponse<CalendarEvent>> {
    const eventTitles: Record<string, string> = {
      'GARDEN_CREATED': `Created garden: ${entityName}`,
      'PLANT_ADDED': `Added plant: ${entityName}`,
      'PLANT_HARVESTED': `Harvested: ${entityName}`,
    };

    return this.createEvent({
      title: eventTitles[eventType] || `Garden activity: ${entityName}`,
      event_date: new Date().toISOString().split('T')[0],
      source: 'mobile_app_auto',
      related_entity_id: entityId,
      event_type: eventType,
      related_entity_type: entityType,
      metadata,
    });
  }

  /**
   * Deletes a calendar event.
   * @param eventId - The ID of the event to delete.
   * @returns A promise that resolves to the API response.
   */
  static async deleteEvent(eventId: string): Promise<ApiResponse<void>> {
    try {
      console.log(`Deleting calendar event ${eventId}...`);
      const response = await apiClient.delete<void>(API_ENDPOINTS.CALENDAR.DELETE(eventId));
      
      if (response.success) {
        console.log(`✅ Calendar event ${eventId} deleted successfully.`);
      } else {
        console.error(`❌ Failed to delete calendar event ${eventId}:`, response.error);
      }
      
      return response;
    } catch (error) {
      console.error(`❌ Unexpected error deleting calendar event ${eventId}:`, error);
      return {
        success: false,
        error: {
          message: 'An unexpected error occurred while deleting the calendar event.',
          code: 'FETCH_ERROR',
        },
        timestamp: new Date().toISOString(),
      };
    }
  }
}

// Export a singleton instance for convenience
export const calendarEventService = CalendarEventService;
