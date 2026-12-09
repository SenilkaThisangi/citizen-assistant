interface BatikStripProps {
  variant?: "header" | "divider";
  className?: string;
}

// Subtle repeating wax-resist diamond & lotus-dot strip
export function BatikStrip({
  variant = "header",
  className = ""
}: BatikStripProps) {
  const isHeader = variant === "header";
  const bg = isHeader ? "#162A57" : "transparent";
  const stroke = isHeader ? "#F5EBDD" : "#233D7B";
  const accent = isHeader ? "#E2A52F" : "#B5462F";
  const opacity = isHeader ? 0.55 : 0.28;

  return (
    <div
      aria-hidden="true"
      className={`w-full overflow-hidden ${isHeader ? "h-2.5" : "h-3"} ${className}`}
      style={{ backgroundColor: bg }}
    >
      <svg className="h-full w-full" preserveAspectRatio="none">
        <defs>
          <pattern
            id={`batik-${variant}`}
            width="28"
            height="12"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M0 6 L7 1 L14 6 L21 11 L28 6 M0 6 L7 11 L14 6 L21 1 L28 6"
              fill="none"
              stroke={stroke}
              strokeWidth="1.1"
              strokeOpacity={opacity}
            />
            <circle cx="7" cy="6" r="1.3" fill={accent} fillOpacity={0.85} />
            <circle cx="21" cy="6" r="1.3" fill={accent} fillOpacity={0.85} />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#batik-${variant})`} />
      </svg>
    </div>
  );
}
