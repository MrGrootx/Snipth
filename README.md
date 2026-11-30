# Sniply

Fast screenshot and annotation tool for Windows and macOS.

- Select an area, annotate it (pen, highlighter, arrows and curved arrows, shapes, text, numbered markers, emoji, pixelate), then copy, save or pin it
- Customizable capture shortcut, with optional Win+Shift+S takeover on Windows
- Gallery that stays smooth with tens of thousands of screenshots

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
| `pnpm make`               | Build installers                    |
| `pnpm build:native`       | Rebuild the Windows shortcut helper |
| `pnpm test`               | Unit tests                          |
| `pnpm test:e2e`           | End-to-end tests (Playwright)       |
| `pnpm check` / `pnpm fix` | Lint and format                     |
| `pnpm typecheck`          | TypeScript check                    |

## Stack

Electron, Electron Forge with Vite, React 19, TypeScript, Tailwind CSS 4, shadcn/ui, TanStack Router, Query and Virtual, oRPC.

## License

MIT
