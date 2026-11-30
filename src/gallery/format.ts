const UNITS = ["B", "KB", "MB", "GB"] as const;

export function formatBytes(bytes: number) {
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(unit === 0 || value >= 10 ? 0 : 1)} ${UNITS[unit]}`;
}

const dateFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

export function formatDate(ms: number) {
  return dateFormat.format(ms);
}

const relativeFormat = new Intl.RelativeTimeFormat(undefined, {
  numeric: "auto",
});

const RELATIVE_STEPS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["second", 60],
  ["minute", 60],
  ["hour", 24],
  ["day", 7],
];

export function formatRelative(ms: number, now = Date.now()) {
  let value = Math.round((ms - now) / 1000);
  for (const [unit, size] of RELATIVE_STEPS) {
    if (Math.abs(value) < size) {
      return unit === "second" && Math.abs(value) < 10
        ? relativeFormat.format(0, "second")
        : relativeFormat.format(value, unit);
    }
    value = Math.round(value / size);
  }
  return formatDate(ms);
}
