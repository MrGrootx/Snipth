import { QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import React, { useEffect } from "react";
import { createRoot } from "react-dom/client";
import { useTranslation } from "react-i18next";
import { APP } from "@/shared/app-config";
import { updateAppLanguage } from "./actions/language";
import { syncWithLocalTheme } from "./actions/theme";
import { TooltipProvider } from "./components/ui/tooltip";
import { EditorView } from "./editor/editor-view";
import { PinView } from "./pin/pin-view";
import type { View } from "./shared/capture";
import { VIEWS } from "./shared/capture";
import { ToastView } from "./toast/toast-view";
import { queryClient } from "./utils/query-client";
import { router } from "./utils/routes";
import "./localization/i18n";

function MainApp() {
  const { i18n } = useTranslation();

  useEffect(() => {
    syncWithLocalTheme();
    updateAppLanguage(i18n);
  }, [i18n]);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={400}>
        <RouterProvider router={router} />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

function currentView(): View {
  const view = new URLSearchParams(window.location.search).get("view");
  return Object.values(VIEWS).find((item) => item === view) ?? VIEWS.main;
}

function Root() {
  switch (currentView()) {
    case VIEWS.editor:
      return <EditorView />;
    case VIEWS.pin:
      return <PinView />;
    case VIEWS.toast:
      return <ToastView />;
    default:
      return <MainApp />;
  }
}

const container = document.querySelector("#app");
if (!container) {
  throw new Error('Root element with id "app" not found');
}
document.title = APP.name;
createRoot(container).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>
);
