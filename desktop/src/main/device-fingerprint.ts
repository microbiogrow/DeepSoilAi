/**
 * Device fingerprinting for anti-trial-abuse.
 *
 * Generates a persistent SHA-256 hash from hardware characteristics
 * (platform, hostname, CPU model, total memory) and stores it in
 * the Electron userData directory as device.json.
 */
import { app } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import * as crypto from 'crypto';
import * as os from 'os';

let DEVICE_ID: string | null = null;

/**
 * Return the persistent device fingerprint.
 * On first call, generates and persists a new ID based on hardware info.
 */
export function getDeviceFingerprint(): string {
  if (DEVICE_ID) return DEVICE_ID;

  const deviceDataPath = path.join(app.getPath('userData'), 'device.json');

  // Try to load existing device ID
  try {
    if (fs.existsSync(deviceDataPath)) {
      const data = JSON.parse(fs.readFileSync(deviceDataPath, 'utf8'));
      if (data.deviceId) {
        DEVICE_ID = data.deviceId;
        return DEVICE_ID!;
      }
    }
  } catch (err) {
    console.warn('Could not load device ID:', err);
  }

  // Generate new device ID based on hardware
  const platform = os.platform();
  const hostname = os.hostname();
  const cpus = os.cpus();
  const cpuModel = cpus?.[0]?.model || 'unknown';
  const totalMem = os.totalmem();

  // Create fingerprint from hardware characteristics
  const fingerprintData = `${platform}-${hostname}-${cpuModel}-${totalMem}`;
  const hash = crypto.createHash('sha256').update(fingerprintData).digest('hex');
  DEVICE_ID = `dsa_device_${hash.substring(0, 32)}`;

  // Persist device ID
  try {
    fs.writeFileSync(deviceDataPath, JSON.stringify({
      deviceId: DEVICE_ID,
      createdAt: new Date().toISOString(),
      platform,
      hostname,
    }));
  } catch (err) {
    console.warn('Could not save device ID:', err);
  }

  return DEVICE_ID!;
}
