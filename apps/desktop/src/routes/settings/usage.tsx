import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/settings/usage")({
  component: Usage,
});

function Usage() {
  return (
    <main className="relative flex h-full min-h-0 flex-col bg-background text-foreground select-none p-4">
      <div className="max-w-3xl mx-auto py-24 w-full space-y-10">
        <div className="flex items-start justify-between border-b border-black/8 px-8 pb-10">
          <div className="space-y-1">
            <div className="mb-1.5 font-mono-tech text-[11px] uppercase tracking-wider text-ink-muted">
              <Link to="/settings" className="hover:text-ink hover:underline">
                Settings
              </Link>{" "}
              / Usage
            </div>
            <h2 className="font-semibold tracking-tighter text-ink">Usage</h2>
            <p className="text-ink-muted text-sm">
              Your your usage, limits and billing cycles.
            </p>
          </div>

          <div className="">
            <Link to="/settings">
              <Button
                type="button"
                variant={"outline"}
                className="inline-flex cursor-pointer rounded-sm bg-white! py-2 px-4 items-center gap-2 font-mono text-xs uppercase tracking-wide text-ink-muted hover:ink"
              >
                <ArrowLeft />
                <span className="font-mono">Back to Settings</span>
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
