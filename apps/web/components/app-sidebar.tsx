import React from "react";
import {
  SidebarHeader,
  Sidebar,
  SidebarContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
} from "./ui/sidebar";
import { SquarePen } from "lucide-react";
import { Link } from "@tanstack/react-router";

const navs = {
  menu: [
    {
      title: "New Chat",
      url: "/",
      to: "/",
      icon: SquarePen,
    },
  ],
  main: [
    {
      title: "Home",
    },
  ],
};

export default function AppSidebar({
  ...props
}: React.ComponentProps<typeof Sidebar>) {
  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <h3>ACME</h3>
      </SidebarHeader>
      <SidebarContent className="p-2">
        <SidebarMenu>
          {navs.menu.map((menu, i) => (
            <SidebarMenuItem key={i}>
              <SidebarMenuButton
                tooltip={menu.title}
                className="cursor-pointer"
              >
                <Link
                  href={menu.url}
                  to={menu.to}
                  className="cursor-pointer flex items-center gap-2 text-sm "
                >
                  {menu.icon && <menu.icon />}
                  <span>{menu.title}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarContent>
    </Sidebar>
  );
}
