import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import {
  useForm,
  useFieldArray,
  type Control,
  type UseFormRegister,
  type FieldErrors
} from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ServiceSchema,
  ServiceRouteSchema,
  ServiceStepSchema,
  type DocumentType,
  type ServiceRecord
} from "@shared/schemas";
import { ServicePage } from "../guide/ServicePage";

const TrilingualRequiredSchema = z.object({
  en: z.string().trim().min(1, "Required"),
  si: z.string().trim().min(1, "Required"),
  ta: z.string().trim().min(1, "Required")
});

const EditorStepSchema = ServiceStepSchema.extend({
  title: TrilingualRequiredSchema,
  detail: z.object({
    en: z.string().default(""),
    si: z.string().default(""),
    ta: z.string().default("")
  })
});

const EditorRouteSchema = ServiceRouteSchema.extend({
  titles: TrilingualRequiredSchema,
  steps: z.array(EditorStepSchema).min(1),
  fees: z.object({
    amountLkr: z.number().nonnegative().nullable(),
    notes: z.object({
      en: z.string().default(""),
      si: z.string().default(""),
      ta: z.string().default("")
    })
  }),
  processingTime: z.object({
    en: z.string().trim().min(1, "Required"),
    si: z.string().default(""),
    ta: z.string().default("")
  })
});

const EditorServiceSchema = ServiceSchema.extend({
  titles: TrilingualRequiredSchema,
  summary: TrilingualRequiredSchema,
  routes: z.array(EditorRouteSchema).min(1)
});

type Service = z.infer<typeof EditorServiceSchema>;

const CATEGORIES = [
  ["gn", "admin.categories.gn"],
  ["police", "admin.categories.police"],
  ["pension", "admin.categories.pension"],
  ["identity", "admin.categories.identity"],
  ["travel", "admin.categories.travel"],
  ["civil", "admin.categories.civil"],
  ["vehicles", "admin.categories.vehicles"],
  ["land", "admin.categories.land"],
  ["tax", "admin.categories.tax"],
  ["business", "admin.categories.business"],
  ["welfare", "admin.categories.welfare"],
  ["elders", "admin.categories.elders"],
  ["disability", "admin.categories.disability"],
  ["education", "admin.categories.education"],
  ["labour", "admin.categories.labour"],
  ["elections", "admin.categories.elections"],
  ["legal", "admin.categories.legal"],
  ["consumer", "admin.categories.consumer"],
  ["family", "admin.categories.family"],
  ["customs", "admin.categories.customs"],
  ["council", "admin.categories.council"]
] as const;

const STEP_TYPES = [
  ["document", "admin.editor.stepTypes.document"],
  ["form", "admin.editor.stepTypes.form"],
  ["visit", "admin.editor.stepTypes.visit"],
  ["manual", "admin.editor.stepTypes.manual"]
] as const;

function asLocalized(raw: unknown, fallbackEn = ""): { en: string; si: string; ta: string } {
  if (typeof raw === "string") {
    return { en: raw, si: "", ta: "" };
  }
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    en: typeof obj.en === "string" ? obj.en : fallbackEn,
    si: typeof obj.si === "string" ? obj.si : "",
    ta: typeof obj.ta === "string" ? obj.ta : ""
  };
}

