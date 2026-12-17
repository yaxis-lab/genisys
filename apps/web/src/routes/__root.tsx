import { Link, Outlet, createRootRoute } from "@tanstack/react-router";
import { TanStackRouterDevtools } from "@tanstack/react-router-devtools";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider } from "@/components/ui/sidebar";
import AppSidebar from "@/components/app-sidebar";

function RootLayout() {
  return (
    <TooltipProvider>
      <SidebarProvider className="h-svh min-h-0">
        <AppSidebar />
        <div className="flex min-h-0 w-full flex-1 flex-col p-1">
          <Outlet />
        </div>
      </SidebarProvider>
      <TanStackRouterDevtools />
    </TooltipProvider>
  );
}

function NotFound() {
  return (
    <div className="p-8 flex flex-col gap-2">
      <h2 className="text-lg font-semibold">Page not found</h2>
      <p className="text-muted-foreground">Nothing lives at this address.</p>
      <Link to="/" className="underline">
        Go home
      </Link>
    </div>
  );
}

export const Route = createRootRoute({
  component: RootLayout,
  notFoundComponent: NotFound,
});
