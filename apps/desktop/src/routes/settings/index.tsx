import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ChartLine, ChevronRight, Users } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/settings/")({
  component: SettingsPage,
});

function SettingsPage() {
  return (
    <main className="relative flex h-full min-h-0 flex-col bg-background text-foreground select-none p-4">
      <div className="max-w-3xl mx-auto py-27 w-full space-y-10">
        <div className="flex items-start justify-between border-b border-black/8 px-8 pb-10">
          <div className="space-y-1">
            <h2 className="font-semibold tracking-tighter text-ink">
              Settings
            </h2>
            <p className="text-ink-muted text-sm">
              Manage your account and usage.
            </p>
          </div>

          <div className="">
            <Link to="/">
              <Button
                type="button"
                variant={"outline"}
                className="inline-flex cursor-pointer rounded-sm bg-white! py-2 px-4 items-center gap-2 font-mono text-xs uppercase tracking-wide text-ink-muted hover:ink"
              >
                <ArrowLeft />
                <span className="font-mono">Back to Home</span>
              </Button>
            </Link>
          </div>
        </div>

        <div className="w-full bg-surface-popover rounded-md">
          <Link
            to="/settings/account"
            className="w-full flex items-center justify-between hover:bg-surface-hover py-4 px-4 rounded-t-md"
          >
            <div className="flex items-start gap-5">
              <Users className="size-5" />
              <div className="space-y-1">
                <h4 className="text-base font-semibold text-ink tracking-tighter leading-[1.01]">
                  Account
                </h4>
                <p className="text-ink-muted text-xs">
                  Your profile and authentication settings
                </p>
              </div>
            </div>

            <ChevronRight className="size-5 stroke-ink-muted" />
          </Link>

          <Link
            to="/settings/usage"
            className="w-full flex items-center justify-between hover:bg-surface-hover rounded-b-md py-4 px-4 border-t border-black/8"
          >
            <div className="flex items-start gap-5">
              <ChartLine className="size-5" />
              <div className="space-y-1">
                <h4 className="text-base font-semibold text-ink tracking-tighter leading-[1.01]">
                  Usage
                </h4>
                <p className="text-ink-muted text-xs">
                  Manage your usage and billing preferences.
                </p>
              </div>
            </div>

            <ChevronRight className="size-5 stroke-ink-muted" />
          </Link>
        </div>
      </div>
    </main>
  );
}
