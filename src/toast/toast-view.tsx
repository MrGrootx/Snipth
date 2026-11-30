import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { nextToast, revealToastFile, toastsDone } from "@/actions/toast";
import { Toaster } from "@/components/ui/sonner";
import { LOCAL_STORAGE_KEYS } from "@/constants";
import type { ToastMessage } from "@/shared/toast";

const DURATION_MS = 2500;
const RETRY_MS = 1000;

function readTheme(): "dark" | "light" {
  try {
    return localStorage.getItem(LOCAL_STORAGE_KEYS.THEME) === "light"
      ? "light"
      : "dark";
  } catch {
    return "dark";
  }
}


export function ToastView() {
  const { t } = useTranslation();

  useEffect(() => {
    document.documentElement.style.background = "transparent";
    document.body.style.background = "transparent";
    document.documentElement.classList.toggle("dark", readTheme() === "dark");

    let active = true;
    let lastShown = 0;
    const visible = new Set<number>();
    const gone = (id: number) => {
      visible.delete(id);
      if (visible.size === 0) {
        toastsDone(lastShown);
      }
    };

    const show = (message: ToastMessage) => {
      lastShown = message.id;
      visible.add(message.id);
      const options = {
        action: message.revealable
          ? {
              label: t("toast.reveal"),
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
      try {
        const message = await nextToast();
        if (active) {
          show(message);
        }
      } catch (error) {
        console.error("Could not receive a toast:", error);
        await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
      }
      if (active) {
        return listen();
      }
    };
    listen();
    return () => {
      active = false;
    };
  }, [t]);

  return (
    <Toaster
      offset={16}
      position="bottom-center"
      theme={readTheme()}
      visibleToasts={3}
    />
  );
}
