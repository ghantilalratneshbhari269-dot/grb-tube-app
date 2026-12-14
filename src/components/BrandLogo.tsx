import { useId } from 'react';

interface BrandLogoProps {
  size?: number;
}

const BAR_HEIGHTS = [4, 8, 6, 10, 6, 8, 4];

function starPoints(cx: number, cy: number, outer: number): string {
  const inner = outer * 0.45;
  return Array.from({ length: 10 }, (_, index) => {
    const radius = index % 2 === 0 ? outer : inner;
    const angle = (Math.PI / 5) * index - Math.PI / 2;
    return `${(cx + radius * Math.cos(angle)).toFixed(2)},${(cy + radius * Math.sin(angle)).toFixed(2)}`;
  }).join(' ');
}

export default function BrandLogo({ size = 46 }: BrandLogoProps) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const rimId = `${id}rim`;
  const discId = `${id}disc`;
  const goldId = `${id}gold`;
  const cyanId = `${id}cyan`;
  const jewelId = `${id}jewel`;
  const bannerId = `${id}banner`;
  const glowId = `${id}glow`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role="img"
      aria-label="GRB Music emblem"
      className="shrink-0"
    >
      <defs>
        <linearGradient id={rimId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff1b0" />
          <stop offset="0.35" stopColor="#ffb800" />
          <stop offset="0.6" stopColor="#7a4d00" />
          <stop offset="1" stopColor="#ffe27a" />
        </linearGradient>
        <radialGradient id={discId} cx="0.35" cy="0.25" r="0.85">
          <stop offset="0" stopColor="#4a5059" />
          <stop offset="0.45" stopColor="#1c2025" />
          <stop offset="1" stopColor="#07080a" />
        </radialGradient>
        <linearGradient id={goldId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff6c9" />
          <stop offset="0.5" stopColor="#ffb800" />
          <stop offset="1" stopColor="#8a5a00" />
        </linearGradient>
        <linearGradient id={cyanId} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#00d2ff" />
          <stop offset="1" stopColor="#ffb800" />
        </linearGradient>
        <radialGradient id={jewelId} cx="0.35" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#d8f8ff" />
          <stop offset="0.55" stopColor="#00d2ff" />
          <stop offset="1" stopColor="#0066ff" />
        </radialGradient>
        <filter id={glowId} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="0" stdDeviation="1.4" floodColor="#ffb800" floodOpacity="0.7" />
        </filter>
        <path id={bannerId} d="M 17 84 Q 50 95 83 84" fill="none" />
      </defs>

      <circle cx="50" cy="50" r="48.5" fill={`url(#${rimId})`} filter={`url(#${glowId})`} />
      <circle cx="50" cy="50" r="45" fill={`url(#${discId})`} />
      <circle cx="50" cy="50" r="42.5" fill="none" stroke="#ffb800" strokeWidth="0.5" opacity="0.5" />

      <path
        d="M 29 39 L 24 20 L 37 29 L 50 14 L 63 29 L 76 20 L 71 39 Z"
        fill={`url(#${goldId})`}
        stroke="#7a4d00"
        strokeWidth="0.6"
        strokeLinejoin="round"
      />
      <rect x="29" y="38" width="42" height="4" rx="1" fill={`url(#${goldId})`} stroke="#7a4d00" strokeWidth="0.5" />
      <circle cx="50" cy="30" r="3.2" fill={`url(#${jewelId})`} stroke="#fff1b0" strokeWidth="0.4" />
      <circle cx="37" cy="33" r="1.4" fill="#00d2ff" />
      <circle cx="63" cy="33" r="1.4" fill="#00d2ff" />

      <text
        x="50"
        y="60"
        textAnchor="middle"
        fontSize="14"
        fontWeight="900"
        letterSpacing="1"
        fill={`url(#${goldId})`}
        stroke="#3a2500"
        strokeWidth="0.3"
      >
        G R B
      </text>

      {BAR_HEIGHTS.map((height, index) => (
        <rect
          key={index}
          x={33.5 + index * 5.3}
          y={71 - height / 2}
          width="2.6"
          height={height}
          rx="1.3"
          fill={`url(#${cyanId})`}
        />
      ))}

      <g fill="#ffb800" stroke="#fff1b0" strokeWidth="0.3">
        <ellipse cx="24" cy="66" rx="2.6" ry="2" transform="rotate(-20 24 66)" />
        <rect x="25.6" y="56" width="1.2" height="10" />
        <path d="M 26.8 56 Q 31 58 30 63 Q 28.5 60 26.8 60 Z" />
      </g>

      <path d="M 9 83 Q 50 96 91 83 L 91 91 Q 50 104 9 91 Z" fill="#0d0a05" stroke="#ffb800" strokeWidth="0.8" />
      <text fill={`url(#${goldId})`} fontSize="6.2" fontWeight="800" letterSpacing="0.8">
        <textPath href={`#${bannerId}`} startOffset="50%" textAnchor="middle">
          — MUSIC —
        </textPath>
      </text>

      <polygon points={starPoints(13, 80, 3)} fill="#ffb800" stroke="#fff1b0" strokeWidth="0.3" />
      <polygon points={starPoints(50, 78, 3.4)} fill="#ffb800" stroke="#fff1b0" strokeWidth="0.3" />
      <polygon points={starPoints(87, 80, 3)} fill="#ffb800" stroke="#fff1b0" strokeWidth="0.3" />
    </svg>
  );
}
