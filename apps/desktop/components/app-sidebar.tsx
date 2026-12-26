import React from "react";
import { Link, useParams, useRouterState } from "@tanstack/react-router";
import { ChevronRight, Plus, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  SidebarHeader,
  Sidebar,
  SidebarContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarFooter,
} from "@/components/ui/sidebar";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { useInfiniteSessions } from "@/hooks/use-session";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import Logo from "@/components/svg/Logo";

export default function AppSidebar({
  ...props
}: React.ComponentProps<typeof Sidebar>) {
  const { sessionId } = useParams({ strict: false }) as { sessionId?: string };
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const { sessions, hasMore, loadMore, loadLess, isValidating, pagination } =
    useInfiniteSessions({
      limit: 20,
    });

  const canShowLess = pagination !== null && pagination.page > 1;

  return (
    <Sidebar
      collapsible="offcanvas"
      side="left"
      variant="sidebar"
      {...props}
      className="border-none"
    >
      <div className="w-full h-screen flex flex-col flex-1 overflow-y-auto border-r border-black/8 bg-surface-popover pt-10">
        <SidebarHeader className="border-b border-black/8">
          <SidebarMenu>
            <SidebarMenuItem>
              <div className="h-12 text-sm flex w-full items-center gap-2 overflow-hidden p-1.5">
                <div className="aspect-square size-8 inline-flex items-center justify-center rounded-lg bg-genisys-500 text-surface-canvas shadow-md">
                  <Logo className="size-5 stroke-[2.2]" />
                </div>
                <div className="flex flex-col gap-0.5 leading-none">
                  <span className="font-semibold text-lg">Keppler</span>
                </div>
              </div>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>

        <SidebarContent className="gap-0 overflow-y-hidden">
          <SidebarMenu className="py-4 border-b border-black/8">
            <SidebarMenuItem className="px-2">
              <SidebarMenuButton
                render={<Link to="/" />}
                className="bg-genisys-500 hover:bg-genisys-500 active:bg-genisys-500 h-10 cursor-pointer font-medium text-surface-rail hover:text-surface-rail active:text-surface-rail transition-all"
              >
                <Plus className="size-4 shrink-0" />
                <span className="flex-1 text-left">New Session</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>

          <Collapsible
            title="Experiments"
            defaultOpen
            className="group/collapsible"
          >
            <SidebarGroup>
              <SidebarGroupLabel className="group/label text-sm text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground">
                <CollapsibleTrigger className="w-full flex h-8 shrink-0 items-center rounded-md text-xs font-medium text-sidebar-foreground/70 ring-sidebar-ring outline-hidden transition-[margin,opacity] duration-200 ease-linear group-data-[collapsible=icon]:-mt-8 group-data-[collapsible=icon]:opacity-0 focus-visible:ring-2 [&>svg]:size-4 [&>svg]:shrink-0">
                  Sessions
                  <ChevronRight className="ml-auto transition-transform group-data-open/collapsible:rotate-90" />
                </CollapsibleTrigger>
              </SidebarGroupLabel>
              <CollapsibleContent>
                <SidebarGroupContent>
                  <ScrollArea className="h-[50vh] w-full">
                    <SidebarMenu>
                      {sessions.map((session) => (
                        <SidebarMenuItem key={session.id}>
                          <SidebarMenuButton
                            render={
                              <Link
                                to="/sessions/$sessionId"
                                params={{ sessionId: session.id }}
                              />
                            }
                            className={cn(
                              "hover:bg-white",
                              sessionId === session.id && "bg-white!",
                            )}
                            isActive={sessionId === session.id}
                          >
                            <span className="w-full truncate text-left">
                              {session.name}
                            </span>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      ))}
                    </SidebarMenu>
                  </ScrollArea>

                  <div className="mt-1 flex w-full gap-1">
                    {hasMore ? (
                      <Button
                        type="button"
                        onClick={() => loadMore()}
                        disabled={isValidating}
                        variant="ghost"
                        className="h-7 flex-1 border-none bg-transparent text-xs font-medium text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                      >
                        Show more
                      </Button>
                    ) : null}

                    {canShowLess ? (
                      <Button
                        type="button"
                        onClick={() => loadLess()}
                        disabled={isValidating}
                        variant="ghost"
                        className="h-7 flex-1 border-none bg-transparent text-xs font-medium text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                      >
                        Show less
                      </Button>
                    ) : null}
                  </div>
                </SidebarGroupContent>
              </CollapsibleContent>
            </SidebarGroup>
          </Collapsible>
        </SidebarContent>

        <SidebarFooter className="border-t border-black/8 py-4">
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                render={<Link to="/settings" />}
                className={cn(
                  "hover:bg-white rounded-md py-3!",
                  (pathname === "/settings" ||
                    pathname.startsWith("/settings/")) &&
                    "bg-white!",
                )}
              >
                <Settings className="size-4" />
                <span className="w-full truncate text-left">{"Settings"}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </div>
    </Sidebar>
  );
}
