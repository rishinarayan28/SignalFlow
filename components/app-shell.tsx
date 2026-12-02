"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ChartNoAxesCombined,
  FlaskConical,
  FileStack,
  Gauge,
  Inbox,
  Layers3,
  Settings2,
  Users,
} from "lucide-react";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Toaster } from "@/components/ui/sonner";
import { WebMcpTools } from "@/components/webmcp-tools";

const navigation = [
  { label: "Overview", href: "/", icon: Gauge },
  { label: "Sources", href: "/sources", icon: Inbox },
  { label: "Processing runs", href: "/runs", icon: Activity },
  { label: "Themes", href: "/themes", icon: Layers3 },
  { label: "Opportunities", href: "/opportunities", icon: ChartNoAxesCombined },
  { label: "PRDs", href: "/prds", icon: FileStack },
  { label: "Evaluation", href: "/evaluation", icon: FlaskConical },
];

const pageTitles: Record<string, { eyebrow: string; title: string }> = {
  "/": { eyebrow: "Product Intelligence", title: "Workspace overview" },
  "/sources": { eyebrow: "Evidence operations", title: "Sources and imports" },
  "/runs": { eyebrow: "Pipeline operations", title: "Processing runs" },
  "/themes": { eyebrow: "Product Intelligence", title: "Theme review" },
  "/opportunities": { eyebrow: "Prioritization", title: "Opportunities and RICE" },
  "/prds": { eyebrow: "Product decisions", title: "PRD workspace" },
  "/evaluation": { eyebrow: "Quality assurance", title: "Model evaluation" },
};

export function AppShell({
  children,
  user,
}: {
  children: ReactNode;
  user: { displayName: string; email: string };
}) {
  const pathname = usePathname();
  const basePath = pathname.startsWith("/prds/") ? "/prds" : pathname;
  const heading = pageTitles[basePath] ?? { eyebrow: "SignalFlow", title: "Internal workspace" };
  const initials = user.displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "SF";

  return (
    <SidebarProvider>
      <Sidebar collapsible="icon" className="border-r-0">
        <SidebarHeader className="p-4">
          <Link href="/" className="flex items-center gap-3 px-1 py-2">
            <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-[var(--signal)] text-sm font-bold text-white shadow-[0_8px_24px_rgb(18_184_153/24%)]">
              SF
            </div>
            <div className="min-w-0 group-data-[collapsible=icon]:hidden">
              <p className="truncate text-[15px] font-semibold tracking-tight text-white">SignalFlow</p>
              <p className="truncate text-xs text-slate-400">Product intelligence</p>
            </div>
          </Link>
        </SidebarHeader>

        <SidebarContent className="px-2">
          <SidebarGroup>
            <SidebarGroupLabel className="text-[11px] font-medium uppercase tracking-[0.12em] text-slate-500">
              Workspace
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {navigation.map((item) => {
                  const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        asChild
                        isActive={active}
                        tooltip={item.label}
                        className="h-10 text-slate-300 hover:bg-white/8 hover:text-white data-[active=true]:bg-white/10 data-[active=true]:text-white"
                      >
                        <Link href={item.href}>
                          <item.icon />
                          <span>{item.label}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          <SidebarGroup className="mt-auto">
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton tooltip="Team" className="h-10 text-slate-300 hover:bg-white/8 hover:text-white">
                    <Users />
                    <span>Team</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton tooltip="Settings" className="h-10 text-slate-300 hover:bg-white/8 hover:text-white">
                    <Settings2 />
                    <span>Settings</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

        <SidebarFooter className="p-3">
          <div className="flex items-center gap-3 rounded-xl border border-white/8 bg-white/5 px-3 py-3 group-data-[collapsible=icon]:px-2">
            <div className="grid size-8 shrink-0 place-items-center rounded-full bg-slate-700 text-xs font-semibold text-white">{initials}</div>
            <div className="min-w-0 group-data-[collapsible=icon]:hidden">
              <p className="truncate text-sm font-medium text-white">{user.displayName}</p>
              <p className="truncate text-xs text-slate-400">Admin</p>
            </div>
          </div>
        </SidebarFooter>
      </Sidebar>

      <SidebarInset className="min-w-0 bg-[var(--workspace)]">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-slate-200/80 bg-white/92 px-4 backdrop-blur-xl sm:px-6">
          <SidebarTrigger />
          <div>
            <p className="text-xs font-medium text-slate-500">{heading.eyebrow}</p>
            <p className="text-[17px] font-semibold tracking-tight text-slate-950">{heading.title}</p>
          </div>
        </header>
        {children}
      </SidebarInset>
      <Toaster position="bottom-right" richColors />
      <WebMcpTools />
    </SidebarProvider>
  );
}
