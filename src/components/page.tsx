import type { ReactNode } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";

/** A scrolling page with a centered, readable column of content. */
export function Page({ children }: { children: ReactNode }) {
  return (
    <ScrollArea className="h-full">
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-6 py-5">
        {children}
      </main>
    </ScrollArea>
  );
}
