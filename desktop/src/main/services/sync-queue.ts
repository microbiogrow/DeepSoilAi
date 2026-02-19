/*
  SyncQueue: minimal skeleton for offline-first media + metadata sync.
  Integrate with DeepSoil.ai APIs per docs/DEEPSOILAI_ALIGNMENT_PLAN.md.
*/

export type SyncItem = {
  type: 'media' | 'metadata';
  id: string; // mediaId or metadata id
  payload: any;
  createdAt: number;
  attempts?: number;
};

export class SyncQueue {
  private queue: SyncItem[] = [];
  private running = false;
  private interval?: NodeJS.Timeout;

  enqueue(item: SyncItem) {
    this.queue.push({ ...item, createdAt: Date.now(), attempts: 0 });
  }

  start(pollMs = 1000) {
    if (this.running) return;
    this.running = true;
    this.interval = setInterval(() => this.processNext(), pollMs);
  }

  stop() {
    this.running = false;
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = undefined;
    }
  }

  private async processNext() {
    if (!this.running) return;
    const next = this.queue.shift();
    if (!next) return;

    try {
      // TODO: Implement upload/upsert based on next.type
      // e.g., await uploadMedia(next.payload) or await upsertMetadata(next.payload)
      // For now, simulate success
      await Promise.resolve();
    } catch (err) {
      // Exponential backoff retry
      const attempts = (next.attempts ?? 0) + 1;
      if (attempts < 5) {
        next.attempts = attempts;
        const delayMs = Math.min(30000, 1000 * Math.pow(2, attempts));
        setTimeout(() => this.queue.push(next), delayMs);
      } else {
        // TODO: log permanent failure, surface to UI
      }
    }
  }
}

export const globalSyncQueue = new SyncQueue();
