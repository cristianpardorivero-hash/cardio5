"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Users, ClipboardList, Upload, CalendarDays, ShieldCheck, Sparkles } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
} from "@/components/ui/sidebar";
import { useUserProfile } from "@/hooks/use-user-profile";

export function MainNav() {
  const pathname = usePathname();
  const { isAdmin, isLoading } = useUserProfile();

  const menuItems = [
    { href: "/", label: "Dashboard", icon: Home, visible: true },
    { href: "/patients", label: "Pacientes", icon: Users, visible: true },
    { href: "/appointments", label: "Citas", icon: CalendarDays, visible: true },
    { href: "/ai-analysis", label: "Análisis IA", icon: Sparkles, visible: true },
    { href: "/imports", label: "Importaciones", icon: Upload, visible: !isLoading && isAdmin },
    { href: "/reports", label: "Reporte REM", icon: ClipboardList, visible: true },
    { href: "/admin/users", label: "Usuarios", icon: ShieldCheck, visible: !isLoading && isAdmin },
  ];

  return (
    <SidebarMenu>
      {menuItems.filter(item => item.visible).map((item) => (
        <SidebarMenuItem key={item.href}>
          <SidebarMenuButton
            asChild
            isActive={
              item.href === "/"
                ? pathname === item.href
                : pathname.startsWith(item.href)
            }
          >
            <Link href={item.href}>
              <item.icon />
              <span>{item.label}</span>
            </Link>
          </SidebarMenuButton>
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  );
}
