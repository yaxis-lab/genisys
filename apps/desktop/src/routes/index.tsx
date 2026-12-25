import { createFileRoute } from "@tanstack/react-router";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Welcome } from "@/components/welcome";

export const Route = createFileRoute("/")({
  component: HomePage,
});

function HomePage() {
  return (
    <main className="relative flex flex-col h-full min-h-0 bg-background text-foreground select-none">
      <header className="flex items-center h-12 shrink-0 gap-2 border-b border-black/8 px-3">
        <SidebarTrigger className="text-muted-foreground cursor-pointer" />
        <span className="h-4 w-px shrink-0 bg-white/8" />
      </header>

      <div className="relarive flex min-h-0 flex-1 flex-col">
        <Welcome />
      </div>
    </main>
  );
}
