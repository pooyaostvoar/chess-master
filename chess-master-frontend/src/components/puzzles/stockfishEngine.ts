const ENGINE_SCRIPT = `${process.env.PUBLIC_URL || ""}/stockfish/stockfish-19-lite-single.js`;
const INIT_TIMEOUT_MS = 20000;
const SEARCH_TIMEOUT_MS = 15000;

type PendingSearch = {
  resolve: (uci: string) => void;
  reject: (error: Error) => void;
};

type ReadyWaiter = {
  resolve: () => void;
  reject: (error: Error) => void;
};

function engineLines(data: unknown): string[] {
  if (typeof data !== "string") return [];
  return data
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export class StockfishEngine {
  private worker: Worker | null = null;
  private ready: Promise<void> | null = null;
  private pending: PendingSearch | null = null;
  private initTimeout: number | null = null;
  private initReject: ((error: Error) => void) | null = null;
  private readyWaiters: ReadyWaiter[] = [];
  private disposed = false;
  private uciReady = false;

  init(): Promise<void> {
    if (this.disposed) {
      return Promise.reject(new Error("Stockfish stopped"));
    }
    if (this.ready) return this.ready;

    this.ready = new Promise<void>((resolve, reject) => {
      let settled = false;
      const worker = new Worker(ENGINE_SCRIPT);
      this.worker = worker;
      this.initReject = reject;
      this.uciReady = false;

      const clearInitTimeout = () => {
        if (this.initTimeout != null) {
          window.clearTimeout(this.initTimeout);
          this.initTimeout = null;
        }
      };

      const succeed = () => {
        if (settled) return;
        settled = true;
        this.initReject = null;
        this.uciReady = true;
        clearInitTimeout();
        this.flushReadyWaiters();
        resolve();
      };

      const fail = (error: Error) => {
        if (settled) return;
        settled = true;
        this.initReject = null;
        clearInitTimeout();
        this.resetWorker();
        reject(error);
      };

      this.initTimeout = window.setTimeout(() => {
        fail(new Error("Stockfish took too long to start"));
      }, INIT_TIMEOUT_MS);

      worker.onmessage = (event: MessageEvent) => {
        for (const line of engineLines(event.data)) {
          this.handleLine(line, succeed);
        }
      };

      worker.onerror = () => {
        fail(new Error("Stockfish worker failed to load"));
      };

      worker.postMessage("uci");
    });

    return this.ready;
  }

  async bestMove(fen: string, depth = 12): Promise<string> {
    await this.init();
    if (!this.worker || this.disposed) {
      throw new Error("Stockfish is not available");
    }

    if (this.pending) {
      this.worker.postMessage("stop");
      this.pending.reject(new Error("Stockfish search cancelled"));
      this.pending = null;
    }

    this.uciReady = false;
    const ready = this.waitUntilReady();
    this.worker.postMessage("isready");
    await ready;

    if (!this.worker || this.disposed) {
      throw new Error("Stockfish is not available");
    }

    return new Promise<string>((resolve, reject) => {
      let settled = false;
      const timeout = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        this.worker?.postMessage("stop");
        this.pending = null;
        reject(new Error("Stockfish search timed out"));
      }, SEARCH_TIMEOUT_MS);

      this.pending = {
        resolve: (uci) => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timeout);
          resolve(uci);
        },
        reject: (error) => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timeout);
          reject(error);
        },
      };

      this.worker!.postMessage(`position fen ${fen}`);
      this.worker!.postMessage(`go depth ${depth}`);
    });
  }

  dispose() {
    this.disposed = true;
    if (this.initTimeout != null) {
      window.clearTimeout(this.initTimeout);
      this.initTimeout = null;
    }
    if (this.initReject) {
      this.initReject(new Error("Stockfish stopped"));
      this.initReject = null;
    }
    this.resetWorker();
  }

  private handleLine(line: string, onReady?: () => void) {
    if (line === "uciok") {
      this.worker?.postMessage("isready");
      return;
    }
    if (line === "readyok") {
      this.uciReady = true;
      onReady?.();
      this.flushReadyWaiters();
      return;
    }
    if (line.startsWith("bestmove")) {
      const uci = line.split(/\s+/)[1];
      const pending = this.pending;
      this.pending = null;
      if (!pending) return;
      if (!uci || uci === "(none)") {
        pending.reject(new Error("Stockfish did not return a move"));
        return;
      }
      pending.resolve(uci);
    }
  }

  private waitUntilReady(): Promise<void> {
    if (this.uciReady) return Promise.resolve();
    return new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => {
        this.readyWaiters = this.readyWaiters.filter(
          (waiter) => waiter.resolve !== resolve
        );
        reject(new Error("Stockfish took too long to become ready"));
      }, SEARCH_TIMEOUT_MS);
      this.readyWaiters.push({
        resolve: () => {
          window.clearTimeout(timeout);
          resolve();
        },
        reject: (error) => {
          window.clearTimeout(timeout);
          reject(error);
        },
      });
    });
  }

  private flushReadyWaiters() {
    const waiters = this.readyWaiters;
    this.readyWaiters = [];
    waiters.forEach((waiter) => waiter.resolve());
  }

  private rejectReadyWaiters(error: Error) {
    const waiters = this.readyWaiters;
    this.readyWaiters = [];
    waiters.forEach((waiter) => waiter.reject(error));
  }

  private resetWorker() {
    this.uciReady = false;
    this.rejectReadyWaiters(new Error("Stockfish stopped"));
    if (this.pending) {
      this.pending.reject(new Error("Stockfish stopped"));
      this.pending = null;
    }
    if (this.worker) {
      try {
        this.worker.postMessage("quit");
      } catch {
        // Worker may already be gone.
      }
      this.worker.terminate();
      this.worker = null;
    }
    this.ready = null;
  }
}
