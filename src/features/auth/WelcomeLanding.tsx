import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ShieldCheck, Loader2, Users, UserCheck, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LangContext";
import { cn } from "@/lib/utils";
import { BatikStrip } from "@/shared/BatikStrip";
import type { AppLanguage } from "@shared/schemas";

const LANGS: { code: AppLanguage; label: string }[] = [
  { code: "si", label: "සිංහල" },
  { code: "ta", label: "தமிழ்" },
  { code: "en", label: "English" }
];

export function WelcomeLanding() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { lang, setLang } = useLang();
  const { tryDemo, tryDemoRole, signInWithGoogle, busy, error } = useAuth();

  async function handleDemo() {
    if (await tryDemo()) navigate("/journeys", { replace: true });
  }

  async function handleDemoRole(role: "officer" | "admin") {
    if (await tryDemoRole(role)) navigate(`/${role}`, { replace: true });
  }

  return (
    <div className="bg-batik-page flex min-h-screen flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-md space-y-5">
        <div className="flex justify-center">
          <div className="inline-flex rounded-md border border-border bg-card p-1 shadow-sm">
            {LANGS.map((opt) => (
              <button
                key={opt.code}
                type="button"
                onClick={() => setLang(opt.code)}
                className={cn(
                  "rounded px-3 py-1.5 text-xs font-semibold transition-colors",
                  lang === opt.code
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <Card className="overflow-hidden border-primary/20 shadow-md">
          <BatikStrip variant="header" />
          <div className="bg-primary px-6 py-7 text-primary-foreground">
            <div className="mb-3 flex items-center gap-2.5">
              <ShieldCheck className="h-7 w-7 text-[#E2A52F]" />
              <span className="text-sm font-semibold uppercase tracking-wider text-white/80">
                {t("appName")}
              </span>
            </div>
            <h1 className="text-2xl font-bold leading-snug">
              {t("auth.welcomeTitle")}
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-white/85">
              {t("auth.welcomeBody")}
            </p>
          </div>

          <CardContent className="space-y-3 p-6">
            <Button
              size="lg"
              className="w-full"
              disabled={busy}
              onClick={handleDemo}
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Users className="h-4 w-4" />
              )}
              {t("auth.tryDemo")}
            </Button>

            <Button
              variant="outline"
              size="lg"
              className="w-full"
              disabled={busy}
              onClick={signInWithGoogle}
            >
              {t("auth.signInGoogle")}
            </Button>

            <p className="text-center text-xs text-muted-foreground">
              {t("auth.demoNote")}
            </p>

            <div className="border-t border-border pt-3">
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={busy}
                  onClick={() => handleDemoRole("officer")}
                  className="border border-border text-xs text-muted-foreground hover:text-foreground"
                >
                  <UserCheck className="h-3.5 w-3.5 text-primary" />
                  {t("auth.demoOfficer")}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={busy}
                  onClick={() => handleDemoRole("admin")}
                  className="border border-border text-xs text-muted-foreground hover:text-foreground"
                >
                  <Shield className="h-3.5 w-3.5 text-primary" />
                  {t("auth.demoAdmin")}
                </Button>
              </div>
            </div>

            {error && (
              <div className="rounded-md border border-danger-border bg-danger-bg p-3 text-xs font-medium text-danger">
                {error}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
