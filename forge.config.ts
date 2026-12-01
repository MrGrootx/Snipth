import { FuseV1Options, FuseVersion } from "@electron/fuses";
import { MakerSquirrel } from "@electron-forge/maker-squirrel";
import { MakerZIP } from "@electron-forge/maker-zip";
import { FusesPlugin } from "@electron-forge/plugin-fuses";
import { VitePlugin } from "@electron-forge/plugin-vite";
import type { ForgeConfig } from "@electron-forge/shared-types";
import packageJson from "./package.json";
import { buildKeyhook } from "./scripts/build-keyhook.mjs";
import { APP, helperExecutable } from "./src/shared/app-config";

const isWindows = process.platform === "win32";

if (packageJson.productName !== APP.name || packageJson.name !== APP.slug) {
  throw new Error(
    `package.json must have "name": "${APP.slug}" and "productName": "${APP.name}" to match app.config.json.`
  );
}

const config: ForgeConfig = {
  makers: [
    new MakerSquirrel({
      loadingGif: "assets/installing.gif",
      name: APP.name,
      setupIcon: "assets/icon.ico",
    }),
    new MakerZIP({}, ["darwin"]),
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
  },
  rebuildConfig: {},
};

export default config;
