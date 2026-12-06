/**
 * USBDeviceProber — OS-level USB imaging device inventory.
 *
 * Queries the operating system for USB-attached cameras and imaging devices
 * regardless of UVC compliance. This runs independently of any camera SDK
 * and provides a raw inventory of what's physically plugged in.
 *
 * Use case: When driver detection returns no cameras, the prober can still
 * tell the user "I see an OMAX camera plugged in, but the ToupCam SDK
 * couldn't load — check your installation."
 */

import { exec } from 'child_process';
import * as os from 'os';

// ── Types ────────────────────────────────────────────────────────────────────

export interface USBDeviceDescriptor {
  /** USB Vendor ID (hex string, e.g. "0x0547") */
  vid: string;
  /** USB Product ID (hex string, e.g. "0x6801") */
  pid: string;
  /** Manufacturer string from USB descriptor */
  manufacturer: string;
  /** Product string from USB descriptor */
  product: string;
  /** Serial number if available */
  serial?: string;
  /** USB bus location (e.g. "IOUSBHostDevice@14200000") */
  busLocation: string;
  /** Whether this device appears to be UVC-compliant */
  isUVCCompliant: boolean;
  /** Which driver (if any) could likely handle this device */
  likelyDriver?: 'ToupCamDriver' | 'GenericCameraDriver' | 'unknown';
  /** USB speed (e.g. "USB 3.0", "USB 2.0") if detectable */
  usbSpeed?: string;
}

export interface USBInventory {
  devices: USBDeviceDescriptor[];
  timestamp: number;
  platform: NodeJS.Platform;
}

// ── Known ToupTek / compatible VID:PID pairs ─────────────────────────────────
// These are gathered from ToupCam SDK's Windows .inf files, public USB ID
// registries, and commonly known OEM variants.

const TOUPTEK_COMPATIBLE: Array<{ vid: string; pid: string; label: string }> = [
  // ToupTek primary
  { vid: '0x0547', pid: '0x6801', label: 'ToupTek / OMAX Microscope Camera' },
  { vid: '0x0547', pid: '0x6901', label: 'ToupTek / OMAX Microscope Camera (alt)' },
  { vid: '0x0547', pid: '0x3850', label: 'ToupTek / OMAX USB3.0 Camera' },
  // Additional ToupTek product IDs from SDK .inf files
  { vid: '0x0547', pid: '0x8020', label: 'ToupTek Microscope Camera' },
  { vid: '0x0547', pid: '0x8030', label: 'ToupTek Microscope Camera' },
  { vid: '0x0547', pid: '0x8040', label: 'ToupTek Microscope Camera' },
  { vid: '0x0547', pid: '0x8050', label: 'ToupTek Microscope Camera' },
  { vid: '0x0547', pid: '0x8060', label: 'ToupTek Microscope Camera' },
  { vid: '0x0547', pid: '0x8070', label: 'ToupTek Microscope Camera' },
  { vid: '0x0547', pid: '0x8080', label: 'ToupTek Microscope Camera' },
  { vid: '0x0547', pid: '0x8090', label: 'ToupTek Microscope Camera' },
  { vid: '0x0547', pid: '0x9000', label: 'ToupTek Microscope Camera' },
];

// ── Helpers ──────────────────────────────────────────────────────────────────

function execAsync(cmd: string): Promise<string> {
  return new Promise((resolve, reject) => {
    exec(cmd, { timeout: 10000, maxBuffer: 1024 * 1024 }, (err, stdout) => {
      if (err) { reject(err); } else { resolve(stdout); }
    });
  });
}

function normalizeHex(value: string): string {
  const cleaned = value.replace(/^0x/i, '').toUpperCase();
  return `0x${cleaned}`;
}

function looksLikeCamera(product: string, manufacturer: string): boolean {
  const lower = `${product} ${manufacturer}`.toLowerCase();
  const cameraKeywords = [
    'camera', 'cam', 'microscope', 'imaging', 'webcam', 'video',
    'capture', 'lens', 'sensor', 'cmos', 'ccd', 'scope',
    'toup', 'omax', 'amscope', 'nikon', 'olympus', 'zeiss', 'leica',
  ];
  return cameraKeywords.some(kw => lower.includes(kw));
}

// ── Platform-specific probing ────────────────────────────────────────────────

