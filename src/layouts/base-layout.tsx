import type { ReactNode } from "react";
import { TitleBar } from "@/components/title-bar";

/** Title bar on top; each page decides how its own content scrolls. */
export default function BaseLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-screen flex-col">
      <TitleBar />
      <div className="min-h-0 flex-1">{children}</div>
    </div>
  );
}
