import { useEffect } from "react";
import { toast } from "sonner";
import { nextToast, revealToastFile, toastsDone } from "@/actions/toast";
import { Toaster } from "@/components/ui/sonner";
import { LOCAL_STORAGE_KEYS } from "@/constants";
import type { ToastMessage } from "@/shared/toast";

const DURATION_MS = 2500;

function readTheme(): "dark" | "light" {
  try {
    return localStorage.getItem(LOCAL_STORAGE_KEYS.THEME) === "light"
      ? "light"
      : "dark";
  } catch {
    return "dark";
  }
}

/**
 * Contents of the toast window: shows each message the main process sends as
 * a shadcn toast, and reports when none is left so the window can hide.
 */
export function ToastView() {
  useEffect(() => {
    // The window is see-through; only the toast itself is painted.
    document.documentElement.style.background = "transparent";
    document.body.style.background = "transparent";
    document.documentElement.classList.toggle("dark", readTheme() === "dark");

    let active = true;
    const visible = new Set<number>();
    const gone = (id: number) => {
      visible.delete(id);
      if (visible.size === 0) {
        toastsDone();
      }
    };

    const show = (message: ToastMessage) => {
      visible.add(message.id);
      const options = {
        action: message.revealable
          ? {
              label: "Show in folder",
              onClick: () => revealToastFile(message.id),
            }
          : undefined,
        description: message.description,
        duration: DURATION_MS,
        id: message.id,
        onAutoClose: () => gone(message.id),
        onDismiss: () => gone(message.id),
      };
      if (message.kind === "error") {
        toast.error(message.title, options);
      } else {
        toast.success(message.title, options);
      }
    };

    const listen = async (): Promise<void> => {
      const message = await nextToast();
      if (active) {
        show(message);
        return listen();
      }
    };
    listen().catch((error) => console.error("Toasts stopped:", error));
    return () => {
      active = false;
    };
  }, []);

  return (
    <Toaster
      offset={16}
      position="bottom-center"
      theme={readTheme()}
      visibleToasts={3}
    />
  );
}
