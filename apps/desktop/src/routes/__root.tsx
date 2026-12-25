import { useEffect } from "react";
import { Outlet, createRootRoute, useNavigate } from "@tanstack/react-router";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider } from "@/components/ui/sidebar";
import AppSidebar from "@/components/app-sidebar";

function RootLayout() {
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
