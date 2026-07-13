export interface PollOptions {
  /** Delay between attempts. Default 1500ms. */
  intervalMs?: number;
  /** Give up after this many ms. Default 120000 (2 minutes). */
  timeoutMs?: number;
  /** Error message thrown when the timeout is reached. */
  timeoutMessage?: string;
  signal?: AbortSignal;
}

/**
 * Repeatedly calls `fn` until it returns a non-null value or the timeout elapses.
 */
export async function pollUntil<T>(
  fn: () => Promise<T | null>,
  options: PollOptions = {},
): Promise<T> {
  const intervalMs = options.intervalMs ?? 1500;
  const timeoutMs = options.timeoutMs ?? 120_000;
  const signal = options.signal;
  const started = Date.now();

  while (true) {
    if (signal?.aborted) {
      throw new DOMException("Polling aborted.", "AbortError");
    }

    const value = await fn();
    if (value !== null) return value;

    if (Date.now() - started >= timeoutMs) {
      throw new Error(
        options.timeoutMessage ??
          "Timed out waiting for processing to finish. Refresh the list and try again.",
      );
    }

    await sleep(intervalMs, signal);
  }
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Polling aborted.", "AbortError"));
      return;
    }

    const timer = window.setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);

    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException("Polling aborted.", "AbortError"));
    };

    signal?.addEventListener("abort", onAbort, { once: true });
  });
}
