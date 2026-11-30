import { toastService } from "@/main/output/toast-service";
import { toastIdSchema } from "@/shared/toast";
import { procedure } from "../context";

export const next = procedure.handler(({ context }) =>
  toastService.next(context.sender)
);

export const done = procedure.handler(() => toastService.hide());

export const reveal = procedure
  .input(toastIdSchema)
  .handler(({ input }) => toastService.reveal(input.id));
