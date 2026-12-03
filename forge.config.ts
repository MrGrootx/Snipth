import { copyFile, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { FuseV1Options, FuseVersion } from "@electron/fuses";
import { MakerSquirrel } from "@electron-forge/maker-squirrel";
import { MakerZIP } from "@electron-forge/maker-zip";
import { FusesPlugin } from "@electron-forge/plugin-fuses";
import { VitePlugin } from "@electron-forge/plugin-vite";
import type {
  ForgeConfig,
  ForgeMakeResult,
} from "@electron-forge/shared-types";
import packageJson from "./package.json";
import { buildKeyhook } from "./scripts/build-keyhook.mjs";
import { APP, helperExecutable } from "./src/shared/app-config";

const isWindows = process.platform === "win32";

if (packageJson.productName !== APP.name || packageJson.name !== APP.slug) {
  throw new Error(
    `package.json must have "name": "${APP.slug}" and "productName": "${APP.name}" to match app.config.json.`
  );
}

const RELEASE_DIR = path.join("out", "release");

/** Release file name for a maker's output, or null if it is not uploaded. */
function releaseName(artifact: string, platform: string, arch: string) {
  const file = path.basename(artifact);
  if (file.endsWith("Setup.exe")) {
    return `${APP.name}-Setup.exe`;
  }
  if (file.endsWith(".zip")) {
    const os = platform === "win32" ? "windows" : platform;
    return `${APP.name}-${os}-${arch}-portable.zip`;
  }
  return null;
}

async function collectRelease(results: ForgeMakeResult[]) {
  await rm(RELEASE_DIR, { force: true, recursive: true });
  await mkdir(RELEASE_DIR, { recursive: true });
  const files = results.flatMap(({ arch, artifacts, platform }) =>
    artifacts.flatMap((artifact) => {
      const name = releaseName(artifact, platform, arch);
      return name ? [{ artifact, name }] : [];
    })
  );
  await Promise.all(
    files.map(({ artifact, name }) =>
      copyFile(artifact, path.join(RELEASE_DIR, name))
    )
  );
  const copied = files.map(({ name }) => name);
  console.log(
    `\nRelease files in ${path.resolve(RELEASE_DIR)}:\n${copied.map((name) => `  ${name}`).join("\n")}\n`
  );
}

const config: ForgeConfig = {
  makers: [
    new MakerSquirrel({
      loadingGif: "assets/installing.gif",
      name: APP.name,
      setupIcon: "assets/icon.ico",
    }),
    new MakerZIP({}, ["darwin", "win32"]),
  ],
  packagerConfig: {
    appBundleId: APP.appId,
    asar: true,
    executableName: APP.name,
    icon: "assets/icon",
    extraResource: isWindows
      ? [
          `native/bin/${helperExecutable("keyhook")}`,
          `native/bin/${helperExecutable("capture")}`,
        ]
      : [],
    extendInfo: {
      NSScreenCaptureUsageDescription: `${APP.name} needs screen access to take screenshots.`,
    },
    name: APP.name,
  },
  plugins: [
    new VitePlugin({
      build: [
        {
          config: "vite.main.config.mts",
          entry: "src/main.ts",
          target: "main",
        },
        {
          config: "vite.preload.config.mts",
          entry: "src/preload.ts",
          target: "preload",
        },
      ],
      renderer: [
        {
          config: "vite.renderer.config.mts",
          name: "main_window",
        },
      ],
    }),

    new FusesPlugin({
      version: FuseVersion.V1,
      [FuseV1Options.RunAsNode]: false,
      [FuseV1Options.EnableCookieEncryption]: true,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
    }),
  ],
  hooks: {
    generateAssets: () => {
      buildKeyhook();
      return Promise.resolve();
    },
    postMake: async (_config, results) => {
      await collectRelease(results);
      return results;
    },
  },
  rebuildConfig: {},
};

export default config;
