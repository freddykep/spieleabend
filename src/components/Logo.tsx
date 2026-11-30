type Variant = "main" | "compact" | "icon" | "winner";

/** Symbol: drei verbundene, aufsteigende Knoten (Zusammenarbeit → Wettbewerb → Fortschritt) auf Markant-Rot. */
function Mark({ size = 40, tone = "light" }: { size?: number; tone?: "light" | "dark" }) {
  const bg = tone === "light" ? "#EB002D" : "#FFFFFF";
  const fg = tone === "light" ? "#FFFFFF" : "#EB002D";
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <rect width="48" height="48" rx="12" fill={bg} />
      <path d="M10 35 L24 25 L38 13" stroke={fg} strokeWidth="3" strokeLinecap="round" fill="none" opacity=".55" />
      <circle cx="10" cy="35" r="5" fill={fg} opacity=".7" />
      <circle cx="24" cy="25" r="6" fill={fg} opacity=".85" />
      <circle cx="38" cy="13" r="7.5" fill={fg} />
    </svg>
  );
}

export function Logo({
  variant = "main",
  tone = "light",
  height = 40,
  className,
}: {
  variant?: Variant;
  /** light = für hellen Hintergrund, dark = für dunklen Hintergrund */
  tone?: "light" | "dark";
  height?: number;
  className?: string;
}) {
  const text = tone === "light" ? "#5A0037" : "#FFFFFF";
  const accent = tone === "light" ? "#EB002D" : "#FFE1E2";

  if (variant === "icon") return <span className={className}><Mark size={height} tone={tone} /></span>;

  if (variant === "compact") {
    return (
      <span className={className} style={{ display: "inline-flex", alignItems: "center", gap: height * 0.25 }}>
        <Mark size={height} tone={tone} />
        <span style={{ fontWeight: 800, fontSize: height * 0.5, letterSpacing: ".02em", color: text, lineHeight: 1 }}>
          MIPS <span style={{ color: accent }}>TP2</span>
        </span>
      </span>
    );
  }

  if (variant === "winner") {
    return (
      <span className={className} style={{ display: "inline-flex", flexDirection: "column", alignItems: "center", gap: height * 0.12 }}>
        <Mark size={height * 1.2} tone={tone} />
        <span style={{ fontWeight: 800, fontSize: height * 0.7, letterSpacing: ".08em", color: text, lineHeight: 1 }}>
          MIPS <span style={{ color: accent }}>TP2</span>
        </span>
        <span style={{ fontWeight: 700, fontSize: height * 0.26, letterSpacing: ".4em", color: accent, textTransform: "uppercase" }}>
          Spieleabend-Challenge
        </span>
      </span>
    );
  }

  return (
    <span className={className} style={{ display: "inline-flex", alignItems: "center", gap: height * 0.3 }}>
      <Mark size={height} tone={tone} />
      <span style={{ display: "flex", flexDirection: "column", lineHeight: 1 }}>
        <span style={{ fontWeight: 800, fontSize: height * 0.56, letterSpacing: ".03em", color: text }}>
          MIPS <span style={{ color: accent }}>TP2</span>
        </span>
        <span style={{ fontWeight: 600, fontSize: height * 0.2, letterSpacing: ".22em", color: text, opacity: 0.7, textTransform: "uppercase", marginTop: height * 0.08 }}>
          Spieleabend-Challenge
        </span>
      </span>
    </span>
  );
}
