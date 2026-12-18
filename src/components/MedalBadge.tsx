import { useRef, useState } from 'react';

interface MedalBadgeProps {
  id: string;
  unlocked: boolean;
  size?: 'sm' | 'lg';
  interactive3D?: boolean;
}

interface MedalTheme {
  rimLight: string;
  rimMid: string;
  rimDark: string;
  faceTop: string;
  faceBottom: string;
  bevel: string;
  accent: string;
  ribbon: string;
  glow: string;
}

const MEDAL_THEMES: Record<string, MedalTheme> = {
  first: {
    rimLight: '#FFE0BD',
    rimMid: '#D99358',
    rimDark: '#874D22',
    faceTop: '#E59F66',
    faceBottom: '#8C4E22',
    bevel: '#FAD2AA',
    accent: '#FFF7ED',
    ribbon: '#B86E38',
    glow: 'rgba(217, 147, 88, 0.35)',
  },
  streak3: {
    rimLight: '#FFE9B8',
    rimMid: '#EC8D4C',
    rimDark: '#9A3D1C',
    faceTop: '#F59B57',
    faceBottom: '#B54722',
    bevel: '#FFDAB3',
    accent: '#FFFBEB',
    ribbon: '#D97745',
    glow: 'rgba(236, 141, 76, 0.4)',
  },
  streak7: {
    rimLight: '#C6F2DD',
    rimMid: '#3C8569',
    rimDark: '#16362A',
    faceTop: '#459174',
    faceBottom: '#193E30',
    bevel: '#9EE0C2',
    accent: '#ECFDF5',
    ribbon: '#234E3E',
    glow: 'rgba(60, 133, 105, 0.38)',
  },
  streak14: {
    rimLight: '#E4F4FA',
    rimMid: '#76A1B3',
    rimDark: '#304E5C',
    faceTop: '#88B4C6',
    faceBottom: '#395C6B',
    bevel: '#CDE6F0',
    accent: '#F8FCFF',
    ribbon: '#5B8291',
    glow: 'rgba(118, 161, 179, 0.38)',
  },
  streak21: {
    rimLight: '#FFF0C2',
    rimMid: '#E3A73B',
    rimDark: '#87570E',
    faceTop: '#F2BE59',
    faceBottom: '#9D6713',
    bevel: '#FFE6A3',
    accent: '#FFFDF5',
    ribbon: '#C48A2D',
    glow: 'rgba(227, 167, 59, 0.42)',
  },
  streak30: {
    rimLight: '#FFF1B8',
    rimMid: '#D4A548',
    rimDark: '#6A4E16',
    faceTop: '#353B37',
    faceBottom: '#141715',
    bevel: '#F7D77E',
    accent: '#FCE29C',
    ribbon: '#B88B32',
    glow: 'rgba(212, 165, 72, 0.45)',
  },
};

