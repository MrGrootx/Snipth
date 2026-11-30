/**
 * English UI strings. To add a language, copy this file (e.g. `de.ts`),
 * translate the values, register it in `i18n.ts` and list it in `langs.ts`.
 */
export const en = {
  appName: "Sniply",
  home: {
    captureAfter: "Delay",
    captureAfterTooltip:
      "Take a screenshot in {{count}} seconds — time to open a menu or hover something",
    hotkeyHint: "or press",
    hotkeyUnavailable:
      "The shortcut {{hotkey}} couldn't be registered — another app may be using it. Pick a different one in Settings.",
    hotkeyUnavailableWindows:
      "On Windows 11, also turn off “Use the Print screen key to open screen capture” in Settings → Accessibility → Keyboard.",
    newCapture: "New screenshot",
    newCaptureTooltip: "Select an area of the screen to capture",
    openFolder: "Screenshots folder",
    openFolderTooltip: "Open {{path}}",
    screenAccessDenied:
      "macOS is blocking screen access, so screenshots would only show your wallpaper.",
    screenAccessFix: "Open System Settings",
    seconds: "{{count}}s",
    shortcutsTitle: "While capturing",
  },
  nav: {
    gallery: "Gallery",
    home: "Home",
    settings: "Settings",
  },
  settings: {
    annotation: "Annotation",
    askWhereToSave: "Ask where to save each time",
    askWhereToSaveHint: "Show a Save dialog instead of saving to the folder.",
    capture: "Capture",
    change: "Change…",
    changeTooltip: "Choose the folder screenshots are saved to",
    copyOnSave: "Also copy when saving",
    defaultColor: "Default color",
    defaultColorTooltip: "Pick the color new annotations start with",
    defaultSize: "Default size",
    fileName: "File name",
    fileNameHint: "Tokens: {{tokens}} · Preview: {{name}}",
    format: "Image format",
    general: "General",
    hotkey: "Capture shortcut",
    hotkeyHint: "Click, then press the new key combination.",
    hotkeyRecording: "Press keys…",
    hotkeyUnavailable: "Unavailable — in use by another app?",
    launchAtLogin: "Start Sniply when you log in",
    magnifier: "Show magnifier while selecting",
    notifications: "Show notifications",
    output: "Output",
    reset: "Reset",
    resetTooltip: "Restore every setting to its original value",
    saveFolder: "Save folder",
    theme: "Dark mode",
    title: "Settings",
  },
  shortcuts: {
    copy: "Copy and close",
    move: "Nudge selection (Shift: 10px)",
    pin: "Pin to screen",
    save: "Save to file",
    selectAll: "Select whole screen",
    size: "Brush size",
    tools: "Pick a tool",
    undo: "Undo / redo",
  },
  window: {
    close: "Close to tray",
    maximize: "Maximize",
    minimize: "Minimize",
  },
};

export type Translation = typeof en;
