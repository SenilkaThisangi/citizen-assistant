import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { collection, getDocs, query, where } from "firebase/firestore";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Search
} from "lucide-react";
import { db } from "@/config/firebase";
import { useLang } from "@/context/LangContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { tField, type ServiceCategory, type ServiceRecord } from "@shared/schemas";

interface UnverifiedGuideResult {
  groundedAnswer: {
    title: string;
    summary: string;
    requiredDocs: string[];
    steps: string[];
    office: string;
    feesNote: string;
  };
  sources: { title: string; url: string }[];
}

const CATEGORIES: { id: "all" | ServiceCategory; label: string }[] = [
  { id: "all", label: "All" },
  { id: "gn", label: "GN" },
  { id: "police", label: "Police" },
  { id: "pension", label: "Pension" },
  { id: "identity", label: "NIC" },
  { id: "travel", label: "Passport" },
  { id: "civil", label: "Birth Cert" }
];

export function ServicesHomePage() {
  const { t } = useTranslation();
  const { lang } = useLang();
  const navigate = useNavigate();

  const [services, setServices] = useState<ServiceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState<"all" | ServiceCategory>("all");

  const [searchText, setSearchText] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [unverifiedResult, setUnverifiedResult] =
    useState<UnverifiedGuideResult | null>(null);

  useEffect(() => {
    if (!db) {
      setLoading(false);
      return;
    }
    const q = query(collection(db, "services"), where("status", "==", "published"));
    getDocs(q)
      .then((snap) => {
        const list = snap.docs.map((d) => d.data() as ServiceRecord);
        setServices(list);
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleSearch(e: FormEvent) {
    e.preventDefault();
    const trimmed = searchText.trim();
    if (!trimmed) return;

    setSearching(true);
    setSearchError(null);
    setUnverifiedResult(null);

    try {
      const res = await fetch("/api/service-guide", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: trimmed, lang })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Lookup failed");
      }

      if (data.verificationStatus === "verified_kb" && data.serviceId) {
        navigate(`/service/${data.serviceId}`);
        return;
      }

      setUnverifiedResult({
        groundedAnswer: data.groundedAnswer,
        sources: data.sources ?? []
      });
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : "Search failed");
    } finally {
      setSearching(false);
    }
  }

  const filtered =
    category === "all"
      ? services
      : services.filter((s) => s.category === category);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-foreground">
          {t("services.heading")}
        </h1>
        <p className="text-sm text-muted-foreground">{t("tagline")}</p>
      </div>

      <form onSubmit={handleSearch} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder={t("services.searchPlaceholder")}
            className="h-11 w-full rounded-md border border-input bg-card pl-10 pr-3 text-sm shadow-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
        <Button type="submit" disabled={searching || !searchText.trim()}>
          {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : t("services.searchButton")}
        </Button>
      </form>

      {searchError && (
        <div className="rounded-md border border-danger-border bg-danger-bg p-3 text-sm text-danger">
          {searchError}
        </div>
      )}

      {unverifiedResult && (
        <Card className="border-warning-border bg-warning-bg/40">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge variant="warning">
                <AlertTriangle className="h-3.5 w-3.5" />
                {t("services.unverified")}
              </Badge>
            </div>
            <CardTitle className="mt-2">
              {unverifiedResult.groundedAnswer.title}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p className="rounded-md border border-warning-border bg-warning-bg p-2.5 text-xs font-medium text-warning">
              {t("services.unverifiedNotice")}
            </p>
            <p>{unverifiedResult.groundedAnswer.summary}</p>

            {unverifiedResult.groundedAnswer.requiredDocs?.length > 0 && (
              <div>
                <h4 className="font-semibold">{t("services.documents")}</h4>
                <ul className="mt-1 list-disc pl-5 space-y-0.5">
                  {unverifiedResult.groundedAnswer.requiredDocs.map((d, i) => (
                    <li key={i}>{d}</li>
                  ))}
                </ul>
              </div>
            )}

            {unverifiedResult.groundedAnswer.steps?.length > 0 && (
              <div>
                <h4 className="font-semibold">{t("services.steps")}</h4>
                <ol className="mt-1 list-decimal pl-5 space-y-0.5">
                  {unverifiedResult.groundedAnswer.steps.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ol>
              </div>
            )}

            <p className="text-xs text-muted-foreground">
              <strong>{unverifiedResult.groundedAnswer.office}</strong> ·{" "}
              {unverifiedResult.groundedAnswer.feesNote}
            </p>

            {unverifiedResult.sources.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {unverifiedResult.sources.map((src, i) => (
                  <a
                    key={i}
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary underline"
                  >
                    {src.title} <ExternalLink className="h-3 w-3" />
                  </a>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <div className="flex gap-2 overflow-x-auto pb-1">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategory(cat.id)}
            className={cn(
              "shrink-0 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors",
              category === cat.id
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-foreground hover:bg-accent"
            )}
          >
            {cat.id === "all" ? t("services.allCategories") : cat.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-10">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : (
        <div className="grid gap-3">
          {filtered.map((svc) => (
            <Link key={svc.id} to={`/service/${svc.id}`}>
              <Card className="transition-colors hover:border-primary/50">
                <CardContent className="flex items-start justify-between gap-3 p-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="verified">
                        <CheckCircle2 className="h-3 w-3" />
                        {t("services.verified")}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {svc.routes.length > 1
                          ? `${svc.routes.length} routes`
                          : ""}
                      </span>
                    </div>
                    <h2 className="text-base font-bold text-foreground">
                      {tField(svc.titles, lang)}
                    </h2>
                    <p className="text-sm text-muted-foreground line-clamp-2">
                      {tField(svc.summary, lang)}
                    </p>
                  </div>
                  <ArrowRight className="mt-1 h-5 w-5 shrink-0 text-primary" />
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
