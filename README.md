<h1>
  <img src="assets/icon.png" width="44" height="44" align="absmiddle" alt="">
  Snipth
</h1>

A free screenshot tool for Windows. Select any part of your screen, add arrows, text or highlights, and copy, save or pin the result.

[**Download**](https://github.com/MrGrootx/Sniply-electron/releases/latest) · [Shortcuts](#keyboard-shortcuts) · [Development](#development)

![Snipth capture overlay with annotations](assets/preview.png)

## Features

- **Capture any area** with PrintScreen, your own shortcut, or Win+Shift+S in place of the Snipping Tool.
- **Annotate** with pen, highlighter, lines, arrows, boxes, ellipses, text, numbered markers, emoji and pixelate. Everything stays editable.
- **Copy, save or pin** a capture so it floats above your other windows.
- **Gallery** of every screenshot you save, fast even with thousands of files.
- **Private.** No account, no analytics, works fully offline.

## Install

Download `Snipth-Setup.exe` from the [latest release](https://github.com/MrGrootx/Sniply-electron/releases/latest) and run it. No admin rights needed. Prefer no installer? Use `Snipth-windows-x64-portable.zip`, unzip it and run `Snipth.exe`.

The app isn't code-signed yet, so Windows SmartScreen may warn you. Click **More info**, then **Run anyway**.

## Keyboard shortcuts

| Key                           | Action                                      |
| ----------------------------- | ------------------------------------------- |
| `Enter` / `Ctrl+S` / `Ctrl+P` | Copy / save / pin                           |
| `Esc`                         | Cancel                                      |
| `V` `P` `M` `L` `A`           | Select, pen, highlighter, line, arrow       |
| `R` `E` `T` `N` `J` `B`       | Box, ellipse, text, number, emoji, pixelate |
| `Ctrl+Z` / `Ctrl+Y`           | Undo / redo                                 |
| `Ctrl+A`                      | Select the whole screen                     |
| `[` / `]`                     | Smaller / bigger brush                      |
| Arrow keys                    | Nudge (hold Shift for 10 px)                |
| `Delete`                      | Delete the selected annotation              |

## Development

Requires Node 24 and pnpm 10.

```bash
pnpm install
pnpm start      # run in development
pnpm make       # build; upload the files in out/release
pnpm test       # unit tests
pnpm check      # lint and format
```

## License

[MIT](LICENSE)
