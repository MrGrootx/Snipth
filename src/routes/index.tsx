import { createFileRoute, Link } from "@tanstack/react-router";
import { Camera, FolderOpen, Keyboard, ShieldAlert } from "lucide-react";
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
import { RecentScreenshots } from "@/components/recent-screenshots";
import { SettingsGroup } from "@/components/settings-group";
import { TooltipButton } from "@/components/tooltip-button";
import { Button, buttonVariants } from "@/components/ui/button";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { Skeleton } from "@/components/ui/skeleton";
import { TOOL_KEYS, TOOL_ORDER } from "@/editor/tools";
import { usePlatform } from "@/hooks/use-platform";
import { useSettings } from "@/hooks/use-settings";
import { formatAccelerator } from "@/shared/accelerator";
import type { ScreenAccess } from "@/shared/capture";

const PATH_SEPARATOR = /[\\/]/u;

function HomePage() {
  const { t } = useTranslation();
  const { hotkey, settings, snip } = useSettings();
  const isMac = usePlatform() === "darwin";
  const [screenAccess, setScreenAccess] = useState<ScreenAccess>("granted");

  useEffect(() => {
    getScreenAccess().then(setScreenAccess);
  }, []);

  const hotkeyKeys =
    hotkey?.accelerator && hotkey.active
      ? formatAccelerator(hotkey.accelerator, isMac)
      : undefined;
  const folder = settings?.saveDirectory ?? "";
  const folderName =
    folder.split(PATH_SEPARATOR).filter(Boolean).at(-1) ?? folder;
  const mod = isMac ? "⌘" : "Ctrl";
  const shortcuts: [string[], string][] = [
    [["Enter"], t("shortcuts.copy")],
    [[mod, "S"], t("shortcuts.save")],
    [[mod, "P"], t("shortcuts.pin")],
    [[mod, "Z"], t("shortcuts.undo")],
    [[mod, "A"], t("shortcuts.selectAll")],
    [["←↑↓→"], t("shortcuts.move")],
    [
      [TOOL_ORDER.map((tool) => TOOL_KEYS[tool]).join(" ")],
      t("shortcuts.tools"),
    ],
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

      <section className="bg-card flex items-center gap-4 rounded-xl border p-5">
        <div className="bg-secondary grid size-12 shrink-0 place-items-center rounded-xl">
          <Camera className="size-5" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h1 className="text-base font-semibold">{t("home.heroTitle")}</h1>
          <p className="text-muted-foreground text-xs">
            {t("home.heroSubtitle")}
          </p>
        </div>
        <TooltipButton
          className="h-10 px-4 text-sm"
          onClick={() => startCapture()}
          shortcut={hotkeyKeys}
          size="lg"
          tooltip={t("home.newCaptureTooltip")}
        >
          <Camera />
          {t("home.newCapture")}
        </TooltipButton>
      </section>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <InfoCard
          action={
            <Link
              className={buttonVariants({ size: "sm", variant: "ghost" })}
              to="/settings"
            >
              <Keyboard />
              {t("home.changeShortcut")}
            </Link>
          }
          title={t("home.shortcutsCard")}
        >
          {hotkey ? (
            <ShortcutLine
              keys={hotkeyKeys}
              label={t("home.customShortcut")}
              missing={t("home.noShortcut")}
            />
          ) : (
            <LineSkeleton />
          )}
          {snip?.state === "active" ? (
            <ShortcutLine
              keys={["Win", "Shift", "S"]}
              label={t("home.windowsShortcut")}
              missing={t("home.noShortcut")}
            />
          ) : null}
        </InfoCard>

        <InfoCard
          action={
            <TooltipButton
              onClick={() => openSaveDirectory()}
              size="sm"
              tooltip={t("home.openFolderTooltip", { path: folder })}
              variant="ghost"
            >
              <FolderOpen />
              {t("home.open")}
            </TooltipButton>
          }
          title={t("home.savedTo")}
        >
          {settings ? null : (
            <div className="flex flex-col gap-1.5">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-3 w-4/5" />
            </div>
          )}
          <div
            className={settings ? "flex min-w-0 flex-col gap-0.5" : "hidden"}
          >
            <span className="truncate text-sm font-medium">{folderName}</span>
            <span
              className="text-muted-foreground truncate text-xs"
              title={folder}
            >
              {folder}
            </span>
          </div>
        </InfoCard>
      </div>

      <RecentScreenshots />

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

interface InfoCardProps {
  action: ReactNode;
  children: ReactNode;
  title: string;
}

function InfoCard({ action, children, title }: InfoCardProps) {
  return (
    <section className="bg-card flex flex-col gap-3 rounded-xl border p-4">
      <header className="flex items-center justify-between gap-2">
        <h2 className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
          {title}
        </h2>
        {action}
      </header>
      <div className="flex flex-col gap-2">{children}</div>
    </section>
  );
}

interface ShortcutLineProps {
  keys: readonly string[] | undefined;
  label: string;
  missing: string;
}

function ShortcutLine({ keys, label, missing }: ShortcutLineProps) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="text-muted-foreground">{label}</span>
      {keys ? (
        <KbdGroup>
          {keys.map((key) => (
            <Kbd key={key}>{key}</Kbd>
          ))}
        </KbdGroup>
      ) : (
        <span className="text-muted-foreground text-xs">{missing}</span>
      )}
    </div>
  );
}

function LineSkeleton() {
  return (
    <div className="flex items-center justify-between gap-3">
      <Skeleton className="h-3.5 w-24" />
      <Skeleton className="h-5 w-20" />
    </div>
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
