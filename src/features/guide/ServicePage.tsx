import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where
} from "firebase/firestore";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCheck2,
  Loader2,
  MapPin,
  MessageSquarePlus
} from "lucide-react";
import { db } from "@/config/firebase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LangContext";
import { useProfiles } from "@/context/ProfileContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ListenButton } from "@/shared/ListenButton";
import {
  getEffectiveDocumentsForRoute,
  resolveServiceRoute
} from "@shared/lk";
import {
  tField,
  type DocumentType,
  type OfficeNote,
  type ServiceRecord
} from "@shared/schemas";

interface ServicePageProps {
  service?: ServiceRecord;
  preview?: boolean;
  documentTypes?: DocumentType[];
  previewRouteIndex?: number;
}

export function ServicePage({
  service: previewService,
  preview = false,
  documentTypes: previewDocTypes,
  previewRouteIndex = 0
}: ServicePageProps = {}) {
  const { serviceId } = useParams<{ serviceId: string }>();
  const { t } = useTranslation();
  const { lang } = useLang();
  const { getIdToken, role } = useAuth();
  const isCitizen = role === "citizen";
  const { activeProfile } = useProfiles();
  const navigate = useNavigate();

  const [startingJourney, setStartingJourney] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  const [fetchedService, setFetchedService] = useState<ServiceRecord | null>(null);
  const [fetchedDocTypes, setFetchedDocTypes] = useState<Record<string, DocumentType>>({});
  const [officeNotes, setOfficeNotes] = useState<OfficeNote[]>([]);
  const [loading, setLoading] = useState(!preview);

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [questionIndex, setQuestionIndex] = useState(0);
  const [intakeComplete, setIntakeComplete] = useState(preview);

  const [showTipForm, setShowTipForm] = useState(false);
  const [tipOffice, setTipOffice] = useState("");
  const [tipDistrict, setTipDistrict] = useState("");
  const [tipText, setTipText] = useState("");
  const [tipSaving, setTipSaving] = useState(false);
  const [tipSuccess, setTipSuccess] = useState(false);

  useEffect(() => {
    if (preview) {
      setLoading(false);
      return;
    }
    if (!db || !serviceId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setAnswers({});
    setQuestionIndex(0);
    setIntakeComplete(false);

    Promise.all([
      getDoc(doc(db, "services", serviceId)),
      getDocs(collection(db, "documentTypes")),
      getDocs(
        query(
          collection(db, "officeNotes"),
          where("serviceId", "==", serviceId),
          where("status", "in", ["verified", "community_tip"])
        )
      )
    ])
      .then(([svcSnap, dtSnap, notesSnap]) => {
        if (svcSnap.exists()) {
          const data = svcSnap.data() as ServiceRecord;
          setFetchedService(data);
          if (!data.intakeQuestions || data.intakeQuestions.length === 0) {
            setIntakeComplete(true);
          }
        } else {
          setFetchedService(null);
        }

        const dtMap: Record<string, DocumentType> = {};
        dtSnap.docs.forEach((d) => {
          dtMap[d.id] = d.data() as DocumentType;
        });
        setFetchedDocTypes(dtMap);

        setOfficeNotes(notesSnap.docs.map((d) => d.data() as OfficeNote));
      })
      .finally(() => setLoading(false));
  }, [serviceId, preview]);

  const service = preview ? (previewService ?? null) : fetchedService;

  const docTypes = useMemo(() => {
    if (preview && previewDocTypes) {
      const map: Record<string, DocumentType> = {};
      previewDocTypes.forEach((dt) => {
        map[dt.id] = dt;
      });
      return map;
    }
    return fetchedDocTypes;
  }, [preview, previewDocTypes, fetchedDocTypes]);

  useEffect(() => {
    if (activeProfile?.walletFacts?.district && !tipDistrict) {
      setTipDistrict(activeProfile.walletFacts.district);
    }
  }, [activeProfile, tipDistrict]);

  const activeQuestions = useMemo(() => {
    if (!service) return [];
    return (service.intakeQuestions ?? []).filter((q) => {
      if (!q.when) return true;
      return Object.entries(q.when).every(([k, v]) => answers[k] === v);
    });
  }, [service, answers]);

  const resolvedRoute = useMemo(() => {
    if (!service) return null;
    if (preview) {
      return service.routes?.[previewRouteIndex] ?? service.routes?.[0] ?? null;
    }
    return resolveServiceRoute(service, answers);
  }, [service, answers, preview, previewRouteIndex]);

  const effectiveDocs = useMemo(() => {
    if (!resolvedRoute) return [];
    if (preview) {
      return resolvedRoute.requiredDocuments ?? [];
    }
    return getEffectiveDocumentsForRoute(resolvedRoute, answers);
  }, [resolvedRoute, answers, preview]);

  const sortedOfficeNotes = useMemo(() => {
    const userDistrict = activeProfile?.walletFacts?.district?.toLowerCase() ?? "";
    return [...officeNotes].sort((a, b) => {
      const aMatch = a.district.toLowerCase() === userDistrict ? 1 : 0;
      const bMatch = b.district.toLowerCase() === userDistrict ? 1 : 0;
      return bMatch - aMatch;
    });
  }, [officeNotes, activeProfile]);

  function handleSelectOption(questionId: string, value: string) {
    const nextAnswers = { ...answers, [questionId]: value };
    setAnswers(nextAnswers);

    const nextVisible = (service?.intakeQuestions ?? []).filter((q) => {
      if (!q.when) return true;
      return Object.entries(q.when).every(([k, v]) => nextAnswers[k] === v);
    });

    if (questionIndex + 1 < nextVisible.length) {
      setQuestionIndex(questionIndex + 1);
    } else {
      setIntakeComplete(true);
    }
  }

  async function handleStartJourney() {
    if (!service || !resolvedRoute || !activeProfile) return;
    setStartingJourney(true);
    setStartError(null);
    try {
      const token = await getIdToken();
      const res = await fetch("/api/start-journey", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          profileId: activeProfile.id,
          serviceId: service.id,
          routeId: resolvedRoute.id,
          intakeAnswers: answers
        })
      });
      const data = (await res.json()) as {
        journeyId?: string;
        error?: string;
      };
      if (!res.ok || !data.journeyId) {
        throw new Error(data.error || "Could not start journey");
      }
      navigate(`/journey/${activeProfile.id}/${data.journeyId}`);
    } catch (err) {
      setStartError(err instanceof Error ? err.message : "Could not start journey");
    } finally {
      setStartingJourney(false);
    }
  }

  async function handleSubmitTip(e: FormEvent) {
    e.preventDefault();
    if (!serviceId || !tipOffice.trim() || !tipDistrict.trim() || !tipText.trim()) return;
    setTipSaving(true);
    try {
      const token = await getIdToken();
      const res = await fetch("/api/submit-office-note", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          serviceId,
          district: tipDistrict,
          officeName: tipOffice,
          noteText: tipText,
          lang
        })
      });
      if (res.ok) {
        setTipSuccess(true);
        setTipOffice("");
        setTipText("");
        setShowTipForm(false);
      }
    } finally {
      setTipSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!service) {
    return (
      <Card>
        <CardContent className="p-6 text-center space-y-3">
          <p className="font-semibold">{t("services.notFound")}</p>
          <Link to="/services">
            <Button variant="outline">{t("services.back")}</Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  const currentQuestion = activeQuestions[questionIndex];

  return (
    <div className={preview ? "space-y-4 p-4" : "space-y-5"}>
      {!preview && (
        <Link
          to="/services"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          {t("services.heading")}
        </Link>
      )}

      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="verified">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {t("services.verified")}
            {service.verifiedAt ? ` · ${service.verifiedAt}` : ""}
          </Badge>
          {Array.isArray(service.needsLocalConfirmation) &&
            service.needsLocalConfirmation.length > 0 && (
            <Badge variant="warning">
              <AlertTriangle className="h-3.5 w-3.5" />
              {t("services.confirmLocally")}
            </Badge>
          )}
        </div>
        <h1 className="text-2xl font-bold leading-snug">
          {tField(service.titles, lang)}
        </h1>
        <p className="text-sm text-muted-foreground">
          {tField(service.summary, lang)}
        </p>
      </div>

      {!preview && !intakeComplete && currentQuestion ? (
        <Card className="border-primary/30 shadow-md">
          <CardHeader>
            <p className="text-xs font-semibold uppercase tracking-wide text-primary">
              {t("services.intakeTitle")} ·{" "}
              {t("services.stepOf", {
                current: questionIndex + 1,
                total: activeQuestions.length
              })}
            </p>
            <CardTitle className="text-xl">
              {tField(currentQuestion.text, lang)}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {currentQuestion.options.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => handleSelectOption(currentQuestion.id, opt.value)}
                className="flex w-full items-center justify-between rounded-md border border-border bg-card p-4 text-left text-base font-semibold transition-colors hover:border-primary hover:bg-accent"
              >
                <span>{tField(opt.label, lang)}</span>
                <ArrowRight className="h-5 w-5 shrink-0 text-primary" />
              </button>
            ))}

            {questionIndex > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setQuestionIndex((i) => Math.max(0, i - 1))}
              >
                <ArrowLeft className="h-4 w-4" /> {t("services.back")}
              </Button>
            )}
          </CardContent>
        </Card>
      ) : resolvedRoute ? (
        <div className="space-y-4">
          <Card className="border-primary bg-primary/5">
            <CardContent className="flex flex-wrap items-start justify-between gap-3 p-5">
              <div className="space-y-1">
                <span className="text-xs font-bold uppercase tracking-wider text-primary">
                  {t("services.recommendedRoute")}
                </span>
                <h2 className="text-lg font-bold">
                  {tField(resolvedRoute.titles, lang)}
                </h2>
                {resolvedRoute.summary && (
                  <p className="text-sm text-foreground/85">
                    {tField(resolvedRoute.summary, lang)}
                  </p>
                )}
              </div>
              {!preview && (
                <div className="flex items-center gap-2">
                  <ListenButton
                    label={t("tts.listen")}
                    text={`${tField(resolvedRoute.titles, lang)}. ${
                      resolvedRoute.summary ? tField(resolvedRoute.summary, lang) : ""
                    }`}
                  />
                  {(service.intakeQuestions ?? []).length > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setQuestionIndex(0);
                        setIntakeComplete(false);
                      }}
                    >
                      {t("services.changeAnswers")}
                    </Button>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {Array.isArray(resolvedRoute.prerequisites) &&
            resolvedRoute.prerequisites.length > 0 && (
            <Card className="border-warning-border bg-warning-bg/50">
              <CardHeader className="pb-2">
                <CardTitle className="text-base text-warning">
                  {t("services.prerequisites")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {resolvedRoute.prerequisites.map((preId, idx) => {
                  const label =
                    typeof preId === "string"
                      ? preId.replace(/_/g, " ").toUpperCase()
                      : String(preId ?? "");
                  return (
                    <Link
                      key={`${label}-${idx}`}
                      to={`/service/${typeof preId === "string" ? preId : ""}`}
                      className="flex items-center justify-between rounded-md border border-warning-border bg-card p-3 text-sm font-semibold hover:bg-accent"
                    >
                      <span>{label}</span>
                      <ArrowRight className="h-4 w-4 text-warning" />
                    </Link>
                  );
                })}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <FileCheck2 className="h-5 w-5 text-primary" />
                {t("services.documents")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {(Array.isArray(effectiveDocs) ? effectiveDocs : [])
                .filter(Boolean)
                .map((reqDoc, idx) => {
                  const docTypeKey =
                    typeof reqDoc.docType === "string" ? reqDoc.docType : "";
                  const dt = docTypes[docTypeKey];
                  return (
                    <div
                      key={`${docTypeKey}-${idx}`}
                      className="rounded-md border border-border p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm">
                          {dt ? tField(dt.names, lang) : docTypeKey}
                        </span>
                        <Badge variant={reqDoc.mandatory ? "default" : "outline"}>
                          {reqDoc.mandatory
                            ? t("services.mandatory")
                            : t("services.optional")}
                        </Badge>
                      </div>
                      {reqDoc.notes && (
                        <p className="mt-1 text-xs font-medium text-warning">
                          {tField(reqDoc.notes, lang)}
                        </p>
                      )}
                    </div>
                  );
                })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">{t("services.steps")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {(Array.isArray(resolvedRoute.steps) ? resolvedRoute.steps : [])
                .filter(Boolean)
                .map((step, idx) => (
                  <div key={step.id || idx} className="flex gap-3">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                    {preview ? idx + 1 : step.order}
                  </div>
                  <div className="space-y-0.5 text-sm">
                    <p className="font-semibold">{tField(step.title, lang)}</p>
                    <p className="text-muted-foreground">
                      {tField(step.detail, lang)}
                    </p>
                    {step.office && (
                      <p className="inline-flex items-center gap-1 text-xs font-medium text-primary">
                        <Building2 className="h-3.5 w-3.5" />
                        {tField(step.office, lang)}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Clock className="h-5 w-5 text-primary" />
                {t("services.fees")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p className="font-semibold">
                {resolvedRoute.fees?.amountLkr === 0
                  ? "Rs. 0 (Free)"
                  : typeof resolvedRoute.fees?.amountLkr === "number" &&
                      !Number.isNaN(resolvedRoute.fees.amountLkr)
                    ? `Rs. ${resolvedRoute.fees.amountLkr.toLocaleString()}`
                    : t("services.confirmLocally")}
              </p>
              {resolvedRoute.fees?.notes && (
                <p className="text-muted-foreground">
                  {tField(resolvedRoute.fees.notes, lang)}
                </p>
              )}
              <p className="text-xs font-medium text-foreground">
                {t("services.processingTime")}: {tField(resolvedRoute.processingTime, lang)}
              </p>
              {service.yearlyFields?.deadlineNote && (
                <p className="rounded-md border border-warning-border bg-warning-bg p-2.5 text-xs font-medium text-warning">
                  {tField(service.yearlyFields.deadlineNote, lang)}
                </p>
              )}
              {resolvedRoute.appointmentUrl && (
                <a
                  href={resolvedRoute.appointmentUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-primary underline"
                >
                  {t("services.officialPortal")}
                  <ExternalLink className="h-4 w-4" />
                </a>
              )}
            </CardContent>
          </Card>

          {!preview && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <MapPin className="h-5 w-5 text-primary" />
                {t("services.officeNotes")}
              </CardTitle>
                {isCitizen && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowTipForm((s) => !s)}
                  >
                    <MessageSquarePlus className="h-4 w-4" />
                    {t("services.addTip")}
                  </Button>
                )}
            </CardHeader>
            <CardContent className="space-y-3">
              {tipSuccess && (
                <div className="rounded-md border border-verified-border bg-verified-bg p-2.5 text-xs font-medium text-verified">
                  {t("services.tipSubmitted")}
                </div>
              )}

              {showTipForm && (
                <form
                  onSubmit={handleSubmitTip}
                  className="space-y-2.5 rounded-md border border-border bg-muted/40 p-3 text-sm"
                >
                  <input
                    required
                    value={tipDistrict}
                    onChange={(e) => setTipDistrict(e.target.value)}
                    placeholder="District (e.g. Kurunegala)"
                    className="h-10 w-full rounded-md border border-input bg-card px-3"
                  />
                  <input
                    required
                    value={tipOffice}
                    onChange={(e) => setTipOffice(e.target.value)}
                    placeholder="Office name (e.g. Kurunegala DS Office)"
                    className="h-10 w-full rounded-md border border-input bg-card px-3"
                  />
                  <textarea
                    required
                    rows={2}
                    value={tipText}
                    onChange={(e) => setTipText(e.target.value)}
                    placeholder="What should others know before going?"
                    className="w-full rounded-md border border-input bg-card p-3"
                  />
                  <Button type="submit" size="sm" disabled={tipSaving}>
                    {tipSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : t("services.submitTip")}
                  </Button>
                </form>
              )}

              {sortedOfficeNotes.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  {t("services.noOfficeNotes")}
                </p>
              ) : (
                sortedOfficeNotes.map((note) => {
                  const matchesProfile =
                    activeProfile?.walletFacts?.district?.toLowerCase() ===
                    note.district.toLowerCase();
                  return (
                    <div
                      key={note.id}
                      className={`rounded-md border p-3 text-sm ${
                        matchesProfile
                          ? "border-primary/40 bg-primary/5"
                          : "border-border bg-card"
                      }`}
                    >
                      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold">
                          {note.officeName} ({note.district})
                        </span>
                        <Badge
                          variant={
                            note.status === "verified" ? "verified" : "warning"
                          }
                        >
                          {note.status === "verified"
                            ? t("services.verifiedNote")
                            : t("services.communityTip")}
                        </Badge>
                      </div>
                      <p className="text-foreground/85">
                        {tField(note.note, lang)}
                      </p>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
          )}

          {(service.sources ?? []).length > 0 && (
            <div className="space-y-1 text-xs text-muted-foreground">
              <p className="font-semibold uppercase tracking-wide">
                {t("services.sources")}
              </p>
              {(service.sources ?? []).map((src, i) => (
                <a
                  key={i}
                  href={src.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 text-primary hover:underline"
                >
                  {src.title} <ExternalLink className="h-3 w-3" />
                </a>
              ))}
            </div>
          )}

          {!preview && startError && (
            <div className="rounded-md border border-danger-border bg-danger-bg p-3 text-xs font-medium text-danger">
              {startError}
            </div>
          )}

          {!preview && isCitizen && (
            <div className="sticky bottom-16 z-20 pt-2">
              <Button
                size="lg"
                className="w-full shadow-md"
                disabled={startingJourney || !activeProfile}
                onClick={handleStartJourney}
              >
                {startingJourney ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    {t("services.startJourney")}
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
