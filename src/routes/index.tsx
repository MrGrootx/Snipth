import { createFileRoute } from "@tanstack/react-router";
import { Camera, FolderOpen, ShieldAlert, Timer } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  getScreenAccess,
  openScreenAccessSettings,
  startCapture,
} from "@/actions/capture";
import { openSaveDirectory } from "@/actions/settings";
import { Page } from "@/components/page";
import { SettingsGroup } from "@/components/settings-group";
import { TooltipButton } from "@/components/tooltip-button";
import { Button } from "@/components/ui/button";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { usePlatform } from "@/hooks/use-platform";
import { useSettings } from "@/hooks/use-settings";
import { formatAccelerator } from "@/shared/accelerator";
import type { ScreenAccess } from "@/shared/capture";

const DELAYS = [3, 5, 10] as const;

function HomePage() {
  const { t } = useTranslation();
  const { hotkey, settings } = useSettings();
  const isMac = usePlatform() === "darwin";
  const [screenAccess, setScreenAccess] = useState<ScreenAccess>("granted");

  useEffect(() => {
    getScreenAccess().then(setScreenAccess);
  }, []);

  const hotkeyKeys =
    hotkey?.accelerator && hotkey.active
      ? formatAccelerator(hotkey.accelerator, isMac)
      : undefined;
  const mod = isMac ? "⌘" : "Ctrl";
  const shortcuts: [string[], string][] = [
    [["Enter"], t("shortcuts.copy")],
    [[mod, "S"], t("shortcuts.save")],
    [[mod, "P"], t("shortcuts.pin")],
    [[mod, "Z"], t("shortcuts.undo")],
    [[mod, "A"], t("shortcuts.selectAll")],
    [["←↑↓→"], t("shortcuts.move")],
    [["V P M L A R E T N B"], t("shortcuts.tools")],
    [["[ ]"], t("shortcuts.size")],
  ];

  return (
    <Page>
      {screenAccess === "denied" ? (
        <Notice>
          <span>{t("home.screenAccessDenied")}</span>
          <Button
            onClick={openScreenAccessSettings}
            size="sm"
            variant="outline"
          >
            {t("home.screenAccessFix")}
          </Button>
        </Notice>
      ) : null}
      {hotkey?.accelerator && !hotkey.active ? (
        <Notice>
          <span>
            {t("home.hotkeyUnavailable", { hotkey: hotkey.accelerator })}{" "}
            {!isMac && hotkey.accelerator === "PrintScreen"
              ? t("home.hotkeyUnavailableWindows")
              : null}
          </span>
        </Notice>
      ) : null}

      <section className="bg-card flex flex-wrap items-center justify-between gap-4 rounded-lg border p-4">
        <div className="flex items-center gap-3">
          <TooltipButton
            onClick={() => startCapture()}
            shortcut={hotkeyKeys}
            size="lg"
            tooltip={t("home.newCaptureTooltip")}
          >
            <Camera />
            {t("home.newCapture")}
          </TooltipButton>
          {hotkeyKeys ? (
            <span className="text-muted-foreground flex items-center gap-1.5 text-xs">
              {t("home.hotkeyHint")}
              <KbdGroup>
                {hotkeyKeys.map((part) => (
                  <Kbd key={part}>{part}</Kbd>
                ))}
              </KbdGroup>
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-muted-foreground mr-1 flex items-center gap-1 text-xs">
            <Timer className="size-3.5" />
            {t("home.captureAfter")}
          </span>
          {DELAYS.map((seconds) => (
            <TooltipButton
              key={seconds}
              onClick={() => startCapture(seconds)}
              size="sm"
              tooltip={t("home.captureAfterTooltip", { count: seconds })}
              variant="outline"
            >
              {t("home.seconds", { count: seconds })}
            </TooltipButton>
          ))}
          <TooltipButton
            onClick={() => openSaveDirectory()}
            size="icon-sm"
            tooltip={t("home.openFolderTooltip", {
              path: settings?.saveDirectory ?? "",
            })}
            variant="ghost"
          >
            <FolderOpen />
          </TooltipButton>
        </div>
      </section>

      <SettingsGroup title={t("home.shortcutsTitle")}>
        <dl className="grid grid-cols-1 sm:grid-cols-2 sm:divide-x">
          {[shortcuts.slice(0, 4), shortcuts.slice(4)].map((column) => (
            <div className="divide-y" key={column[0][1]}>
              {column.map(([keys, label]) => (
                <div
                  className="flex h-10 items-center justify-between gap-3 px-4 text-sm"
                  key={label}
                >
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd>
                    <KbdGroup>
                      {keys.map((key) => (
                        <Kbd key={key}>{key}</Kbd>
                      ))}
                    </KbdGroup>
                  </dd>
                </div>
              ))}
            </div>
          ))}
        </dl>
      </SettingsGroup>
    </Page>
  );
}

function Notice({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">
      <ShieldAlert className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
      <div className="flex flex-1 flex-wrap items-center justify-between gap-2">
        {children}
      </div>
    </div>
  );
}

export const Route = createFileRoute("/")({
  component: HomePage,
});