export function MedalBadge({
  id,
  unlocked,
  size = 'sm',
  interactive3D = false,
}: MedalBadgeProps) {
  const theme = MEDAL_THEMES[id] ?? MEDAL_THEMES.first;
  const px = size === 'lg' ? 128 : 66;
  const gradId = `medal3d-${id}-${size}-${unlocked ? 'on' : 'off'}`;

  const [tilt, setTilt] = useState<{ rx: number; ry: number; active: boolean }>({
    rx: 0,
    ry: 0,
    active: false,
  });
  const containerRef = useRef<HTMLDivElement>(null);

  const rim1 = unlocked ? theme.rimLight : '#EFECE5';
  const rim2 = unlocked ? theme.rimMid : '#CFCAC0';
  const rim3 = unlocked ? theme.rimDark : '#9E998E';
  const face1 = unlocked ? theme.faceTop : '#E4E1DA';
  const face2 = unlocked ? theme.faceBottom : '#B9B4AA';
  const bevelColor = unlocked ? theme.bevel : '#F4F2EC';
  const iconColor = unlocked ? theme.accent : '#928D82';
  const ribbonColor = unlocked ? theme.ribbon : '#C3BEB4';

  const updateTiltFromPoint = (clientX: number, clientY: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = (clientX - rect.left) / rect.width - 0.5;
    const ny = (clientY - rect.top) / rect.height - 0.5;
    setTilt({
      ry: Math.max(-28, Math.min(28, nx * 56)),
      rx: Math.max(-24, Math.min(24, -ny * 48)),
      active: true,
    });
  };

  const resetTilt = () => {
    setTilt({ rx: 0, ry: 0, active: false });
  };

  const svgElement = (
    <div
      className="relative inline-flex items-center justify-center overflow-hidden rounded-full"
      style={{
        width: px,
        height: px,
        filter: unlocked
          ? `drop-shadow(0 ${size === 'lg' ? 14 : 6}px ${size === 'lg' ? 22 : 10}px ${theme.glow})`
          : 'drop-shadow(0 3px 6px rgba(0,0,0,0.08))',
      }}
    >
      <svg
        width={px}
        height={px}
        viewBox="0 0 96 96"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          {/* 3-stop metallic rim gradient */}
          <linearGradient id={`${gradId}-rim`} x1="12" y1="6" x2="84" y2="88" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={rim1} />
            <stop offset="48%" stopColor={rim2} />
            <stop offset="100%" stopColor={rim3} />
          </linearGradient>

          {/* Back-extruded 3D thickness layer */}
          <linearGradient id={`${gradId}-depth`} x1="20" y1="10" x2="80" y2="90" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={rim2} />
            <stop offset="100%" stopColor={rim3} />
          </linearGradient>

          {/* Inner enamel/metal face */}
          <linearGradient id={`${gradId}-face`} x1="18" y1="12" x2="78" y2="84" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={face1} />
            <stop offset="100%" stopColor={face2} />
          </linearGradient>

          {/* Specular gloss highlight */}
          <linearGradient id={`${gradId}-gloss`} x1="18" y1="8" x2="64" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.58" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>

          {/* Inner embossed shadow for emblem */}
          <filter id={`${gradId}-emboss`} x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="1.8" stdDeviation="1.4" floodColor="#000000" floodOpacity="0.32" />
          </filter>
        </defs>

        {/* Bottom Ribbon Tails */}
        <path d="M32 68L23 89L38 82L44 91L48 72Z" fill={ribbonColor} />
        <path d="M64 68L73 89L58 82L52 91L48 72Z" fill={ribbonColor} opacity="0.78" />

        {/* Medal 3D Body (extruded bottom thickness + metallic rim + bevel + face) */}
        {id === 'streak7' || id === 'streak30' ? (
          <>
            <path
              d="M48 11L79 23V47C79 66 65 79 48 87C31 79 17 66 17 47V23L48 11Z"
              fill={`url(#${gradId}-depth)`}
            />
            <path
              d="M48 7L79 19V43C79 62 65 75 48 83C31 75 17 62 17 43V19L48 7Z"
              fill={`url(#${gradId}-rim)`}
              stroke={bevelColor}
              strokeWidth="1.2"
            />
            <path
              d="M48 14L72 24V43C72 58 61 69 48 76C35 69 24 58 24 43V24L48 14Z"
              fill={`url(#${gradId}-face)`}
              stroke={rim3}
              strokeWidth="1"
            />
            <path
              d="M48 14L72 24V38C58 47 36 49 24 41V24L48 14Z"
              fill={`url(#${gradId}-gloss)`}
            />
          </>
        ) : id === 'streak14' || id === 'streak21' ? (
          <>
            <polygon
              points="48,10 81,28 81,64 48,82 15,64 15,28"
              fill={`url(#${gradId}-depth)`}
            />
            <polygon
              points="48,6 81,24 81,60 48,78 15,60 15,24"
              fill={`url(#${gradId}-rim)`}
              stroke={bevelColor}
              strokeWidth="1.2"
            />
            <polygon
              points="48,13 74,28 74,56 48,71 22,56 22,28"
              fill={`url(#${gradId}-face)`}
              stroke={rim3}
              strokeWidth="1"
            />
            <polygon
              points="48,13 74,28 74,40 22,45 22,28"
              fill={`url(#${gradId}-gloss)`}
            />
          </>
        ) : (
          <>
            <circle cx="48" cy="48" r="35" fill={`url(#${gradId}-depth)`} />
            <circle
              cx="48"
              cy="44"
              r="35"
              fill={`url(#${gradId}-rim)`}
              stroke={bevelColor}
              strokeWidth="1.2"
            />
            <circle
              cx="48"
              cy="44"
              r="28.5"
              fill={`url(#${gradId}-face)`}
              stroke={rim3}
              strokeWidth="1"
            />
            {/* Decorative inner ring */}
            <circle
              cx="48"
              cy="44"
              r="24.5"
              stroke={bevelColor}
              strokeOpacity="0.45"
              strokeWidth="1"
              strokeDasharray="2 3"
            />
            <path
              d="M21 38C25 22 40 14 57 17C66 19 73 26 76 35C62 42 36 44 21 38Z"
              fill={`url(#${gradId}-gloss)`}
            />
          </>
        )}

        {/* Embossed Inner Emblem */}
        <g filter={`url(#${gradId}-emboss)`}>
          {id === 'first' && (
            <path
              d="M48 28L52.4 38.2L63.4 39.5L55.2 46.8L57.5 57.6L48 52.1L38.5 57.6L40.8 46.8L32.6 39.5L43.6 38.2L48 28Z"
              fill={iconColor}
            />
          )}
          {id === 'streak3' && (
            <path
              d="M49 24C49 24 61 33.5 61 44C61 51.6 55.2 57.5 48 57.5C40.8 57.5 35 51.6 35 44C35 38.8 37.8 34.5 40.5 31.5C40.5 35.8 42.6 37.8 44.8 37.8C43.8 32.5 45.8 27.2 49 24Z"
              fill={iconColor}
            />
          )}
          {id === 'streak7' && (
            <path
              d="M48 27L53.2 37.6L64.8 39.2L56.4 47.2L58.4 58.6L48 53.1L37.6 58.6L39.6 47.2L31.2 39.2L42.8 37.6L48 27Z"
              fill={iconColor}
            />
          )}
          {id === 'streak14' && (
            <>
              <circle cx="48" cy="42" r="13.5" stroke={iconColor} strokeWidth="3.2" />
              <path
                d="M41.5 42L46 46.5L54.8 37.8"
                stroke={iconColor}
                strokeWidth="3.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </>
          )}
          {id === 'streak21' && (
            <path
              d="M31 51L34.5 33L43 40.5L48 29.5L53 40.5L61.5 33L65 51H31ZM33.5 55H62.5V58.5H33.5V55Z"
              fill={iconColor}
            />
          )}
          {id === 'streak30' && (
            <path
              d="M36 30H60V40.5C60 47.5 54.6 53.2 48 53.2C41.4 53.2 36 47.5 36 40.5V30ZM30 33H36V40.5C32.2 40.5 30 37.5 30 33ZM60 33H66C66 37.5 63.8 40.5 60 40.5V33ZM45 53.2H51V60.5H45V53.2ZM38 60.5H58V64.5H38V60.5Z"
              fill={iconColor}
            />
          )}
        </g>
      </svg>

      {/* Moving metallic sheen sweep for unlocked badges */}
      {unlocked && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/45 to-transparent animate-[medal-sheen_3.8s_ease-in-out_infinite]"
        />
      )}
    </div>
  );

  if (!interactive3D) {
    return svgElement;
  }

  return (
    <div
      ref={containerRef}
      style={{ perspective: '700px' }}
      onPointerDown={(e) => updateTiltFromPoint(e.clientX, e.clientY)}
      onPointerMove={(e) => {
        if (e.buttons > 0 || e.pointerType === 'touch') {
          updateTiltFromPoint(e.clientX, e.clientY);
        }
      }}
      onPointerUp={resetTilt}
      onPointerLeave={resetTilt}
      onPointerCancel={resetTilt}
      className="inline-flex cursor-grab touch-none items-center justify-center active:cursor-grabbing"
    >
      <div
        style={{
          transformStyle: 'preserve-3d',
          transform: tilt.active
            ? `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(1.06)`
            : undefined,
          transition: tilt.active
            ? 'transform 60ms linear'
            : 'transform 360ms cubic-bezier(0.2, 0.8, 0.2, 1)',
        }}
        className={
          !tilt.active
            ? 'animate-[medal-float-3d_3.4s_ease-in-out_infinite]'
            : ''
        }
      >
        {svgElement}
      </div>
    </div>
  );
}
