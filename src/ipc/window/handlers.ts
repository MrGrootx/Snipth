import { procedure, withWindow } from "../context";

export const minimizeWindow = procedure
  .use(withWindow)
  .handler(({ context }) => context.window.minimize());

export const maximizeWindow = procedure
  .use(withWindow)
  .handler(({ context }) => {
    const { window } = context;
    if (window.isMaximized()) {
      window.unmaximize();
    } else {
      window.maximize();
    }
  });

export const closeWindow = procedure
  .use(withWindow)
  .handler(({ context }) => context.window.close());
