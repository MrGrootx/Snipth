import { cn } from "cn";
import { Check, Keyboard, Loader2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { testSnipShortcut } from "@/actions/settings";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type {
  HotkeyStatus,
  SnipShortcutState,
  SnipShortcutStatus,
} from "@/shared/shortcuts";

type Tone = "ok" | "busy" | "muted" | "error";

const DOT: Record<Tone, string> = {
  busy: "bg-amber-500 animate-pulse",
  error: "bg-destructive",
  muted: "bg-muted-foreground/60",
  ok: "bg-emerald-500",
};

function StatusBadge({ label, tone }: { label: string; tone: Tone }) {
  return (
    <Badge variant={tone === "error" ? "destructive" : "secondary"}>
      <span className={cn("size-1.5 rounded-full", DOT[tone])} />
      {label}
    </Badge>
  );
}

const SNIP_TONE: Record<SnipShortcutState, Tone> = {
  active: "ok",
  failed: "error",
  off: "muted",
  starting: "busy",
  unsupported: "muted",
};

export function SnipStatusBadge({ status }: { status: SnipShortcutStatus }) {
  const { t } = useTranslation();
  return (
    <StatusBadge
      label={t(`shortcuts.state.${status.state}`)}
      tone={SNIP_TONE[status.state]}
    />
  );
}

export function HotkeyStatusBadge({ status }: { status: HotkeyStatus }) {
  const { t } = useTranslation();
  return status.active ? (
    <StatusBadge label={t("shortcuts.state.active")} tone="ok" />
  ) : (
    <StatusBadge label={t("shortcuts.state.unavailable")} tone="error" />
  );
}

type TestState = "idle" | "listening" | "detected" | "missed";
const TEST_TIMEOUT_MS = 10_000;
const RESULT_VISIBLE_MS = 4000;

/**
 * Waits for a real Win + Shift + S press and says whether the app got it.
 * Nothing is captured during the test.
 */
export function SnipTestButton({ disabled }: { disabled: boolean }) {
  const { t } = useTranslation();
  const [state, setState] = useState<TestState>("idle");

  useEffect(() => {
    if (state !== "detected" && state !== "missed") {
      return;
    }
    const timer = setTimeout(() => setState("idle"), RESULT_VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [state]);

  const run = async () => {
    setState("listening");
    const { detected } = await testSnipShortcut(TEST_TIMEOUT_MS);
    setState(detected ? "detected" : "missed");
  };

  return (
    <Button
      disabled={disabled || state === "listening"}
      onClick={run}
      size="lg"
      variant={state === "missed" ? "destructive" : "secondary"}
    >
      {state === "listening" ? <Loader2 className="animate-spin" /> : null}
      {state === "detected" ? <Check /> : null}
      {state === "missed" ? <X /> : null}
      {state === "idle" ? <Keyboard /> : null}
      {t(`shortcuts.test.${state}`)}
    </Button>
  );
}
