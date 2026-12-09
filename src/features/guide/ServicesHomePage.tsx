import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { collection, getDocs, query, where } from "firebase/firestore";
import {
  Accessibility,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  Banknote,
  Briefcase,
  Building2,
  Car,
  CheckCircle2,
  CheckSquare,
  ExternalLink,
  GraduationCap,
  HeartHandshake,
  Home,
  IdCard,
  Loader2,
  Map,
  Package,
  Plane,
  Receipt,
  Scale,
  Search,
  Shield,
  ShoppingCart,
  Sparkles,
  Store,
  UserRound,
  Users,
  type LucideIcon
} from "lucide-react";
import { db } from "@/config/firebase";
import { useLang } from "@/context/LangContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  SERVICE_CATEGORIES,
  type CategoryCatalogItem
} from "@/data/serviceCategories";
import { tField, type ServiceRecord } from "@shared/schemas";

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

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  home: Home,
  shield: Shield,
  cash: Banknote,
  id: IdCard,
  plane: Plane,
  certificate: Award,
  car: Car,
  map: Map,
  receipt: Receipt,
  "building-store": Store,
  "heart-handshake": HeartHandshake,
  old: UserRound,
  wheelchair: Accessibility,
  school: GraduationCap,
  briefcase: Briefcase,
  checkbox: CheckSquare,
  scale: Scale,
  "shopping-cart": ShoppingCart,
  users: Users,
  package: Package,
  "building-community": Building2
};

