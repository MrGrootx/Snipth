import { FuseV1Options, FuseVersion } from "@electron/fuses";
import { MakerSquirrel } from "@electron-forge/maker-squirrel";
import { MakerZIP } from "@electron-forge/maker-zip";
import { FusesPlugin } from "@electron-forge/plugin-fuses";
import { VitePlugin } from "@electron-forge/plugin-vite";
import type { ForgeConfig } from "@electron-forge/shared-types";
import { buildKeyhook } from "./scripts/build-keyhook.mjs";

const isWindows = process.platform === "win32";

const config: ForgeConfig = {
  makers: [
    new MakerSquirrel({ name: "Sniply", setupIcon: "assets/icon.ico" }),
    new MakerZIP({}, ["darwin"]),
  ],
  packagerConfig: {
    appBundleId: "com.sniply.app",
    asar: true,
    executableName: "Sniply",
    icon: "assets/icon",
    // The Win + Shift + S helper ships next to the app's resources.
    extraResource: isWindows ? ["native/bin/sniply-keyhook.exe"] : [],
    extendInfo: {
      NSScreenCaptureUsageDescription:
        "Sniply needs screen access to take screenshots.",
    },
    name: "Sniply",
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
    // Compile the Win + Shift + S helper before `start` and `package`.
    generateAssets: () => {
      buildKeyhook();
      return Promise.resolve();
    },
  },
  rebuildConfig: {},
};

export default config;
