import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  updateDoc
} from "firebase/firestore";
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Edit3,
  FileWarning,
  Loader2,
  RefreshCw,
  Save,
  ShieldAlert,
  Sparkles,
  Trash2
} from "lucide-react";
import { db } from "@/config/firebase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LangContext";
import { useProfiles } from "@/context/ProfileContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CameraCapture } from "@/shared/CameraCapture";
import type { CompressedImage } from "@/lib/imageCompress";
import { cn } from "@/lib/utils";
import {
  tField,
  type DocumentType,
  type WalletDocument
} from "@shared/schemas";

type WalletGroupKey = "identity" | "residence" | "civil" | "other";

const WALLET_GROUP_LABELS: Record<WalletGroupKey, string> = {
  identity: "Identity & Official IDs",
  residence: "Residence, GN & Address",
  civil: "Civil, Marital & Pension",
  other: "Other & Custom Documents"
};

function getWalletGroup(docType: string): WalletGroupKey {
  if (["nic", "passport", "icao_photo", "police_complaint"].includes(docType)) {
    return "identity";
  }
  if (["gn_residence_cert", "electoral_register", "utility_bill"].includes(docType)) {
    return "residence";
  }
  if (
    [
      "birth_cert",
      "unmarried_affidavit",
      "marriage_cert",
      "spouse_death_cert",
      "divorce_decree",
      "name_affidavit",
      "pension_letter"
    ].includes(docType)
  ) {
    return "civil";
  }
  return "other";
}

