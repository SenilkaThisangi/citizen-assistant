import { cn } from "@/lib/utils";

interface LogoProps {
  size?: "sm" | "md" | "lg";
  layout?: "row" | "stack";
  showWordmark?: boolean;
  className?: string;
}

const SIZES = {
  sm: { lamp: "h-[28px]", wordmark: "h-[20px]" },
  md: { lamp: "h-[36px]", wordmark: "h-[24px]" },
  lg: { lamp: "h-[72px]", wordmark: "h-[44px]" }
} as const;

export function Logo({
  size = "md",
  layout = "row",
  showWordmark = true,
  className
}: LogoProps) {
  const { lamp, wordmark } = SIZES[size];

  return (
    <span
      aria-label="Ekawara"
      className={cn(
        "inline-flex items-center",
        layout === "stack" ? "flex-col gap-3" : "flex-row gap-2",
        className
      )}
    >
      <img
        src="/brand/ekawara-logo.svg"
        alt=""
        className={cn(lamp, "w-auto shrink-0")}
      />
      {showWordmark && (
        <img
          src="/brand/ekawara-wordmark@1x.png"
          srcSet="/brand/ekawara-wordmark@1x.png 1x, /brand/ekawara-wordmark.png 2x"
          alt=""
          className={cn(wordmark, "w-auto shrink-0")}
        />
      )}
    </span>
  );
}
