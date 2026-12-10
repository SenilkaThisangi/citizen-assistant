import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { Html5Qrcode } from "html5-qrcode";
import {
  AlertOctagon,
  AlertTriangle,
  Camera,
  CheckCircle2,
  Loader2,
  QrCode,
  Sparkles,
  UserCheck
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LangContext";
import { tField, type OfficerPacket } from "@shared/schemas";

export function OfficerPage() {
  const { getIdToken } = useAuth();
  const { lang } = useLang();
  const [searchParams] = useSearchParams();

  const [code6, setCode6] = useState(searchParams.get("code") ?? "");
  const [loading, setLoading] = useState(false);
  const [packet, setPacket] = useState<OfficerPacket | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scanningQr, setScanningQr] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);

  const resolvePacket = useCallback(
    async (payload: { token?: string; code6?: string; demo?: boolean }) => {
      setLoading(true);
      setError(null);
      try {
        const idToken = await getIdToken();
        const res = await fetch("/api/resolve-officer-packet", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(idToken ? { Authorization: `Bearer ${idToken}` } : {})
          },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not load packet");
        setPacket(data.packet as OfficerPacket);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Lookup failed");
      } finally {
        setLoading(false);
      }
    },
    [getIdToken]
  );

  useEffect(() => {
    const initialCode = searchParams.get("code");
    const initialToken = searchParams.get("token");
    if (initialCode) {
      resolvePacket({ code6: initialCode });
    } else if (initialToken) {
      resolvePacket({ token: initialToken });
    }
  }, [searchParams, resolvePacket]);

  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, []);

  async function startQrScanner() {
    setError(null);
    setScanningQr(true);
    setTimeout(async () => {
      try {
        const scanner = new Html5Qrcode("officer-qr-reader");
        scannerRef.current = scanner;
        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          async (decodedText) => {
            await scanner.stop().catch(() => {});
            scannerRef.current = null;
            setScanningQr(false);
            resolvePacket({ token: decodedText });
          },
          () => {}
        );
      } catch {
        setScanningQr(false);
        setError("Camera unavailable. Enter the 6-digit counter code instead.");
      }
    }, 100);
  }

  async function stopQrScanner() {
    if (scannerRef.current) {
      await scannerRef.current.stop().catch(() => {});
      scannerRef.current = null;
    }
    setScanningQr(false);
  }

  function handleCodeSubmit(e: FormEvent) {
    e.preventDefault();
    if (!code6.trim()) return;
    resolvePacket({ code6: code6.trim() });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold">
            <UserCheck className="h-5 w-5 text-primary" />
            Officer Counter View
          </h1>
          <p className="text-sm text-muted-foreground">
            Scan a citizen&apos;s QR or enter their 6-digit counter code to inspect pre-checked documents.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={loading}
          onClick={() => resolvePacket({ demo: true })}
        >
          <Sparkles className="h-4 w-4" />
          Open Demo Packet
        </Button>
      </div>

      <Card>
        <CardContent className="space-y-3 p-4">
          <form onSubmit={handleCodeSubmit} className="flex gap-2">
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={code6}
              onChange={(e) => setCode6(e.target.value)}
              placeholder="Enter 6-digit code (e.g. 482910)"
              className="h-11 flex-1 rounded-md border border-input bg-card px-3 font-mono text-base tracking-widest"
            />
            <Button type="submit" disabled={loading || !code6.trim()}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Load"}
            </Button>
          </form>

          <div className="flex gap-2">
            {!scanningQr ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={startQrScanner}
              >
                <Camera className="h-4 w-4" />
                Scan QR with Camera
              </Button>
            ) : (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={stopQrScanner}
              >
                Stop Camera
              </Button>
            )}
          </div>

          {scanningQr && (
            <div
              id="officer-qr-reader"
              className="mx-auto max-w-xs overflow-hidden rounded-md border border-border"
            />
          )}

          {error && (
            <div className="rounded-md border border-danger-border bg-danger-bg p-3 text-xs font-medium text-danger">
              {error}
            </div>
          )}
        </CardContent>
      </Card>

      {packet ? (
        <div className="space-y-4">
          <Card className="border-primary/30">
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <QrCode className="h-5 w-5 text-primary" />
                  <CardTitle className="text-lg">
                    Token #{packet.tokenNumber} · {packet.snapshot.profileName}
                  </CardTitle>
                </div>
                {packet.readinessStatus === "pre_verified" ? (
                  <Badge variant="verified">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Pre-Verified
                  </Badge>
                ) : (
                  <Badge variant="warning">
                    <AlertTriangle className="h-3.5 w-3.5" /> Needs Officer Check
                  </Badge>
                )}
              </div>
              <p className="text-sm font-semibold text-foreground">
                {tField(packet.snapshot.serviceTitle, lang)}
              </p>
              <p className="text-xs text-muted-foreground">
                {tField(packet.snapshot.routeTitle, lang)} · Code {packet.code6}
              </p>
            </CardHeader>
          </Card>

          {packet.snapshot.mismatches.length > 0 && (
            <Card className="border-danger-border bg-danger-bg/50">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base text-danger">
                  <AlertOctagon className="h-5 w-5" />
                  Flagged Document Mismatches ({packet.snapshot.mismatches.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {packet.snapshot.mismatches.map((m, idx) => (
                  <div
                    key={idx}
                    className="rounded-md border border-danger-border bg-card p-3 space-y-1"
                  >
                    <p className="font-bold text-danger uppercase text-xs">
                      {m.field}
                    </p>
                    <p>{tField(m.message, lang)}</p>
                    <p className="text-xs text-muted-foreground">
                      {m.docA}: <strong>{m.valueA}</strong> vs {m.docB}:{" "}
                      <strong>{m.valueB}</strong>
                    </p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Pre-Filled Application Data</CardTitle>
            </CardHeader>
            <CardContent>
              {Object.keys(packet.snapshot.formData).length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No form fields submitted yet.
                </p>
              ) : (
                <dl className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
                  {Object.entries(packet.snapshot.formData).map(([k, v]) => (
                    <div key={k} className="rounded border border-border p-2.5">
                      <dt className="text-xs font-semibold uppercase text-muted-foreground">
                        {k}
                      </dt>
                      <dd className="font-semibold text-foreground">{v || "—"}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">
                Checked Documents ({packet.snapshot.documentStatuses.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              {packet.snapshot.documentStatuses.map((docItem, idx) => (
                <div
                  key={idx}
                  className="rounded-md border border-border p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold uppercase">
                      {docItem.docType.replace(/_/g, " ")}
                    </span>
                    <Badge
                      variant={
                        docItem.status === "valid"
                          ? "verified"
                          : docItem.status === "warning"
                            ? "warning"
                            : "danger"
                      }
                    >
                      {docItem.status}
                    </Badge>
                  </div>
                  {docItem.previewDataUrl && (
                    <img
                      src={docItem.previewDataUrl}
                      alt={docItem.docType}
                      className="max-h-36 w-full rounded border object-cover"
                    />
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
