// src/main/services/camera/CameraDriverManager.ts

import { ICameraDriver } from './drivers/ICameraDriver';
import { CameraDevice } from '../camera';

class CameraDriverManager {
  private drivers: ICameraDriver[] = [];
  private deviceDriverMap: Map<string, ICameraDriver> = new Map();

  registerDriver(driver: ICameraDriver) {
    this.drivers.push(driver);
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
