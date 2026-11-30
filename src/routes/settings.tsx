import { createFileRoute } from "@tanstack/react-router";
import { FolderOpen, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { setTheme } from "@/actions/theme";
import { SettingsSkeleton } from "@/components/loading-skeletons";
import { Page } from "@/components/page";
import { ScreenshotShortcutRow } from "@/components/screenshot-shortcut-row";
import { SettingRow, SettingsGroup } from "@/components/settings-group";
import { SnipStatusBadge, SnipTestButton } from "@/components/shortcut-status";
import { TooltipButton } from "@/components/tooltip-button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { usePlatform } from "@/hooks/use-platform";
import { useSettings } from "@/hooks/use-settings";
import { FILE_NAME_TOKENS, formatFileName } from "@/shared/file-name";
import type { ImageFormat } from "@/shared/settings";
import {
  IMAGE_FORMATS,
  MAX_STROKE_SIZE,
  MIN_STROKE_SIZE,
} from "@/shared/settings";

function SettingsPage() {
  const { t } = useTranslation();
  const platform = usePlatform();
  const { chooseFolder, hotkey, reset, settings, snip, update } = useSettings();
  const [isDark, setIsDark] = useState(() =>
    document.documentElement.classList.contains("dark")
  );
  const [pattern, setPattern] = useState("");

  useEffect(() => {
    if (settings) {
      setPattern(settings.fileNamePattern);
    }
  }, [settings]);

  if (!settings) {
    return <SettingsSkeleton />;
  }

  const savePattern = () => {
    const trimmed = pattern.trim();
    if (trimmed && trimmed !== settings.fileNamePattern) {
      update({ fileNamePattern: trimmed });
    } else {
      setPattern(settings.fileNamePattern);
    }
  };

  return (
    <Page>
      <header className="flex items-center justify-between">
        <h1 className="text-lg font-semibold tracking-tight">
          {t("settings.title")}
        </h1>
        <TooltipButton
          onClick={reset}
          side="left"
          size="sm"
          tooltip={t("settings.resetTooltip")}
          variant="secondary"
        >
          <RotateCcw className="size-3.5" />
          {t("settings.reset")}
        </TooltipButton>
      </header>

      <SettingsGroup title={t("shortcuts.title")}>
        <ScreenshotShortcutRow
          onChange={(value) => update({ hotkey: value })}
          platform={platform}
          status={hotkey}
          value={settings.hotkey}
        />
        {snip ? (
          <SettingRow
            hint={
              snip.state === "failed" ? (
                <span className="text-destructive">
                  {t("shortcuts.hint.failed", { detail: snip.detail ?? "" })}{" "}
                  {t("shortcuts.fallback")}
                </span>
              ) : (
                t(`shortcuts.hint.${snip.state}`)
              )
            }
            label={
              <span className="flex items-center gap-2">
                {t("shortcuts.replaceSnip")}
                <SnipStatusBadge status={snip} />
              </span>
            }
          >
            <Switch
              aria-label={t("shortcuts.replaceSnip")}
              checked={
                settings.replaceSnipShortcut && snip.state !== "unsupported"
              }
              disabled={snip.state === "unsupported"}
              onCheckedChange={(replaceSnipShortcut) =>
                update({ replaceSnipShortcut })
              }
            />
          </SettingRow>
        ) : null}
        {snip && snip.state !== "unsupported" ? (
          <SettingRow
            hint={`${t("shortcuts.testHint")} ${t("shortcuts.admin")}`}
            label={t("shortcuts.testLabel")}
          >
            <SnipTestButton disabled={snip.state !== "active"} />
          </SettingRow>
        ) : null}
      </SettingsGroup>

      <SettingsGroup title={t("settings.capture")}>
        <SwitchRow
          checked={settings.showMagnifier}
          label={t("settings.magnifier")}
          onChange={(showMagnifier) => update({ showMagnifier })}
        />
      </SettingsGroup>

      <SettingsGroup title={t("settings.output")}>
        <SettingRow label={t("settings.saveFolder")}>
          <div className="flex w-96 items-center gap-2">
            <Input
              readOnly
              title={settings.saveDirectory}
              value={settings.saveDirectory}
            />
            <TooltipButton
              onClick={chooseFolder}
              size="sm"
              tooltip={t("settings.changeTooltip")}
              variant="outline"
            >
              <FolderOpen />
              {t("settings.change")}
            </TooltipButton>
          </div>
        </SettingRow>
        <SettingRow
          hint={t("settings.fileNameHint", {
            name: `${formatFileName(pattern)}.${settings.imageFormat}`,
            tokens: FILE_NAME_TOKENS.join(" "),
          })}
          label={t("settings.fileName")}
        >
          <Input
            aria-label={t("settings.fileName")}
            className="w-72"
            onBlur={savePattern}
            onChange={(event) => setPattern(event.target.value)}
            onKeyDown={(event) =>
              event.key === "Enter" && event.currentTarget.blur()
            }
            value={pattern}
          />
        </SettingRow>
        <SettingRow label={t("settings.format")}>
          <Select
            onValueChange={(value) =>
              update({ imageFormat: value as ImageFormat })
            }
            value={settings.imageFormat}
          >
            <SelectTrigger aria-label={t("settings.format")} className="w-28">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {IMAGE_FORMATS.map((format) => (
                <SelectItem key={format} value={format}>
                  {format.toUpperCase()}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </SettingRow>
        <SwitchRow
          checked={settings.askWhereToSave}
          hint={t("settings.askWhereToSaveHint")}
          label={t("settings.askWhereToSave")}
          onChange={(askWhereToSave) => update({ askWhereToSave })}
        />
        <SwitchRow
          checked={settings.copyOnSave}
          label={t("settings.copyOnSave")}
          onChange={(copyOnSave) => update({ copyOnSave })}
        />
      </SettingsGroup>

      <SettingsGroup title={t("settings.annotation")}>
        <SettingRow label={t("settings.defaultColor")}>
          <ColorButton
            onChange={(drawColor) => update({ drawColor })}
            tooltip={t("settings.defaultColorTooltip")}
            value={settings.drawColor}
          />
        </SettingRow>
        <SettingRow label={t("settings.defaultSize")}>
          <div className="flex items-center gap-3">
            <Slider
              aria-label={t("settings.defaultSize")}
              className="w-40"
              defaultValue={[settings.drawSize]}
              key={settings.drawSize}
              max={MAX_STROKE_SIZE}
              min={MIN_STROKE_SIZE}
              onValueCommit={([drawSize]) => update({ drawSize })}
              step={1}
            />
            <span className="w-5 text-right font-mono text-xs tabular-nums">
              {settings.drawSize}
            </span>
          </div>
        </SettingRow>
      </SettingsGroup>

      <SettingsGroup title={t("settings.general")}>
        <SwitchRow
          checked={settings.launchAtLogin}
          label={t("settings.launchAtLogin")}
          onChange={(launchAtLogin) => update({ launchAtLogin })}
        />
        <SwitchRow
          checked={settings.showNotifications}
          label={t("settings.notifications")}
          onChange={(showNotifications) => update({ showNotifications })}
        />
        <SwitchRow
          checked={isDark}
          label={t("settings.theme")}
          onChange={(dark) => {
            setIsDark(dark);
            setTheme(dark ? "dark" : "light");
          }}
        />
      </SettingsGroup>
    </Page>
  );
}

interface SwitchRowProps {
  checked: boolean;
  hint?: string;
  label: string;
  onChange: (checked: boolean) => void;
}

function SwitchRow({ checked, hint, label, onChange }: SwitchRowProps) {
  return (
    <SettingRow hint={hint} label={label}>
      <Switch aria-label={label} checked={checked} onCheckedChange={onChange} />
    </SettingRow>
  );
}

interface ColorButtonProps {
  onChange: (color: string) => void;
  tooltip: string;
  value: string;
}

function ColorButton({ onChange, tooltip, value }: ColorButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState(value);
  const [saved, setSaved] = useState(value);
  if (value !== saved) {
    setSaved(value);
    setDraft(value);
  }

  useEffect(() => {
    const input = inputRef.current;
    if (!input) {
      return;
    }
    const commit = () => onChange(input.value);
    input.addEventListener("change", commit);
    return () => input.removeEventListener("change", commit);
  }, [onChange]);

  return (
    <>
      <TooltipButton
        className="font-mono uppercase"
        onClick={() => inputRef.current?.click()}
        size="sm"
        tooltip={tooltip}
        variant="outline"
      >
        <span
          className="size-3.5 rounded-sm border"
          style={{ background: draft }}
        />
        {draft}
      </TooltipButton>
      <input
        aria-hidden="true"
        className="sr-only"
        onChange={(event) => setDraft(event.target.value)}
        ref={inputRef}
        tabIndex={-1}
        type="color"
        value={draft}
      />
    </>
  );
}

export const Route = createFileRoute("/settings")({
  component: SettingsPage,
});
