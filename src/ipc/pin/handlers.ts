import { z } from "zod";
import { pinService } from "@/main/output/pin-service";
import { procedure } from "../context";

export const getImage = procedure.handler(({ context }) =>
  pinService.imageFor(context.sender)
);

export const moveTo = procedure
  .input(z.object({ x: z.number(), y: z.number() }))
  .handler(({ context, input }) => pinService.moveTo(context.sender, input));

export const zoom = procedure
  .input(z.object({ steps: z.number().min(-10).max(10) }))
  .handler(({ context, input }) =>
    pinService.zoom(context.sender, input.steps)
  );

export const resetZoom = procedure.handler(({ context }) =>
  pinService.resetZoom(context.sender)
);

export const showMenu = procedure.handler(({ context }) =>
  pinService.showMenu(context.sender)
);

export const close = procedure.handler(({ context }) =>
  pinService.close(context.sender)
);
