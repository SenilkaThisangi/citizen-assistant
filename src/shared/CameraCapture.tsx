import { useRef, useState, type ChangeEvent } from "react";
import { Camera, Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { compressImageFile, type CompressedImage } from "@/lib/imageCompress";

interface CameraCaptureProps {
  onCapture: (img: CompressedImage) => void;
  onPdfCapture?: (pdf: { base64: string; mimeType: "application/pdf" }) => void;
  disabled?: boolean;
  cameraLabel?: string;
  uploadLabel?: string;
}

export function CameraCapture({
  onCapture,
  onPdfCapture,
  disabled,
  cameraLabel = "Take Photo",
  uploadLabel = "Upload Image"
}: CameraCaptureProps) {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [compressing, setCompressing] = useState(false);

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setCompressing(true);
    try {
      if (onPdfCapture && file.type === "application/pdf") {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result ?? ""));
          reader.onerror = () => reject(new Error("Could not read PDF file"));
          reader.readAsDataURL(file);
        });
        const base64 = dataUrl.split(",")[1] ?? "";
        onPdfCapture({ base64, mimeType: "application/pdf" });
      } else {
        const compressed = await compressImageFile(file);
        onCapture(compressed);
      }
    } finally {
      setCompressing(false);
    }
  }

  const isBusy = Boolean(disabled || compressing);

  return (
    <div className="flex flex-wrap gap-2">
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileChange}
        className="hidden"
      />
      <input
        ref={fileInputRef}
        type="file"
        accept={onPdfCapture ? "image/*,application/pdf" : "image/*"}
        onChange={handleFileChange}
        className="hidden"
      />

      <Button
        type="button"
        disabled={isBusy}
        onClick={() => cameraInputRef.current?.click()}
        className="flex-1"
      >
        {compressing ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Camera className="h-4 w-4" />
        )}
        {cameraLabel}
      </Button>

      <Button
        type="button"
        variant="outline"
        disabled={isBusy}
        onClick={() => fileInputRef.current?.click()}
        className="flex-1"
      >
        <Upload className="h-4 w-4" />
        {uploadLabel}
      </Button>
    </div>
  );
}