async function probeMacOS(): Promise<USBDeviceDescriptor[]> {
  const devices: USBDeviceDescriptor[] = [];

  try {
    // system_profiler SPUSBDataType gives full USB tree in XML plist format
    const xml = await execAsync('system_profiler SPUSBDataType -xml');
    // We can parse the plist, but for robustness and simplicity, we'll also
    // use a targeted text approach with grep-friendly output
    const text = await execAsync('system_profiler SPUSBDataType 2>/dev/null');
    const lines = text.split('\n');

    // Parse the human-readable system_profiler output
    // Structure:
    //   USB 3.0 Bus:
    //     Host Controller Driver: ...
    //     OMAX Microscope Camera:
    //       Product ID: 0x6801
    //       Vendor ID: 0x0547
    //       ...
    interface CurrentDevice {
      name?: string;
      productId?: string;
      vendorId?: string;
      manufacturer?: string;
      serial?: string;
      locationId?: string;
      speed?: string;
    }

    let currentDevice: CurrentDevice | null = null;
    let currentBusSpeed = '';
    // Track last seen bus line for USB speed context
    let lastBusLine = '';

    for (const line of lines) {
      const trimmed = line.trim();

      // Detect bus header for speed context
      if (trimmed.match(/^USB\s+(\d[\d.]*)\s+Bus:/i)) {
        const speedMatch = trimmed.match(/USB\s+(\d[\d.]*)\s+Bus/i);
        if (speedMatch) {
          currentBusSpeed = `USB ${speedMatch[1]}`;
        }
        lastBusLine = trimmed;
        continue;
      }

      // Detect device header (indented name ending with colon)
      // In system_profiler output, device entries start with 4 spaces
      const deviceHeaderMatch = trimmed.match(/^([^:]+):$/);
      if (deviceHeaderMatch && trimmed.length > 0 && !trimmed.includes(' ')) {
        // This could be a device name
        const name = deviceHeaderMatch[1].trim();

        // Skip bus-level entries (these are the USB controller descriptions)
        if (name.includes('Bus') || name.includes('Controller') ||
            name.includes('Hub') || name.includes('Root') ||
            name.includes('Host')) {
          continue;
        }

        // If we were building a previous device, push it
        if (currentDevice && currentDevice.name && currentDevice.vendorId && currentDevice.productId) {
          const desc = deviceFromRaw(currentDevice, currentBusSpeed);
          if (desc && looksLikeCamera(desc.product, desc.manufacturer)) {
            devices.push(desc);
          } else if (desc) {
            // Include any USB device that looks like imaging hardware
            // even if name doesn't match camera keywords — it could be
            // a rebadged camera with generic USB descriptors
          }
        }

        currentDevice = {
          name,
          manufacturer: undefined,
          productId: undefined,
          vendorId: undefined,
          serial: undefined,
          locationId: undefined,
          speed: undefined,
        };
        continue;
      }

      // Collect properties of the current device
      if (currentDevice) {
        if (trimmed.startsWith('Product ID:')) {
          currentDevice.productId = trimmed.split('Product ID:')[1]?.trim();
        } else if (trimmed.startsWith('Vendor ID:')) {
          currentDevice.vendorId = trimmed.split('Vendor ID:')[1]?.trim();
        } else if (trimmed.startsWith('Manufacturer:')) {
          currentDevice.manufacturer = trimmed.split('Manufacturer:')[1]?.trim();
        } else if (trimmed.startsWith('Serial Number:')) {
          currentDevice.serial = trimmed.split('Serial Number:')[1]?.trim();
        } else if (trimmed.startsWith('Location ID:')) {
          currentDevice.locationId = trimmed.split('Location ID:')[1]?.trim();
        } else if (trimmed.startsWith('Speed:')) {
          currentDevice.speed = trimmed.split('Speed:')[1]?.trim();
        }
      }
    }

    // Push the last device
    if (currentDevice && currentDevice.name && currentDevice.vendorId && currentDevice.productId) {
      const desc = deviceFromRaw(currentDevice, currentBusSpeed);
      if (desc) {
        // Include only camera-like devices for the inventory
        if (looksLikeCamera(desc.product, desc.manufacturer)) {
          devices.push(desc);
        }
      }
    }

    // Also query IORegistry for cameras specifically (catches devices not in SPUSBDataType)
    try {
      const camText = await execAsync(
        'system_profiler SPCameraDataType 2>/dev/null'
      );
      // Parse camera model IDs from SPCameraDataType
      // This catches UVC cameras that might not show up as detailed USB entries
      const camModelRegex = /Model ID:\s*(.+)/gi;
      let camMatch;
      while ((camMatch = camModelRegex.exec(camText)) !== null) {
        const modelId = camMatch[1].trim();
        // Check if we already have this device
        const alreadyKnown = devices.some(d =>
          d.product.includes(modelId) || modelId.includes(d.product)
        );
        if (!alreadyKnown) {
          devices.push({
            vid: '0x0000',
            pid: '0x0000',
            manufacturer: 'Unknown',
            product: modelId,
            busLocation: 'SPCameraDataType',
            isUVCCompliant: true,
            likelyDriver: 'GenericCameraDriver',
          });
        }
      }
    } catch {
      // SPCameraDataType may not be available or may time out
    }

  } catch (err) {
    console.warn('⚠️ USBDeviceProber: macOS USB probe failed:', err);
  }

  return devices;
}

