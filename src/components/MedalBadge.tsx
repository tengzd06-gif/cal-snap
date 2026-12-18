interface MedalBadgeProps {
  id: string;
  unlocked: boolean;
  size?: 'sm' | 'lg';
}

interface MedalTheme {
  rimStart: string;
  rimEnd: string;
  faceStart: string;
  faceEnd: string;
  accent: string;
  ribbon: string;
}

const MEDAL_THEMES: Record<string, MedalTheme> = {
  first: {
    rimStart: '#F4C99B',
    rimEnd: '#B8763E',
    faceStart: '#DF9B62',
    faceEnd: '#9E5C2B',
    accent: '#FFF4E6',
    ribbon: '#C47D44',
  },
  streak3: {
    rimStart: '#FFE09E',
    rimEnd: '#D97745',
    faceStart: '#F39C59',
    faceEnd: '#C85A32',
    accent: '#FFF7ED',
    ribbon: '#D97745',
  },
  streak7: {
    rimStart: '#A7DFC5',
    rimEnd: '#234E3E',
    faceStart: '#3F866B',
    faceEnd: '#1D4234',
    accent: '#ECFDF5',
    ribbon: '#2D634F',
  },
  streak14: {
    rimStart: '#D4E9F2',
    rimEnd: '#4A7282',
    faceStart: '#7CA3B3',
    faceEnd: '#436978',
    accent: '#F0F9FF',
    ribbon: '#5B8291',
  },
  streak21: {
    rimStart: '#FCE5B4',
    rimEnd: '#C48A2D',
    faceStart: '#E8B85D',
    faceEnd: '#A66F1B',
    accent: '#FFFBEB',
    ribbon: '#B97C20',
  },
  streak30: {
    rimStart: '#FFE8A3',
    rimEnd: '#8E6B23',
    faceStart: '#2C312E',
    faceEnd: '#151816',
    accent: '#FCE09B',
    ribbon: '#D4A548',
  },
};

export function MedalBadge({ id, unlocked, size = 'sm' }: MedalBadgeProps) {
  const theme = MEDAL_THEMES[id] ?? MEDAL_THEMES.first;
  const px = size === 'lg' ? 104 : 62;
  const gradId = `medal-${id}-${size}-${unlocked ? 'on' : 'off'}`;

  const rim1 = unlocked ? theme.rimStart : '#E5E2DA';
  const rim2 = unlocked ? theme.rimEnd : '#C4BFB4';
  const face1 = unlocked ? theme.faceStart : '#DFDDD6';
  const face2 = unlocked ? theme.faceEnd : '#C7C3B9';
  const iconColor = unlocked ? theme.accent : '#9E9A90';
  const ribbonColor = unlocked ? theme.ribbon : '#CBC7BD';

  return (
    <svg
      width={px}
      height={px}
      viewBox="0 0 96 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={unlocked ? 'drop-shadow-[0_4px_10px_rgba(35,40,32,0.14)]' : 'opacity-80'}
    >
      <defs>
        <linearGradient id={`${gradId}-rim`} x1="16" y1="8" x2="80" y2="88" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={rim1} />
          <stop offset="100%" stopColor={rim2} />
        </linearGradient>
        <linearGradient id={`${gradId}-face`} x1="20" y1="14" x2="76" y2="82" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={face1} />
          <stop offset="100%" stopColor={face2} />
        </linearGradient>
        <linearGradient id={`${gradId}-gloss`} x1="20" y1="10" x2="60" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.42" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Bottom Ribbon Tails */}
      <path d="M32 68L24 88L38 82L44 90L48 72Z" fill={ribbonColor} opacity="0.9" />
      <path d="M64 68L72 88L58 82L52 90L48 72Z" fill={ribbonColor} opacity="0.75" />

      {/* Outer Medal Body (Shield or Hexagonal Medallion by milestone) */}
      {id === 'streak7' || id === 'streak30' ? (
        <>
          <path
            d="M48 8L78 20V44C78 63 65 76 48 84C31 76 18 63 18 44V20L48 8Z"
            fill={`url(#${gradId}-rim)`}
          />
          <path
            d="M48 14L72 24V44C72 59 61 70 48 77C35 70 24 59 24 44V24L48 14Z"
            fill={`url(#${gradId}-face)`}
          />
          <path
            d="M48 14L72 24V38C58 46 36 48 24 40V24L48 14Z"
            fill={`url(#${gradId}-gloss)`}
          />
        </>
      ) : id === 'streak14' || id === 'streak21' ? (
        <>
          <polygon
            points="48,7 80,25 80,61 48,79 16,61 16,25"
            fill={`url(#${gradId}-rim)`}
          />
          <polygon
            points="48,13 74,28 74,58 48,73 22,58 22,28"
            fill={`url(#${gradId}-face)`}
          />
          <polygon
            points="48,13 74,28 74,40 22,44 22,28"
            fill={`url(#${gradId}-gloss)`}
          />
        </>
      ) : (
        <>
          <circle cx="48" cy="44" r="35" fill={`url(#${gradId}-rim)`} />
          <circle cx="48" cy="44" r="29" fill={`url(#${gradId}-face)`} />
          <path
            d="M21 38C25 22 40 14 57 17C66 19 73 26 76 35C62 42 36 44 21 38Z"
            fill={`url(#${gradId}-gloss)`}
          />
        </>
      )}

      {/* Inner Emblem */}
      {id === 'first' && (
        <path
          d="M48 29L52.2 38.6L62.5 39.8L54.8 46.8L57 57L48 51.8L39 57L41.2 46.8L33.5 39.8L43.8 38.6L48 29Z"
          fill={iconColor}
        />
      )}
      {id === 'streak3' && (
        <path
          d="M49 25C49 25 60 34 60 44C60 51.2 54.6 57 48 57C41.4 57 36 51.2 36 44C36 39 38.5 35 41 32C41 36 43 38 45 38C44 33 46 28 49 25Z"
          fill={iconColor}
        />
      )}
      {id === 'streak7' && (
        <path
          d="M48 28L53 38L64 39.5L56 47L58 58L48 52.5L38 58L40 47L32 39.5L43 38L48 28Z"
          fill={iconColor}
        />
      )}
      {id === 'streak14' && (
        <>
          <circle cx="48" cy="43" r="13" stroke={iconColor} strokeWidth="3" />
          <path d="M42 43L46 47L54 39" stroke={iconColor} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {id === 'streak21' && (
        <path
          d="M32 51L35 34L43 41L48 31L53 41L61 34L64 51H32ZM34 55H62V58H34V55Z"
          fill={iconColor}
        />
      )}
      {id === 'streak30' && (
        <path
          d="M37 31H59V41C59 47.6 54.1 53 48 53C41.9 53 37 47.6 37 41V31ZM31 34H37V41C33.5 41 31 38.2 31 34ZM59 34H65C65 38.2 62.5 41 59 41V34ZM45 53H51V60H45V53ZM39 60H57V64H39V60Z"
          fill={iconColor}
        />
      )}
    </svg>
  );
}
