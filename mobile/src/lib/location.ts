/**
 * Device GPS capture helper shared by mobile sample flows.
 * Mirrors the desktop/web device-GPS model: coordinates plus accuracy,
 * altitude, capture timestamp, and source metadata.
 *
 * Errors are typed so the UI can distinguish "Location Services are off" from
 * "the user denied this app" and offer the right Settings path.
 */

import * as Location from 'expo-location';

export interface DeviceGps {
  latitude: number;
  longitude: number;
  accuracyM?: number;
  altitudeM?: number;
  capturedAt: string;
  device?: string;
}

export type DeviceGpsErrorCode =
  | 'services_disabled'
  | 'permission_denied'
  | 'timeout'
  | 'unavailable';

export class DeviceGpsError extends Error {
  code: DeviceGpsErrorCode;
  canAskAgain?: boolean;

  constructor(
    code: DeviceGpsErrorCode,
    message: string,
    canAskAgain?: boolean
  ) {
    super(message);
    this.name = 'DeviceGpsError';
    this.code = code;
    this.canAskAgain = canAskAgain;
  }
}

function logGpsEvent(event: string, detail: Record<string, unknown> = {}) {
  console.info(`[gps] ${event}`, { platform: 'mobile', ...detail });
}

export async function captureDeviceGps(): Promise<DeviceGps> {
  const servicesEnabled = await Location.hasServicesEnabledAsync();
  if (!servicesEnabled) {
    logGpsEvent('error_services_disabled');
    throw new DeviceGpsError(
      'services_disabled',
      'Location Services are off. Turn them on in Settings → Privacy & Security → Location Services, then return and retry.'
    );
  }

  let permission = await Location.getForegroundPermissionsAsync();
  if (!permission.granted) {
    if (permission.canAskAgain) {
      permission = await Location.requestForegroundPermissionsAsync();
    }
    if (!permission.granted) {
      logGpsEvent('error_permission_denied', {
        canAskAgain: permission.canAskAgain,
      });
      throw new DeviceGpsError(
        'permission_denied',
        permission.canAskAgain
          ? 'Location permission is required to record where the sample was pulled. Allow location access, then retry.'
          : 'Location access is off for DeepSoilAI. Open Settings → DeepSoilAI → Location → While Using, then return and retry.',
        permission.canAskAgain
      );
    }
  }

  let location: Location.LocationObject;
  try {
    location = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const isTimeout = /timeout|timed out/i.test(message);
    logGpsEvent(isTimeout ? 'error_timeout' : 'error_unavailable', { message });
    throw new DeviceGpsError(
      isTimeout ? 'timeout' : 'unavailable',
      isTimeout
        ? 'GPS timed out. Move to an open area, then retry.'
        : 'Could not get a GPS fix. Move outdoors, then retry.'
    );
  }

  logGpsEvent('success', { accuracyM: location.coords.accuracy });

  return {
    latitude: location.coords.latitude,
    longitude: location.coords.longitude,
    accuracyM: location.coords.accuracy ?? undefined,
    altitudeM: location.coords.altitude ?? undefined,
    capturedAt: new Date(location.timestamp).toISOString(),
    device: 'mobile',
  };
}
