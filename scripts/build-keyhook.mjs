// Builds native/keyhook/Program.cs into native/bin/sniply-keyhook.exe.
//
// It uses the C# compiler that ships inside Windows with the .NET Framework
// (%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe), so building needs
// no Visual Studio or SDK, and the helper runs on the .NET Framework 4.8 that
// every Windows 10 and 11 install already has. Skips work when the binary is
// newer than the source, and does nothing outside Windows.
//
// Run with: pnpm build:native   (also runs automatically before start/package)
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = path.join(root, "native/keyhook/Program.cs");
const output = path.join(root, "native/bin/sniply-keyhook.exe");

function isUpToDate() {
  return (
    existsSync(output) && statSync(output).mtimeMs >= statSync(source).mtimeMs
  );
}

function findCompiler() {
  const windows = process.env.WINDIR ?? "C:\\Windows";
  return ["Framework64", "Framework"]
    .map((folder) =>
      path.join(windows, "Microsoft.NET", folder, "v4.0.30319", "csc.exe")
    )
    .find((candidate) => existsSync(candidate));
}

export function buildKeyhook({ force = false } = {}) {
  if (process.platform !== "win32") {
    return { built: false, reason: "not Windows" };
  }
  if (!force && isUpToDate()) {
    return { built: false, reason: "up to date" };
  }

  const compiler = findCompiler();
  if (!compiler) {
    throw new Error(
      "The .NET Framework C# compiler (csc.exe) was not found, so the Win + Shift + S helper cannot be built."
    );
  }

  mkdirSync(path.dirname(output), { recursive: true });
  const result = spawnSync(
    compiler,
    [
      "/nologo",
      "/target:winexe",
      "/optimize+",
      "/platform:anycpu",
      "/warnaserror+",
      `/out:${output}`,
      source,
    ],
    { encoding: "utf8" }
  );
  if (result.status !== 0) {
    throw new Error(
      `Building the keyboard helper failed:\n${result.stdout}${result.stderr}`
    );
  }
  return { built: true, reason: "compiled" };
}

const invokedDirectly =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  const { built, reason } = buildKeyhook({
    force: process.argv.includes("--force"),
  });
  console.log(
    built
      ? `Built ${path.relative(root, output)}`
      : `Keyboard helper: ${reason}`
  );
}
