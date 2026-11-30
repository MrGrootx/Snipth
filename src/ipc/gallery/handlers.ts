import { nativeImage, shell } from "electron";
import { z } from "zod";
import { galleryIndex, resolveScreenshot } from "@/main/gallery/gallery-index";
import { deliverToClipboard } from "@/main/output/deliver";
import { galleryNameSchema, galleryNamesSchema } from "@/shared/gallery";
import { procedure } from "../context";

const nameInput = z.object({ name: galleryNameSchema });

export const list = procedure.handler(() => galleryIndex.list());

export const trash = procedure
  .input(galleryNamesSchema)
  .handler(({ input }) => galleryIndex.trash(input.names));

export const copy = procedure
  .input(nameInput)
  .handler(({ input }) =>
    deliverToClipboard(
      nativeImage.createFromPath(resolveScreenshot(input.name))
    )
  );

export const reveal = procedure
  .input(nameInput)
  .handler(({ input }) =>
    shell.showItemInFolder(resolveScreenshot(input.name))
  );

export const openExternal = procedure
  .input(nameInput)
  .handler(async ({ input }) => {
    const error = await shell.openPath(resolveScreenshot(input.name));
    return { error: error || null };
  });
