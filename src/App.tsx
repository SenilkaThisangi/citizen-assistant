import { useState } from "react";
import { CheckCircle2, AlertTriangle, ShieldCheck, Sparkles, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { isFirebaseConfigured } from "@/config/firebase";

interface SmokeTestResult {
  ok: boolean;
  firebaseAdmin?: boolean;
  geminiFlash?: { ok: boolean; sample?: string; error?: string };
  groundingWithJson?: {
    ok: boolean;
    supportsCombined: boolean;
    sourcesCount?: number;
    error?: string;
  };
  error?: string;
}

export default function App() {
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<SmokeTestResult | null>(null);

  async function runSmokeTest() {
    setTesting(true);
    setResult(null);
    try {
      const res = await fetch("/api/test-gemini");
      const data = (await res.json()) as SmokeTestResult;
      setResult(data);
    } catch (err) {
      setResult({
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Could not reach /api/test-gemini. Run `npm run dev` to test API routes locally."
      });
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-primary text-primary-foreground shadow-sm">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-6 w-6" />
            <div>
              <h1 className="text-lg font-bold leading-tight">
                Citizen Service Assistant
              </h1>
              <p className="text-xs text-primary-foreground/80">
                Piece 0 · Foundation &amp; Smoke Test
              </p>
            </div>
          </div>
          <Badge variant="outline" className="border-white/30 bg-white/10 text-white">
            සිං | தமி | EN
          </Badge>
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-5 px-4 py-6">
        <Card>
          <CardHeader>
            <CardTitle>Environment Checklist</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between rounded-md border p-3">
              <span className="font-medium">Firebase Web Config (.env.local)</span>
              {isFirebaseConfigured ? (
                <Badge variant="verified">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Configured
                </Badge>
              ) : (
                <Badge variant="warning">
                  <AlertTriangle className="h-3.5 w-3.5" /> Missing VITE_FIREBASE_*
                </Badge>
              )}
            </div>

            <div className="rounded-md border bg-muted/40 p-3 space-y-1">
              <p className="font-semibold text-foreground">
                Typography check (Sinhala / Tamil / English):
              </p>
              <p>EN: Get it right before you go.</p>
              <p>SI: යන්න කලින් හරියටම දැනගන්න.</p>
              <p>TA: செல்வதற்கு முன் சரியாகத் தெரிந்துகொள்ளுங்கள்.</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Backend &amp; Gemini Grounding Smoke Test</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Tests Vercel <code>/api/test-gemini</code>: verifies{" "}
              <strong>Firebase Admin</strong>, <strong>Gemini Flash</strong>, and
              whether <strong>Google Search Grounding + JSON Schema</strong> work in
              one call or need a 2-step fallback.
            </p>

            <Button onClick={runSmokeTest} disabled={testing} className="w-full">
              {testing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Running smoke test...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" /> Run /api/test-gemini
                </>
              )}
            </Button>

            {result && (
              <pre className="overflow-x-auto rounded-md border bg-secondary p-4 text-xs text-secondary-foreground">
                {JSON.stringify(result, null, 2)}
              </pre>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
