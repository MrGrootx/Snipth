import type { ChildProcessWithoutNullStreams } from "node:child_process";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { createInterface } from "node:readline";
import type { BrowserWindow, Rectangle } from "electron";
import { app } from "electron";
import { APP, helperExecutable } from "@/shared/app-config";

const HELPER_NAME = helperExecutable("capture");
const GRAB_TIMEOUT_MS = 2000;
export const CAPTURE_FILE_PATTERN = /^\d+-\d+\.bmp$/u;

const log = (...args: unknown[]) => console.info("[native-capture]", ...args);

function helperPath() {
  return app.isPackaged
    ? path.join(process.resourcesPath, HELPER_NAME)
    : path.join(app.getAppPath(), "native", "bin", HELPER_NAME);
}

export function canCaptureNatively() {
  return process.platform === "win32" && existsSync(helperPath());
}

export function captureDirectory() {
  return path.join(app.getPath("temp"), `${APP.slug}-capture`);
}

interface PendingGrab {
  reject: (error: Error) => void;
  resolve: () => void;
  timer: NodeJS.Timeout;
}

class NativeCapture {
  private child: ChildProcessWithoutNullStreams | null = null;
  private readonly pending = new Map<string, PendingGrab>();
  private lastId = 0;

  async prepare() {
    if (!canCaptureNatively()) {
      return;
    }
    await rm(captureDirectory(), { force: true, recursive: true }).catch(
      () => undefined
    );
    await mkdir(captureDirectory(), { recursive: true });
    this.ensureRunning();
  }

  grab(rect: Rectangle, file: string): Promise<void> {
    return this.request(
      (id) =>
        `grab ${id} ${rect.x} ${rect.y} ${rect.width} ${rect.height} ${file}`
    );
  }

  disableShowAnimation(window: BrowserWindow): Promise<void> {
    if (!canCaptureNatively()) {
      return Promise.resolve();
    }
    const handle = window.getNativeWindowHandle();
    const hwnd =
      handle.length >= 8 ? handle.readBigUInt64LE(0) : handle.readUInt32LE(0);
    return this.request((id) => `noanim ${id} ${hwnd}`);
  }

  private request(command: (id: string) => string): Promise<void> {
    const child = this.ensureRunning();
    this.lastId += 1;
    const id = String(this.lastId);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error("The capture helper did not respond in time."));
      }, GRAB_TIMEOUT_MS);
      this.pending.set(id, { reject, resolve, timer });
      child.stdin.write(`${command(id)}\n`);
    });
  }

  dispose() {
    this.child?.stdin.end();
    this.child = null;
  }

  private ensureRunning() {
    if (this.child) {
      return this.child;
    }
    const child = spawn(helperPath(), [], {
      stdio: ["pipe", "pipe", "pipe"],
      windowsHide: true,
    });
    this.child = child;
    child.stderr.resume();
    child.stdin.on("error", (error) =>
      log("helper input closed:", error.message)
    );
    createInterface({ input: child.stdout }).on("line", (line) =>
      this.handleLine(line.trim())
    );
    child.on("error", (error) => log("could not start:", error.message));
    child.on("exit", (code) => {
      if (this.child === child) {
        this.child = null;
      }
      this.failAll(new Error(`The capture helper stopped (code ${code}).`));
    });
    return child;
  }

  private handleLine(line: string) {
    const [kind, id = "", ...rest] = line.split(" ");
    const pending = this.pending.get(id);
    if (!pending) {
      return;
    }
    this.pending.delete(id);
    clearTimeout(pending.timer);
    if (kind === "done") {
      pending.resolve();
    } else {
      pending.reject(new Error(rest.join(" ") || "Capture failed."));
    }
  }

  private failAll(error: Error) {
    for (const pending of this.pending.values()) {
      clearTimeout(pending.timer);
      pending.reject(error);
    }
    this.pending.clear();
  }
}

export const nativeCapture = new NativeCapture();