export function WalletPage() {
  const { t } = useTranslation();
  const { lang } = useLang();
  const { user, getIdToken } = useAuth();
  const { activeProfile } = useProfiles();

  const [docs, setDocs] = useState<WalletDocument[]>([]);
  const [docTypes, setDocTypes] = useState<Record<string, DocumentType>>({});
  const [loading, setLoading] = useState(true);
  const [groupFilter, setGroupFilter] = useState<"all" | WalletGroupKey>("all");

  const [expectedType, setExpectedType] = useState("");
  const [scanning, setScanning] = useState(false);
  const [checkingCross, setCheckingCross] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDocType, setEditDocType] = useState("");
  const [customTypeInput, setCustomTypeInput] = useState("");
  const [editDraft, setEditDraft] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!db) return;
    getDocs(collection(db, "documentTypes")).then((snap) => {
      const map: Record<string, DocumentType> = {};
      snap.docs.forEach((d) => {
        map[d.id] = d.data() as DocumentType;
      });
      setDocTypes(map);
    });
  }, []);

  useEffect(() => {
    if (!db || !user || !activeProfile) {
      setDocs([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const colRef = collection(
      db,
      "users",
      user.uid,
      "profiles",
      activeProfile.id,
      "documents"
    );
    return onSnapshot(colRef, (snap) => {
      const list = snap.docs
        .map((d) => ({ ...(d.data() as WalletDocument), id: d.id }))
        .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
      setDocs(list);
      setLoading(false);
    });
  }, [user, activeProfile]);

  async function runCrossCheck() {
    if (!activeProfile) return;
    setCheckingCross(true);
    setError(null);
    try {
      const token = await getIdToken();
      const res = await fetch("/api/cross-check", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ profileId: activeProfile.id })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Cross-check failed");
      setFeedback(
        data.mismatches?.length > 0
          ? t("wallet.crossCheckFound", { count: data.mismatches.length })
          : t("wallet.crossCheckClean")
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Cross-check failed");
    } finally {
      setCheckingCross(false);
    }
  }

  async function handleCapture(img: CompressedImage) {
    if (!activeProfile) return;
    setScanning(true);
    setError(null);
    setFeedback(null);

    try {
      const token = await getIdToken();
      const res = await fetch("/api/check-document", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          profileId: activeProfile.id,
          imageBase64: img.base64,
          mimeType: img.mimeType,
          ...(expectedType ? { expectedDocType: expectedType } : {})
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Document scan failed");

      const autoMsg =
        data.autoCompletedSteps > 0
          ? ` ${t("wallet.autoCompleted", { count: data.autoCompletedSteps })}`
          : "";
      setFeedback(`${t("wallet.scanSuccess")} (${img.sizeKb} KB).${autoMsg}`);
      setExpectedType("");

      if (docs.length >= 1) {
        await runCrossCheck();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Document scan failed");
    } finally {
      setScanning(false);
    }
  }

  function labelForDocType(id: string) {
    const dt = docTypes[id];
    return dt ? tField(dt.names, lang) : id.replace(/_/g, " ");
  }

  function startEditing(d: WalletDocument) {
    const clean: Record<string, string> = {};
    for (const [k, v] of Object.entries(d.extractedFields ?? {})) {
      if (typeof v === "string") clean[k] = v;
    }
    setEditDraft(clean);
    setEditTitle(d.customTitle ?? "");

    if (docTypes[d.docType]) {
      setEditDocType(d.docType);
      setCustomTypeInput("");
    } else {
      setEditDocType("__custom__");
      setCustomTypeInput(d.docType === "other" ? "" : d.docType.replace(/_/g, " "));
    }
    setEditingDocId(d.id);
  }

  async function saveEdits(docId: string) {
    if (!db || !user || !activeProfile) return;

    const finalDocType =
      editDocType === "__custom__"
        ? customTypeInput
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "_")
            .replace(/^_|_$/g, "") || "other"
        : editDocType;

    await updateDoc(
      doc(db, "users", user.uid, "profiles", activeProfile.id, "documents", docId),
      {
        customTitle: editTitle.trim(),
        docType: finalDocType,
        extractedFields: editDraft
      }
    );
    setEditingDocId(null);
  }

  async function handleDelete(docId: string) {
    if (!db || !user || !activeProfile) return;
    await Promise.all([
      deleteDoc(
        doc(db, "users", user.uid, "profiles", activeProfile.id, "documents", docId)
      ),
      deleteDoc(
        doc(db, "users", user.uid, "profiles", activeProfile.id, "documentBlobs", docId)
      )
    ]);
  }

  const groupedDocs = useMemo(() => {
    const groups: Record<WalletGroupKey, WalletDocument[]> = {
      identity: [],
      residence: [],
      civil: [],
      other: []
    };
    for (const d of docs) {
      groups[getWalletGroup(d.docType)].push(d);
    }
    return groups;
  }, [docs]);

  const visibleGroups = (Object.keys(WALLET_GROUP_LABELS) as WalletGroupKey[]).filter(
    (g) => (groupFilter === "all" || groupFilter === g) && groupedDocs[g].length > 0
  );

  const mismatches = activeProfile?.crossDocMismatches ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">{t("wallet.heading")}</h1>
          <p className="text-sm text-muted-foreground">
            {activeProfile?.displayName} · {t("wallet.subtitle")}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={checkingCross || docs.length < 2}
          onClick={runCrossCheck}
        >
          {checkingCross ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          {t("wallet.recheck")}
        </Button>
      </div>

      {mismatches.length > 0 && (
        <Card className="border-danger-border bg-danger-bg/60">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base text-danger">
              <AlertOctagon className="h-5 w-5 shrink-0" />
              {t("wallet.mismatchHeading", { count: mismatches.length })}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm">
            {mismatches.map((m, idx) => (
              <div
                key={idx}
                className="space-y-1.5 rounded-md border border-danger-border bg-card p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase text-danger">
                    {m.field}
                  </span>
                  <Badge variant="danger">{m.severity}</Badge>
                </div>
                <p className="text-foreground">{tField(m.message, lang)}</p>
                <div className="grid gap-1 rounded bg-muted/50 p-2 text-xs">
                  <p>
                    <strong>{labelForDocType(m.docA)}:</strong> {m.valueA}
                  </p>
                  <p>
                    <strong>{labelForDocType(m.docB)}:</strong> {m.valueB}
                  </p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{t("wallet.scanTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <select
            value={expectedType}
            onChange={(e) => setExpectedType(e.target.value)}
            className="h-10 w-full rounded-md border border-input bg-card px-3 text-sm"
          >
            <option value="">{t("wallet.autoDetectType")}</option>
            {Object.values(docTypes).map((dt) => (
              <option key={dt.id} value={dt.id}>
                {tField(dt.names, lang)}
              </option>
            ))}
          </select>

          <CameraCapture
            onCapture={handleCapture}
            disabled={scanning}
            cameraLabel={scanning ? t("wallet.analyzing") : t("wallet.takePhoto")}
            uploadLabel={t("wallet.uploadPhoto")}
          />

          <p className="text-xs text-muted-foreground">
            {t("wallet.privacyNote")}
          </p>

          {feedback && (
            <div className="flex items-center gap-2 rounded-md border border-verified-border bg-verified-bg p-2.5 text-xs font-medium text-verified">
              <Sparkles className="h-4 w-4 shrink-0" />
              {feedback}
            </div>
          )}

          {error && (
            <div className="rounded-md border border-danger-border bg-danger-bg p-2.5 text-xs font-medium text-danger">
              {error}
            </div>
          )}
        </CardContent>
      </Card>

      {docs.length > 0 && (
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setGroupFilter("all")}
            className={cn(
              "shrink-0 rounded-md border px-3 py-1 text-xs font-semibold transition-colors",
              groupFilter === "all"
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-foreground hover:bg-accent"
            )}
          >
            All ({docs.length})
          </button>
          {(Object.keys(WALLET_GROUP_LABELS) as WalletGroupKey[]).map((key) =>
            groupedDocs[key].length > 0 ? (
              <button
                key={key}
                type="button"
                onClick={() => setGroupFilter(key)}
                className={cn(
                  "shrink-0 rounded-md border px-3 py-1 text-xs font-semibold transition-colors",
                  groupFilter === key
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-foreground hover:bg-accent"
                )}
              >
                {WALLET_GROUP_LABELS[key].split(",")[0]} ({groupedDocs[key].length})
              </button>
            ) : null
          )}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : docs.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-center text-sm text-muted-foreground">
            {t("wallet.empty")}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-5">
          {visibleGroups.map((groupKey) => (
            <section key={groupKey} className="space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {WALLET_GROUP_LABELS[groupKey]}
              </h2>

              <div className="grid gap-3">
                {groupedDocs[groupKey].map((d) => {
                  const isEditing = editingDocId === d.id;
                  const entries = Object.entries(d.extractedFields ?? {}).filter(
                    ([k, v]) =>
                      k !== "nicNumberNormalised" &&
                      typeof v === "string" &&
                      v.trim()
                  );
                  const typeLabel = labelForDocType(d.docType);
                  const displayTitle = d.customTitle?.trim() || typeLabel;

                  return (
                    <Card key={d.id}>
                      <CardContent className="space-y-3 p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-sm font-bold">
                                {displayTitle}
                              </h3>
                              {d.status === "valid" && (
                                <Badge variant="verified">
                                  <CheckCircle2 className="h-3 w-3" /> Valid
                                </Badge>
                              )}
                              {d.status === "warning" && (
                                <Badge variant="warning">
                                  <AlertTriangle className="h-3 w-3" /> Warning
                                </Badge>
                              )}
                              {d.status === "expired" && (
                                <Badge variant="danger">
                                  <FileWarning className="h-3 w-3" /> Expired
                                </Badge>
                              )}
                              {d.status === "unreadable" && (
                                <Badge variant="danger">
                                  <ShieldAlert className="h-3 w-3" /> Unreadable
                                </Badge>
                              )}
                            </div>
                            {d.customTitle?.trim() && (
                              <p className="text-xs text-muted-foreground capitalize">
                                Type: {typeLabel}
                              </p>
                            )}
                          </div>

                          <div className="flex gap-1">
                            {!isEditing && (
                              <button
                                type="button"
                                aria-label="Edit document"
                                onClick={() => startEditing(d)}
                                className="rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                              >
                                <Edit3 className="h-4 w-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label="Delete document"
                              onClick={() => handleDelete(d.id)}
                              className="rounded p-1.5 text-muted-foreground hover:bg-danger-bg hover:text-danger"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        {isEditing ? (
                          <div className="space-y-2.5 rounded-md border border-border bg-muted/30 p-3 text-xs">
                            <label className="block space-y-1">
                              <span className="font-semibold">Document Name</span>
                              <input
                                value={editTitle}
                                placeholder={typeLabel}
                                onChange={(e) => setEditTitle(e.target.value)}
                                className="h-9 w-full rounded border border-input bg-card px-2.5 text-sm"
                              />
                            </label>

                            <label className="block space-y-1">
                              <span className="font-semibold">Category / Document Type</span>
                              <select
                                value={editDocType}
                                onChange={(e) => setEditDocType(e.target.value)}
                                className="h-9 w-full rounded border border-input bg-card px-2.5 text-sm"
                              >
                                {Object.values(docTypes).map((dt) => (
                                  <option key={dt.id} value={dt.id}>
                                    {tField(dt.names, lang)}
                                  </option>
                                ))}
                                <option value="__custom__">
                                  + Custom category / type...
                                </option>
                              </select>
                            </label>

                            {editDocType === "__custom__" && (
                              <label className="block space-y-1">
                                <span className="font-semibold">Custom Type Name</span>
                                <input
                                  value={customTypeInput}
                                  placeholder="e.g. Bank Statement, University Letter"
                                  onChange={(e) => setCustomTypeInput(e.target.value)}
                                  className="h-9 w-full rounded border border-input bg-card px-2.5 text-sm"
                                />
                              </label>
                            )}

                            {Object.entries(editDraft).map(([k, v]) => (
                              <label key={k} className="block space-y-1">
                                <span className="font-semibold capitalize">{k}</span>
                                <input
                                  value={v}
                                  onChange={(e) =>
                                    setEditDraft((prev) => ({
                                      ...prev,
                                      [k]: e.target.value
                                    }))
                                  }
                                  className="h-9 w-full rounded border border-input bg-card px-2.5 text-sm"
                                />
                              </label>
                            ))}

                            <div className="flex gap-2 pt-1">
                              <Button size="sm" onClick={() => saveEdits(d.id)}>
                                <Save className="h-3.5 w-3.5" /> Save
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setEditingDocId(null)}
                              >
                                Cancel
                              </Button>
                            </div>
                          </div>
                        ) : entries.length > 0 ? (
                          <dl className="grid grid-cols-1 gap-1.5 rounded-md bg-muted/40 p-3 text-xs sm:grid-cols-2">
                            {entries.map(([k, v]) => (
                              <div key={k}>
                                <dt className="font-semibold capitalize text-muted-foreground">
                                  {k}
                                </dt>
                                <dd className="font-medium text-foreground">{v}</dd>
                              </div>
                            ))}
                          </dl>
                        ) : null}

                        {d.issues?.length > 0 && (
                          <div className="space-y-1">
                            {d.issues.map((issue, idx) => (
                              <p
                                key={idx}
                                className="rounded border border-warning-border bg-warning-bg px-2.5 py-1.5 text-xs font-medium text-warning"
                              >
                                {tField(issue.message, lang)}
                              </p>
                            ))}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
