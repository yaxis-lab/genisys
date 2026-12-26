import { createFileRoute, Link } from "@tanstack/react-router";
import { cn } from "cn";
import { ArrowLeft, LogOut, Mail, Trash } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/settings/account")({
  component: AccountPage,
});

function AccountPage() {
  const { user, signOut } = useAuth();

  return (
    <main className="relative flex h-full min-h-0 flex-col bg-background text-foreground select-none p-4">
      <div className="max-w-3xl mx-auto py-24 w-full space-y-10">
        <div className="flex items-start justify-between border-b border-black/8 px-8 pb-10">
          <div className="space-y-1">
            <div className="mb-1.5 font-mono-tech text-[11px] uppercase tracking-wider text-ink-muted">
              <Link to="/settings" className="hover:text-ink hover:underline">
                Settings
              </Link>{" "}
              / Account
            </div>
            <h2 className="font-semibold tracking-tighter text-ink">Account</h2>
            <p className="text-ink-muted text-sm">
              Your profile, connected accounts and security.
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

        <Profile user={user} />
        <ConnectedAccounts />
        <Session onSignOut={signOut} />
      </div>
    </main>
  );
}

function Profile({ user }: { user: AuthUser | null }) {
  const name = user?.name ?? "";
  const email = user?.email ?? "";
  const initials = (name || email || "?").slice(0, 1).toUpperCase();
  const organization = "";
  const role = "";

  return (
    <div className="w-full space-y-3">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted">
          Profile
        </span>
      </div>

      <div className="w-full bg-surface-popover rounded-md divide-y divide-black/8">
        <div className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="flex items-center gap-4">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-md bg-genisys-500 font-mono text-sm font-semibold text-white">
              {initials}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold tracking-tight text-ink">
                  {name}
                </span>
              </div>
              <div className="mt-0.5 flex items-center gap-2 text-xs text-ink-muted">
                <span>{email}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="grid divide-y divide-black/8 sm:grid-cols-2 sm:divide-x sm:divide-y-0">
          <div className="px-5 py-3.5">
            <div className="font-mono text-[10px] uppercase tracking-widest text-ink-muted">
              Organization
            </div>
            <div className="mt-0.5 text-[13.5px] font-medium text-ink">
              {organization}
            </div>
          </div>
          <div className="px-5 py-3.5">
            <div className="font-mono text-[10px] uppercase tracking-widest text-ink-muted">
              Role
            </div>
            <div className="mt-0.5 text-[13.5px] font-medium text-ink">
              {role}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ConnectedAccounts() {
  return (
    <div className="w-full space-y-3">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted">
          Connected Accounts
        </span>
      </div>

      <div className="w-full bg-surface-popover rounded-md">
        <div className="w-full flex items-center justify-between p-4 rounded-t-md">
          <div className="flex items-start gap-5">
            <span
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-md border",
                true
                  ? "border-genisys-500/8 bg-genisys-500/30 text-genisys-500"
                  : "border-black/8 bg-surface-card stroke-ink-muted",
              )}
            >
              <Mail className="size-5" />
            </span>
            <div className="space-y-1">
              <h4 className="text-base font-semibold text-ink tracking-tighter leading-[1.01]">
                Google / Gmail
              </h4>
              <p className="text-ink-muted text-xs">
                {""}
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant={"outline"}
            className={cn(
              "cursor-pointer rounded-md border px-3 py-1.5 text-xs font-medium bg-surface-card! transition-colors border-black/16",
              true
                ? "text-ink-muted hover:border-red-400/60 hover:text-red-600"
                : "text-ink hover:border-genisys-500 hover:text-genisys-500",
            )}
          >
            <span>Disconnect</span>
          </Button>
        </div>
      </div>
    </div>
  );
}

function Session({ onSignOut }: { onSignOut: () => Promise<void> }) {
  return (
    <div className="w-full space-y-3">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted">
          Session
        </span>
      </div>

      <div className="w-full bg-surface-popover rounded-md">
        <div className="w-full flex items-center justify-between p-4 rounded-t-md">
          <div className="flex items-start gap-5">
            <span
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center",
              )}
            >
              <LogOut className="size-5" />
            </span>
            <div className="space-y-1">
              <h4 className="text-base font-semibold text-ink tracking-tighter leading-[1.01]">
                Log out
              </h4>
              <p className="text-ink-muted text-xs">
                {"Sign out of your Keppler account on this device"}
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant={"outline"}
            onClick={() => void onSignOut()}
            className={cn(
              "cursor-pointer rounded-md border px-3 py-1.5 text-xs font-medium bg-surface-card! transition-colors border-black/16",
              "text-ink-muted hover:border-red-400/60 hover:text-red-600",
            )}
          >
            <span>Log out</span>
          </Button>
        </div>

        <div className="w-full flex items-center justify-between p-4 rounded-t-md">
          <div className="flex items-start gap-5">
            <span
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center",
              )}
            >
              <Trash className="size-5 text-red-600" />
            </span>
            <div className="space-y-1">
              <h4 className="text-base font-semibold text-red-600 tracking-tighter leading-[1.01]">
                Delete account
              </h4>
              <p className="text-ink-muted text-xs">
                {
                  "Permanently delete your account, connected links, and saved sessions"
                }
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant={"outline"}
            className={cn(
              "cursor-pointer rounded-md border px-3 py-1.5 text-xs font-medium bg-red-500/8! transition-colors border-red-500/30 text-red-500 hover:bg-red-600! hover:text-white",
            )}
          >
            <span>Delete</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
