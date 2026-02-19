import { cameraStreamManager } from '../cameraStreamManager';

describe('prepareCanvasConnectingMessage', () => {
  test('sets canvas size and draws messages', () => {
    const canvas = document.createElement('canvas') as HTMLCanvasElement;

    // minimal mock context
    const calls: Array<{ fn: string; args: any[] }> = [];
    const mockCtx: any = {
      fillStyle: '',
      font: '',
      textAlign: '',
      fillRect: (...args: any[]) => calls.push({ fn: 'fillRect', args }),
      fillText: (...args: any[]) => calls.push({ fn: 'fillText', args }),
      clearRect: (...args: any[]) => calls.push({ fn: 'clearRect', args }),
    };
    // override getContext to return our mock
    (canvas as any).getContext = () => mockCtx;

    cameraStreamManager.prepareCanvasConnectingMessage(canvas, 800, 600);

    expect(canvas.width).toBe(800);
    expect(canvas.height).toBe(600);

    const fillRects = calls.filter((c) => c.fn === 'fillRect');
    const texts = calls.filter((c) => c.fn === 'fillText');
    expect(fillRects.length).toBeGreaterThanOrEqual(1);
    expect(texts.length).toBeGreaterThanOrEqual(2);

    // Verify first message content and approximate positions
    const firstText = texts[0];
    expect(firstText.args[0]).toContain('Connecting to camera');
    expect(Math.round(firstText.args[1])).toBeCloseTo(400, 0); // x ~ previewWidth/2
  });
});
