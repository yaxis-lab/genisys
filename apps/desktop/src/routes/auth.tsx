import { createFileRoute } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import Logo from "@/components/svg/Logo";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/auth")({
  component: AuthPage,
});

function AuthPage() {
  const { pending, error, signIn, cancel } = useAuth();

  return (
    <main className="flex h-svh w-full flex-col items-center justify-center bg-surface-canvas p-8 select-none">
      <div className="w-full max-w-sm flex flex-col items-center text-center">
        <div className="mb-7 flex size-12 items-center justify-center rounded-xl bg-genisys-500 text-white shadow-lg">
          <Logo className="size-6" />
        </div>

        <h1 className="text-xl font-semibold tracking-tight text-ink">
          Sign in to Keppler
        </h1>

        <p className="mt-2 text-xs leading-relaxed text-ink-muted">
          {pending
            ? "Finish signing in with your browser. This window will update on its own."
            : "Continue in your browser with Google or a one-time email code."}
        </p>

        <div className="mt-8 w-full space-y-2">
          {pending ? (
            <button
              type="button"
              onClick={cancel}
              className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-black/12 text-sm font-medium text-ink-muted transition-colors hover:bg-black/4 hover:text-ink"
            >
              Cancel sign in
            </button>
          ) : (
            <button
              type="button"
              onClick={signIn}
              className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-md text-sm font-medium text-white bg-genisys-500 transition-opacity hover:opacity-90"
            >
              Continue sign in
            </button>
          )}

          {pending && (
            <div className="flex items-center justify-center gap-2 pt-1 text-[11px] text-ink-muted">
              <Loader2 className="size-3 animate-spin" />
              <span>Waiting for the browser</span>
            </div>
          )}
        </div>

        {error && (
          <p className="mt-5 font-mono text-[11px] text-red-500">{error}</p>
        )}
      </div>
    </main>
  );
}
