"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Building2,
  Users,
  Files,
  MessagesSquare,
  CreditCard,
  Mail,
  ShieldCheck,
  UserCog,
  History,
  Settings,
  Menu,
  X,
  LogOut,
  ArrowUpRight,
} from "lucide-react";
import { navigation, can, roleLabels, type Role } from "@/lib/permissions";
import { signOut } from "@/lib/actions";
const icons = [
  LayoutDashboard,
  Building2,
  Users,
  Files,
  MessagesSquare,
  CreditCard,
  Mail,
  ShieldCheck,
  UserCog,
  History,
  Settings,
];
export function Shell({
  role,
  email,
  children,
}: {
  role: Role;
  email: string;
  children: React.ReactNode;
}) {
  const path = usePathname(),
    [open, setOpen] = useState(false),
    [mobile, setMobile] = useState(false);
  useEffect(() => {
    const m = matchMedia("(max-width:760px)");
    const update = () => {
      setMobile(m.matches);
      if (!m.matches) setOpen(false);
    };
    update();
    m.addEventListener("change", update);
    return () => m.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (!mobile || !open) return;
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const button = document.querySelector<HTMLButtonElement>(".menu-toggle");
    document.querySelector<HTMLElement>(".sidebar a")?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button?.focus();
      }
      if (e.key === "Tab") {
        const focusable = [
          button,
          ...Array.from(
            document.querySelectorAll<HTMLElement>(
              ".sidebar a,.sidebar button",
            ),
          ),
        ].filter((x): x is HTMLElement => !!x);
        const first = focusable[0],
          last = focusable.at(-1);
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = old;
      document.removeEventListener("keydown", key);
    };
  }, [mobile, open]);
  return (
    <div className="app">
      <button
        className="menu-toggle button secondary"
        aria-label={open ? "Close navigation" : "Open navigation"}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {open ? <X size={20} /> : <Menu size={20} />}
      </button>
      {open && (
        <button
          className="scrim"
          aria-label="Close navigation overlay"
          onClick={() => setOpen(false)}
        />
      )}
      <aside
        className={`sidebar ${open ? "open" : ""}`}
        inert={mobile && !open}
      >
        <Link className="brand" href="/console" onClick={() => setOpen(false)}>
          <span className="brand-icon">
            F<span>↗</span>
          </span>
          <span>
            finoredesk<span className="brand-dot">.</span>
            <small>PLATFORM ADMIN</small>
          </span>
        </Link>
        <p className="nav-label">CONTROL CENTRE</p>
        <nav aria-label="Administration">
          {navigation.map(([label, href, permission], i) => {
            if (!can(role, permission)) return null;
            const Icon = icons[i],
              active =
                href === "/console"
                  ? path === href
                  : path.startsWith(href) ||
                    (href === "/console/subscriptions" &&
                      path === "/console/legacy_subscriptions");
            return (
              <Link
                key={href}
                href={href}
                className={`nav-item ${active ? "active" : ""}`}
                aria-current={active ? "page" : undefined}
                onClick={() => setOpen(false)}
              >
                <Icon size={18} />
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="sidebar-foot">
          <div className="secure-note">
            <ShieldCheck size={17} />
            <span>MFA protected session</span>
          </div>
          <div className="staff-profile">
            <span className="avatar">{email.slice(0, 1).toUpperCase()}</span>
            <div>
              <strong title={email}>{email}</strong>
              <small>{roleLabels[role]}</small>
            </div>
          </div>
          <form action={signOut}>
            <button className="signout">
              <LogOut size={16} />
              Sign out
            </button>
          </form>
        </div>
      </aside>
      <div className="workspace" inert={mobile && open}>
        <header className="topbar">
          <span>
            Platform <span className="muted">/</span>{" "}
            {navigation.find(([, href]) =>
              href === "/console" ? path === href : path.startsWith(href),
            )?.[0] ?? "Administration"}
          </span>
          <div>
            <span className="session-tag">
              <ShieldCheck size={14} />
              {roleLabels[role]}
            </span>
            <a
              href={
                process.env.NEXT_PUBLIC_BUSINESS_URL ||
                "https://finoredesk-web.vercel.app"
              }
              target="_blank"
              rel="noreferrer"
              className="text-link"
            >
              Business app
              <ArrowUpRight size={14} />
            </a>
          </div>
        </header>
        <main id="main" className="content">
          {children}
        </main>
        <footer>
          Finoredesk · Platform operations
          <span>Shared backend · Web & mobile</span>
        </footer>
      </div>
    </div>
  );
}
