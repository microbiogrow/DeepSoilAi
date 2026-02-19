import { rgb24ToRgba } from '../cameraStreamManager';

describe('rgb24ToRgba', () => {
  test('converts small RGB24 buffer to RGBA correctly', () => {
    // Two pixels: (255,0,0) and (0,255,0)
    const rgb = new Uint8Array([255, 0, 0, 0, 255, 0]);
    const out = new Uint8ClampedArray(8);
    rgb24ToRgba(rgb, out);
    expect(Array.from(out)).toEqual([
      255, 0, 0, 255,
      0, 255, 0, 255,
    ]);
  });

  test('handles non-multiple-of-3 length gracefully by truncating extra bytes', () => {
    const rgb = new Uint8Array([10, 20, 30, 40]); // 1 full pixel + extra byte
    const out = new Uint8ClampedArray(8);
    rgb24ToRgba(rgb, out);
    // Only first pixel should be written
    expect(out[0]).toBe(10);
    expect(out[1]).toBe(20);
    expect(out[2]).toBe(30);
    expect(out[3]).toBe(255);
  });
});
