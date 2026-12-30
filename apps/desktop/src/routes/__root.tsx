import { useEffect } from "react";
import {
  Navigate,
  Outlet,
  createRootRoute,
  useNavigate,
  useRouterState,
} from "@tanstack/react-router";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider } from "@/components/ui/sidebar";
import AppSidebar from "@/components/app-sidebar";
import Logo from "@/components/svg/Logo";
import { useAuth } from "@/hooks/use-auth";

function Splash() {
  return (
    <main className="flex h-svh w-full items-center justify-center bg-surface-canvas">
      <div className="flex size-12 items-center justify-center rounded-xl bg-genisys-500 text-white shadow-lg">
        <Logo className="size-6" />
      </div>
    </main>
  );
}

function RootLayout() {
  const { user, ready } = useAuth();
  const routeId = useRouterState({
    select: (state) => state.matches.at(-1)?.routeId ?? "",
  });

  if (!ready) {
    return <Splash />;
  }

  if (routeId === "/auth") {
    if (user) {
      return <Navigate to="/" replace />;
    }

    return <Outlet />;
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  return (
    <TooltipProvider>
      <main className="w-full h-full bg-surface-canvas font-sans">
        <SidebarProvider className="h-svh min-h-0">
          <AppSidebar />
          <div className="flex min-h-0 w-full flex-1 flex-col">
            <Outlet />
          </div>
        </SidebarProvider>
      </main>
    </TooltipProvider>
  );
}

function NotFound() {
  const navigate = useNavigate();

  useEffect(() => {
    void navigate({ to: "/", replace: true });
  }, [navigate]);

  return null;
}

export const Route = createRootRoute({
  component: RootLayout,
  notFoundComponent: NotFound,
});
