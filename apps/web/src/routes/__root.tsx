import { Link, Outlet, createRootRoute } from "@tanstack/react-router";
import { TanStackRouterDevtools } from "@tanstack/react-router-devtools";
import { TooltipProvider } from "@/components/ui/tooltip";

function RootLayout() {
  return (
    <TooltipProvider>
      <div className="p-2 flex gap-2">
        <Link to="/" className="[&.active]:font-bold">
          Home
        </Link>{" "}
      </div>
      <hr />
      <Outlet />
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
