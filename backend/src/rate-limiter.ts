/**
 * Lightweight per-session sliding-window rate limiter for WebSocket audio chunks.
 */
export class ChunkRateLimiter {
  private readonly maxPerSecond: number;
  private timestamps: number[] = [];

  constructor(maxPerSecond: number) {
    this.maxPerSecond = Math.max(1, maxPerSecond);
  }

  allow(nowMs = Date.now()): boolean {
    const cutoff = nowMs - 1000;
    while (this.timestamps.length > 0 && this.timestamps[0]! <= cutoff) {
      this.timestamps.shift();
    }
    if (this.timestamps.length >= this.maxPerSecond) {
      return false;
    }
    this.timestamps.push(nowMs);
    return true;
  }

  reset(): void {
    this.timestamps = [];
  }
}