async function probeWindows(): Promise<USBDeviceDescriptor[]> {
  const devices: USBDeviceDescriptor[] = [];

  try {
    // Use WMIC to query plug-and-play camera/image devices
    const output = await execAsync(
      'wmic path Win32_PnPEntity where "PNPClass=\'Camera\' or PNPClass=\'Image\'" get Caption,DeviceID,Manufacturer,PNPDeviceID /format:csv 2>nul'
    );

    const lines = output.split('\n').filter(l => l.trim().length > 0);
    // Skip header lines
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      const parts = line.split(',');
      if (parts.length < 4) continue;

      // WMIC CSV format: Node, Caption, DeviceID, Manufacturer, PNPDeviceID
      const caption = parts[1]?.trim() || '';
      const manufacturer = parts[3]?.trim() || '';

      if (!looksLikeCamera(caption, manufacturer)) continue;

      // Extract VID/PID from PNPDeviceID (USB\VID_0547&PID_6801\...)
      const pnpId = parts[4]?.trim() || '';
      const vidMatch = pnpId.match(/VID_([0-9A-F]{4})/i);
      const pidMatch = pnpId.match(/PID_([0-9A-F]{4})/i);

      devices.push({
        vid: vidMatch ? `0x${vidMatch[1].toUpperCase()}` : '0x0000',
        pid: pidMatch ? `0x${pidMatch[1].toUpperCase()}` : '0x0000',
        manufacturer: manufacturer || 'Unknown',
        product: caption,
        busLocation: pnpId,
        isUVCCompliant: line.toLowerCase().includes('uvc') || pnpId.toLowerCase().includes('usb\\vid'),
        likelyDriver: undefined, // determined after vid/pid check
      });
    }
  } catch (err) {
    console.warn('⚠️ USBDeviceProber: Windows USB probe failed:', err);
  }

  return devices;
}

async function probeLinux(): Promise<USBDeviceDescriptor[]> {
  const devices: USBDeviceDescriptor[] = [];

  try {
    // Parse /sys/bus/usb/devices for connected USB devices
    const { readdirSync, readFileSync, existsSync } = await import('fs');

    const usbDevicesPath = '/sys/bus/usb/devices';
    if (!existsSync(usbDevicesPath)) {
      return devices;
    }

    const entries = readdirSync(usbDevicesPath).filter(e =>
      /^\d+[-.]/.test(e) // matches USB device entries like "1-1", "2-1.4"
    );

    for (const entry of entries) {
      const devPath = `${usbDevicesPath}/${entry}`;
      try {
        const vidRaw = readFileSync(`${devPath}/idVendor`, 'utf-8').trim();
        const pidRaw = readFileSync(`${devPath}/idProduct`, 'utf-8').trim();
        const manufacturerRaw = readFileSync(`${devPath}/manufacturer`, 'utf-8').trim();
        const productRaw = readFileSync(`${devPath}/product`, 'utf-8').trim();
        const serialRaw = (() => {
          try { return readFileSync(`${devPath}/serial`, 'utf-8').trim(); } catch { return undefined; }
        })();
        const speedRaw = (() => {
          try { return readFileSync(`${devPath}/speed`, 'utf-8').trim(); } catch { return undefined; }
        })();

        if (!looksLikeCamera(productRaw, manufacturerRaw)) continue;

        devices.push({
          vid: normalizeHex(vidRaw),
          pid: normalizeHex(pidRaw),
          manufacturer: manufacturerRaw || 'Unknown',
          product: productRaw || 'Unknown USB Device',
          serial: serialRaw,
          busLocation: entry,
          isUVCCompliant: false, // determined below
          usbSpeed: speedRaw ? `${speedRaw} Mbps` : undefined,
        });
      } catch {
        // Skip devices with missing sysfs entries
      }
    }

    // Also check V4L2 devices for UVC status
    try {
      const v4lDevices = readdirSync('/dev').filter(f => f.startsWith('video'));
      for (const vdev of v4lDevices) {
        const v4lPath = `/sys/class/video4linux/${vdev}`;
        if (existsSync(v4lPath)) {
          try {
            const name = readFileSync(`${v4lPath}/name`, 'utf-8').trim();
            // Mark matching USB devices as UVC
            for (const d of devices) {
              if (name.includes(d.product) || d.product.includes(name)) {
                d.isUVCCompliant = true;
              }
            }
          } catch { /* skip */ }
        }
      }
    } catch { /* no V4L2 */ }
  } catch (err) {
    console.warn('⚠️ USBDeviceProber: Linux USB probe failed:', err);
  }

  return devices;
}

