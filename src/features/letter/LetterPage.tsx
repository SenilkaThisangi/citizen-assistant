import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ArrowRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  Loader2,
  Mail
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CameraCapture } from "@/shared/CameraCapture";
import { ListenButton } from "@/shared/ListenButton";
import type { CompressedImage } from "@/lib/imageCompress";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LangContext";

interface LetterAnalysis {
  plainSummary: string;
  senderAuthority: string;
  deadlineDate?: string;
  urgency: "high" | "medium" | "low";
  actionItems: string[];
  matchedServiceId?: string;
}

export function LetterPage() {
  const { t } = useTranslation();
  const { lang } = useLang();
  const { getIdToken } = useAuth();
  const navigate = useNavigate();

  const [preview, setPreview] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<LetterAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleCapture(img: CompressedImage) {
    setPreview(img.dataUrl);
    setAnalyzing(true);
    setError(null);
    setResult(null);

    try {
      const token = await getIdToken();
      const res = await fetch("/api/analyze-letter", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          imageBase64: img.base64,
          mimeType: img.mimeType,
          lang
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Letter analysis failed");
      setResult(data.result as LetterAnalysis);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read letter");
    } finally {
      setAnalyzing(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold">
          <Mail className="h-5 w-5 text-primary" />
          {t("letter.heading")}
        </h1>
        <p className="text-sm text-muted-foreground">{t("letter.subtitle")}</p>
      </div>

      <Card>
        <CardContent className="space-y-3 p-4">
          <CameraCapture
            onCapture={handleCapture}
            disabled={analyzing}
            cameraLabel={analyzing ? t("letter.analyzing") : t("wallet.takePhoto")}
            uploadLabel={t("wallet.uploadPhoto")}
          />

          {preview && (
            <img
              src={preview}
              alt="Uploaded letter"
              className="max-h-48 w-full rounded-md border border-border object-contain bg-muted/30"
            />
          )}

          {analyzing && (
            <div className="flex items-center justify-center gap-2 py-4 text-sm font-medium text-primary">
              <Loader2 className="h-5 w-5 animate-spin" />
              {t("letter.analyzing")}
            </div>
          )}

          {error && (
            <div className="rounded-md border border-danger-border bg-danger-bg p-3 text-xs font-medium text-danger">
              {error}
            </div>
          )}
        </CardContent>
      </Card>

      {result && (
        <Card className="border-primary/30 shadow-md">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant={
                    result.urgency === "high"
                      ? "danger"
                      : result.urgency === "medium"
                        ? "warning"
                        : "verified"
                  }
                >
                  {result.urgency.toUpperCase()} URGENCY
                </Badge>
                {result.deadlineDate && (
                  <Badge variant="warning">
                    <CalendarClock className="h-3.5 w-3.5" />
                    {result.deadlineDate}
                  </Badge>
                )}
              </div>
              <ListenButton
                label={t("tts.listen")}
                text={`${result.plainSummary} ${result.actionItems.join(". ")}`}
              />
            </div>

            <CardTitle className="mt-2 flex items-center gap-1.5 text-base">
              <Building2 className="h-4 w-4 text-primary" />
              {result.senderAuthority}
            </CardTitle>
          </CardHeader>

          <CardContent className="space-y-4 text-sm">
            <p className="rounded-md bg-muted/50 p-3.5 leading-relaxed text-foreground">
              {result.plainSummary}
            </p>

            {result.actionItems.length > 0 && (
              <div className="space-y-2">
                <h3 className="font-bold text-foreground">
                  {t("letter.whatToDo")}
                </h3>
                <ul className="space-y-1.5">
                  {result.actionItems.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-verified" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {result.matchedServiceId && (
              <Button
                size="lg"
                className="w-full"
                onClick={() => navigate(`/service/${result.matchedServiceId}`)}
              >
                {t("letter.startMatchedService")}
                <ArrowRight className="h-4 w-4" />
              </Button>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
