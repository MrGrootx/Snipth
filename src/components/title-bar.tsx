import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { Minus, Square, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { getAppVersion } from "@/actions/app";
import { closeWindow, maximizeWindow, minimizeWindow } from "@/actions/window";
import iconUrl from "@/assets/icon.svg";
import { TooltipButton } from "@/components/tooltip-button";
import { buttonVariants } from "@/components/ui/button";
import { usePlatform } from "@/hooks/use-platform";

const NAV_ITEMS = [
  { label: "nav.home", to: "/" },
  { label: "nav.gallery", to: "/gallery" },
  { label: "nav.settings", to: "/settings" },
] as const;

/**
 * The window's custom title bar: app name, page tabs and (on Windows) the
 * window controls. The empty space drags the window.
 */
export function TitleBar() {
  const { t } = useTranslation();
  const platform = usePlatform();
  const isMac = platform === "darwin";
  const [version, setVersion] = useState("");

  useEffect(() => {
    getAppVersion().then(setVersion);
  }, []);

  return (
    <header
      className={cn(
        "draglayer bg-background flex h-10 shrink-0 items-center gap-4 border-b pr-0 select-none",
        // macOS draws its traffic lights in the top-left corner.
        isMac ? "pl-20" : "pl-3"
      )}
    >
      <div className="flex items-center gap-2">
        <img alt="" className="size-5" height={20} src={iconUrl} width={20} />
        <span className="text-sm font-semibold">{t("appName")}</span>
        {version ? (
          <span className="text-muted-foreground text-xs">v{version}</span>
        ) : null}
      </div>

      <nav className="no-drag flex items-center gap-0.5">
        {NAV_ITEMS.map(({ label, to }) => (
          <Link
            activeOptions={{ exact: true }}
            activeProps={{ className: "bg-muted text-foreground" }}
            className={cn(
              buttonVariants({ size: "sm", variant: "ghost" }),
              "text-muted-foreground"
            )}
            key={to}
            to={to}
          >
            {t(label)}
          </Link>
        ))}
      </nav>

      <div className="flex-1" />
      {platform && !isMac ? <WindowControls /> : null}
    </header>
  );
}

function WindowControls() {
  const { t } = useTranslation();
  const controlClass = "h-10 w-11 rounded-none";

  return (
    <div className="no-drag flex self-stretch">
      <TooltipButton
        className={controlClass}
        onClick={minimizeWindow}
        side="bottom"
        size="icon"
        tooltip={t("window.minimize")}
        variant="ghost"
      >
        <Minus />
      </TooltipButton>
      <TooltipButton
        className={controlClass}
        onClick={maximizeWindow}
        side="bottom"
        size="icon"
        tooltip={t("window.maximize")}
        variant="ghost"
      >
        <Square className="size-3" />
      </TooltipButton>
      <TooltipButton
        className={cn(
          controlClass,
          "hover:bg-destructive hover:text-primary-foreground dark:hover:bg-destructive"
        )}
        onClick={closeWindow}
        side="bottom"
        size="icon"
        tooltip={t("window.close")}
        variant="ghost"
      >
        <X />
      </TooltipButton>
    </div>
  );
}
