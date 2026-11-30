import { cn } from "cn";
import type { KeyboardEvent } from "react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { acceleratorFromEvent, formatAccelerator } from "@/shared/accelerator";

interface HotkeyInputProps {
  invalid?: boolean;
  isMac: boolean;
  onChange: (accelerator: string) => void;
  value: string;
}

/** A field that records a key combination as an Electron accelerator. */
export function HotkeyInput({
  invalid = false,
  isMac,
  onChange,
  value,
}: HotkeyInputProps) {
  const { t } = useTranslation();
  const [recording, setRecording] = useState(false);

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!recording) {
      return;
    }
    event.preventDefault();
    if (event.key === "Escape") {
      setRecording(false);
      return;
    }

    const accelerator = acceleratorFromEvent(event.nativeEvent, isMac);
    if (accelerator) {
      setRecording(false);
      onChange(accelerator);
    }
  };

  return (
    <Button
      aria-invalid={invalid && !recording}
      className={cn(
        "min-w-40 justify-start",
        recording && "border-ring ring-ring/50 ring-[3px]"
      )}
      onBlur={() => setRecording(false)}
      onClick={() => setRecording(true)}
      onKeyDown={onKeyDown}
      variant="outline"
    >
      {recording ? (
        <span className="text-muted-foreground">
          {t("settings.hotkeyRecording")}
        </span>
      ) : (
        formatAccelerator(value, isMac).map((part) => (
          <Kbd key={part}>{part}</Kbd>
        ))
      )}
    </Button>
  );
}
