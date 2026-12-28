"use client";

import React, { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { hasPermission } from "@/lib/permissions";
import {
  LayoutDashboard,
  HeartHandshake,
  Users,
  Receipt,
  HandCoins,
  Megaphone,
  UserPlus,
  BarChart3,
  Briefcase,
  Clock,
  CalendarOff,
  Wallet,
  Banknote,
  Landmark,
  BookOpen,
  FileSpreadsheet,
  PieChart,
  Scale,
  Layers,
  Compass,
  Newspaper,
  Image as ImageIcon,
  Store,
  Shield,
  KeyRound,
  History,
  Settings2,
  DatabaseBackup,
  UploadCloud,
  LogOut,
  Menu,
  X,
  ExternalLink,
  ChevronDown,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronsDownUp,
  ChevronsUpDown,
  Search,
  UserCheck,
} from "lucide-react";
import { readJson } from "@/lib/http";

interface NavItem {
  label: string;
  href: string;
  module: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface NavGroup {
  group: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    group: "Overview",
    items: [{ label: "ERP Dashboard", href: "/dashboard", module: "dashboard", icon: LayoutDashboard }],
  },
  {
    group: "Donations",
    items: [
      { label: "Donors", href: "/donations/donors", module: "donors", icon: HeartHandshake },
      { label: "Donees", href: "/donations/donees", module: "donees", icon: Users },
      {
        label: "Case Coordinators",
        href: "/donations/case-coordinators",
        module: "case_coordinators",
        icon: UserCheck,
      },
      { label: "Donation Receipts", href: "/donations/receipts", module: "receipts", icon: Receipt },
      { label: "Disbursements", href: "/donations/disbursements", module: "disbursements", icon: HandCoins },
    ],
  },
  {
    group: "CRM",
    items: [
      { label: "Campaigns", href: "/crm/campaigns", module: "campaigns", icon: Megaphone },
      { label: "Leads", href: "/crm/leads", module: "leads", icon: UserPlus },
      { label: "CRM Reports", href: "/crm/reports", module: "crm_reports", icon: BarChart3 },
    ],
  },
  {
    group: "HRM",
    items: [
      { label: "Employees", href: "/hrm/employees", module: "employees", icon: Briefcase },
      { label: "Attendance", href: "/hrm/attendance", module: "attendance", icon: Clock },
      { label: "Leaves", href: "/hrm/leaves", module: "leaves", icon: CalendarOff },
      { label: "Salaries", href: "/hrm/salaries", module: "salaries", icon: Wallet },
      { label: "Advances", href: "/hrm/advances", module: "advances", icon: Banknote },
      { label: "Loans", href: "/hrm/loans", module: "loans", icon: Landmark },
      { label: "HRM Reports", href: "/hrm/reports", module: "hrm_reports", icon: BarChart3 },
    ],
  },
  {
    group: "Accounting",
    items: [
      { label: "Chart of Accounts", href: "/accounting/accounts", module: "accounts", icon: BookOpen },
      { label: "Double-Entry Vouchers", href: "/accounting/vouchers", module: "vouchers", icon: FileSpreadsheet },
      { label: "General Ledger", href: "/accounting/general-ledger", module: "accounting_reports", icon: Layers },
      { label: "Financial Statements", href: "/accounting/reports", module: "accounting_reports", icon: Scale },
      { label: "Analytical Distribution", href: "/accounting/analytical", module: "analytical", icon: PieChart },
      { label: "Partner Ledger", href: "/accounting/partners", module: "partners", icon: Users },
    ],
  },
  {
    group: "Field & Content",
    items: [
      { label: "Field Missions", href: "/field/missions", module: "missions", icon: Compass },
      { label: "Posts & Columns", href: "/posts", module: "posts", icon: Newspaper },
      { label: "Media Library", href: "/media", module: "media", icon: ImageIcon },
      { label: "Vendors", href: "/vendors", module: "vendors", icon: Store },
    ],
  },
  {
    group: "Administration",
    items: [
      { label: "Users", href: "/administration/users", module: "users", icon: Shield },
      { label: "Roles & Rights", href: "/administration/roles", module: "roles", icon: KeyRound },
      { label: "Audit Log", href: "/administration/audit", module: "audit", icon: History },
    ],
  },
  {
    group: "Setup & Database",
    items: [
      { label: "Organization & Locations", href: "/setup/locations", module: "setup", icon: Settings2 },
      { label: "Database Backup", href: "/database/backup", module: "database", icon: DatabaseBackup },
      { label: "Bulk CSV Upload", href: "/database/upload", module: "database", icon: UploadCloud },
    ],
  },
];

export interface SessionUserInfo {
  userId: number;
  email: string;
  fullName: string;
  roleName: string;
  permissions: string[];
}

const COMPACT_STORAGE_KEY = "shauoor_erp_sidebar_compact";
const COLLAPSED_STORAGE_KEY = "shauoor_erp_sidebar_groups";
const SIDEBAR_PREF_EVENT = "shauoor:sidebar-pref";

function subscribeSidebarPrefs(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(SIDEBAR_PREF_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(SIDEBAR_PREF_EVENT, cb);
  };
}

function getCompactSnapshot(): boolean {
  try {
    return window.localStorage.getItem(COMPACT_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function getCollapsedSnapshot(): string {
  try {
    return window.localStorage.getItem(COLLAPSED_STORAGE_KEY) || "{}";
  } catch {
    return "{}";
  }
}

export default function ErpShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [menuQuery, setMenuQuery] = useState("");

  const compact = useSyncExternalStore(
    subscribeSidebarPrefs,
    getCompactSnapshot,
    () => false
  );
  const collapsedRaw = useSyncExternalStore(
    subscribeSidebarPrefs,
    getCollapsedSnapshot,
    () => "{}"
  );

  const collapsed = useMemo<Record<string, boolean>>(() => {
    try {
      const parsed = JSON.parse(collapsedRaw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }, [collapsedRaw]);

  const toggleCompact = () => {
    try {
      window.localStorage.setItem(COMPACT_STORAGE_KEY, String(!compact));
      window.dispatchEvent(new Event(SIDEBAR_PREF_EVENT));
    } catch {
      // Ignore storage errors
    }
  };

  const updateCollapsed = (next: Record<string, boolean>) => {
    try {
      window.localStorage.setItem(COLLAPSED_STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event(SIDEBAR_PREF_EVENT));
    } catch {
      // Ignore storage errors
    }
  };

  const { data: meData } = useQuery<{ user: SessionUserInfo | null }>({
    queryKey: ["erp-me"],
    queryFn: async () => {
      const res = await fetch("/api/auth/me");
      if (!res.ok) return { user: null };
      return readJson(res);
    },
  });

  const user = meData?.user;

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const toggleGroup = (g: string) =>
    updateCollapsed({ ...collapsed, [g]: !collapsed[g] });

  const visibleGroups = useMemo(() => {
    const q = menuQuery.trim().toLowerCase();
    return NAV_GROUPS.map((g) => ({
      ...g,
      items: g.items.filter((item) => {
        const permitted = !user || hasPermission(user.permissions, item.module, "view");
        if (!permitted) return false;
        if (!q) return true;
        return (
          item.label.toLowerCase().includes(q) ||
          g.group.toLowerCase().includes(q)
        );
      }),
    })).filter((g) => g.items.length > 0);
  }, [user, menuQuery]);

  const areMostCollapsed = useMemo(() => {
    if (visibleGroups.length === 0) return false;
    const collapsedCount = visibleGroups.filter((g) => collapsed[g.group]).length;
    return collapsedCount >= Math.ceil(visibleGroups.length / 2);
  }, [visibleGroups, collapsed]);

  const toggleAllGroups = () => {
    if (areMostCollapsed) {
      updateCollapsed({});
      return;
    }
    const next: Record<string, boolean> = {};
    for (const g of visibleGroups) {
      const hasActive = g.items.some(
        (item) =>
          pathname === item.href ||
          (item.href !== "/dashboard" && pathname.startsWith(item.href + "/"))
      );
      next[g.group] = !hasActive;
    }
    updateCollapsed(next);
  };

  return (
    <div className="min-h-screen flex bg-slate-100 text-slate-900">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden no-print"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Viewport-locked, independently scrollable & shortable sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 h-dvh lg:sticky lg:top-0 lg:h-dvh bg-emerald-950 text-emerald-50 flex flex-col transition-all duration-200 lg:translate-x-0 shrink-0 border-r border-emerald-900/80 no-print ${
          compact ? "w-64 lg:w-[72px]" : "w-64"
        } ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        {/* Top Brand + Width Shorten Toggle */}
        <div
          className={`h-16 px-3.5 flex items-center border-b border-emerald-900/80 shrink-0 ${
            compact ? "justify-between lg:justify-center" : "justify-between"
          }`}
        >
          <Link
            href="/dashboard"
            title="Shauoor Welfare Society ERP"
            className={`flex items-center gap-2.5 min-w-0 ${
              compact ? "lg:hidden" : ""
            }`}
          >
            <div className="w-9 h-9 rounded-lg bg-emerald-700 flex items-center justify-center text-white shadow shrink-0">
              <HeartHandshake className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold leading-tight text-white truncate">
                Shauoor ERP
              </div>
              <div className="text-[11px] text-emerald-300 truncate">
                Welfare Society
              </div>
            </div>
          </Link>

          {/* Compact Desktop Toggle */}
          <button
            type="button"
            onClick={toggleCompact}
            title={compact ? "Expand sidebar menu" : "Shorten sidebar to icons"}
            aria-label={compact ? "Expand sidebar menu" : "Shorten sidebar to icons"}
            className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-lg text-emerald-300 hover:bg-emerald-900 hover:text-white transition shrink-0"
          >
            {compact ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>

          {/* Mobile Close */}
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-emerald-200 hover:bg-emerald-900"
            aria-label="Close menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Search & Group Shortener Toolbar */}
        {(!compact || sidebarOpen) && (
          <div
            className={`px-3 pt-3 pb-2 border-b border-emerald-900/60 space-y-2 shrink-0 ${
              compact ? "lg:hidden" : ""
            }`}
          >
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-emerald-400/80 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={menuQuery}
                onChange={(e) => setMenuQuery(e.target.value)}
                placeholder="Filter menu..."
                className="w-full h-8 pl-8 pr-7 rounded-lg bg-emerald-900/60 border border-emerald-800/80 text-xs text-white placeholder:text-emerald-300/60 focus:outline-none focus:border-emerald-500"
              />
              {menuQuery && (
                <button
                  type="button"
                  onClick={() => setMenuQuery("")}
                  aria-label="Clear menu filter"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-emerald-300 hover:text-white"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
            <div className="flex items-center justify-between text-[11px] text-emerald-300/80 px-0.5">
              <span>{visibleGroups.length} module groups</span>
              <button
                type="button"
                onClick={toggleAllGroups}
                className="inline-flex items-center gap-1 font-semibold text-emerald-200 hover:text-white transition"
              >
                {areMostCollapsed ? (
                  <>
                    <ChevronsUpDown className="w-3 h-3" /> Expand All
                  </>
                ) : (
                  <>
                    <ChevronsDownUp className="w-3 h-3" /> Shorten
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Independently Scrollable Navigation Area */}
        <nav
          aria-label="ERP Sidebar Navigation"
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-2.5 py-3 space-y-3 sidebar-scroll"
        >
          {visibleGroups.length === 0 ? (
            <div className="px-2 py-6 text-center text-xs text-emerald-300/70">
              No matching menu items
            </div>
          ) : (
            visibleGroups.map((group) => {
              const isSearching = menuQuery.trim().length > 0;
              const isCollapsed = !isSearching && Boolean(collapsed[group.group]);

              return (
                <div key={group.group}>
                  {/* Group header (hidden on compact desktop rail; shown on expanded/mobile) */}
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.group)}
                    className={`w-full flex items-center justify-between px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-400/90 hover:text-emerald-200 transition ${
                      compact ? "lg:hidden" : ""
                    }`}
                  >
                    <span className="truncate">{group.group}</span>
                    <span className="inline-flex items-center gap-1 shrink-0">
                      {isCollapsed && (
                        <span className="text-[10px] font-normal text-emerald-300/60">
                          ({group.items.length})
                        </span>
                      )}
                      {isCollapsed ? (
                        <ChevronRight className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </span>
                  </button>

                  {(!isCollapsed || compact) && (
                    <div
                      className={`space-y-0.5 ${
                        compact ? "lg:mt-0 mt-1" : "mt-1"
                      } ${isCollapsed && compact ? "hidden lg:block" : ""}`}
                    >
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const active =
                          pathname === item.href ||
                          (item.href !== "/dashboard" &&
                            pathname.startsWith(item.href + "/"));
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            title={item.label}
                            onClick={() => setSidebarOpen(false)}
                            className={`flex items-center rounded-lg text-[13px] font-medium transition ${
                              compact
                                ? "lg:justify-center lg:px-2 lg:py-2.5 gap-2.5 px-2.5 py-2"
                                : "gap-2.5 px-2.5 py-2"
                            } ${
                              active
                                ? "bg-emerald-800 text-white shadow-sm"
                                : "text-emerald-100/80 hover:bg-emerald-900/70 hover:text-white"
                            }`}
                          >
                            <Icon className="w-4 h-4 shrink-0 text-emerald-300" />
                            <span
                              className={`truncate ${
                                compact ? "lg:hidden" : ""
                              }`}
                            >
                              {item.label}
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </nav>

        {/* Bottom Actions */}
        <div className="p-2.5 border-t border-emerald-900/80 space-y-1.5 shrink-0">
          <Link
            href="/"
            title="Public Website"
            className={`flex items-center rounded-lg text-xs font-medium bg-emerald-900/60 text-emerald-200 hover:bg-emerald-900 hover:text-white transition ${
              compact
                ? "lg:justify-center lg:p-2 justify-between px-3 py-2"
                : "justify-between px-3 py-2"
            }`}
          >
            <span className={compact ? "lg:hidden" : ""}>Public Website</span>
            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign Out"
            className={`w-full flex items-center rounded-lg text-xs font-medium text-rose-200 hover:bg-rose-950/70 hover:text-white transition ${
              compact
                ? "lg:justify-center lg:p-2 gap-2 px-3 py-2"
                : "gap-2 px-3 py-2"
            }`}
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span className={compact ? "lg:hidden" : ""}>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-lg font-bold text-slate-900 truncate">{title}</h1>
              {subtitle && (
                <p className="text-xs text-slate-500 truncate">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {actions}
            {user && (
              <div className="hidden sm:flex items-center gap-2.5 pl-3 border-l border-slate-200">
                <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-900 font-bold text-xs flex items-center justify-center">
                  {user.fullName
                    .split(" ")
                    .map((n) => n[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase()}
                </div>
                <div className="text-right leading-tight">
                  <div className="text-xs font-semibold text-slate-800">{user.fullName}</div>
                  <div className="text-[11px] text-emerald-700 font-medium">{user.roleName}</div>
                </div>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-full overflow-x-hidden">
          {children}
        </main>
      </div>
    </div>
  );
}
