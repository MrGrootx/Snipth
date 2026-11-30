<p align="center">
  <img src="assets/icon.png" width="96" alt="Sniply icon">
</p>

<h1 align="center">Sniply</h1>

<p align="center">Fast screenshot and annotation tool for Windows.</p>

## Features

- **Capture any area.** Press your shortcut, drag over the part of the screen you want, then copy, save or pin it.
- **Annotate before you share.** Pen, highlighter, lines, straight or curved arrows, rectangles, ellipses, text, numbered markers, emoji and pixelate. Everything you add can be moved or deleted afterwards.
- **Your shortcut.** Pick any key combination, or let Sniply take over Win+Shift+S instead of the Snipping Tool.
- **Gallery.** Browse, search, sort and delete your screenshots. It stays smooth even with tens of thousands of files.
- **Pin to screen.** Keep a capture floating on top of other windows while you work.

## Install

Download `Sniply-x.y.z-Setup.exe` from the [Releases](https://github.com/MrGrootx/Sniply-electron/releases) page and run it. Sniply installs for your user account (no admin needed) and adds Start menu and desktop shortcuts.

The installer isn't code-signed yet, so Windows SmartScreen may show "Windows protected your PC". Click **More info → Run anyway**.

## Editor shortcuts

| Key                    | Action                                                            |
| ---------------------- | ----------------------------------------------------------------- |
| `V`                    | Select: drag an annotation to move it, or the capture area        |
| `P` / `M`              | Pen / highlighter                                                 |
| `L` / `A`              | Line / arrow                                                      |
| `R` / `E`              | Rectangle / ellipse                                               |
| `T`                    | Text                                                              |
| `N`                    | Numbered marker                                                   |
| `J`                    | Emoji                                                             |
| `B`                    | Pixelate                                                          |
| `[` / `]`              | Smaller / bigger brush                                            |
| Arrow keys             | Nudge the selected annotation, or the capture area (Shift: 10 px) |
| `Delete` / `Backspace` | Delete the selected annotation                                    |
| `Ctrl+A`               | Select the whole screen                                           |
| `Ctrl+Z` / `Ctrl+Y`    | Undo / redo                                                       |
| `Ctrl+C` or `Enter`    | Copy and close                                                    |
| `Ctrl+S`               | Save                                                              |
| `Ctrl+P`               | Pin to screen                                                     |
| `Esc`                  | Deselect the annotation, then cancel                              |

With the emoji, number or text tool, drag one you've already placed to move it.

## Development

Requires Node 24 and pnpm 10.

```bash
pnpm install
pnpm start
```

| Script                    | What it does                        |
| ------------------------- | ----------------------------------- |
| `pnpm start`              | Run the app in development          |
| `pnpm package`            | Package the app                     |
| `pnpm make`               | Build the installer                 |
| `pnpm build:native`       | Rebuild the Windows shortcut helper |
| `pnpm test`               | Unit tests                          |
| `pnpm test:e2e`           | End-to-end tests (Playwright)       |
| `pnpm check` / `pnpm fix` | Lint and format                     |
| `pnpm typecheck`          | TypeScript check                    |

Built with Electron, Electron Forge and Vite, React 19, TypeScript, Tailwind CSS 4, shadcn/ui, TanStack Router, Query and Virtual, and oRPC.

## License

MIT
