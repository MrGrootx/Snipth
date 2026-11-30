import { z } from "zod";

export interface ToastMessage {
  description?: string;
  id: number;
  kind: "success" | "error";
  revealable: boolean;
  title: string;
}

export const toastIdSchema = z.object({ id: z.number().int() });
