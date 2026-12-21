import React from "react";
import { Link, useParams } from "@tanstack/react-router";
import { ChevronRight, GalleryVerticalEnd, Plus } from "lucide-react";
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
} from "./ui/sidebar";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "./ui/collapsible";
import { useInfiniteSessions } from "@/hooks/use-session";
import { ScrollArea } from "./ui/scroll-area";
import { Button } from "./ui/button";

export default function AppSidebar({
  ...props
}: React.ComponentProps<typeof Sidebar>) {
  const { sessionId } = useParams({ strict: false }) as { sessionId?: string };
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
      <div className="w-full h-dvh overflow-y-auto border-r border-white/8 bg-surface-card pt-10">
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem>
              <div className="h-12 text-sm flex w-full items-center gap-2 overflow-hidden p-1.5">
                <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                  <GalleryVerticalEnd className="size-4" />
                </div>
                <div className="flex flex-col gap-0.5 leading-none">
                  <span className="font-medium">Genisys</span>
                  <span className="">v1.0.0</span>
                </div>
              </div>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>
        <SidebarContent className="gap-0 gap-y-4">
          <SidebarMenu>
            <SidebarMenuItem className="px-2">
              <SidebarMenuButton
                render={<Link to="/" />}
                className="bg-genisys-500 hover:bg-genisys-600 active:bg-genisys-600 h-9 cursor-pointer font-medium text-surface-rail hover:text-surface-rail active:text-surface-rail transition-all"
              >
                <Plus className="h-4 w-4 shrink-0" />
                <span className="flex-1 text-left">New Session</span>
                <kbd className="rounded px-1 py-0.5 font-mono text-[10px] font-medium dark:bg-surface-rail/18 bg-white/22">
                  ⌘N
                </kbd>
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
                  <ChevronRight className="ml-auto transition-transform group-data-[state=open]/collapsible:rotate-90" />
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
                            isActive={sessionId === session.id}
                          >
                            {sessionId === session.id ? (
                              <span
                                aria-hidden="true"
                                className="absolute top-1.5 bottom-1.5 left-0 w-0.5 rounded-full bg-genisys-500"
                              />
                            ) : null}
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
      </div>
    </Sidebar>
  );
}
