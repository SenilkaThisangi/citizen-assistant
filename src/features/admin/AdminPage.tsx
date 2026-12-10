import {
  Component,
  useCallback,
  useEffect,
  useState,
  type ErrorInfo,
  type FormEvent,
  type ReactNode
} from "react";
import {
  CheckCircle2,
  FilePlus2,
  Loader2,
  Pencil,
  Shield,
  Sparkles,
  Trash2,
  UserCheck,
  UserX,
  X
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/context/AuthContext";
import { CameraCapture } from "@/shared/CameraCapture";
import {
  ServiceEditor,
  createBlankServiceDraft,
  normalizeDraftForEditor
} from "./ServiceEditor";
import type { CompressedImage } from "@/lib/imageCompress";
import type {
  DocumentType,
  OfficeNote,
  ServiceRecord,
  UserRole
} from "@shared/schemas";

interface StaffUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  role: "officer" | "admin";
  isDemo: boolean;
}

class EditorErrorBoundary extends Component<
  { fallbackData: unknown; children: ReactNode },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[ServiceEditor crash]", error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="space-y-3 rounded-lg border border-danger-border bg-danger-bg p-4 text-sm text-danger">
          <p className="font-semibold">
            Could not open the visual editor: {this.state.error.message}
          </p>
          <pre className="max-h-72 overflow-auto rounded bg-ink p-3 text-xs text-cream">
            {JSON.stringify(this.props.fallbackData, null, 2)}
          </pre>
        </div>
      );
    }
    return this.props.children;
  }
}