export function ServicesHomePage() {
  const { t } = useTranslation();
  const { lang } = useLang();
  const navigate = useNavigate();

  const [services, setServices] = useState<ServiceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] =
    useState<CategoryCatalogItem | null>(null);

  const [globalQuery, setGlobalQuery] = useState("");
  const [categoryQuery, setCategoryQuery] = useState("");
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
        setServices(snap.docs.map((d) => d.data() as ServiceRecord));
      })
      .finally(() => setLoading(false));
  }, []);

  async function runServiceLookup(rawQuery: string) {
    const trimmed = rawQuery.trim();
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
      if (!res.ok) throw new Error(data.error || "Lookup failed");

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

  function handleGlobalSearch(e: FormEvent) {
    e.preventDefault();
    runServiceLookup(globalQuery);
  }

  function handleCategorySearch(e: FormEvent) {
    e.preventDefault();
    if (!selectedCategory || !categoryQuery.trim()) return;
    const dept = tField(selectedCategory.subtitle, "en");
    runServiceLookup(`${categoryQuery.trim()} (${dept})`);
  }

  function openCategory(cat: CategoryCatalogItem) {
    setSelectedCategory(cat);
    setCategoryQuery("");
    setUnverifiedResult(null);
    setSearchError(null);
  }

  const verifiedCategories = SERVICE_CATEGORIES.filter((c) => c.journeys);
  const aiGuideCategories = SERVICE_CATEGORIES.filter((c) => !c.journeys);

  const categoryServices = selectedCategory
    ? services.filter((s) => s.category === selectedCategory.id)
    : [];

  const lowerCatFilter = categoryQuery.trim().toLowerCase();
  const filteredCategoryServices = lowerCatFilter
    ? categoryServices.filter((s) =>
        `${tField(s.titles, lang)} ${s.titles.en} ${tField(s.summary, lang)}`
          .toLowerCase()
          .includes(lowerCatFilter)
      )
    : categoryServices;

  const filteredExamples = selectedCategory
    ? selectedCategory.services.filter((label) =>
        !lowerCatFilter ? true : label.toLowerCase().includes(lowerCatFilter)
      )
    : [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-foreground">
          {t("services.heading")}
        </h1>
        <p className="text-sm text-muted-foreground">{t("tagline")}</p>
      </div>

      {/* Global search bar — always goes straight to a specific service or AI guide */}
      <form onSubmit={handleGlobalSearch} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={globalQuery}
            onChange={(e) => setGlobalQuery(e.target.value)}
            placeholder={t("services.searchPlaceholder")}
            className="h-11 w-full rounded-md border border-input bg-card pl-10 pr-3 text-sm shadow-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
        <Button type="submit" disabled={searching || !globalQuery.trim()}>
          {searching ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            t("services.searchButton")
          )}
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
            <Badge variant="warning" className="w-fit">
              <AlertTriangle className="h-3.5 w-3.5" />
              {t("services.unverified")}
            </Badge>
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
                <ul className="mt-1 list-disc space-y-0.5 pl-5">
                  {unverifiedResult.groundedAnswer.requiredDocs.map((d, i) => (
                    <li key={i}>{d}</li>
                  ))}
                </ul>
              </div>
            )}

            {unverifiedResult.groundedAnswer.steps?.length > 0 && (
              <div>
                <h4 className="font-semibold">{t("services.steps")}</h4>
                <ol className="mt-1 list-decimal space-y-0.5 pl-5">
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

      {!selectedCategory ? (
        <div className="space-y-6">
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider text-primary">
                Verified Services &amp; Journeys
              </h2>
              <Badge variant="verified">
                <CheckCircle2 className="h-3 w-3" /> {verifiedCategories.length} Categories
              </Badge>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {verifiedCategories.map((cat) => {
                const Icon = CATEGORY_ICONS[cat.icon] ?? Building2;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => openCategory(cat)}
                    className="relative flex min-h-[156px] flex-col items-center justify-center gap-2.5 rounded-xl bg-primary px-4 py-6 text-center text-primary-foreground shadow-md transition-all hover:bg-primary/90 active:scale-[0.99]"
                  >
                    <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-verified-bg/95 px-2 py-0.5 text-[10px] font-bold text-verified">
                      <CheckCircle2 className="h-2.5 w-2.5" />
                      Verified
                    </span>
                    <Icon className="mt-2 h-11 w-11 text-white" strokeWidth={1.75} />
                    <div className="space-y-1">
                      <p className="text-base font-bold leading-snug text-white">
                        {tField(cat.title, lang)}
                      </p>
                      <p className="text-[11px] leading-snug text-white/75 line-clamp-2">
                        {tField(cat.subtitle, lang)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                More Government Departments
              </h2>
              <span className="inline-flex items-center gap-1 rounded-md border border-dashed border-[#5A5248] bg-white px-2.5 py-0.5 text-xs font-semibold text-[#5A5248]">
                <Sparkles className="h-3 w-3" /> AI Guide
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {aiGuideCategories.map((cat) => {
                const Icon = CATEGORY_ICONS[cat.icon] ?? Building2;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => openCategory(cat)}
                    className="flex min-h-[144px] flex-col items-center justify-center gap-2 rounded-xl bg-secondary px-3.5 py-5 text-center text-secondary-foreground shadow-sm transition-all hover:bg-secondary/90 active:scale-[0.99]"
                  >
                    <Icon className="h-10 w-10 text-white/95" strokeWidth={1.75} />
                    <div className="space-y-1">
                      <p className="text-sm font-bold leading-snug text-white">
                        {tField(cat.title, lang)}
                      </p>
                      <p className="text-[11px] leading-snug text-white/70 line-clamp-2">
                        {tField(cat.subtitle, lang)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      ) : (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => {
              setSelectedCategory(null);
              setCategoryQuery("");
            }}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            All Categories
          </button>

          <Card className="border-primary/25 bg-primary/5">
            <CardContent className="space-y-2 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-foreground">
                  {tField(selectedCategory.title, lang)}
                </h2>
                {selectedCategory.journeys ? (
                  <Badge variant="verified">
                    <CheckCircle2 className="h-3.5 w-3.5" /> {t("services.verified")}
                  </Badge>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-md border border-dashed border-[#5A5248] bg-white px-2.5 py-0.5 text-xs font-semibold text-[#5A5248]">
                    <Sparkles className="h-3.5 w-3.5" /> AI Guide · confirm locally
                  </span>
                )}
              </div>
              <p className="text-xs font-medium text-muted-foreground">
                {tField(selectedCategory.subtitle, lang)}
              </p>
              {selectedCategory.needsCheck && (
                <p className="rounded border border-warning-border bg-warning-bg px-2.5 py-1.5 text-xs font-medium text-warning">
                  {selectedCategory.needsCheck}
                </p>
              )}
            </CardContent>
          </Card>

          {/* Search inside the selected category */}
          <form onSubmit={handleCategorySearch} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                value={categoryQuery}
                onChange={(e) => setCategoryQuery(e.target.value)}
                placeholder={`Search in ${tField(selectedCategory.title, lang)}...`}
                className="h-11 w-full rounded-md border border-input bg-card pl-10 pr-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>
            <Button type="submit" disabled={searching || !categoryQuery.trim()}>
              {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : "Ask AI"}
            </Button>
          </form>

          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : (
            <div className="space-y-3">
              {filteredCategoryServices.map((svc) => (
                <Link key={svc.id} to={`/service/${svc.id}`} className="block">
                  <Card className="transition-colors hover:border-primary/60">
                    <CardContent className="flex items-start justify-between gap-3 p-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <Badge variant="verified">
                            <CheckCircle2 className="h-3 w-3" />
                            {t("services.verified")}
                          </Badge>
                          {svc.routes.length > 1 && (
                            <span className="text-xs text-muted-foreground">
                              {svc.routes.length} routes
                            </span>
                          )}
                        </div>
                        <h3 className="text-base font-bold text-foreground">
                          {tField(svc.titles, lang)}
                        </h3>
                        <p className="text-sm text-muted-foreground line-clamp-2">
                          {tField(svc.summary, lang)}
                        </p>
                      </div>
                      <ArrowRight className="mt-1 h-5 w-5 shrink-0 text-primary" />
                    </CardContent>
                  </Card>
                </Link>
              ))}

              {filteredExamples.length > 0 && (
                <div className="space-y-2 pt-1">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    {selectedCategory.journeys
                      ? "Quick Ask / Related Services"
                      : "Common Services (Opens AI Guide)"}
                  </p>
                  <div className="grid gap-2">
                    {filteredExamples.map((example) => (
                      <button
                        key={example}
                        type="button"
                        disabled={searching}
                        onClick={() =>
                          runServiceLookup(
                            `${example} (${tField(selectedCategory.subtitle, "en")})`
                          )
                        }
                        className="flex w-full items-center justify-between rounded-md border border-border bg-card px-4 py-3 text-left text-sm font-semibold text-foreground transition-colors hover:border-primary hover:bg-accent disabled:opacity-50"
                      >
                        <span>{example}</span>
                        <ArrowRight className="h-4 w-4 shrink-0 text-primary" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