export function normalizeDraftForEditor(input: unknown): ServiceRecord {
  const unwrapped = Array.isArray(input) ? input[0] : input;
  const raw = (
    unwrapped && typeof unwrapped === "object" ? unwrapped : {}
  ) as Record<string, unknown>;
  const titles = asLocalized(raw.titles, "Untitled Service");
  const summary = asLocalized(raw.summary, "");

  const rawRoutes = Array.isArray(raw.routes) && raw.routes.length > 0
    ? raw.routes
    : [
        {
          id: "main",
          when: {},
          titles,
          requiredDocuments: Array.isArray(raw.requiredDocuments) ? raw.requiredDocuments : [],
          steps: Array.isArray(raw.steps) ? raw.steps : [],
          fees: raw.fees,
          processingTime: raw.processingTime
        }
      ];

  const routes = rawRoutes.map((item, idx) => {
    const r = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
    const rawSteps = Array.isArray(r.steps) && r.steps.length > 0
      ? r.steps
      : [
          {
            id: "s1",
            order: 1,
            type: "manual",
            title: { en: "", si: "", ta: "" },
            detail: { en: "", si: "", ta: "" }
          }
        ];

    const steps = rawSteps.map((stepRaw, j) => {
      if (typeof stepRaw === "string") {
        return {
          id: `s${j + 1}`,
          order: j + 1,
          type: "manual" as const,
          title: { en: stepRaw, si: "", ta: "" },
          detail: { en: "", si: "", ta: "" }
        };
      }
      const s = (stepRaw && typeof stepRaw === "object" ? stepRaw : {}) as Record<string, unknown>;
      const stepType =
        s.type === "document" || s.type === "form" || s.type === "visit" || s.type === "manual"
          ? s.type
          : "manual";
      const stepTitle = asLocalized(s.title);
      const stepDetail = asLocalized(s.detail);
      return {
        id: typeof s.id === "string" && s.id.trim() ? s.id : `s${j + 1}`,
        order: j + 1,
        type: stepType as "document" | "form" | "visit" | "manual",
        ...(Array.isArray(s.docTypes)
          ? { docTypes: s.docTypes.filter((x): x is string => typeof x === "string" && Boolean(x)) }
          : {}),
        title: stepTitle,
        detail: stepDetail,
        ...(s.office ? { office: asLocalized(s.office) } : {})
      };
    });

    const rawDocs = Array.isArray(r.requiredDocuments) ? r.requiredDocuments : [];
    const requiredDocuments = rawDocs.map((docRaw) => {
      if (typeof docRaw === "string") {
        return { docType: docRaw || "nic", mandatory: true };
      }
      const d = (docRaw && typeof docRaw === "object" ? docRaw : {}) as Record<string, unknown>;
      return {
        docType: typeof d.docType === "string" && d.docType ? d.docType : "nic",
        mandatory: typeof d.mandatory === "boolean" ? d.mandatory : true,
        ...(typeof d.maxAgeDays === "number" && !Number.isNaN(d.maxAgeDays)
          ? { maxAgeDays: d.maxAgeDays }
          : {}),
        ...(d.notes ? { notes: asLocalized(d.notes) } : {})
      };
    });

    const rawFees = (r.fees && typeof r.fees === "object" ? r.fees : {}) as Record<string, unknown>;
    const parsedFee =
      typeof rawFees.amountLkr === "number" && !Number.isNaN(rawFees.amountLkr)
        ? rawFees.amountLkr
        : typeof rawFees.amountLkr === "string" &&
            rawFees.amountLkr.trim() !== "" &&
            !Number.isNaN(Number(rawFees.amountLkr))
          ? Number(rawFees.amountLkr)
          : null;

    const rawPrereqs = Array.isArray(r.prerequisites) ? r.prerequisites : [];
    const prerequisites = rawPrereqs
      .map((p) => {
        if (typeof p === "string") return p.trim();
        if (p && typeof p === "object") {
          const obj = p as Record<string, unknown>;
          if (typeof obj.id === "string") return obj.id.trim();
          if (typeof obj.serviceId === "string") return obj.serviceId.trim();
          if (typeof obj.title === "string") return obj.title.trim();
        }
        return "";
      })
      .filter(Boolean);

    const rawCondDocs = Array.isArray(r.conditionalDocuments) ? r.conditionalDocuments : [];
    const conditionalDocuments = rawCondDocs
      .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === "object"))
      .map((c) => ({
        when:
          c.when && typeof c.when === "object"
            ? Object.fromEntries(
                Object.entries(c.when as Record<string, unknown>).filter(
                  ([, v]) => typeof v === "string"
                ) as Array<[string, string]>
              )
            : {},
        docType: typeof c.docType === "string" && c.docType ? c.docType : "nic",
        mandatory: typeof c.mandatory === "boolean" ? c.mandatory : true,
        ...(c.notes ? { notes: asLocalized(c.notes) } : {})
      }));

    return {
      id: typeof r.id === "string" && r.id.trim() ? r.id : `route_${idx + 1}`,
      when:
        r.when && typeof r.when === "object"
          ? Object.fromEntries(
              Object.entries(r.when as Record<string, unknown>).filter(
                ([, v]) => typeof v === "string"
              ) as Array<[string, string]>
            )
          : {},
      titles: asLocalized(r.titles, titles.en),
      ...(r.summary ? { summary: asLocalized(r.summary) } : {}),
      prerequisites,
      requiredDocuments,
      conditionalDocuments,
      steps,
      fees: {
        amountLkr: parsedFee,
        notes: asLocalized(rawFees.notes, "Confirm locally before paying.")
      },
      processingTime: asLocalized(r.processingTime, "Varies by office"),
      ...(typeof r.appointmentUrl === "string" && /^https?:\/\//i.test(r.appointmentUrl)
        ? { appointmentUrl: r.appointmentUrl }
        : {}),
      ...(typeof r.formTemplateId === "string" && r.formTemplateId
        ? { formTemplateId: r.formTemplateId }
        : {})
    };
  });

  const validCategoryIds = new Set<string>(CATEGORIES.map(([id]) => id));
  const category =
    typeof raw.category === "string" && validCategoryIds.has(raw.category)
      ? (raw.category as ServiceRecord["category"])
      : "gn";

  const idSlug =
    typeof raw.id === "string" && raw.id.trim()
      ? raw.id.trim()
      : titles.en
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "_")
          .replace(/^_|_$/g, "") || `service_${Date.now()}`;

  const rawSources = Array.isArray(raw.sources) ? raw.sources : [];
  const sources = rawSources
    .map((src) => {
      if (typeof src === "string" && /^https?:\/\//i.test(src.trim())) {
        return { title: src.trim(), url: src.trim() };
      }
      const s = (src && typeof src === "object" ? src : {}) as Record<string, unknown>;
      const url = typeof s.url === "string" ? s.url.trim() : "";
      if (!url || !/^https?:\/\//i.test(url)) return null;
      return {
        title: typeof s.title === "string" && s.title.trim() ? s.title.trim() : url,
        url
      };
    })
    .filter((s): s is { title: string; url: string } => s !== null);

  const rawYearly =
    raw.yearlyFields && typeof raw.yearlyFields === "object"
      ? (raw.yearlyFields as Record<string, unknown>)
      : null;

  return {
    id: idSlug,
    status: raw.status === "published" ? "published" : "draft",
    category,
    titles,
    summary,
    intakeQuestions: Array.isArray(raw.intakeQuestions)
      ? (raw.intakeQuestions.filter(
          (q) =>
            q &&
            typeof q === "object" &&
            Array.isArray((q as Record<string, unknown>).options) &&
            ((q as Record<string, unknown>).options as unknown[]).length >= 2
        ) as ServiceRecord["intakeQuestions"])
      : [],
    routes,
    ...(rawYearly
      ? {
          yearlyFields: {
            ...(typeof rawYearly.deadline === "string" ? { deadline: rawYearly.deadline } : {}),
            ...(rawYearly.deadlineNote
              ? { deadlineNote: asLocalized(rawYearly.deadlineNote) }
              : {})
          }
        }
      : {}),
    sources,
    needsLocalConfirmation: Array.isArray(raw.needsLocalConfirmation)
      ? raw.needsLocalConfirmation.filter((x): x is string => typeof x === "string")
      : [],
    verifiedBy:
      typeof raw.verifiedBy === "string" && raw.verifiedBy.trim()
        ? raw.verifiedBy
        : "Admin AI Draft",
    verifiedAt:
      typeof raw.verifiedAt === "string" && raw.verifiedAt.trim()
        ? raw.verifiedAt
        : new Date().toISOString().slice(0, 10),
    version: typeof raw.version === "number" && raw.version > 0 ? raw.version : 1
  };
}