// ── Device construction ──────────────────────────────────────────────────────

function deviceFromRaw(raw: {
  name?: string;
  vendorId?: string;
  productId?: string;
  manufacturer?: string;
  serial?: string;
  locationId?: string;
  speed?: string;
}, busSpeed?: string): USBDeviceDescriptor | null {
  if (!raw.vendorId || !raw.productId || !raw.name) return null;

  const vid = normalizeHex(raw.vendorId);
  const pid = normalizeHex(raw.productId);

  // Determine UVC compliance heuristically
  // Most UVC cameras advertise themselves as such in system_profiler
  const isUVC = raw.name?.toLowerCase().includes('uvc') ?? false;

  return {
    vid,
    pid,
    manufacturer: raw.manufacturer || 'Unknown',
    product: raw.name,
    serial: raw.serial,
    busLocation: raw.locationId || 'unknown',
    isUVCCompliant: isUVC,
    usbSpeed: raw.speed || busSpeed,
    likelyDriver: undefined, // resolved below
  };
}

// ── Post-processing ──────────────────────────────────────────────────────────

function resolveLikelyDriver(device: USBDeviceDescriptor): 'ToupCamDriver' | 'GenericCameraDriver' | 'unknown' {
  // Check against known ToupTek VID:PID pairs
  const isToupTek = TOUPTEK_COMPATIBLE.some(
    t => t.vid.toUpperCase() === device.vid.toUpperCase() &&
         t.pid.toUpperCase() === device.pid.toUpperCase()
  );

  if (isToupTek) return 'ToupCamDriver';

  // UVC-compliant cameras should be handled by GenericCameraDriver
  if (device.isUVCCompliant) return 'GenericCameraDriver';

  // Check manufacturer/product name for clues
  const lower = `${device.manufacturer} ${device.product}`.toLowerCase();
  if (lower.includes('toup') || lower.includes('omax') || lower.includes('amscope')) {
    return 'ToupCamDriver';
  }

  return 'unknown';
}

// ── Public API ───────────────────────────────────────────────────────────────

export async function probeUSBImagingDevices(): Promise<USBInventory> {
  const platform = os.platform();
  let rawDevices: USBDeviceDescriptor[] = [];

  switch (platform) {
    case 'darwin':
      rawDevices = await probeMacOS();
      break;
    case 'win32':
      rawDevices = await probeWindows();
      break;
    case 'linux':
      rawDevices = await probeLinux();
      break;
    default:
      console.warn(`⚠️ USBDeviceProber: unsupported platform ${platform}`);
  }

  // Post-process: resolve likely drivers, deduplicate
  const seen = new Set<string>();
  const devices: USBDeviceDescriptor[] = [];

  for (const d of rawDevices) {
    // Dedup key: vid+pid+busLocation
    const key = `${d.vid}:${d.pid}:${d.busLocation}`;
    if (seen.has(key)) continue;
    seen.add(key);

    // Resolve likely driver
    d.likelyDriver = resolveLikelyDriver(d);

    devices.push(d);
  }

  return {
    devices,
    timestamp: Date.now(),
    platform,
  };
}
