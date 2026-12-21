import { createFileRoute } from "@tanstack/react-router";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Welcome } from "@/components/welcome";

export const Route = createFileRoute("/")({
  component: HomePage,
});

function HomePage() {
  return (
    <div className="relative flex flex-col h-full min-h-0 bg-background text-foreground">
      <header className="flex items-center h-12 gap-2 border-b border-white/8 bg-surface-canvas px-3 py-2 backdrop-blur-md">
        <SidebarTrigger className="text-muted-foreground cursor-pointer" />
        <span className="h-4 w-px shrink-0 bg-white/8" />
      </header>

      <div className="relarive flex min-h-0 flex-1 flex-col">
        <Welcome />
      </div>
    </div>
  );
}
