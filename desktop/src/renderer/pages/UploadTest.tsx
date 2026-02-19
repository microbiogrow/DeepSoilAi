import React, { useCallback, useState } from 'react';
import { useTheme } from '../contexts/ThemeContext';
import { uploadViaSignedUrl, uploadViaProxy } from '../services/storageClient';

const UploadTest: React.FC = () => {
  const { theme } = useTheme();
  const [bucket, setBucket] = useState('your-bucket');
  const [path, setPath] = useState('uploads/example.jpg');
  const [status, setStatus] = useState<string>('Idle');
  const [lastResult, setLastResult] = useState<string>('');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    window.clearTimeout((showToast as any)._t);
    (showToast as any)._t = window.setTimeout(() => setToast(null), 3000);
  };

  const onDrop = useCallback(async (ev: React.DragEvent<HTMLDivElement>) => {
    ev.preventDefault();
    const file = ev.dataTransfer.files?.[0];
    if (!file) return;
    try {
      setStatus('Uploading...');
      let data: any = null;
      try {
        data = await uploadViaSignedUrl({ bucket, path }, file);
      } catch (sdkErr: any) {
        console.warn('Signed URL upload failed, falling back to proxy:', sdkErr?.message || sdkErr);
        data = await uploadViaProxy({ bucket, path }, file);
      }
      setStatus('Upload complete');
      setLastResult(`Stored at: ${data?.path || path}`);
      showToast('✅ Upload complete', 'success');
    } catch (err: any) {
      setStatus('Error');
      setLastResult(err?.message || String(err));
      showToast(`❌ ${err?.message || 'Upload failed'}`, 'error');
    }
  }, [bucket, path]);

  const onSelectFile = useCallback(async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    try {
      setStatus('Uploading...');
      let data: any = null;
      try {
        data = await uploadViaSignedUrl({ bucket, path }, file);
      } catch (sdkErr: any) {
        console.warn('Signed URL upload failed, falling back to proxy:', sdkErr?.message || sdkErr);
        data = await uploadViaProxy({ bucket, path }, file);
      }
      setStatus('Upload complete');
      setLastResult(`Stored at: ${data?.path || path}`);
      showToast('✅ Upload complete', 'success');
    } catch (err: any) {
      setStatus('Error');
      setLastResult(err?.message || String(err));
      showToast(`❌ ${err?.message || 'Upload failed'}`, 'error');
    }
  }, [bucket, path]);

  const preventDefault = (ev: React.DragEvent<HTMLDivElement>) => {
    ev.preventDefault();
    ev.stopPropagation();
  };

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold" style={{ color: theme.colors.text.primary }}>📤 Upload Test</h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 rounded-lg border" style={{ backgroundColor: theme.colors.surface.secondary, borderColor: theme.colors.border.primary }}>
          <label className="block text-sm mb-2" style={{ color: theme.colors.text.secondary }}>Bucket</label>
          <input
            value={bucket}
            onChange={(e) => setBucket(e.target.value)}
            className="w-full px-3 py-2 rounded border"
            style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
            placeholder="bucket name"
          />

          <label className="block text-sm mt-4 mb-2" style={{ color: theme.colors.text.secondary }}>Path</label>
          <input
            value={path}
            onChange={(e) => setPath(e.target.value)}
            className="w-full px-3 py-2 rounded border"
            style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
            placeholder="uploads/example.jpg"
          />

          <div className="mt-4 flex items-center gap-2 text-sm" style={{ color: theme.colors.text.secondary }}>
            <span>Status:</span>
            <span className="font-medium" style={{ color: theme.colors.text.primary }}>{status}</span>
          </div>
          {lastResult && (
            <div className="mt-2 text-xs break-words" style={{ color: theme.colors.text.tertiary }}>{lastResult}</div>
          )}
        </div>

        <div
          className="p-6 rounded-lg border flex items-center justify-center text-center"
          style={{ backgroundColor: theme.colors.surface.secondary, borderColor: theme.colors.border.primary, minHeight: 220 }}
          onDragEnter={preventDefault}
          onDragOver={preventDefault}
          onDragLeave={preventDefault}
          onDrop={onDrop}
        >
          <div>
            <p style={{ color: theme.colors.text.secondary }}>Drag & drop a file here to upload</p>
            <p className="mt-2 text-xs" style={{ color: theme.colors.text.tertiary }}>Uses presigned upload via Supabase SDK</p>
            <div className="mt-4">
              <input type="file" onChange={onSelectFile} />
            </div>
          </div>
        </div>
      </div>
      {toast && (
        <div
          className="fixed bottom-6 right-6 px-4 py-3 rounded-lg shadow-lg border"
          style={{
            backgroundColor: toast.type === 'success' ? '#163b1b' : '#3b1616',
            color: theme.colors.text.primary,
            borderColor: theme.colors.border.primary,
            zIndex: 1000,
          }}
          role="status"
          aria-live="polite"
        >
          {toast.message}
        </div>
      )}
    </div>
  );
};

export default UploadTest;
