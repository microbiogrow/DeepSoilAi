// src/main/services/camera/CameraDriverManager.ts

import { ICameraDriver } from './drivers/ICameraDriver';
import { CameraDevice } from '../camera';

class CameraDriverManager {
  private drivers: ICameraDriver[] = [];
  private deviceDriverMap: Map<string, ICameraDriver> = new Map();

  registerDriver(driver: ICameraDriver) {
    this.drivers.push(driver);
  }

  /**
   * Return diagnostic info about all registered drivers — whether they loaded
   * their native addon, whether they found devices, and any errors.
   */
  getDiagnostics(): Array<{
    name: string;
    loaded: boolean;
    deviceCount: number;
    error?: string;
  }> {
    return this.drivers.map(driver => {
      // Check if the driver can actually detect anything by probing once
      // We don't call detect() here (it may open hardware), just report metadata
      return {
        name: driver.name,
        loaded: true, // driver is registered
        deviceCount: -1, // unknown until detect() is called
        error: driver.requiresNativeAddon ? 'Native addon required — may not be compiled or dylib missing' : undefined,
      };
    });
  }

  async detectCameras(): Promise<CameraDevice[]> {
    this.deviceDriverMap.clear();
    const allDevices: CameraDevice[] = [];
    for (const driver of this.drivers) {
      try {
        const devices = await driver.detect();
        devices.forEach(device => {
          const enrichedDevice = {
            ...device,
            driverName: device.driverName || driver.name,
          };
          this.deviceDriverMap.set(enrichedDevice.id, driver);
          allDevices.push(enrichedDevice);
        });
      } catch (error) {
        console.error(`Error detecting cameras with ${driver.name}:`, error);
      }
    }
    return allDevices;
  }

  getDriverForDevice(deviceId: string): ICameraDriver | undefined {
    return this.deviceDriverMap.get(deviceId);
  }

  getDrivers(): ICameraDriver[] {
    return this.drivers;
  }
}

export const cameraDriverManager = new CameraDriverManager();