export function createBlankServiceDraft(): ServiceRecord {
  return {
    id: "new_service",
    status: "draft",
    category: "gn",
    titles: { en: "", si: "", ta: "" },
    summary: { en: "", si: "", ta: "" },
    intakeQuestions: [],
    routes: [
      {
        id: "standard",
        when: {},
        titles: { en: "", si: "", ta: "" },
        prerequisites: [],
        requiredDocuments: [{ docType: "nic", mandatory: true }],
        conditionalDocuments: [],
        steps: [
          {
            id: "s1",
            order: 1,
            type: "manual",
            title: { en: "", si: "", ta: "" },
            detail: { en: "", si: "", ta: "" }
          }
        ],
        fees: {
          amountLkr: null,
          notes: { en: "Confirm locally before paying.", si: "", ta: "" }
        },
        processingTime: { en: "", si: "", ta: "" }
      }
    ],
    sources: [],
    needsLocalConfirmation: [],
    verifiedBy: "Admin",
    verifiedAt: new Date().toISOString().slice(0, 10),
    version: 1
  };
}

function prepareForSave(values: Service, status: "draft" | "published"): ServiceRecord {
  const generatedId =
    values.titles.en
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "") || `service_${Date.now()}`;

  const cleanSources = (values.sources ?? [])
    .filter((s) => typeof s?.url === "string" && s.url.trim().length > 0)
    .map((s) => ({
      title: s.title?.trim() || s.url.trim(),
      url: s.url.trim()
    }));

  return {
    ...values,
    id:
      !values.id || values.id === "new_service"
        ? generatedId
        : values.id,
    status,
    sources: cleanSources,
    routes: values.routes.map((r) => ({
      ...r,
      fees: {
        amountLkr:
          r.fees.amountLkr !== null && !Number.isNaN(r.fees.amountLkr)
            ? r.fees.amountLkr
            : null,
        notes: {
          ...r.fees.notes,
          en: r.fees.notes.en.trim() || "Confirm locally before paying."
        }
      },
      steps: r.steps.map((s, i) => ({
        ...s,
        order: i + 1,
        detail: {
          ...s.detail,
          en: s.detail.en.trim() || s.title.en.trim() || "Follow office instructions."
        }
      }))
    }))
  };
}

