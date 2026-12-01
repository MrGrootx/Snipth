import type { ChildProcessWithoutNullStreams } from "node:child_process";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline";
import type { BrowserWindow } from "electron";
import { app } from "electron";
import { APP, helperExecutable } from "@/shared/app-config";
import type { SnipShortcutStatus } from "@/shared/shortcuts";
import { t } from "../i18n";

const HELPER_NAME = helperExecutable("keyhook");
/** One lock per app name, so two copies never hook the shortcut at once. */
const HELPER_LOCK = `Local\\${APP.name}Keyhook`;
const MAX_CRASHES = 5;
const CRASH_WINDOW_MS = 60_000;
const QUIT_GRACE_MS = 2000;

const log = (...args: unknown[]) => console.info("[snip-shortcut]", ...args);

function helperPath() {
  return app.isPackaged
    ? path.join(process.resourcesPath, HELPER_NAME)
    : path.join(app.getAppPath(), "native", "bin", HELPER_NAME);
}

function describeError(reason: string, code: string) {
  switch (reason) {
    case "busy":
      return t("shortcuts.error.busy");
    case "hook":
      return t("shortcuts.error.hook", { code });
    default:
      return t("shortcuts.error.unknown", { code, reason });
  }
}

interface Probe {
  resolve: (detected: boolean) => void;
  timer: NodeJS.Timeout;
}

class SnipShortcut {
  private child: ChildProcessWithoutNullStreams | null = null;
  private mode: "on" | "off" = "off";
  private status: SnipShortcutStatus =
    process.platform === "win32" ? { state: "off" } : { state: "unsupported" };
  private onPress: (() => void) | null = null;
  private crashTimes: number[] = [];
  private restartTimer: NodeJS.Timeout | null = null;
  private probe: Probe | null = null;

  get current(): SnipShortcutStatus {
    return this.status;
  }

  configure(enabled: boolean, onPress: () => void) {
    this.onPress = onPress;
    if (this.status.state === "unsupported") {
      return;
    }
    if (enabled) {
      this.mode = "on";
      this.crashTimes = [];
      this.start();
    } else {
      this.stop();
    }
  }

  test(timeoutMs = 10_000): Promise<boolean> {
    if (this.status.state !== "active") {
      return Promise.resolve(false);
    }
    this.finishProbe(false);
    return new Promise((resolve) => {
      this.probe = {
        resolve,
        timer: setTimeout(() => this.finishProbe(false), timeoutMs),
      };
    });
  }

  focusWindow(window: BrowserWindow) {
    const { child } = this;
    if (!child || this.status.state !== "active") {
      return;
    }
    const handle = window.getNativeWindowHandle();
    const value =
      handle.length >= 8
        ? handle.readBigUInt64LE(0)
        : BigInt(handle.readUInt32LE(0));
    child.stdin.write(`focus ${value}\n`);
  }

  stop() {
    this.mode = "off";
    this.clearRestart();
    this.finishProbe(false);
    const { child } = this;
    if (child) {
      child.stdin.end("quit\n");
      setTimeout(() => {
        if (child.exitCode === null) {
          child.kill();
        }
      }, QUIT_GRACE_MS);
    }
    if (this.status.state !== "unsupported") {
      this.setStatus({ state: "off" });
    }
  }

  dispose() {
    this.mode = "off";
    this.clearRestart();
    this.child?.kill();
    this.child = null;
  }

  private start() {
    if (this.child || this.mode === "off") {
      return;
    }
    const executable = helperPath();
    if (!existsSync(executable)) {
      this.setStatus({
        detail: t("shortcuts.error.missing", { path: executable }),
        state: "failed",
      });
      return;
    }

    this.setStatus({ state: "starting" });
    const child = spawn(executable, [HELPER_LOCK], {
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
    child.on("error", (error) => {
      log("could not start the helper:", error.message);
      this.setStatus({ detail: error.message, state: "failed" });
    });
    child.on("exit", (code) => this.handleExit(child, code));
  }

  private handleLine(line: string) {
    const [kind, ...rest] = line.split(" ");
    switch (kind) {
      case "ready":
        log("active, helper pid", rest[0]);
        this.setStatus({ state: "active" });
        break;
      case "shortcut":
        if (this.probe) {
          this.finishProbe(true);
        } else {
          this.onPress?.();
        }
        break;
      case "focus":
        if (rest[0] !== "ok") {
          log("could not focus the capture window:", rest[0]);
        }
        break;
      case "error": {
        const [reason = "unknown", code = "0"] = rest;
        const detail = describeError(reason, code);
        log("helper error:", detail);
        this.setStatus({ detail, state: "failed" });
        if (reason === "busy") {
          this.mode = "off";
        }
        break;
      }
      default:
        break;
    }
  }

  private handleExit(
    child: ChildProcessWithoutNullStreams,
    code: number | null
  ) {
    if (this.child !== child) {
      return;
    }
    this.child = null;
    this.finishProbe(false);
    if (this.mode === "off") {
      log("stopped");
      return;
    }

    const now = Date.now();
    this.crashTimes = [...this.crashTimes, now].filter(
      (time) => now - time < CRASH_WINDOW_MS
    );
    if (this.crashTimes.length >= MAX_CRASHES) {
      log("giving up after repeated crashes");
      this.setStatus({
        detail: t("shortcuts.error.crashed"),
        state: "failed",
      });
      return;
    }

    const delay = 1000 * this.crashTimes.length;
    log(`helper exited (code ${code}); restarting in ${delay} ms`);
    this.setStatus({ state: "starting" });
    this.restartTimer = setTimeout(() => {
      this.restartTimer = null;
      this.start();
    }, delay);
  }

  private finishProbe(detected: boolean) {
    if (this.probe) {
      clearTimeout(this.probe.timer);
      this.probe.resolve(detected);
      this.probe = null;
    }
  }

  private clearRestart() {
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
  }

  private setStatus(status: SnipShortcutStatus) {
    this.status = status;
  }
}

export const snipShortcut = new SnipShortcut();
