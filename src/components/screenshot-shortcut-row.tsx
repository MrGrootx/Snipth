import { RotateCcw } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { HotkeyInput } from "@/components/hotkey-input";
import { SettingRow } from "@/components/settings-group";
import { HotkeyStatusBadge } from "@/components/shortcut-status";
import { TooltipButton } from "@/components/tooltip-button";
import { Button } from "@/components/ui/button";
import { formatAccelerator } from "@/shared/accelerator";
import {
  defaultHotkey,
  fallbackHotkey,
  SNIP_ACCELERATOR,
} from "@/shared/settings";
import type { HotkeyStatus } from "@/shared/shortcuts";

interface ScreenshotShortcutRowProps {
  onChange: (accelerator: string) => void;
  platform: string | null;
  status: HotkeyStatus | null;
  value: string;
}

/** The app's own, customizable capture shortcut. */
export function ScreenshotShortcutRow({
  onChange,
  platform,
  status,
  value,
}: ScreenshotShortcutRowProps) {
  const { t } = useTranslation();
  const [rejected, setRejected] = useState(false);
  const isMac = platform === "darwin";
  const os = (platform ?? "win32") as NodeJS.Platform;
  const original = defaultHotkey(os);
  const fallback = fallbackHotkey(os);
  const readable = (accelerator: string) =>
    formatAccelerator(accelerator, isMac).join(isMac ? " " : " + ");

  const choose = (accelerator: string) => {
    if (!isMac && accelerator === SNIP_ACCELERATOR) {
      setRejected(true);
      return;
    }
    setRejected(false);
    onChange(accelerator);
  };

  const unavailable = status !== null && !status.active;
  let hint: React.ReactNode = t("settings.hotkeyHint");
  if (rejected) {
    hint = (
      <span className="text-destructive">{t("settings.hotkeyIsSnip")}</span>
    );
  } else if (unavailable) {
    hint = (
      <span className="flex flex-wrap items-center gap-2">
        <span className="text-destructive">
          {t("settings.hotkeyUnavailable")}
        </span>
        {value === fallback ? null : (
          <Button
            onClick={() => choose(fallback)}
            size="sm"
            variant="secondary"
          >
            {t("settings.hotkeyUseFallback", { key: readable(fallback) })}
          </Button>
        )}
      </span>
    );
  }

  return (
    <SettingRow
      hint={hint}
      label={
        <span className="flex items-center gap-2">
          {t("shortcuts.screenshot")}
          {status ? <HotkeyStatusBadge status={status} /> : null}
        </span>
      }
    >
      <div className="flex items-center gap-1.5">
        <HotkeyInput
          invalid={unavailable || rejected}
          isMac={isMac}
          onChange={choose}
          value={value}
        />
        <TooltipButton
          disabled={value === original}
          onClick={() => choose(original)}
          size="icon-lg"
          tooltip={t("settings.hotkeyReset", { key: readable(original) })}
          variant="outline"
        >
          <RotateCcw />
        </TooltipButton>
      </div>
    </SettingRow>
  );
}
