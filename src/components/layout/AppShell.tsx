import { useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Compass,
  FileText,
  FolderCheck,
  LogOut,
  Mail,
  MoreVertical,
  RotateCcw,
  Shield,
  Trash2,
  UserCheck,
  Users
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LangContext";
import { useProfiles } from "@/context/ProfileContext";
import { useLetter } from "@/context/LetterContext";
import { cn } from "@/lib/utils";
import { BatikStrip } from "@/shared/BatikStrip";
import { Logo } from "@/shared/Logo";
import type { AppLanguage } from "@shared/schemas";

const LANG_OPTIONS: { code: AppLanguage; label: string }[] = [
  { code: "si", label: "සිං" },
  { code: "ta", label: "தமி" },
  { code: "en", label: "EN" }
];

export function AppShell({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { lang, setLang } = useLang();
  const { role, resetDemo, deleteMyData, signOut, busy } = useAuth();
  const isCitizen = role === "citizen";
  const isAdmin = role === "admin";
  const { profiles, activeProfile, setActiveProfileId } = useProfiles();
  const { analyzing: letterAnalyzing } = useLetter();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  const navItems = [
    { to: "/journeys", label: t("nav.journeys"), icon: Compass },
    { to: "/services", label: t("nav.services"), icon: FileText },
    { to: "/wallet", label: t("nav.wallet"), icon: FolderCheck },
    { to: "/letter", label: t("nav.letter"), icon: Mail }
  ];

  return (
    <div className={cn("bg-batik-page min-h-screen", isCitizen ? "pb-20" : "pb-8")}>
      <header className="sticky top-0 z-30 bg-primary text-primary-foreground shadow-sm">
        <BatikStrip variant="header" />
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-3 py-3 sm:px-4">
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <Link
              to={role === "admin" ? "/admin" : role === "officer" ? "/officer" : "/journeys"}
              className="inline-flex shrink-0 items-center"
            >
              <Logo size="sm" className="sm:hidden" />
              <Logo size="md" className="hidden sm:inline-flex" />
            </Link>
            {role !== "citizen" && (
              <span className="shrink-0 rounded-full bg-[#2F4A8C] px-2 py-0.5 text-xs font-medium text-[#E2A52F]">
                {role === "admin" ? "Admin" : "Officer"}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-md border border-white/25 bg-white/10 p-0.5 text-xs font-semibold">
              {LANG_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setLang(opt.code)}
                  className={cn(
                    "rounded px-2 py-1 transition-colors",
                    lang === opt.code
                      ? "bg-white text-primary"
                      : "text-white/90 hover:bg-white/15"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="relative">
              <button
                type="button"
                aria-label="Menu"
                onClick={() => setMenuOpen((o) => !o)}
                className="rounded-md p-1.5 hover:bg-white/15"
              >
                <MoreVertical className="h-5 w-5" />
              </button>

              {menuOpen && (
                <div
                  className="absolute right-0 mt-2 w-52 rounded-md border border-border bg-card py-1 text-sm text-foreground shadow-lg"
                  onMouseLeave={() => setMenuOpen(false)}
                >
                  {isAdmin && (
                    <>
                      <Link
                        to="/admin"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 px-3.5 py-2.5 hover:bg-accent"
                      >
                        <Shield className="h-4 w-4 text-primary" />
                        {t("menu.admin")}
                      </Link>
                      <Link
                        to="/officer"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 px-3.5 py-2.5 hover:bg-accent"
                      >
                        <UserCheck className="h-4 w-4 text-primary" />
                        {t("menu.officer")}
                      </Link>
                      <Link
                        to="/services"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 px-3.5 py-2.5 hover:bg-accent"
                      >
                        <FileText className="h-4 w-4 text-primary" />
                        {t("nav.services")}
                      </Link>
                      <hr className="my-1 border-border" />
                    </>
                  )}
                  {isCitizen && (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setMenuOpen(false);
                          await resetDemo();
                        }}
                        className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left hover:bg-accent"
                      >
                        <RotateCcw className="h-4 w-4 text-muted-foreground" />
                        {t("menu.resetDemo")}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setMenuOpen(false);
                          if (window.confirm(t("menu.deleteConfirm"))) {
                            await deleteMyData();
                          }
                        }}
                        className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-danger hover:bg-danger-bg"
                      >
                        <Trash2 className="h-4 w-4" />
                        {t("menu.deleteData")}
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      setMenuOpen(false);
                      await signOut();
                    }}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-muted-foreground hover:bg-accent"
                  >
                    <LogOut className="h-4 w-4" />
                    {t("menu.signOut")}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {isCitizen && profiles.length > 0 && (
          <div className="border-t border-white/15 bg-secondary/90">
            <div className="mx-auto flex max-w-3xl items-center gap-2 overflow-x-auto px-4 py-2">
              <Users className="h-4 w-4 shrink-0 text-white/75" />
              {profiles.map((p) => {
                const active = activeProfile?.id === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setActiveProfileId(p.id)}
                    className={cn(
                      "shrink-0 rounded-md px-3 py-1 text-xs font-semibold transition-colors",
                      active
                        ? "bg-white text-primary shadow-sm"
                        : "bg-white/10 text-white/90 hover:bg-white/20"
                    )}
                  >
                    {p.displayName}
                    {p.walletFacts?.district ? ` · ${p.walletFacts.district}` : ""}
                  </button>
                );
              })}
              <Link
                to="/profiles"
                className="shrink-0 rounded-md border border-dashed border-white/40 px-2.5 py-1 text-xs font-semibold text-white/90 hover:bg-white/15"
              >
                {t("profile.manage")}
              </Link>
            </div>
          </div>
        )}
      </header>

      <main
        className={cn(
          "mx-auto px-4 py-5",
          location.pathname === "/admin" ? "max-w-6xl" : "max-w-3xl"
        )}
      >
        {children}
      </main>

      {isCitizen && (
        <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-border bg-card shadow-md print:hidden">
          <div className="mx-auto grid max-w-3xl grid-cols-4">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active =
                location.pathname === item.to ||
                (item.to === "/journeys" && location.pathname.startsWith("/journey/")) ||
                (item.to === "/services" && location.pathname.startsWith("/service/"));
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={cn(
                    "flex flex-col items-center justify-center gap-1 py-2.5 text-xs font-semibold transition-colors",
                    active
                      ? "border-t-2 border-primary text-primary"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span className="relative">
                    <Icon className="h-5 w-5" />
                    {item.to === "/letter" && letterAnalyzing && (
                      <span className="absolute -right-1 -top-1 h-2.5 w-2.5 animate-pulse rounded-full bg-[#E2A52F]" />
                    )}
                  </span>
                  <span className="truncate max-w-[90%]">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
