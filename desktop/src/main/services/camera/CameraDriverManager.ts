// src/main/services/camera/CameraDriverManager.ts

import { ICameraDriver } from './drivers/ICameraDriver';
import { CameraDevice } from '../camera';
import {
  probeUSBImagingDevices,
  USBDeviceDescriptor,
  USBInventory,
} from './drivers/USBDeviceProber';

class CameraDriverManager {
  private drivers: ICameraDriver[] = [];
  private deviceDriverMap: Map<string, ICameraDriver> = new Map();
  private lastUSBInventory: USBInventory | null = null;

  registerDriver(driver: ICameraDriver) {
    this.drivers.push(driver);
  }

  /**
   * Probe raw USB devices from the OS — independent of any camera SDK.
   * Returns all USB-attached imaging devices, including non-UVC cameras
   * that driver detection would miss.
   */
  async probeRawUSB(): Promise<USBInventory> {
    try {
      this.lastUSBInventory = await probeUSBImagingDevices();
      console.log(
        `🔌 USBDeviceProber: found ${this.lastUSBInventory.devices.length} imaging device(s)`,
        this.lastUSBInventory.devices.map(d => `${d.product} [${d.vid}:${d.pid}] ${d.likelyDriver ?? 'unknown'}`)
      );
    } catch (err) {
      console.warn('⚠️ USBDeviceProber failed:', err);
      this.lastUSBInventory = { devices: [], timestamp: Date.now(), platform: process.platform as NodeJS.Platform };
    }
    return this.lastUSBInventory;
  }

  /**
   * Get the most recent USB inventory (does not re-probe).
   */
  getUSBInventory(): USBInventory | null {
    return this.lastUSBInventory;
  }

  /**
   * Return diagnostic info about all registered drivers — whether they loaded
   * their native addon, whether they found devices, and any errors.
   * Now enriched with USB inventory cross-reference.
   */
  getDiagnostics(): Array<{
    name: string;
    loaded: boolean;
    deviceCount: number;
    error?: string;
    usbDevicesMatched?: number;
  }> {
    const usbDevices = this.lastUSBInventory?.devices ?? [];

    return this.drivers.map(driver => {
      const driverName = driver.name;

      // Count USB devices that likely match this driver
      let usbDevicesMatched = 0;
      if (driverName === 'ToupCamDriver') {
        usbDevicesMatched = usbDevices.filter(d => d.likelyDriver === 'ToupCamDriver').length;
      } else if (driverName === 'UvcCameraDriver') {
        usbDevicesMatched = usbDevices.filter(d => d.likelyDriver === 'UvcCameraDriver').length;
      } else if (driverName === 'GenericCameraDriver') {
        usbDevicesMatched = usbDevices.filter(d => d.isUVCCompliant).length;
      }

      return {
        name: driverName,
        loaded: true,
        deviceCount: -1, // unknown until detect() is called
        error: driver.requiresNativeAddon
          ? 'Native addon required — may not be compiled or dylib missing'
          : undefined,
        usbDevicesMatched: usbDevicesMatched > 0 ? usbDevicesMatched : undefined,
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
