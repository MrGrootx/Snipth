import { RouterProvider } from "@tanstack/react-router";
import React, { useEffect } from "react";
import { createRoot } from "react-dom/client";
import { useTranslation } from "react-i18next";
import { updateAppLanguage } from "./actions/language";
import { syncWithLocalTheme } from "./actions/theme";
import { TooltipProvider } from "./components/ui/tooltip";
import { EditorView } from "./editor/editor-view";
import { PinView } from "./pin/pin-view";
import type { View } from "./shared/capture";
import { VIEWS } from "./shared/capture";
import { router } from "./utils/routes";
import "./localization/i18n";

function MainApp() {
  const { i18n } = useTranslation();

  useEffect(() => {
    syncWithLocalTheme();
    updateAppLanguage(i18n);
  }, [i18n]);

  return (
    <TooltipProvider delayDuration={400}>
      <RouterProvider router={router} />
    </TooltipProvider>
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
    default:
      return <MainApp />;
  }
}

const container = document.querySelector("#app");
if (!container) {
  throw new Error('Root element with id "app" not found');
}
createRoot(container).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>
);
