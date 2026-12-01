import config from "../../app.config.json";


export const APP = {
  appId: config.appId,
  formerNames: config.formerNames as readonly string[],
  name: config.name,
  slug: config.slug,
};

export function helperExecutable(helper: "capture" | "keyhook") {
  return `${APP.slug}-${helper}.exe`;
}
