import { cameraStreamManager } from '../cameraStreamManager';

describe('cameraStreamManager DOM helpers', () => {
  beforeEach(() => {
    // Reset DOM
    document.body.innerHTML = '';
  });

  test('ensureContainer creates container when missing', () => {
    const container = cameraStreamManager.ensureContainer('camera-preview-container');
    expect(container).toBeTruthy();
    const found = document.getElementById('camera-preview-container');
    expect(found).toBe(container);
  });

  test('createFreshVideoElement clears container and appends video', () => {
    const container = cameraStreamManager.ensureContainer('camera-preview-container');
    // add some junk
    const junk = document.createElement('div');
    junk.id = 'junk';
    container.appendChild(junk);

    const video = cameraStreamManager.createFreshVideoElement(container);
    expect(video).toBeTruthy();
    expect(video.id).toBe('camera-preview');
    expect(container.children.length).toBe(1);
    expect(container.firstElementChild).toBe(video);
  });

  test('cleanupAllPreviewElements clears artifacts without detaching the React-owned canvas', () => {
    const container = cameraStreamManager.ensureContainer('camera-preview-container');
    // Add video
    const video = document.createElement('video');
    video.id = 'camera-preview';
    container.appendChild(video);
    // Add img
    const img = document.createElement('img');
    img.id = 'camera-preview-img';
    img.src = 'data:image/png;base64,xxx';
    container.appendChild(img);
    // Add canvas
    const canvas = document.createElement('canvas');
    canvas.id = 'toupcam-canvas';
    container.appendChild(canvas);

    cameraStreamManager.cleanupAllPreviewElements();

    // Video should have no src/srcObject
    const foundVideo = document.getElementById('camera-preview') as HTMLVideoElement | null;
    if (foundVideo) {
      expect(foundVideo.src).toBe('');
      // srcObject is not implemented by JSDOM; just ensure attribute cleared
      expect(foundVideo.getAttribute('src')).toBe(null);
    }
    // Img should have src cleared
    const foundImg = document.getElementById('camera-preview-img') as HTMLImageElement | null;
    if (foundImg) {
      expect(foundImg.getAttribute('src')).toBe(null);
    }
    // The canvas is owned by React; it must stay mounted (removing it leaves
    // React pointing at a detached node and the preview renders black).
    const foundCanvas = document.getElementById('toupcam-canvas') as HTMLCanvasElement | null;
    expect(foundCanvas).not.toBeNull();
    expect(foundCanvas?.parentElement).toBe(container);
  });
});
