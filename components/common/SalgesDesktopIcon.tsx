interface SalgesDesktopIconProps {
  className?: string
}

export function SalgesDesktopIcon({ className = 'h-8 w-8' }: SalgesDesktopIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="salgesDesktopBg" x1="32" y1="20" x2="480" y2="492" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#065F46" />
          <stop offset="50%" stopColor="#0F766E" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <linearGradient id="salgesDesktopRim" x1="48" y1="24" x2="464" y2="488" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FBBF24" stopOpacity="0.65" />
          <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#FBBF24" stopOpacity="0.45" />
        </linearGradient>
      </defs>
      <rect x="20" y="20" width="472" height="472" rx="112" fill="url(#salgesDesktopBg)" />
      <rect
        x="24"
        y="24"
        width="464"
        height="464"
        rx="108"
        fill="none"
        stroke="url(#salgesDesktopRim)"
        strokeWidth="6"
      />
      <g transform="translate(256 256) scale(0.84) translate(-256 -256)">
        <rect x="68" y="86" width="376" height="258" rx="30" fill="#FFFFFF" />
        <rect x="90" y="108" width="332" height="202" rx="16" fill="#0F172A" />
        <circle cx="118" cy="132" r="7" fill="#FBBF24" />
        <circle cx="140" cy="132" r="7" fill="#34D399" />
        <rect x="162" y="127" width="92" height="10" rx="5" fill="#334155" />
        <rect x="136" y="226" width="52" height="62" rx="10" fill="#99F6E4" />
        <rect x="230" y="184" width="52" height="104" rx="10" fill="#34D399" />
        <rect x="324" y="136" width="52" height="152" rx="10" fill="#FBBF24" />
        <circle cx="256" cy="327" r="7" fill="#0F766E" />
        <rect x="222" y="344" width="68" height="46" rx="6" fill="#FBBF24" />
        <rect x="156" y="386" width="200" height="30" rx="15" fill="#FFFFFF" />
      </g>
    </svg>
  )
}
