import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// The app's name and slug live in app.config.json (see src/shared/app-config.ts).
const app = JSON.parse(
  readFileSync(path.join(root, "app.config.json"), "utf8")
);

const HELPERS = [
  {
    flags: [],
    name: "keyboard helper",
    output: `native/bin/${app.slug}-keyhook.exe`,
    source: "native/keyhook/Program.cs",
  },
  {
    flags: ["/unsafe"],
    name: "capture helper",
    output: `native/bin/${app.slug}-capture.exe`,
    source: "native/capture/Program.cs",
  },
];

function isUpToDate(source, output) {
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

function compile(compiler, helper) {
  const output = path.join(root, helper.output);
  mkdirSync(path.dirname(output), { recursive: true });
  const result = spawnSync(
    compiler,
    [
      "/nologo",
      "/target:winexe",
      "/optimize+",
      "/platform:anycpu",
      "/warnaserror+",
      ...helper.flags,
      `/out:${output}`,
      path.join(root, helper.source),
    ],
    { encoding: "utf8" }
  );
  if (result.status !== 0) {
    throw new Error(
      `Building the ${helper.name} failed:\n${result.stdout}${result.stderr}`
    );
  }
}

export function buildKeyhook({ force = false } = {}) {
  if (process.platform !== "win32") {
    return { built: false, reason: "not Windows" };
  }
  const stale = HELPERS.filter(
    (helper) =>
      force ||
      !isUpToDate(
        path.join(root, helper.source),
        path.join(root, helper.output)
      )
  );
  if (stale.length === 0) {
    return { built: false, reason: "up to date" };
  }

  const compiler = findCompiler();
  if (!compiler) {
    throw new Error(
      `The .NET Framework C# compiler (csc.exe) was not found, so ${app.name}'s native helpers cannot be built.`
    );
  }
  for (const helper of stale) {
    compile(compiler, helper);
  }
  return {
    built: true,
    reason: `compiled ${stale.map((helper) => helper.name).join(", ")}`,
  };
}

const invokedDirectly =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  const { reason } = buildKeyhook({ force: process.argv.includes("--force") });
  console.log(`Native helpers: ${reason}`);
}
