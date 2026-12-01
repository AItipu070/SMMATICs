import { useState } from 'react';
import type { VisualTreatment } from '../types';

interface AtelierVisualProps {
  name: string;
  material: string;
  origin: string;
  sku: string;
  imageUrl?: string;
  visualTreatment: VisualTreatment;
  className?: string;
  zoomOnHover?: boolean;
}

export function AtelierVisual({
  name,
  material,
  origin,
  sku,
  imageUrl,
  visualTreatment,
  className = '',
  zoomOnHover = true,
}: AtelierVisualProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const isPhoto =
    Boolean(imageUrl) &&
    !imgFailed &&
    (visualTreatment === 'photo-full' ||
      visualTreatment === 'photo-left' ||
      visualTreatment === 'photo-right');

  if (isPhoto && imageUrl) {
    let focalClass = 'object-center';
    let scaleClass = zoomOnHover ? 'group-hover:scale-[1.03]' : '';

    if (visualTreatment === 'photo-left') {
      focalClass = 'object-[18%_55%] scale-[1.28]';
      scaleClass = zoomOnHover ? 'group-hover:scale-[1.32]' : '';
    } else if (visualTreatment === 'photo-right') {
      focalClass = 'object-[84%_48%] scale-[1.32]';
      scaleClass = zoomOnHover ? 'group-hover:scale-[1.36]' : '';
    }

    return (
      <div className={`relative overflow-hidden bg-[#EFECE5] ${className}`}>
        <img
          src={imageUrl}
          alt={`${name} — ${material}`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className={`h-full w-full object-cover transition-transform duration-500 ease-out ${focalClass} ${scaleClass}`}
        />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden bg-[#EFECE5] flex items-center justify-center select-none ${className}`}
    >
      {/* Subtle architectural paper grain & gallery light vignette */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at 32% 24%, rgba(255,255,255,0.65) 0%, rgba(239,236,229,0.2) 55%, rgba(212,204,191,0.38) 100%)',
        }}
      />

      {/* Hairline museum plate frame */}
      <div className="absolute inset-3.5 border border-[#0B0D11]/[0.07] pointer-events-none" />

      {/* Quiet archival plate coordinates */}
      <div className="absolute top-5 left-5 right-5 flex items-center justify-between text-[10px] font-mono tracking-[0.12em] text-[#6B7280] pointer-events-none">
        <span>{sku}</span>
        <span>{origin}</span>
      </div>

      {/* Bespoke sculptural architectural silhouette */}
      <div
        className={`relative z-10 w-[72%] h-[62%] flex items-center justify-center transition-transform duration-500 ease-out ${
          zoomOnHover ? 'group-hover:scale-[1.03]' : ''
        }`}
      >
        <ArchitecturalSilhouette treatment={visualTreatment} />
      </div>

      {/* Subtle material swatch footer inside plate */}
      <div className="absolute bottom-5 left-5 right-5 flex items-center justify-between text-[11px] text-[#6B7280] pointer-events-none">
        <span className="truncate max-w-[72%]">{material}</span>
        <span className="flex items-center gap-1.5 shrink-0">
          <MaterialSwatch treatment={visualTreatment} />
        </span>
      </div>
    </div>
  );
}

function MaterialSwatch({ treatment }: { treatment: VisualTreatment }) {
  const swatches: Record<string, [string, string]> = {
    'plate-boucle-bed': ['#F2EFE9', '#D6CFC2'],
    'plate-walnut-feeder': ['#4A3326', '#2B1D16'],
    'plate-merino': ['#13161B', '#142B24'],
    'plate-sneaker': ['#EAE5DC', '#C8A253'],
    'plate-boot': ['#121418', '#C8A253'],
  };
  const pair = swatches[treatment] ?? ['#0B0D11', '#C8A253'];
  return (
    <>
      <span
        className="inline-block h-2.5 w-2.5 border border-[#0B0D11]/20"
        style={{ backgroundColor: pair[0] }}
      />
      <span
        className="inline-block h-2.5 w-2.5 border border-[#0B0D11]/20"
        style={{ backgroundColor: pair[1] }}
      />
    </>
  );
}

function ArchitecturalSilhouette({ treatment }: { treatment: VisualTreatment }) {
  switch (treatment) {
    case 'plate-boucle-bed':
      return (
        <svg viewBox="0 0 320 200" className="w-full h-full drop-shadow-[0_14px_22px_rgba(11,13,17,0.12)]" aria-hidden="true">
          <defs>
            <linearGradient id="boucleBody" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FAF8F4" />
              <stop offset="60%" stopColor="#E9E3D7" />
              <stop offset="100%" stopColor="#D8D0C1" />
            </linearGradient>
            <linearGradient id="boucleInner" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#D9D1C3" />
              <stop offset="100%" stopColor="#F5F2EB" />
            </linearGradient>
          </defs>
          {/* Architectural plinth shadow */}
          <ellipse cx="160" cy="166" rx="122" ry="16" fill="#0B0D11" opacity="0.10" />
          {/* Outer sculpted bolster */}
          <rect x="34" y="64" width="252" height="94" rx="28" fill="url(#boucleBody)" stroke="#C6BDAE" strokeWidth="1.2" />
          {/* Recessed orthopedic sleeping well */}
          <rect x="58" y="80" width="204" height="58" rx="18" fill="url(#boucleInner)" stroke="#CEC6B8" strokeWidth="1" />
          {/* Low front entry contour */}
          <path d="M114 140 Q160 152 206 140" fill="none" stroke="#B7AEA0" strokeWidth="1.2" />
          {/* Brass provenance tag */}
          <rect x="242" y="138" width="18" height="6" rx="1" fill="#C8A253" />
          {/* Dimension line */}
          <line x1="34" y1="184" x2="286" y2="184" stroke="#6B7280" strokeWidth="0.6" strokeDasharray="2 3" />
          <line x1="34" y1="180" x2="34" y2="188" stroke="#6B7280" strokeWidth="0.8" />
          <line x1="286" y1="180" x2="286" y2="188" stroke="#6B7280" strokeWidth="0.8" />
        </svg>
      );

    case 'plate-walnut-feeder':
      return (
        <svg viewBox="0 0 320 200" className="w-full h-full drop-shadow-[0_14px_20px_rgba(11,13,17,0.16)]" aria-hidden="true">
          <defs>
            <linearGradient id="walnutTop" x1="0" y1="0" x2="1" y2="0.4">
              <stop offset="0%" stopColor="#5C3E2D" />
              <stop offset="50%" stopColor="#452C1F" />
              <stop offset="100%" stopColor="#2F1D14" />
            </linearGradient>
            <linearGradient id="walnutFront" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3B251A" />
              <stop offset="100%" stopColor="#22140D" />
            </linearGradient>
            <linearGradient id="stoneware" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F8F6F1" />
              <stop offset="100%" stopColor="#DFDAD0" />
            </linearGradient>
          </defs>
          <ellipse cx="160" cy="168" rx="116" ry="12" fill="#0B0D11" opacity="0.14" />
          {/* Left & Right sculptural legs */}
          <path d="M52 96 L52 158 Q52 164 58 164 L78 164 L84 114 Z" fill="url(#walnutFront)" />
          <path d="M268 96 L268 158 Q268 164 262 164 L242 164 L236 114 Z" fill="url(#walnutFront)" />
          {/* Monolithic walnut deck */}
          <rect x="44" y="76" width="232" height="34" rx="10" fill="url(#walnutTop)" stroke="#23140D" strokeWidth="1" />
          {/* Two recessed porcelain bowls */}
          <ellipse cx="114" cy="84" rx="40" ry="12" fill="url(#stoneware)" stroke="#C9C3B8" strokeWidth="1" />
          <ellipse cx="114" cy="85" rx="31" ry="8" fill="#E6E1D7" />
          <ellipse cx="206" cy="84" rx="40" ry="12" fill="url(#stoneware)" stroke="#C9C3B8" strokeWidth="1" />
          <ellipse cx="206" cy="85" rx="31" ry="8" fill="#E6E1D7" />
          {/* Subtle brass inlay */}
          <rect x="150" y="99" width="20" height="2.5" fill="#C8A253" />
        </svg>
      );

    case 'plate-merino':
      return (
        <svg viewBox="0 0 320 210" className="w-full h-full drop-shadow-[0_14px_22px_rgba(11,13,17,0.16)]" aria-hidden="true">
          <defs>
            <linearGradient id="merinoCloth" x1="0.1" y1="0" x2="0.9" y2="1">
              <stop offset="0%" stopColor="#1E232B" />
              <stop offset="55%" stopColor="#111419" />
              <stop offset="100%" stopColor="#090B0E" />
            </linearGradient>
            <linearGradient id="merinoNeck" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#262C36" />
              <stop offset="50%" stopColor="#161A20" />
              <stop offset="100%" stopColor="#0E1015" />
            </linearGradient>
          </defs>
          {/* Structured rollneck silhouette */}
          <path
            d="M134 26 L186 26 L189 54 L236 74 L268 158 L242 168 L220 108 L215 186 L105 186 L100 108 L78 168 L52 158 L84 74 L131 54 Z"
            fill="url(#merinoCloth)"
            stroke="#2B313C"
            strokeWidth="1"
          />
          {/* Rollneck folded collar */}
          <rect x="131" y="24" width="58" height="30" rx="5" fill="url(#merinoNeck)" stroke="#323946" strokeWidth="0.9" />
          {/* Fine architectural rib lines */}
          <line x1="143" y1="26" x2="143" y2="52" stroke="#FFFFFF" strokeOpacity="0.09" strokeWidth="1" />
          <line x1="155" y1="26" x2="155" y2="52" stroke="#FFFFFF" strokeOpacity="0.09" strokeWidth="1" />
          <line x1="167" y1="26" x2="167" y2="52" stroke="#FFFFFF" strokeOpacity="0.09" strokeWidth="1" />
          <line x1="179" y1="26" x2="179" y2="52" stroke="#FFFFFF" strokeOpacity="0.09" strokeWidth="1" />
          {/* Saddle shoulder seam lines */}
          <path d="M131 54 Q112 72 100 108" fill="none" stroke="#C8A253" strokeOpacity="0.35" strokeWidth="0.9" />
          <path d="M189 54 Q208 72 220 108" fill="none" stroke="#C8A253" strokeOpacity="0.35" strokeWidth="0.9" />
          {/* Hem rib band */}
          <line x1="106" y1="173" x2="214" y2="173" stroke="#FFFFFF" strokeOpacity="0.12" strokeWidth="0.8" />
        </svg>
      );

    case 'plate-sneaker':
      return (
        <svg viewBox="0 0 320 200" className="w-full h-full drop-shadow-[0_14px_20px_rgba(11,13,17,0.12)]" aria-hidden="true">
          <defs>
            <linearGradient id="suedeUpper" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FAF8F4" />
              <stop offset="65%" stopColor="#EAE4D9" />
              <stop offset="100%" stopColor="#D7CFC1" />
            </linearGradient>
            <linearGradient id="cupSole" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F3EFE7" />
              <stop offset="100%" stopColor="#DFD8CA" />
            </linearGradient>
          </defs>
          <ellipse cx="162" cy="164" rx="118" ry="12" fill="#0B0D11" opacity="0.11" />
          {/* Minimalist low-profile suede upper */}
          <path
            d="M54 134 C54 112 64 76 80 70 C92 66 106 84 128 84 C144 84 156 66 168 68 C184 70 208 98 242 106 C264 111 274 120 274 134 Z"
            fill="url(#suedeUpper)"
            stroke="#C7BEB0"
            strokeWidth="1.1"
          />
          {/* Strobel quarter panel stitch line */}
          <path d="M116 84 C128 106 142 122 174 132" fill="none" stroke="#B7AEA0" strokeWidth="0.9" strokeDasharray="2 2" />
          {/* Waxed laces architectural notches */}
          <line x1="168" y1="77" x2="181" y2="83" stroke="#9D9587" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="179" y1="86" x2="192" y2="92" stroke="#9D9587" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="190" y1="95" x2="203" y2="101" stroke="#9D9587" strokeWidth="1.6" strokeLinecap="round" />
          {/* Margom architectural cup sole */}
          <path
            d="M50 134 L276 134 L276 149 C276 155 270 158 262 158 L62 158 C54 158 50 154 50 148 Z"
            fill="url(#cupSole)"
            stroke="#C4BCB0"
            strokeWidth="1"
          />
          {/* Subtle gold heel eyelet */}
          <circle cx="80" cy="86" r="2.2" fill="#C8A253" />
        </svg>
      );

    case 'plate-boot':
      return (
        <svg viewBox="0 0 320 210" className="w-full h-full drop-shadow-[0_14px_22px_rgba(11,13,17,0.18)]" aria-hidden="true">
          <defs>
            <linearGradient id="nappaBoot" x1="0.1" y1="0" x2="0.9" y2="1">
              <stop offset="0%" stopColor="#262A32" />
              <stop offset="48%" stopColor="#121419" />
              <stop offset="100%" stopColor="#080A0D" />
            </linearGradient>
            <linearGradient id="brassRand" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#DFC48A" />
              <stop offset="50%" stopColor="#C8A253" />
              <stop offset="100%" stopColor="#9A7934" />
            </linearGradient>
          </defs>
          <ellipse cx="162" cy="182" rx="108" ry="10" fill="#0B0D11" opacity="0.14" />
          {/* Sculpted ankle boot shaft & almond vamp */}
          <path
            d="M84 32 L154 32 L162 94 C180 116 218 128 248 136 C262 140 266 150 262 160 L158 162 L134 134 L82 134 Z"
            fill="url(#nappaBoot)"
            stroke="#2E333E"
            strokeWidth="1"
          />
          {/* Architectural faceted 65mm block heel */}
          <path d="M84 134 L126 134 L120 176 L86 176 Z" fill="#0F1116" stroke="#2B303A" strokeWidth="1" />
          {/* Signature cantilevered brushed champagne brass heel inlay */}
          <rect x="84" y="134" width="42" height="4.5" fill="url(#brassRand)" />
          {/* Forward oak-bark sole */}
          <path d="M154 160 L262 160 L258 168 L158 168 Z" fill="#1C1917" />
          {/* Side architectural seam */}
          <path d="M126 36 L124 128" fill="none" stroke="#FFFFFF" strokeOpacity="0.13" strokeWidth="0.9" />
        </svg>
      );

    default:
      return (
        <svg viewBox="0 0 240 160" className="w-full h-full" aria-hidden="true">
          <rect x="40" y="30" width="160" height="100" fill="none" stroke="#0B0D11" strokeOpacity="0.2" strokeWidth="1" />
          <line x1="40" y1="130" x2="200" y2="30" stroke="#C8A253" strokeOpacity="0.5" strokeWidth="1" />
        </svg>
      );
  }
}
