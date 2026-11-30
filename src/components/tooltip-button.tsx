import type { ComponentProps, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface TooltipButtonProps extends ComponentProps<typeof Button> {
  /** Keys shown next to the tooltip text, e.g. `["Ctrl", "S"]`. */
  shortcut?: readonly string[];
  side?: ComponentProps<typeof TooltipContent>["side"];
  tooltip: ReactNode;
}

/** A shadcn button that explains itself (and its shortcut) on hover. */
export function TooltipButton({
  shortcut,
  side = "top",
  tooltip,
  ...buttonProps
}: TooltipButtonProps) {
  // Icon-only buttons have no visible text, so the tooltip names them for
  // screen readers. Buttons with a text label keep that label as their name.
  const iconOnly = String(buttonProps.size ?? "").startsWith("icon");
  const label = iconOnly && typeof tooltip === "string" ? tooltip : undefined;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button aria-label={label} {...buttonProps} />
      </TooltipTrigger>
      <TooltipContent side={side}>
        {tooltip}
        {shortcut ? (
          <KbdGroup>
            {shortcut.map((key) => (
              <Kbd key={key}>{key}</Kbd>
            ))}
          </KbdGroup>
        ) : null}
      </TooltipContent>
    </Tooltip>
  );
}
