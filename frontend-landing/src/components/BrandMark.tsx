export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="9" fill="#F0FDFA" stroke="#0F766E" strokeWidth="1.2" strokeOpacity="0.35" />
      <path
        d="M18 6.5L27 10.2V17.4C27 23.1 23.1 27.6 18 29.5C12.9 27.6 9 23.1 9 17.4V10.2L18 6.5Z"
        fill="#FFFFFF"
        stroke="#0F766E"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M18 13.5V22.5M13.5 18H22.5"
        stroke="#B91C1C"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CareMeshIllustration({
  householdLabel,
  phcLabel,
  hospitalLabel,
  captionLabel,
}: {
  householdLabel: string;
  phcLabel: string;
  hospitalLabel: string;
  captionLabel: string;
}) {
  return (
    <svg
      viewBox="0 0 460 220"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full h-auto"
      role="img"
      aria-label={captionLabel}
    >
      <rect x="4" y="4" width="452" height="212" rx="12" fill="#F8FAFC" stroke="#E2E8F0" strokeWidth="1.5" />
      {/* Subtle coordinate lines for precision */}
      <line x1="20" y1="60" x2="440" y2="60" stroke="#E2E8F0" strokeWidth="1" strokeDasharray="3 5" />
      <line x1="20" y1="150" x2="440" y2="150" stroke="#E2E8F0" strokeWidth="1" strokeDasharray="3 5" />

      {/* Animated dashed continuity pathways */}
      <path
        d="M104 104H200"
        stroke="#0F766E"
        strokeWidth="2.5"
        strokeDasharray="6 3"
        className="lp-flow-line"
      />
      <path
        d="M258 104H354"
        stroke="#1D4ED8"
        strokeWidth="2.5"
        strokeDasharray="6 3"
        className="lp-flow-line"
      />
      <path d="M194 97L202 104L194 111" stroke="#0F766E" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M348 97L356 104L348 111" stroke="#1D4ED8" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />

      {/* Soft halo rings */}
      <circle cx="76" cy="104" r="36" fill="#F0FDFA" stroke="#99F6E4" strokeWidth="1.5" />
      <circle cx="230" cy="104" r="36" fill="#EFF6FF" stroke="#BFDBFE" strokeWidth="1.5" />
      <circle cx="384" cy="104" r="36" fill="#FEF2F2" stroke="#FECACA" strokeWidth="1.5" />

      {/* Node 1: Household (ASHA) */}
      <circle cx="76" cy="104" r="24" fill="#0F766E" />
      <path d="M66 106L76 97L86 106M69 105V114H83V105" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {/* Tiny live offline-ready emerald indicator */}
      <circle cx="94" cy="86" r="7" fill="#FFFFFF" />
      <circle cx="94" cy="86" r="4.5" fill="#10B981" />

      {/* Node 2: PHC Clinic */}
      <circle cx="230" cy="104" r="24" fill="#1D4ED8" />
      <path d="M230 95V113M221 104H239" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />

      {/* Node 3: District Hospital */}
      <circle cx="384" cy="104" r="24" fill="#FFFFFF" stroke="#B91C1C" strokeWidth="2.5" />
      <path d="M384 95V113M375 104H393" stroke="#B91C1C" strokeWidth="2.6" strokeLinecap="round" />

      {/* Node Labels */}
      <text x="76" y="164" textAnchor="middle" fill="#0F172A" fontSize="12" fontWeight="700" fontFamily="Inter, Noto Sans Devanagari, sans-serif">
        {householdLabel}
      </text>
      <text x="230" y="164" textAnchor="middle" fill="#0F172A" fontSize="12" fontWeight="700" fontFamily="Inter, Noto Sans Devanagari, sans-serif">
        {phcLabel}
      </text>
      <text x="384" y="164" textAnchor="middle" fill="#0F172A" fontSize="12" fontWeight="700" fontFamily="Inter, Noto Sans Devanagari, sans-serif">
        {hospitalLabel}
      </text>

      <text x="230" y="196" textAnchor="middle" fill="#475569" fontSize="11" fontWeight="500" fontFamily="Inter, Noto Sans Devanagari, sans-serif">
        {captionLabel}
      </text>
    </svg>
  );
}
