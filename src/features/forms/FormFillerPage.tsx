import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  Printer,
  Save,
  Sparkles
} from "lucide-react";
import { db } from "@/config/firebase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LangContext";
import { useProfiles } from "@/context/ProfileContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ListenButton } from "@/shared/ListenButton";
import { downloadPdfBytes, generateServicePdf } from "@/lib/pdfGenerator";
import { tField, type Journey, type WalletFacts } from "@shared/schemas";

interface FormFieldDef {
  key: string;
  labelEn: string;
  walletKey?: keyof WalletFacts;
  required?: boolean;
  placeholder?: string;
}

function getFieldsForService(serviceId: string): {
  formCode?: string;
  fields: FormFieldDef[];
} {
  if (serviceId === "gn_residence_character") {
    return {
      formCode: "FORM DS-4",
      fields: [
        { key: "fullNameEn", labelEn: "Full Name (English Block Letters)", walletKey: "fullNameEn", required: true },
        { key: "nicNumber", labelEn: "NIC Number", walletKey: "nicNumber", required: true },
        { key: "dob", labelEn: "Date of Birth", walletKey: "dob", placeholder: "YYYY-MM-DD" },
        { key: "address", labelEn: "Residential Address", walletKey: "address", required: true },
        { key: "gnDivision", labelEn: "Grama Niladhari Division", walletKey: "gnDivision", required: true },
        { key: "district", labelEn: "District", walletKey: "district", required: true },
        { key: "maritalStatus", labelEn: "Marital Status", walletKey: "maritalStatus", required: true },
        { key: "purpose", labelEn: "Purpose of Certificate", required: true, placeholder: "e.g. Local Police Report for Employment" },
        { key: "phone", labelEn: "Mobile Phone Number", walletKey: "phone" }
      ]
    };
  }

  if (serviceId === "pension_life_cert") {
    return {
      formCode: "LIFE CERTIFICATE",
      fields: [
        { key: "fullNameEn", labelEn: "Pensioner Full Name (with Initials)", walletKey: "fullNameEn", required: true },
        { key: "nicNumber", labelEn: "NIC Number (Mandatory)", walletKey: "nicNumber", required: true },
        { key: "pensionId", labelEn: "Pension Number", walletKey: "pensionId", required: true },
        { key: "dob", labelEn: "Date of Birth", walletKey: "dob" },
        { key: "address", labelEn: "Residential Address", walletKey: "address", required: true },
        { key: "phone", labelEn: "Mobile Phone Number (for SMS alerts)", walletKey: "phone", required: true },
        { key: "gnDivision", labelEn: "GN Division", walletKey: "gnDivision", required: true },
        { key: "district", labelEn: "District", walletKey: "district", required: true }
      ]
    };
  }

  return {
    fields: [
      { key: "fullNameEn", labelEn: "Full Name (English Block Letters)", walletKey: "fullNameEn", required: true },
      { key: "nicNumber", labelEn: "NIC Number", walletKey: "nicNumber", required: true },
      { key: "dob", labelEn: "Date of Birth", walletKey: "dob" },
      { key: "address", labelEn: "Residential Address", walletKey: "address", required: true },
      { key: "district", labelEn: "District", walletKey: "district" },
      { key: "phone", labelEn: "Mobile Phone Number", walletKey: "phone" }
    ]
  };
}

