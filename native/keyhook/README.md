# Win + Shift + S helper (`<slug>-keyhook.exe`)

Lets the app open its capture overlay for **Win + Shift + S** instead of the
Windows Snipping Tool. Windows only.

## How it works

Windows reserves Win + Shift + S, so `RegisterHotKey` (and Electron's
`globalShortcut`) cannot claim it. The helper installs a low-level keyboard
hook (`WH_KEYBOARD_LL`), which runs before Windows acts on a key press:

- When **S** goes down while **Win** and **Shift** are held (and Ctrl/Alt are
  not), the helper swallows that press, its auto-repeats and its key-up, so the
  Snipping Tool never sees the shortcut. Every other key passes through
  unchanged (`CallNextHookEx`).
- It taps an unassigned virtual key (`0xFF`) so releasing Win does not open
  the Start menu.
- It reports the press on stdout (`shortcut`); the app opens the overlay.
- The app then sends `focus <hwnd>`: Windows only lets the app that received the
  last key press take the foreground, and that was the helper, so the helper
  hands focus to the overlay (`AttachThreadInput` + `SetForegroundWindow`).
  Without this, keys like Esc would go to the previous app.

Protocol, one line per message:

| Direction    | Message                                                                                |
| ------------ | -------------------------------------------------------------------------------------- |
| helper → app | `ready <pid>`, `shortcut`, `focus ok\|failed\|missing`, `error <reason> <code>`, `bye` |
| app → helper | `focus <hwnd>`, `quit` (closing stdin also quits)                                      |

## Lifecycle

- The app (`src/main/shortcuts/snip-shortcut.ts`) starts the helper when the
  "Use Win + Shift + S" setting is on and stops it when it is turned off.
- If the helper exits unexpectedly, the app restarts it with back-off, giving up
  after 5 crashes in a minute (the setting then shows **Failed**).
- The helper quits when its stdin closes, which happens when the app exits or
  crashes. Windows removes a process's hooks when it ends, so a stale hook
  cannot remain.
- A named mutex (`Local\<Name>Keyhook`, passed in by the app as the first argument) keeps a second helper from hooking the
  same shortcut.

## Limitations

- **Apps running as administrator:** Windows (UIPI) does not deliver their key
  presses to a non-elevated hook, so while such an app is focused,
  Win + Shift + S still opens the Snipping Tool.
- **Hook timeout:** Windows drops a hook that responds too slowly. The hook
  callback does no I/O; a separate thread reports presses.
- Tested on Windows 11 with input sent through `SendInput`; not yet tested on
  Windows 10 or with a physical keyboard.

## Building

`pnpm build:native` (also runs automatically before `start` and `package`)
compiles `Program.cs` with the C# compiler that ships with Windows
(`%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe`). No Visual Studio or
Windows SDK is needed, and the helper runs on the .NET Framework 4.8 included
with Windows 10 and 11. Packaged builds include it as an extra resource.
