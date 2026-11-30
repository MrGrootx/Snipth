import { captureService } from "@/main/capture/capture-service";
import {
  getScreenAccess,
  openScreenAccessSettings,
} from "@/main/capture/screen-access";
import { finishCaptureSchema, startCaptureSchema } from "@/shared/capture";
import { procedure } from "../context";

export const start = procedure
  .input(startCaptureSchema)
  .handler(({ input }) => captureService.start(input.delaySeconds));

export const getFrame = procedure.handler(({ context }) =>
  captureService.frameFor(context.sender)
);

export const ready = procedure.handler(({ context }) =>
  captureService.reveal(context.sender)
);

export const finish = procedure
  .input(finishCaptureSchema)
  .handler(({ context, input }) =>
    captureService.finish(context.sender, input)
  );

export const cancel = procedure.handler(() => captureService.cancel());

export const screenAccess = procedure.handler(() => getScreenAccess());

export const openScreenAccess = procedure.handler(() =>
  openScreenAccessSettings()
);
