import { useEffect, useState, type FormEvent } from "react";

import {
  CheckCircle2,
  Loader2,
  Lock,
  Shield,
  Sparkles,
  Trash2,
  Upload
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CameraCapture } from "@/shared/CameraCapture";
import type { CompressedImage } from "@/lib/imageCompress";
import type { OfficeNote, ServiceRecord } from "@shared/schemas";

export function AdminPage() {
  const [pin, setPin] = useState("");
  const [unlocked, setUnlocked] = useState(false);

  const [mode, setMode] = useState<"url" | "text" | "image">("url");
  const [sourceUrl, setSourceUrl] = useState("");
  const [sourceText, setSourceText] = useState("");
  const [draftJson, setDraftJson] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [services, setServices] = useState<ServiceRecord[]>([]);
  const [pendingNotes, setPendingNotes] = useState<OfficeNote[]>([]);

  
async function loadAdminData() {
  setError(null);

  try {
    const res = await fetch("/api/admin-data", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ pin })
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || "Failed to load admin data");
    }

    setServices(data.services as ServiceRecord[]);
    setPendingNotes(data.pendingNotes as OfficeNote[]);
  } catch (err) {
    setError(
      err instanceof Error
        ? err.message
        : "Failed to load admin data"
    );
  }
}


  useEffect(() => {
    if (unlocked) {
      loadAdminData();
    }
  }, [unlocked]);

  function handleUnlock(e: FormEvent) {
    e.preventDefault();
    if (pin.trim() === "1234") {
      setUnlocked(true);
      setError(null);
    } else {
      setError("Incorrect PIN (demo PIN is 1234)");
    }
  }

  async function handleDraft(extra?: { imageBase64?: string; mimeType?: string }) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/draft-service", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pin,
          ...(mode === "url" ? { url: sourceUrl } : {}),
          ...(mode === "text" ? { text: sourceText } : {}),
          ...extra
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Drafting failed");
      setDraftJson(JSON.stringify(data.draft, null, 2));
      setMessage("AI draft generated. Review or edit the JSON below, then click Publish Live.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Drafting failed");
    } finally {
      setBusy(false);
    }
  }

  async function handlePublish() {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const parsed = JSON.parse(draftJson);
      const res = await fetch("/api/publish-service", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pin,
          action: "publish_service",
          service: parsed
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Publish failed");
      setMessage(`Service "${data.serviceId}" published live to /services.`);
      setDraftJson("");
      setSourceUrl("");
      setSourceText("");
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid JSON or publish failed");
    } finally {
      setBusy(false);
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
    const res = await fetch("/api/publish-service", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ pin, action, noteId })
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
    setError(
      err instanceof Error
        ? err.message
        : "Failed to update office note"
    );
  } finally {
    setBusy(false);
  }
}


  if (!unlocked) {
    return (
      <Card className="mx-auto max-w-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lock className="h-5 w-5 text-primary" />
            Admin Panel
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleUnlock} className="space-y-3">
            <p className="text-xs text-muted-foreground">
              Enter the hackathon demo PIN (<strong>1234</strong>) to onboard new services with AI.
            </p>
            <input
              type="password"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="Demo PIN"
              className="h-11 w-full rounded-md border border-input bg-card px-3"
            />
            {error && <p className="text-xs font-medium text-danger">{error}</p>}
            <Button type="submit" className="w-full">
              Unlock Admin
            </Button>
          </form>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold">
          <Shield className="h-5 w-5 text-primary" />
          Admin: Add Services with AI
        </h1>
        <p className="text-sm text-muted-foreground">
          Paste a gov.lk link, paste official text, or upload a circular — AI drafts a trilingual service record for review.
        </p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Draft New Service</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-2">
            {(["url", "text", "image"] as const).map((m) => (
              <Button
                key={m}
                type="button"
                size="sm"
                variant={mode === m ? "default" : "outline"}
                onClick={() => setMode(m)}
              >
                {m === "url" ? "gov.lk URL" : m === "text" ? "Paste Text" : "Image / Circular"}
              </Button>
            ))}
          </div>

          {mode === "url" && (
            <div className="flex gap-2">
              <input
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://www.gov.lk/..."
                className="h-11 flex-1 rounded-md border border-input bg-card px-3 text-sm"
              />
              <Button
                disabled={busy || !sourceUrl.trim()}
                onClick={() => handleDraft()}
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                Draft
              </Button>
            </div>
          )}

          {mode === "text" && (
            <div className="space-y-2">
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
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                Draft with AI
              </Button>
            </div>
          )}

          {mode === "image" && (
            <CameraCapture
              disabled={busy}
              onCapture={(img: CompressedImage) =>
                handleDraft({ imageBase64: img.base64, mimeType: img.mimeType })
              }
              cameraLabel="Capture Circular"
              uploadLabel="Upload Screenshot"
            />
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

          {draftJson && (
            <div className="space-y-2 pt-2">
              <label className="block text-xs font-bold uppercase text-muted-foreground">
                Editable Draft JSON (Validated by Zod on Publish)
              </label>
              <textarea
                rows={12}
                value={draftJson}
                onChange={(e) => setDraftJson(e.target.value)}
                className="w-full rounded-md border border-input bg-secondary p-3 font-mono text-xs text-secondary-foreground"
              />
              <Button disabled={busy} onClick={handlePublish} className="w-full">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                Approve &amp; Publish Live
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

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
        <CardHeader className="pb-2">
          <CardTitle className="text-base">
            Published Services ({services.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {services.map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between rounded border border-border px-3 py-2"
            >
              <span className="font-semibold">{s.titles.en}</span>
              <Badge variant="verified">v{s.version} · {s.verifiedAt}</Badge>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
