import { useState } from "react";
import { BookOpen, ClipboardList, LayoutDashboard, LineChart, LogOut, Menu, UsersRound, X } from "lucide-react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import type { UserRole } from "../api/types";
import { useAuth } from "../auth/AuthProvider";
import { Button } from "./ui";

interface AppShellProps {
  role: UserRole;
}

const roleNames: Record<UserRole, string> = { ADMIN: "Administrator", TEACHER: "Teacher" };
const adminLinks = [
  { to: "/admin/dashboard", label: "Overview", icon: LayoutDashboard },
  { to: "/admin/teachers", label: "Teachers", icon: UsersRound },
  { to: "/admin/modules", label: "Training modules", icon: BookOpen },
  { to: "/admin/assignments", label: "Assignments", icon: ClipboardList },
  { to: "/admin/progress", label: "Progress", icon: LineChart },
];
const teacherLinks = [
  { to: "/teacher/dashboard", label: "Overview", icon: LayoutDashboard },
  { to: "/teacher/training", label: "My training", icon: BookOpen },
];

export function AppShell({ role }: AppShellProps) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const isModulesPage = location.pathname === "/admin/modules";

  return (
    <div className="app-shell">
      {menuOpen && <button className="sidebar-scrim" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
      <aside className={`app-sidebar ${menuOpen ? "app-sidebar-open" : ""}`}>
        <div className="sidebar-brand"><img src="/images/logo.png" alt="Nurche" /></div>
        <div className="sidebar-role">{roleNames[role]} workspace</div>
        <nav className="sidebar-nav" aria-label="Main navigation">
          {(role === "ADMIN" ? adminLinks : teacherLinks).map(({ to, label, icon: Icon }) => <NavLink key={to} className={({ isActive }) => `sidebar-link ${isActive ? "sidebar-link-active" : ""}`} to={to} onClick={() => setMenuOpen(false)}>
            <Icon size={18} strokeWidth={1.8} /><span>{label}</span>
          </NavLink>)}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-user">
            <span className="user-avatar">{user?.full_name.split(" ").map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</span>
            <span className="sidebar-user-copy"><strong>{user?.full_name}</strong><small>{roleNames[role]}</small></span>
          </div>
          <Button variant="ghost" className="sidebar-logout" onClick={logout}><LogOut size={17} /> Sign out</Button>
        </div>
      </aside>

      <div className="app-main-column">
        <header className="app-topbar">
          <Button variant="ghost" className="mobile-menu-button" aria-label={menuOpen ? "Close menu" : "Open menu"} onClick={() => setMenuOpen((open) => !open)}>
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </Button>
          <div className="topbar-context">{isModulesPage ? "Training modules" : <><span className="topbar-dot" />{roleNames[role]} workspace</>}</div>
          <div className="topbar-profile"><span className="topbar-name">{user?.full_name}</span><span className="user-avatar user-avatar-small">{user?.full_name.split(" ").map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</span></div>
        </header>
        <main className="app-page-content"><Outlet /></main>
      </div>
    </div>
  );
}
