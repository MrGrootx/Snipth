/** Builds the Win + Shift + S helper; a no-op outside Windows. */
export function buildKeyhook(options?: { force?: boolean }): {
  built: boolean;
  reason: string;
};
