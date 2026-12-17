import { useLabStore } from './store';

let started = false;
let lastTimestamp = 0;
let frameCounter = 0;
let fpsWindowStart = 0;

function loop(timestamp: number): void {
  const store = useLabStore.getState();
  if (!lastTimestamp) {
    lastTimestamp = timestamp;
    fpsWindowStart = timestamp;
  }
  const rawDt = Math.min(0.1, Math.max(0, (timestamp - lastTimestamp) / 1000));
  lastTimestamp = timestamp;

  if (rawDt > 0) store.tick(rawDt);

  frameCounter += 1;
  const elapsed = timestamp - fpsWindowStart;
  if (elapsed >= 500) {
    const fps = (frameCounter * 1000) / elapsed;
    store.updateFps(fps);
    frameCounter = 0;
    fpsWindowStart = timestamp;
  }

  requestAnimationFrame(loop);
}

/**
 * Start the single requestAnimationFrame loop that drives the unified clock.
 * Canvas components read the clock from the store; physics modules never
 * schedule their own independent time sources.
 */
export function startSimulationEngine(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  lastTimestamp = 0;
  frameCounter = 0;
  fpsWindowStart = 0;
  requestAnimationFrame(loop);
}
