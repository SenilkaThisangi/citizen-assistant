import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { collection, onSnapshot } from "firebase/firestore";
import {
  ArrowRight,
  CalendarClock,
  Compass,
  Link2,
  Loader2,
  Plus,
  Users
} from "lucide-react";
import { db } from "@/config/firebase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LangContext";
import { useProfiles } from "@/context/ProfileContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ProgressRing } from "@/shared/ProgressRing";
import { BatikStrip } from "@/shared/BatikStrip";
import { cn } from "@/lib/utils";
import { tField, type Journey } from "@shared/schemas";

interface JourneyWithOwner extends Journey {
  profileId: string;
  profileName: string;
}

type StatusTab = "active" | "saved_for_later" | "completed";

export function JourneysListPage() {
  const { t } = useTranslation();
  const { lang } = useLang();
  const { user } = useAuth();
  const { profiles, activeProfile } = useProfiles();

  const [scope, setScope] = useState<"family" | "profile">("family");
  const [statusTab, setStatusTab] = useState<StatusTab>("active");
  const [byProfile, setByProfile] = useState<Record<string, JourneyWithOwner[]>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!db || !user || profiles.length === 0) {
      setByProfile({});
      setLoading(false);
      return;
    }

    setLoading(true);
    const firestore = db;
    const unsubs = profiles.map((p) => {
      const colRef = collection(firestore, "users", user.uid, "profiles", p.id, "journeys");
      return onSnapshot(colRef, (snap) => {
        const list = snap.docs.map((d) => ({
          ...(d.data() as Journey),
          id: d.id,
          profileId: p.id,
          profileName: p.displayName
        }));
        setByProfile((prev) => ({ ...prev, [p.id]: list }));
        setLoading(false);
      });
    });

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [user, profiles]);

  const allJourneys = useMemo(() => {
    const list =
      scope === "family"
        ? Object.values(byProfile).flat()
        : activeProfile
          ? byProfile[activeProfile.id] ?? []
          : [];
    return [...list].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  }, [byProfile, scope, activeProfile]);

  const upcomingDeadline = useMemo(() => {
    return allJourneys
      .filter((j) => j.status === "active" && j.deadline)
      .sort((a, b) => (a.deadline ?? "").localeCompare(b.deadline ?? ""))[0];
  }, [allJourneys]);

  const visibleJourneys = allJourneys.filter((j) => j.status === statusTab);

  const tabs: { id: StatusTab; label: string }[] = [
    { id: "active", label: t("journeys.active") },
    { id: "saved_for_later", label: t("journeys.saved") },
    { id: "completed", label: t("journeys.completed") }
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-foreground">
            {t("journeys.heading")}
          </h1>
          <p className="text-sm text-muted-foreground">{t("tagline")}</p>
        </div>
        <Link to="/services">
          <Button size="sm">
            <Plus className="h-4 w-4" />
            {t("journeys.newService")}
          </Button>
        </Link>
      </div>

      {upcomingDeadline && (
        <Link
          to={`/journey/${upcomingDeadline.profileId}/${upcomingDeadline.id}`}
          className="block"
        >
          <div className="flex items-center justify-between gap-3 rounded-lg bg-[#B5462F] p-3.5 text-sm text-white shadow-sm">
            <div className="flex items-start gap-2.5">
              <CalendarClock className="mt-0.5 h-5 w-5 shrink-0 text-white" />
              <div>
                <p className="font-bold text-white">
                  {t("journeys.deadlineBanner", {
                    date: upcomingDeadline.deadline
                  })}
                </p>
                <p className="text-xs text-white/85">
                  {upcomingDeadline.profileName} ·{" "}
                  {tField(upcomingDeadline.serviceTitle, lang)}
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-white" />
          </div>
        </Link>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-md border border-border bg-card p-1">
          <button
            type="button"
            onClick={() => setScope("family")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded px-3 py-1 text-xs font-semibold transition-colors",
              scope === "family"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Users className="h-3.5 w-3.5" />
            {t("journeys.wholeFamily")}
          </button>
          <button
            type="button"
            onClick={() => setScope("profile")}
            className={cn(
              "rounded px-3 py-1 text-xs font-semibold transition-colors",
              scope === "profile"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {activeProfile?.displayName ?? t("profile.switch")}
          </button>
        </div>

        <div className="flex gap-1.5">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusTab(tab.id)}
              className={cn(
                "rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors",
                statusTab === tab.id
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <BatikStrip variant="divider" />

      {loading ? (
        <div className="flex justify-center py-10">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : visibleJourneys.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center space-y-3">
            <Compass className="mx-auto h-9 w-9 text-muted-foreground" />
            <p className="font-semibold text-foreground">
              {t("journeys.empty")}
            </p>
            <Link to="/services">
              <Button variant="outline">{t("journeys.browseServices")}</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {visibleJourneys.map((journey) => {
            const doneCount = journey.steps.filter((s) => s.done).length;
            const nextStep = journey.steps.find((s) => !s.done);

            return (
              <Link
                key={`${journey.profileId}_${journey.id}`}
                to={`/journey/${journey.profileId}/${journey.id}`}
              >
                <Card className="transition-colors hover:border-primary/50">
                  <CardContent className="flex items-center gap-4 p-4">
                    <ProgressRing
                      completed={doneCount}
                      total={journey.steps.length}
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline">{journey.profileName}</Badge>
                        {journey.linkedJourneyIds.length > 0 && (
                          <Badge variant="warning">
                            <Link2 className="h-3 w-3" />
                            {t("journeys.hasPrerequisite")}
                          </Badge>
                        )}
                      </div>
                      <h2 className="truncate text-base font-bold text-foreground">
                        {tField(journey.serviceTitle, lang)}
                      </h2>
                      <p className="truncate text-xs text-muted-foreground">
                        {tField(journey.routeTitle, lang)}
                      </p>
                      {nextStep && (
                        <p className="truncate text-xs font-semibold text-primary">
                          {t("journeys.nextStepLabel")}:{" "}
                          {tField(nextStep.title, lang)}
                        </p>
                      )}
                    </div>
                    <ArrowRight className="h-5 w-5 shrink-0 text-primary" />
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
