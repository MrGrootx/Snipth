import type { ReactNode } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";

export function Page({ children }: { children: ReactNode }) {
  return (
    <ScrollArea className="h-full">
      <main className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-6 py-5">
        {children}
      </main>
    </ScrollArea>
  );
}
