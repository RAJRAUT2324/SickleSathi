export function BrandMark({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="9" fill="#FDECEF" />
      <path
        d="M18 6.5C18 6.5 9.5 15.8 9.5 21.6C9.5 26.3 13.3 29.8 18 29.8C22.7 29.8 26.5 26.3 26.5 21.6C26.5 15.8 18 6.5 18 6.5Z"
        fill="#C8102E"
      />
      <path
        d="M15.2 19.6C13.8 21.5 14.3 24.4 16.4 25.6"
        stroke="#FFFFFF"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CellsIllustration() {
  return (
    <svg
      viewBox="0 0 360 240"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full max-w-[360px] h-auto"
      role="img"
      aria-label="Illustration comparing a normal round red blood cell and a crescent-shaped sickle cell"
    >
      <rect x="8" y="8" width="344" height="224" rx="12" fill="#F8F9FB" stroke="#E5E7EB" />
      {/* Normal red blood cell */}
      <circle cx="116" cy="112" r="56" fill="#C8102E" />
      <circle cx="116" cy="112" r="24" fill="#FDECEF" />
      <circle cx="116" cy="112" r="14" fill="#FFFFFF" />
      <text x="116" y="198" textAnchor="middle" fill="#111827" fontSize="14" fontWeight="600" fontFamily="Inter, sans-serif">
        Normal cell
      </text>

      {/* Divider */}
      <line x1="192" y1="54" x2="192" y2="174" stroke="#E5E7EB" strokeWidth="1.5" strokeDasharray="4 4" />

      {/* Crescent sickle cell */}
      <path
        d="M286 64C254 64 228 90 228 122C228 154 254 176 286 176C296 176 305 173 312 169C292 169 272 151 272 122C272 93 290 73 310 69C303 66 295 64 286 64Z"
        fill="#C8102E"
      />
      <text x="274" y="198" textAnchor="middle" fill="#111827" fontSize="14" fontWeight="600" fontFamily="Inter, sans-serif">
        Sickle cell
      </text>
    </svg>
  );
}