export function FormFillerPage() {
  const { profileId, journeyId } = useParams<{
    profileId: string;
    journeyId: string;
  }>();
  const { t } = useTranslation();
  const { lang } = useLang();
  const { user } = useAuth();
  const { profiles } = useProfiles();

  const [journey, setJourney] = useState<Journey | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [prefilledKeys, setPrefilledKeys] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const profile = profiles.find((p) => p.id === profileId);

  useEffect(() => {
    if (!db || !user || !profileId || !journeyId) {
      setLoading(false);
      return;
    }

    getDoc(
      doc(db, "users", user.uid, "profiles", profileId, "journeys", journeyId)
    )
      .then((snap) => {
        if (!snap.exists()) {
          setJourney(null);
          return;
        }
        const j = { ...(snap.data() as Journey), id: snap.id };
        setJourney(j);

        const def = getFieldsForService(j.serviceId);
        const facts = profile?.walletFacts ?? {};
        const initial: Record<string, string> = {};
        const autoFilled = new Set<string>();

        for (const f of def.fields) {
          if (j.formData?.[f.key]) {
            initial[f.key] = j.formData[f.key];
          } else if (f.walletKey && facts[f.walletKey]) {
            initial[f.key] = String(facts[f.walletKey]);
            autoFilled.add(f.key);
          } else {
            initial[f.key] = "";
          }
        }
        setValues(initial);
        setPrefilledKeys(autoFilled);
      })
      .finally(() => setLoading(false));
  }, [user, profileId, journeyId, profile]);

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!journey || !profileId) {
    return (
      <Card>
        <CardContent className="p-6 text-center space-y-3">
          <p className="font-semibold">Journey form not found.</p>
          <Link to="/journeys">
            <Button variant="outline">{t("journeys.heading")}</Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  const def = getFieldsForService(journey.serviceId);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!db || !user || !profileId || !journey) return;
    setSaving(true);
    setSavedNotice(false);
    try {
      const now = new Date().toISOString();
      const updatedSteps = journey.steps.map((s) =>
        s.type === "form"
          ? { ...s, done: true, doneAt: now, completedBy: "auto" as const }
          : s
      );
      await updateDoc(
        doc(db, "users", user.uid, "profiles", profileId, "journeys", journey.id),
        {
          formData: values,
          steps: updatedSteps
        }
      );
      setSavedNotice(true);
    } finally {
      setSaving(false);
    }
  }

  async function handleDownloadPdf() {
    if (!journey) return;
    const bytes = await generateServicePdf({
      title: tField(journey.serviceTitle, "en"),
      subtitle: tField(journey.routeTitle, "en"),
      formCode: def.formCode,
      profileName: profile?.displayName ?? "Applicant",
      fields: def.fields.map((f) => ({
        label: f.labelEn,
        value: values[f.key] ?? ""
      }))
    });
    const safeName = `${journey.serviceId}_${profile?.id ?? "form"}.pdf`;
    downloadPdfBytes(bytes, safeName);
  }

  const introSpeech = `${tField(journey.serviceTitle, lang)}. ${t("forms.subtitle")}`;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between print:hidden">
        <Link
          to={`/journey/${profileId}/${journey.id}`}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          {t("services.back")}
        </Link>

        <ListenButton text={introSpeech} label={t("tts.listen")} />
      </div>

      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="default">
            <FileText className="h-3 w-3" />
            {def.formCode ?? "APPLICATION FORM"}
          </Badge>
          {prefilledKeys.size > 0 && (
            <Badge variant="verified">
              <Sparkles className="h-3 w-3" />
              {t("forms.prefilledBadge", { count: prefilledKeys.size })}
            </Badge>
          )}
        </div>
        <h1 className="text-xl font-bold">
          {tField(journey.serviceTitle, lang)}
        </h1>
        <p className="text-sm text-muted-foreground">{t("forms.subtitle")}</p>
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{t("forms.fieldsHeading")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3.5">
            {def.fields.map((field) => (
              <label key={field.key} className="block space-y-1 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-foreground">
                    {field.labelEn}
                    {field.required && <span className="text-danger"> *</span>}
                  </span>
                  {prefilledKeys.has(field.key) && (
                    <span className="text-xs font-medium text-verified">
                      {t("forms.fromWallet")}
                    </span>
                  )}
                </div>
                <input
                  required={field.required}
                  value={values[field.key] ?? ""}
                  placeholder={field.placeholder}
                  onChange={(e) =>
                    setValues((prev) => ({
                      ...prev,
                      [field.key]: e.target.value
                    }))
                  }
                  className="h-11 w-full rounded-md border border-input bg-card px-3 text-sm font-medium focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </label>
            ))}
          </CardContent>
        </Card>

        {savedNotice && (
          <div className="flex items-center gap-2 rounded-md border border-verified-border bg-verified-bg p-3 text-xs font-semibold text-verified print:hidden">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {t("forms.savedNotice")}
          </div>
        )}

        <div className="flex flex-wrap gap-2 print:hidden">
          <Button type="submit" disabled={saving} className="flex-1">
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {t("forms.saveForm")}
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={handleDownloadPdf}
            className="flex-1"
          >
            <Download className="h-4 w-4" />
            {t("forms.downloadPdf")}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => window.print()}
          >
            <Printer className="h-4 w-4" />
            {t("forms.print")}
          </Button>
        </div>
      </form>
    </div>
  );
}
