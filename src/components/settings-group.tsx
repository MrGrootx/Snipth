import type { ReactNode } from "react";

/** A titled card that stacks rows with dividers between them. */
export function SettingsGroup({
  children,
  title,
}: {
  children: ReactNode;
  title: string;
}) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-muted-foreground px-1 text-xs font-medium tracking-wide uppercase">
        {title}
      </h2>
      <div className="bg-card divide-y rounded-lg border">{children}</div>
    </section>
  );
}

interface SettingRowProps {
  children?: ReactNode;
  hint?: ReactNode;
  label: ReactNode;
}

/** One setting: label (and optional hint) on the left, its control on the right. */
export function SettingRow({ children, hint, label }: SettingRowProps) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-6 px-4 py-2">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm">{label}</span>
        {hint ? (
          <span className="text-muted-foreground text-xs">{hint}</span>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center">{children}</div>
    </div>
  );
}
