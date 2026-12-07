/**
 * Device GPS capture helper shared by mobile sample flows.
 * Mirrors the desktop/web device-GPS model: coordinates plus accuracy,
 * altitude, capture timestamp, and source metadata.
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

export async function captureDeviceGps(): Promise<DeviceGps> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') {
    throw new Error('Location permission denied. Enable location access to capture the sample.');
  }

  const location = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.High,
  });

  return {
    latitude: location.coords.latitude,
    longitude: location.coords.longitude,
    accuracyM: location.coords.accuracy ?? undefined,
    altitudeM: location.coords.altitude ?? undefined,
    capturedAt: new Date(location.timestamp).toISOString(),
    device: 'mobile',
  };
}