export function ServiceEditor({
  draft,
  documentTypes,
  onPublish,
  onSaveDraft
}: {
  draft: ServiceRecord;
  documentTypes: DocumentType[];
  onPublish: (s: ServiceRecord) => Promise<void>;
  onSaveDraft: (s: ServiceRecord) => Promise<void>;
}) {
  const { t } = useTranslation();
  const {
    register,
    control,
    handleSubmit,
    watch,
    getValues,
    formState: { errors, isSubmitting }
  } = useForm<Service>({
    resolver: zodResolver(EditorServiceSchema) as any,
    defaultValues: draft as Service,
    mode: "onBlur"
  });

  const routes = useFieldArray({ control, name: "routes", keyName: "_key" });
  const sources = useFieldArray({ control, name: "sources", keyName: "_key" });
  const [activeRoute, setActiveRoute] = useState(0);
  const [savingDraft, setSavingDraft] = useState(false);
  const live = watch();

  const publish = handleSubmit(async (values) => {
    await onPublish(prepareForSave(values, "published"));
  });

  async function handleSaveDraft() {
    setSavingDraft(true);
    try {
      await onSaveDraft(prepareForSave(getValues(), "draft"));
    } finally {
      setSavingDraft(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <form onSubmit={publish} className="space-y-6">
        <ErrorSummary errors={errors} />

        <Section title={t("admin.editor.basicDetails")}>
          <LangInputs
            label={t("admin.editor.serviceName")}
            name="titles"
            register={register}
            errors={errors}
          />
          <LangInputs
            label={t("admin.editor.shortDescription")}
            name="summary"
            register={register}
            errors={errors}
            multiline
          />
          <Field label={t("admin.editor.category")}>
            <select {...register("category")} className="input w-full">
              {CATEGORIES.map(([v, l]) => (
                <option key={v} value={v}>
                  {t(l)}
                </option>
              ))}
            </select>
          </Field>
        </Section>

        <Section title={t("admin.editor.waysToApply")}>
          {routes.fields.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {routes.fields.map((r, i) => (
                <button
                  key={(r as any)._key ?? i}
                  type="button"
                  onClick={() => setActiveRoute(i)}
                  className={`chip ${i === activeRoute ? "border-indigo bg-indigo text-white" : ""}`}
                >
                  {getValues(`routes.${i}.titles.en` as any) || t("admin.editor.option", { number: i + 1 })}
                </button>
              ))}
            </div>
          )}
          {routes.fields.map((r, i) => (
            <div key={(r as any)._key ?? i} hidden={i !== activeRoute}>
              <RouteEditor
                index={i}
                control={control}
                register={register}
                errors={errors}
                documentTypes={documentTypes}
              />
            </div>
          ))}
        </Section>

        <Section title={t("admin.editor.informationSource")}>
          {sources.fields.length === 0 ? (
            <p className="hint">{t("admin.editor.noSource")}</p>
          ) : (
            <div className="space-y-2">
              {sources.fields.map((s, i) => {
                const liveUrl = live.sources?.[i]?.url;
                return (
                  <div key={(s as any)._key ?? i} className="space-y-1.5 rounded-lg border border-ink-line p-2.5">
                    <div className="flex items-center gap-2">
                      <input
                        {...register(`sources.${i}.title` as any)}
                        placeholder={t("admin.editor.sourceName")}
                        className="input flex-1"
                      />
                      <IconBtn label={t("admin.editor.removeSource")} onClick={() => sources.remove(i)}>
                        ✕
                      </IconBtn>
                    </div>
                    <input
                      {...register(`sources.${i}.url` as any)}
                      placeholder="https://www.gov.lk/..."
                      className="input w-full"
                    />
                    {liveUrl && /^https?:\/\//i.test(liveUrl) && (
                      <a
                        href={liveUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="block break-all text-xs text-indigo underline"
                      >
                        {t("admin.editor.openSource")} ↗
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          <button
            type="button"
            className="btn-link"
            onClick={() => sources.append({ title: "", url: "" })}
          >
            + {t("admin.editor.addSource")}
          </button>
          <p className="hint">
            {t("admin.editor.verifyBeforePublish")}
          </p>
        </Section>

        <details className="text-sm text-ink-muted">
          <summary className="cursor-pointer font-medium">
            {t("admin.editor.advanced")}
          </summary>
          <pre className="mt-2 max-h-80 overflow-auto rounded bg-ink p-3 text-xs text-cream">
            {JSON.stringify(live, null, 2)}
          </pre>
        </details>

        <div className="sticky bottom-4 z-20 flex gap-3 rounded-lg border border-ink-line bg-cream-light px-3 py-3 shadow-sm">
          <button
            type="button"
            className="btn-secondary flex-1"
            disabled={savingDraft || isSubmitting}
            onClick={handleSaveDraft}
          >
            {savingDraft ? t("admin.editor.saving") : t("admin.editor.saveDraft")}
          </button>
          <button
            type="submit"
            className="btn-primary flex-1"
            disabled={isSubmitting || savingDraft}
          >
            {isSubmitting ? t("admin.editor.publishing") : t("admin.editor.publish")}
          </button>
        </div>
      </form>

      <aside className="lg:sticky lg:top-20 lg:self-start">
        <p className="mb-2 rounded-lg bg-warn-bg px-3 py-2 text-sm font-medium text-warn-fg">
          {t("admin.editor.preview")}
        </p>
        <div className="max-h-[80vh] overflow-y-auto rounded-xl border border-ink-line bg-cream-light">
          <ServicePage
            service={live as ServiceRecord}
            preview
            documentTypes={documentTypes}
            previewRouteIndex={activeRoute}
          />
        </div>
      </aside>
    </div>
  );
}

function RouteEditor({
  index,
  control,
  register,
  errors,
  documentTypes
}: {
  index: number;
  control: Control<Service>;
  register: UseFormRegister<Service>;
  errors: FieldErrors<Service>;
  documentTypes: DocumentType[];
}) {
  const { t } = useTranslation();
  const docs = useFieldArray({
    control,
    name: `routes.${index}.requiredDocuments` as any,
    keyName: "_key"
  });
  const steps = useFieldArray({
    control,
    name: `routes.${index}.steps` as any,
    keyName: "_key"
  });
  const base = `routes.${index}`;

  const baseDocOptions =
    documentTypes.length > 0
      ? documentTypes.map((t) => ({
          id: t.id,
          label: t.names?.en || t.id
        }))
      : [
          { id: "nic", label: t("admin.editor.nationalId") },
          { id: "birth_cert", label: t("admin.editor.birthCertificate") },
          { id: "utility_bill", label: t("admin.editor.utilityBill") }
        ];

  const knownDocIds = new Set(baseDocOptions.map((o) => o.id));
  const extraDocOptions = docs.fields
    .map((d) => (d as any).docType)
    .filter((dt): dt is string => typeof dt === "string" && Boolean(dt) && !knownDocIds.has(dt))
    .map((dt) => ({ id: dt, label: dt.replace(/_/g, " ") }));
  const docOptions = [...baseDocOptions, ...extraDocOptions];

  return (
    <div className="space-y-5">
      <LangInputs
        label={t("admin.editor.optionName")}
        name={`${base}.titles`}
        register={register}
        errors={errors}
      />

      <div>
        <h4 className="text-sm font-semibold">{t("admin.editor.documentsNeeded")}</h4>
        {docs.fields.map((d, j) => (
          <div key={(d as any)._key ?? j} className="mt-2 flex flex-wrap items-center gap-2">
            <select
              {...register(`${base}.requiredDocuments.${j}.docType` as any)}
              className="input min-w-0 flex-1"
            >
              {docOptions.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
            <label className="flex items-center gap-1.5 text-sm">
              <input
                type="checkbox"
                {...register(`${base}.requiredDocuments.${j}.mandatory` as any)}
              />
              {t("admin.editor.required")}
            </label>
            <IconBtn label={t("admin.editor.removeDocument")} onClick={() => docs.remove(j)}>
              ✕
            </IconBtn>
          </div>
        ))}
        <button
          type="button"
          className="btn-link mt-2"
          onClick={() =>
            docs.append({
              docType: docOptions[0]?.id ?? "nic",
              mandatory: true
            })
          }
        >
          + {t("admin.editor.addDocument")}
        </button>
      </div>

      <div>
        <h4 className="text-sm font-semibold">{t("admin.editor.steps")}</h4>
        {steps.fields.map((s, j) => (
          <div
            key={(s as any)._key ?? j}
            className="mt-3 space-y-3 rounded-lg border border-ink-line bg-white p-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">{t("admin.editor.stepNumber", { number: j + 1 })}</span>
              <div className="flex gap-1">
                <IconBtn
                  label={t("admin.editor.moveUp")}
                  onClick={() => j > 0 && steps.move(j, j - 1)}
                >
                  ↑
                </IconBtn>
                <IconBtn
                  label={t("admin.editor.moveDown")}
                  onClick={() => j < steps.fields.length - 1 && steps.move(j, j + 1)}
                >
                  ↓
                </IconBtn>
                <IconBtn label={t("admin.editor.removeStep")} onClick={() => steps.remove(j)}>
                  ✕
                </IconBtn>
              </div>
            </div>
            <LangInputs
              label={t("admin.editor.whatToDo")}
              name={`${base}.steps.${j}.title`}
              register={register}
              errors={errors}
            />
            <Field label={t("admin.editor.stepType")}>
              <select
                {...register(`${base}.steps.${j}.type` as any)}
                className="input w-full"
              >
                {STEP_TYPES.map(([v, l]) => (
                  <option key={v} value={v}>
                    {t(l)}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        ))}
        <button
          type="button"
          className="btn-link mt-2"
          onClick={() =>
            steps.append({
              id:
                typeof crypto !== "undefined" && "randomUUID" in crypto
                  ? crypto.randomUUID()
                  : `step_${Date.now()}`,
              order: steps.fields.length + 1,
              type: "manual",
              title: { en: "", si: "", ta: "" },
              detail: { en: "", si: "", ta: "" }
            })
          }
        >
          + {t("admin.editor.addStep")}
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("admin.editor.fee")}>
          <input
            type="number"
            min={0}
            className="input w-full"
            {...register(`${base}.fees.amountLkr` as any, {
              setValueAs: (v) =>
                v === "" || v === null || v === undefined ? null : Number(v)
            })}
          />
        </Field>
        <Field label={t("admin.editor.processingTime")}>
          <input
            className="input w-full"
            {...register(`${base}.processingTime.en` as any)}
            placeholder={t("admin.editor.processingPlaceholder")}
          />
        </Field>
      </div>
    </div>
  );
}

function LangInputs({
  label,
  name,
  register,
  errors,
  multiline
}: {
  label: string;
  name: string;
  register: UseFormRegister<any>;
  errors: FieldErrors<any>;
  multiline?: boolean;
}) {
  const { t } = useTranslation();
  const langs = [
    ["en", "English"],
    ["si", "සිංහල"],
    ["ta", "தமிழ்"]
  ] as const;

  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">{label}</legend>
      {langs.map(([code, lang]) => {
        const Tag = multiline ? "textarea" : "input";
        const err = getError(errors, `${name}.${code}`);
        return (
          <label key={code} className="flex items-start gap-2">
            <span className="w-16 shrink-0 pt-2 text-xs text-ink-muted">{lang}</span>
            <div className="flex-1">
              <Tag
                {...register(`${name}.${code}`)}
                className={`input w-full ${err ? "border-bad-fg" : ""}`}
                rows={multiline ? 2 : undefined}
              />
              {err && <p className="mt-1 text-xs text-bad-fg">{plain(err, t)}</p>}
            </div>
          </label>
        );
      })}
    </fieldset>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4 rounded-xl border border-ink-line bg-white p-4">
      <h3 className="text-base font-semibold">{title}</h3>
      {children}
    </section>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium">{label}</span>
      {children}
    </label>
  );
}

function IconBtn({
  label,
  onClick,
  children
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="h-8 w-8 rounded border border-ink-line text-sm hover:bg-cream"
    >
      {children}
    </button>
  );
}

function ErrorSummary({ errors }: { errors: FieldErrors<Service> }) {
  const { t } = useTranslation();
  const list = flattenErrors(errors, t);
  if (!list.length) return null;
  return (
    <div role="alert" className="rounded-lg bg-bad-bg p-3 text-sm text-bad-fg">
      <p className="font-medium">
        {t("admin.editor.errorSummary", { count: list.length, unit: list.length === 1 ? t("admin.editor.thing") : t("admin.editor.things") })}
      </p>
      <ul className="mt-1 list-disc pl-5">
        {list.slice(0, 6).map((e, i) => (
          <li key={i}>{e}</li>
        ))}
      </ul>
    </div>
  );
}

function plain(message: string, t: TFunction): string {
  if (/required|at least 1 character/i.test(message)) return t("admin.editor.emptyField");
  if (/expected number/i.test(message)) return t("admin.editor.enterNumber");
  if (/at least 1 element|too_small/i.test(message)) return t("admin.editor.addAtLeastOne");
  if (/invalid url/i.test(message)) return t("admin.editor.validUrl");
  return message;
}

function getError(errors: any, path: string): string | undefined {
  return path.split(".").reduce((o, k) => o?.[k], errors)?.message;
}

function flattenErrors(errors: any, t: TFunction, prefix = ""): string[] {
  const out: string[] = [];
  for (const [k, v] of Object.entries(errors ?? {})) {
    if (!v) continue;
    const path = prefix ? `${prefix}.${k}` : k;
    if (typeof (v as any).message === "string") {
      out.push(`${prettyPath(path, t)}: ${plain((v as any).message, t)}`);
    } else if (typeof v === "object") {
      out.push(...flattenErrors(v, t, path));
    }
  }
  return out;
}

function prettyPath(p: string, t: TFunction): string {
  return p
    .replace(/routes\.(\d+)/, (_, n) => t("admin.editor.option", { number: +n + 1 }))
    .replace(/steps\.(\d+)/, (_, n) => t("admin.editor.step", { number: +n + 1 }))
    .replace(/requiredDocuments\.(\d+)/, (_, n) => t("admin.editor.document", { number: +n + 1 }))
    .replace(/\.titles?\.(en|si|ta)$/, ` ${t("admin.editor.serviceName")} ($1)`)
    .replace(/^titles?\.(en|si|ta)$/, `${t("admin.editor.serviceName")} ($1)`)
    .replace(/^summary\.(en|si|ta)$/, `${t("admin.editor.shortDescription")} ($1)`)
    .replace(/\(en\)$/, "(English)")
    .replace(/\(si\)$/, "(Sinhala)")
    .replace(/\(ta\)$/, "(Tamil)")
    .replace(/\.en$/, " (English)")
    .replace(/\.si$/, " (Sinhala)")
    .replace(/\.ta$/, " (Tamil)")
    .replace(/\./g, " › ");
}
