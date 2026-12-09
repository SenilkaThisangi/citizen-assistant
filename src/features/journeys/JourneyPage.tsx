import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { doc, getDoc, onSnapshot, updateDoc } from "firebase/firestore";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Building2,
  CalendarClock,
  CheckCircle2,
  Circle,
  FileText,
  FolderCheck,
  Link2,
  Loader2,
  QrCode,
  Sparkles
} from "lucide-react";
import { db } from "@/config/firebase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LangContext";
import { useProfiles } from "@/context/ProfileContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ProgressRing } from "@/shared/ProgressRing";
import { ListenButton } from "@/shared/ListenButton";
import { CounterTokenModal } from "@/features/officer/CounterTokenModal";
import { tField, type Journey, type JourneyStep } from "@shared/schemas";

export function JourneyPage() {
  const params = useParams<{ profileId?: string; id: string }>();
  const { t } = useTranslation();
  const { lang } = useLang();
  const { user } = useAuth();
  const { activeProfile, profiles, setActiveProfileId } = useProfiles();
  const navigate = useNavigate();

  const resolvedProfileId = params.profileId ?? activeProfile?.id ?? "";
  const journeyId = params.id ?? "";

  const [journey, setJourney] = useState<Journey | null>(null);
  const [linkedJourneys, setLinkedJourneys] = useState<Journey[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showTokenModal, setShowTokenModal] = useState(false);

  useEffect(() => {
    if (params.profileId && params.profileId !== activeProfile?.id) {
      setActiveProfileId(params.profileId);
    }
  }, [params.profileId, activeProfile?.id, setActiveProfileId]);

  useEffect(() => {
    if (!db || !user || !resolvedProfileId || !journeyId) {
      setLoading(false);
      return;
    }

    const journeyRef = doc(
      db,
      "users",
      user.uid,
      "profiles",
      resolvedProfileId,
      "journeys",
      journeyId
    );

    return onSnapshot(journeyRef, (snap) => {
      if (snap.exists()) {
        setJourney({ ...(snap.data() as Journey), id: snap.id });
      } else {
        setJourney(null);
      }
      setLoading(false);
    });
  }, [user, resolvedProfileId, journeyId]);

  useEffect(() => {
    if (!db || !user || !resolvedProfileId || !journey?.linkedJourneyIds?.length) {
      setLinkedJourneys([]);
      return;
    }

    const firestore = db;
    Promise.all(
      journey.linkedJourneyIds.map((lid) =>
        getDoc(
          doc(
            firestore,
            "users",
            user.uid,
            "profiles",
            resolvedProfileId,
            "journeys",
            lid
          )
        )
      )
    ).then((snaps) => {
      setLinkedJourneys(
        snaps
          .filter((s) => s.exists())
          .map((s) => ({ ...(s.data() as Journey), id: s.id }))
      );
    });
  }, [user, resolvedProfileId, journey?.linkedJourneyIds]);

  async function toggleStep(stepId: string) {
    if (!db || !user || !resolvedProfileId || !journey) return;
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const updatedSteps: JourneyStep[] = journey.steps.map((step) => {
        if (step.id !== stepId) return step;
        const nextDone = !step.done;
        if (nextDone) {
          return { ...step, done: true, doneAt: now, completedBy: "user" };
        }
        const { doneAt: _d, completedBy: _c, ...rest } = step;
        return { ...rest, done: false };
      });

      const allDone = updatedSteps.every((s) => s.done);
      await updateDoc(
        doc(
          db,
          "users",
          user.uid,
          "profiles",
          resolvedProfileId,
          "journeys",
          journey.id
        ),
        {
          steps: updatedSteps,
          status: allDone ? "completed" : "active"
        }
      );
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(status: Journey["status"]) {
    if (!db || !user || !resolvedProfileId || !journey) return;
    setSaving(true);
    try {
      await updateDoc(
        doc(
          db,
          "users",
          user.uid,
          "profiles",
          resolvedProfileId,
          "journeys",
          journey.id
        ),
        { status }
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!journey) {
    return (
      <Card>
        <CardContent className="p-6 text-center space-y-3">
          <p className="font-semibold">Journey not found.</p>
          <Link to="/journeys">
            <Button variant="outline">{t("journeys.heading")}</Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  const owner = profiles.find((p) => p.id === resolvedProfileId);
  const doneCount = journey.steps.filter((s) => s.done).length;
  const nextStep = journey.steps.find((s) => !s.done);

  return (
    <div className="space-y-5">
      <Link
        to="/journeys"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        {t("journeys.heading")}
      </Link>

      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            {owner && <Badge variant="outline">{owner.displayName}</Badge>}
            <Badge
              variant={
                journey.status === "completed"
                  ? "verified"
                  : journey.status === "saved_for_later"
                    ? "warning"
                    : "default"
              }
            >
              {journey.status === "completed"
                ? t("journeys.completed")
                : journey.status === "saved_for_later"
                  ? t("journeys.saved")
                  : t("journeys.active")}
            </Badge>
          </div>
          <h1 className="text-xl font-bold leading-snug">
            {tField(journey.serviceTitle, lang)}
          </h1>
          <p className="text-sm text-muted-foreground">
            {tField(journey.routeTitle, lang)}
          </p>
        </div>
        <ProgressRing
          completed={doneCount}
          total={journey.steps.length}
          size={62}
        />
      </div>

      {journey.deadline && (
        <div className="flex items-center gap-2 rounded-md bg-[#B5462F] px-3.5 py-2.5 text-xs font-semibold text-white shadow-sm">
          <CalendarClock className="h-4 w-4 shrink-0 text-white" />
          {t("journeys.deadlineBanner", { date: journey.deadline })}
        </div>
      )}

      {nextStep && (
        <Card className="border-primary bg-primary text-primary-foreground shadow-md">
          <CardContent className="space-y-3 p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center rounded bg-[#E2A52F] px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-[#1B1F2A]">
                {t("journeys.nextStepLabel")}
              </span>
              <ListenButton
                variant="dark"
                label={t("tts.listen")}
                text={`${tField(nextStep.title, lang)}. ${tField(nextStep.detail, lang)}`}
              />
            </div>
            <h2 className="text-lg font-bold leading-snug">
              {tField(nextStep.title, lang)}
            </h2>
            <p className="text-sm text-white/85">
              {tField(nextStep.detail, lang)}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {nextStep.type === "document" && (
                <Button
                  variant="outline"
                  className="border-white bg-white text-primary hover:bg-white/90"
                  onClick={() => navigate("/wallet")}
                >
                  <FolderCheck className="h-4 w-4" />
                  {t("journeys.openWallet")}
                </Button>
              )}
              {nextStep.type === "form" && (
                <Button
                  variant="outline"
                  className="border-white bg-white text-primary hover:bg-white/90"
                  onClick={() =>
                    navigate(`/form/${resolvedProfileId}/${journey.id}`)
                  }
                >
                  <FileText className="h-4 w-4" />
                  {t("journeys.fillForm")}
                </Button>
              )}
              <Button
                variant="outline"
                disabled={saving}
                className="border-white/40 bg-white/10 text-white hover:bg-white/20"
                onClick={() => toggleStep(nextStep.id)}
              >
                <CheckCircle2 className="h-4 w-4" />
                {t("journeys.markStepDone")}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {linkedJourneys.length > 0 && (
        <Card className="border-warning-border bg-warning-bg/40">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base text-warning">
              <Link2 className="h-4 w-4" />
              {t("journeys.linkedPrerequisites")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {linkedJourneys.map((linked) => {
              const lDone = linked.steps.filter((s) => s.done).length;
              return (
                <Link
                  key={linked.id}
                  to={`/journey/${resolvedProfileId}/${linked.id}`}
                  className="flex items-center justify-between gap-3 rounded-md border border-warning-border bg-card p-3 hover:bg-accent"
                >
                  <div className="flex items-center gap-3">
                    <ProgressRing
                      completed={lDone}
                      total={linked.steps.length}
                      size={42}
                    />
                    <div>
                      <p className="text-sm font-bold">
                        {tField(linked.serviceTitle, lang)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {lDone}/{linked.steps.length} steps complete
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-warning" />
                </Link>
              );
            })}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{t("services.steps")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {journey.steps.map((step) => (
            <button
              key={step.id}
              type="button"
              disabled={saving}
              onClick={() => toggleStep(step.id)}
              className="flex w-full items-start gap-3 rounded-md border border-border p-3.5 text-left transition-colors hover:bg-accent/60"
            >
              {step.done ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-verified" />
              ) : (
                <Circle className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
              )}
              <div className="flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`text-sm font-semibold ${
                      step.done ? "line-through text-muted-foreground" : "text-foreground"
                    }`}
                  >
                    {step.order}. {tField(step.title, lang)}
                  </span>
                  {step.done && step.completedBy === "auto" && (
                    <Badge variant="verified">
                      <Sparkles className="h-3 w-3" />
                      {t("journeys.autoVerified")}
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  {tField(step.detail, lang)}
                </p>
                {step.office && (
                  <p className="inline-flex items-center gap-1 text-xs font-medium text-primary">
                    <Building2 className="h-3.5 w-3.5" />
                    {tField(step.office, lang)}
                  </p>
                )}
              </div>
            </button>
          ))}
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-2">
        <Button
          className="flex-1"
          onClick={() => setShowTokenModal(true)}
        >
          <QrCode className="h-4 w-4" />
          {t("journeys.getCounterToken")}
        </Button>

        {journey.status !== "saved_for_later" ? (
          <Button
            variant="outline"
            disabled={saving}
            onClick={() => updateStatus("saved_for_later")}
          >
            <Bookmark className="h-4 w-4" />
            {t("journeys.saveForLater")}
          </Button>
        ) : (
          <Button
            variant="outline"
            disabled={saving}
            onClick={() => updateStatus("active")}
          >
            {t("journeys.resume")}
          </Button>
        )}
      </div>

      {showTokenModal && (
        <CounterTokenModal
          profileId={resolvedProfileId}
          journeyId={journey.id}
          onClose={() => setShowTokenModal(false)}
        />
      )}
    </div>
  );
}
