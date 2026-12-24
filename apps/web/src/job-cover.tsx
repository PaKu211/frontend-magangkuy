import { useEffect, useState } from "react";
import { companyInitials, type FieldTheme, fieldTheme, safeCoverSrc } from "./job-media";

function Motif({ theme }: { theme: FieldTheme }) {
  switch (theme.motif) {
    case "grid":
      return (
        <svg viewBox="0 0 360 120" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
          <g stroke={theme.line} strokeOpacity="0.16" strokeWidth="1">
            <path d="M180 0v120M220 0v120M260 0v120M300 0v120M340 0v120" />
            <path d="M140 24h220M140 56h220M140 88h220" />
          </g>
          <rect
            x="218"
            y="22"
            width="44"
            height="36"
            rx="6"
            fill={theme.accent}
            fillOpacity="0.22"
          />
          <rect x="258" y="54" width="44" height="36" rx="6" fill={theme.line} fillOpacity="0.16" />
          <circle cx="300" cy="24" r="6" fill={theme.accent} fillOpacity="0.65" />
          <circle cx="220" cy="88" r="5" fill={theme.line} fillOpacity="0.5" />
        </svg>
      );
    case "waves":
      return (
        <svg viewBox="0 0 360 120" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
          <path
            d="M120 120c45-58 95-14 140-54s72-50 100-34v88Z"
            fill={theme.accent}
            fillOpacity="0.18"
          />
          <path
            d="M160 120c40-36 86-12 126-38s52-24 74-14v52Z"
            fill={theme.line}
            fillOpacity="0.2"
          />
          <circle
            cx="296"
            cy="34"
            r="16"
            stroke={theme.line}
            strokeOpacity="0.4"
            strokeWidth="2"
            fill="none"
          />
        </svg>
      );
    case "bars":
      return (
        <svg viewBox="0 0 360 120" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
          <g fill={theme.accent}>
            <rect x="210" y="72" width="18" height="48" rx="4" fillOpacity="0.28" />
            <rect x="238" y="54" width="18" height="66" rx="4" fillOpacity="0.38" />
            <rect x="266" y="64" width="18" height="56" rx="4" fillOpacity="0.25" />
            <rect x="294" y="34" width="18" height="86" rx="4" fillOpacity="0.48" />
            <rect x="322" y="20" width="18" height="100" rx="4" fillOpacity="0.32" />
          </g>
          <path
            d="M204 68l36-20 34 10 34-26 30-14"
            stroke={theme.line}
            strokeOpacity="0.55"
            strokeWidth="2"
            fill="none"
            strokeLinecap="round"
          />
        </svg>
      );
    case "nodes":
      return (
        <svg viewBox="0 0 360 120" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
          <g stroke={theme.line} strokeOpacity="0.32" strokeWidth="1.6">
            <path d="M210 86l46-42 52 24 38-40" fill="none" />
            <path d="M256 44l32 54" fill="none" />
          </g>
          <circle cx="210" cy="86" r="7" fill={theme.line} fillOpacity="0.38" />
          <circle cx="256" cy="44" r="10" fill={theme.accent} fillOpacity="0.45" />
          <circle cx="308" cy="68" r="8" fill={theme.line} fillOpacity="0.42" />
          <circle cx="346" cy="28" r="6" fill={theme.accent} fillOpacity="0.55" />
          <circle cx="288" cy="98" r="6" fill={theme.line} fillOpacity="0.3" />
        </svg>
      );
    case "pillars":
      return (
        <svg viewBox="0 0 360 120" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
          <g fill="none" stroke={theme.line} strokeOpacity="0.24" strokeWidth="1.5">
            <rect x="208" y="28" width="120" height="72" rx="8" />
            <path d="M236 28v72M268 28v72M300 28v72" />
          </g>
          <rect x="236" y="50" width="32" height="50" fill={theme.accent} fillOpacity="0.26" />
          <rect x="300" y="36" width="28" height="64" fill={theme.line} fillOpacity="0.18" />
        </svg>
      );
    case "hex":
      return (
        <svg viewBox="0 0 360 120" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
          <g fill="none" stroke={theme.line} strokeOpacity="0.25" strokeWidth="1.6">
            <polygon points="244,24 268,38 268,66 244,80 220,66 220,38" />
            <polygon points="292,50 316,64 316,92 292,106 268,92 268,64" />
            <polygon points="292,-4 316,10 316,38 292,52 268,38 268,10" />
          </g>
          <polygon
            points="292,50 316,64 316,92 292,106 268,92 268,64"
            fill={theme.accent}
            fillOpacity="0.22"
          />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 360 120" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
          <circle
            cx="296"
            cy="60"
            r="68"
            fill="none"
            stroke={theme.line}
            strokeOpacity="0.18"
            strokeWidth="1.5"
          />
          <circle
            cx="296"
            cy="60"
            r="44"
            fill="none"
            stroke={theme.accent}
            strokeOpacity="0.34"
            strokeWidth="1.5"
          />
          <circle cx="296" cy="60" r="18" fill={theme.accent} fillOpacity="0.24" />
          <circle cx="252" cy="60" r="5" fill={theme.line} fillOpacity="0.6" />
        </svg>
      );
  }
}

export function JobCover({
  src,
  field,
  company,
  size = "card",
  showField = true,
}: {
  src?: string | null | undefined;
  field?: string | null | undefined;
  company: string;
  size?: "card" | "detail" | "preview" | "compact";
  showField?: boolean;
}) {
  const safe = safeCoverSrc(src);
  const [failed, setFailed] = useState(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset error state when image URL changes
  useEffect(() => {
    setFailed(false);
  }, [safe]);

  const theme = fieldTheme(field);
  const showImage = Boolean(safe && !failed);
  const initials = companyInitials(company);

  return (
    <div
      className={`jobCover jobCover--${size}`}
      data-custom={showImage ? "true" : "false"}
      style={
        showImage
          ? undefined
          : { backgroundImage: `linear-gradient(125deg, ${theme.from}, ${theme.to})` }
      }
    >
      {showImage ? (
        <img
          src={safe ?? ""}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="jobCoverMotif" aria-hidden="true">
          <Motif theme={theme} />
        </div>
      )}
      <div className="jobCoverOverlay" aria-hidden="true">
        <span className="jobCoverMonogram">{initials}</span>
        {showField && <span className="jobCoverField">{theme.label}</span>}
      </div>
    </div>
  );
}
