import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import QRCode from "qrcode";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  X
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/context/AuthContext";

interface CounterTokenModalProps {
  profileId: string;
  journeyId: string;
  onClose: () => void;
}

interface PacketResponse {
  token: string;
  code6: string;
  tokenNumber: string;
  readinessStatus: "pre_verified" | "has_issues";
  missingDocTypes: string[];
  invalidDocTypes: string[];
  blockingMismatchesCount: number;
  expiresAt: string;
}

export function CounterTokenModal({
  profileId,
  journeyId,
  onClose
}: CounterTokenModalProps) {
  const { getIdToken, role } = useAuth();
  const navigate = useNavigate();
  const canViewOfficer = role === "officer" || role === "admin";

  const [loading, setLoading] = useState(true);
  const [packet, setPacket] = useState<PacketResponse | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function generate() {
      try {
        const idToken = await getIdToken();
        const res = await fetch("/api/create-officer-packet", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(idToken ? { Authorization: `Bearer ${idToken}` } : {})
          },
          body: JSON.stringify({ profileId, journeyId })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not create token");

        // QR holds only the short-lived session token (never personal data)
        const qr = await QRCode.toDataURL(data.token, {
          width: 220,
          margin: 1,
          color: { dark: "#0F2942", light: "#FFFFFF" }
        });

        if (active) {
          setPacket(data as PacketResponse);
          setQrDataUrl(qr);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to create token");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    generate();
    return () => {
      active = false;
    };
  }, [profileId, journeyId, getIdToken]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="relative w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-xl">
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="absolute right-4 top-4 rounded p-1 text-muted-foreground hover:bg-accent"
        >
          <X className="h-5 w-5" />
        </button>

        <h2 className="text-lg font-bold">Counter Handoff Token</h2>
        <p className="text-xs text-muted-foreground">
          Show this QR or 6-digit code to the officer at the counter. Expires in 24 hours.
        </p>

        {loading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
          </div>
        ) : error ? (
          <div className="mt-4 rounded-md border border-danger-border bg-danger-bg p-3 text-sm text-danger">
            {error}
          </div>
        ) : packet ? (
          <div className="mt-4 space-y-4 text-center">
            <div className="flex flex-col items-center gap-2">
              {packet.readinessStatus === "pre_verified" ? (
                <Badge variant="verified" className="px-3 py-1 text-sm">
                  <CheckCircle2 className="h-4 w-4" />
                  Token #{packet.tokenNumber} · Pre-Verified
                </Badge>
              ) : (
                <Badge variant="warning" className="px-3 py-1 text-sm">
                  <AlertTriangle className="h-4 w-4" />
                  Token #{packet.tokenNumber} · Draft (Issues Pending)
                </Badge>
              )}

              {packet.readinessStatus === "has_issues" && (
                <p className="rounded-md border border-warning-border bg-warning-bg p-2.5 text-left text-xs font-medium text-warning">
                  {packet.missingDocTypes.length > 0 &&
                    `Missing: ${packet.missingDocTypes.join(", ")}. `}
                  {packet.invalidDocTypes.length > 0 &&
                    `Needs attention: ${packet.invalidDocTypes.join(", ")}. `}
                  {packet.blockingMismatchesCount > 0 &&
                    `${packet.blockingMismatchesCount} unresolved mismatch(es) flagged.`}
                </p>
              )}
            </div>

            {qrDataUrl && (
              <div className="inline-block rounded-lg border border-border bg-white p-3">
                <img
                  src={qrDataUrl}
                  alt="Counter Token QR"
                  className="h-48 w-48"
                />
              </div>
            )}

            <div className="rounded-md bg-muted/60 py-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                6-Digit Counter Code
              </p>
              <p className="mt-0.5 font-mono text-2xl font-bold tracking-[0.25em] text-primary">
                {packet.code6}
              </p>
            </div>

            <div className="flex gap-2">
              {canViewOfficer ? (
                <Button
                  className="flex-1"
                  onClick={() => {
                    onClose();
                    navigate(`/officer?code=${packet.code6}`);
                  }}
                >
                  <ExternalLink className="h-4 w-4" />
                  Open in Officer View
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  className="flex-1"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(packet.code6);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    } catch {
                      // Clipboard unavailable
                    }
                  }}
                >
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied ? "Code Copied" : "Copy Code"}
                </Button>
              )}
              <Button variant="outline" onClick={onClose}>
                Close
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