export function AdminPage() {
  const { user, getIdToken } = useAuth();

  const [mode, setMode] = useState<"url" | "text" | "image" | "manual">("url");
  const [sourceUrl, setSourceUrl] = useState("");
  const [sourceText, setSourceText] = useState("");
  const [draftService, setDraftService] = useState<ServiceRecord | null>(null);
  const [draftKey, setDraftKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [services, setServices] = useState<ServiceRecord[]>([]);
  const [pendingNotes, setPendingNotes] = useState<OfficeNote[]>([]);
  const [documentTypes, setDocumentTypes] = useState<DocumentType[]>([]);
  const [staffUsers, setStaffUsers] = useState<StaffUser[]>([]);

  const [roleEmail, setRoleEmail] = useState("");
  const [roleTarget, setRoleTarget] = useState<UserRole>("officer");
  const [roleBusy, setRoleBusy] = useState(false);
  const [roleMessage, setRoleMessage] = useState<string | null>(null);
  const [roleError, setRoleError] = useState<string | null>(null);

  const loadAdminData = useCallback(async () => {
    setError(null);
    try {
      const token = await getIdToken();
      const res = await fetch("/api/admin-data", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        }
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to load admin data");
      }

      setServices(data.services as ServiceRecord[]);
      setPendingNotes(data.pendingNotes as OfficeNote[]);
      setDocumentTypes((data.documentTypes ?? []) as DocumentType[]);
      setStaffUsers((data.staffUsers ?? []) as StaffUser[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load admin data");
    }
  }, [getIdToken]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  async function handleDraft(extra?: { imageBase64?: string; mimeType?: string }) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const token = await getIdToken();
      const res = await fetch("/api/draft-service", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          ...(mode === "url" ? { url: sourceUrl } : {}),
          ...(mode === "text" ? { text: sourceText } : {}),
          ...extra
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Drafting failed");
      setDraftService(normalizeDraftForEditor(data.draft as Record<string, unknown>));
      setDraftKey((k) => k + 1);
      setMessage("Draft ready. Review the details below, then save or publish.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Drafting failed");
    } finally {
      setBusy(false);
    }
  }

  async function saveOrPublishService(
    service: ServiceRecord,
    action: "save_draft" | "publish_service"
  ) {
    setError(null);
    setMessage(null);
    try {
      const token = await getIdToken();
      const res = await fetch("/api/publish-service", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ action, service })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");

      if (action === "publish_service") {
        setMessage(`Service "${data.serviceId}" published live to /services.`);
        setDraftService(null);
        setSourceUrl("");
        setSourceText("");
      } else {
        setMessage(`Draft "${data.serviceId}" saved.`);
      }
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    }
  }

  async function handleNoteAction(
    noteId: string,
    action: "approve_note" | "reject_note"
  ) {
    setBusy(true);
    setError(null);
    setMessage(null);

    try {
      const token = await getIdToken();
      const res = await fetch("/api/publish-service", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ action, noteId })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update office note");
      }

      setMessage(
        action === "approve_note"
          ? "Office note approved successfully."
          : "Office note rejected successfully."
      );

      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update office note");
    } finally {
      setBusy(false);
    }
  }

  async function updateUserRole(payload: {
    email?: string;
    uid?: string;
    role: UserRole;
  }) {
    setRoleBusy(true);
    setRoleError(null);
    setRoleMessage(null);
    try {
      const token = await getIdToken();
      const res = await fetch("/api/set-user-role", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update role");
      }

      setRoleEmail("");
      setRoleMessage(
        `Updated ${data.email ?? data.uid} to "${data.role}". Ask them to sign out and sign in again to apply the new role.`
      );
      await loadAdminData();
    } catch (err) {
      setRoleError(err instanceof Error ? err.message : "Failed to update role");
    } finally {
      setRoleBusy(false);
    }
  }

  function handleRoleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!roleEmail.trim()) return;
    updateUserRole({ email: roleEmail.trim(), role: roleTarget });
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold">
          <Shield className="h-5 w-5 text-primary" />
          Add a new service
        </h1>
        <p className="text-sm text-muted-foreground">
          Share the official information, and AI will write the service guide for you to check.
        </p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Where&apos;s the information from?</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {(["url", "text", "image", "manual"] as const).map((m) => (
              <Button
                key={m}
                type="button"
                size="sm"
                variant={mode === m ? "default" : "outline"}
                onClick={() => setMode(m)}
              >
                {m === "url"
                  ? "Website link"
                  : m === "text"
                    ? "Paste text"
                    : m === "image"
                      ? "Upload a document"
                      : "Start from scratch"}
              </Button>
            ))}
          </div>

          {mode === "url" && (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">
                Paste a link to an official government page.
              </p>
              <div className="flex gap-2">
                <input
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder="https://www.gov.lk/..."
                  className="h-11 min-w-0 flex-1 rounded-md border border-input bg-card px-3 text-sm"
                />
                <Button
                  disabled={busy || !sourceUrl.trim()}
                  onClick={() => handleDraft()}
                >
                  {busy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  Draft
                </Button>
              </div>
            </div>
          )}

          {mode === "text" && (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">
                Copy and paste the requirements from an official source.
              </p>
              <textarea
                rows={4}
                value={sourceText}
                onChange={(e) => setSourceText(e.target.value)}
                placeholder="Paste official service instructions, documents, fees, and office details..."
                className="w-full rounded-md border border-input bg-card p-3 text-sm"
              />
              <Button
                disabled={busy || !sourceText.trim()}
                onClick={() => handleDraft()}
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                Draft with AI
              </Button>
            </div>
          )}

          {mode === "image" && (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">
                A photo or PDF of a circular, form or notice.
              </p>
              <CameraCapture
                disabled={busy}
                onCapture={(img: CompressedImage) =>
                  handleDraft({ imageBase64: img.base64, mimeType: img.mimeType })
                }
                onPdfCapture={(pdf) =>
                  handleDraft({ imageBase64: pdf.base64, mimeType: pdf.mimeType })
                }
                cameraLabel="Take photo"
                uploadLabel="Upload file"
              />
            </div>
          )}

          {mode === "manual" && (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">
                Write a new service guide yourself without using AI.
              </p>
              <Button
                type="button"
                disabled={busy}
                onClick={() => {
                  setError(null);
                  setMessage(null);
                  setDraftService(createBlankServiceDraft());
                  setDraftKey((k) => k + 1);
                }}
              >
                <FilePlus2 className="h-4 w-4" />
                Open blank form
              </Button>
            </div>
          )}

          {message && (
            <div className="rounded-md border border-verified-border bg-verified-bg p-2.5 text-xs font-medium text-verified">
              {message}
            </div>
          )}

          {error && (
            <div className="rounded-md border border-danger-border bg-danger-bg p-2.5 text-xs font-medium text-danger">
              {error}
            </div>
          )}
        </CardContent>
      </Card>

      {draftService && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-ink-line bg-card px-4 py-3 shadow-sm">
            <h2 className="text-base font-bold">Review &amp; edit draft</h2>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setDraftService(null)}
              className="border-danger-border bg-danger-bg/60 font-semibold text-danger shadow-sm hover:bg-danger-bg hover:text-danger"
            >
              <X className="h-4 w-4" /> Close editor
            </Button>
          </div>
          <EditorErrorBoundary
            key={`boundary-${draftService.id}-${draftKey}`}
            fallbackData={draftService}
          >
            <ServiceEditor
              key={`${draftService.id}-${draftKey}`}
              draft={draftService}
              documentTypes={documentTypes}
              onSaveDraft={(s) => saveOrPublishService(s, "save_draft")}
              onPublish={(s) => saveOrPublishService(s, "publish_service")}
            />
          </EditorErrorBoundary>
        </div>
      )}

      {pendingNotes.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">
              Pending Community Office Tips ({pendingNotes.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {pendingNotes.map((n) => (
              <div
                key={n.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border p-3 text-sm"
              >
                <div>
                  <p className="font-semibold">
                    {n.officeName} ({n.district}) — {n.serviceId}
                  </p>
                  <p className="text-xs text-muted-foreground">{n.note.en}</p>
                </div>
                <div className="flex gap-1.5">
                  <Button
                    size="sm"
                    onClick={() => handleNoteAction(n.id, "approve_note")}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleNoteAction(n.id, "reject_note")}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <UserCheck className="h-4 w-4 text-primary" />
            Staff &amp; Roles
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Assign Officer or Admin access by Google email. The person must sign in with Google once first, then sign out and back in after you update their role.
          </p>

          <form onSubmit={handleRoleSubmit} className="flex flex-col gap-2 sm:flex-row">
            <input
              type="email"
              value={roleEmail}
              onChange={(e) => setRoleEmail(e.target.value)}
              placeholder="officer@example.gov.lk"
              className="h-10 flex-1 rounded-md border border-input bg-card px-3 text-sm"
            />
            <select
              value={roleTarget}
              onChange={(e) => setRoleTarget(e.target.value as UserRole)}
              className="h-10 rounded-md border border-input bg-card px-3 text-sm"
            >
              <option value="officer">Officer</option>
              <option value="admin">Admin</option>
              <option value="citizen">Citizen (Revoke)</option>
            </select>
            <Button type="submit" disabled={roleBusy || !roleEmail.trim()}>
              {roleBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Update Role"}
            </Button>
          </form>

          {roleMessage && (
            <div className="rounded-md border border-verified-border bg-verified-bg p-2.5 text-xs font-medium text-verified">
              {roleMessage}
            </div>
          )}

          {roleError && (
            <div className="rounded-md border border-danger-border bg-danger-bg p-2.5 text-xs font-medium text-danger">
              {roleError}
            </div>
          )}

          {staffUsers.length > 0 && (
            <div className="space-y-1.5 pt-1">
              {staffUsers.map((s) => (
                <div
                  key={s.uid}
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-border px-3 py-2 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold">
                      {s.email ?? s.displayName ?? s.uid}
                    </p>
                    {s.displayName && s.email && (
                      <p className="truncate text-xs text-muted-foreground">
                        {s.displayName}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={s.role === "admin" ? "verified" : "default"}>
                      {s.role}
                      {s.isDemo ? " · demo" : ""}
                    </Badge>
                    {!s.isDemo && s.uid !== user?.uid && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={roleBusy}
                        onClick={() => updateUserRole({ uid: s.uid, role: "citizen" })}
                      >
                        <UserX className="h-3.5 w-3.5" />
                        Revoke
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">
            Services ({services.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {services.map((s) => (
            <div
              key={s.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded border border-border px-3 py-2"
            >
              <span className="font-semibold">{s.titles.en}</span>
              <div className="flex items-center gap-2">
                <Badge variant={s.status === "draft" ? "warning" : "verified"}>
                  {s.status === "draft" ? "Draft" : `v${s.version} · ${s.verifiedAt}`}
                </Badge>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setDraftService(
                      normalizeDraftForEditor(s as unknown as Record<string, unknown>)
                    );
                    setDraftKey((k) => k + 1);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
