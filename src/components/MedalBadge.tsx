import { useRef, useState } from 'react';

export interface MedalBadgeProps {
  id: string;
  unlocked: boolean;
  size?: 'sm' | 'lg';
  interactive3D?: boolean;
  flippable?: boolean;
  code?: string;
  title?: string;
  inscription?: string;
  unlockedAt?: string | null;
}

type MedalShape =
  | 'octagonStar'
  | 'shield'
  | 'laurelShield'
  | 'prismHex'
  | 'sunburst'
  | 'vinylCrown'
  | 'prismStar'
  | 'viewfinder'
  | 'vinylPrism'
  | 'teardrop'
  | 'wingDiamond'
  | 'sunriseSeal'
  | 'techHex'
  | 'compass';

interface MedalTheme {
  shape: MedalShape;
  tag: string;
  rimLight: string;
  rimMid: string;
  rimDark: string;
  faceTop: string;
  faceBottom: string;
  bevel: string;
  accent: string;
  holoA: string;
  holoB: string;
  glow: string;
}

const MEDAL_THEMES: Record<string, MedalTheme> = {
  first: {
    shape: 'octagonStar',
    tag: '01',
    rimLight: '#FFE7CC',
    rimMid: '#D98E54',
    rimDark: '#7C411A',
    faceTop: '#E99B60',
    faceBottom: '#8C481D',
    bevel: '#FFD5AD',
    accent: '#FFF8F0',
    holoA: 'rgba(255, 224, 178, 0.32)',
    holoB: 'rgba(255, 165, 140, 0.22)',
    glow: 'rgba(217, 142, 84, 0.38)',
  },
  streak3: {
    shape: 'shield',
    tag: '3D',
    rimLight: '#FFE4B8',
    rimMid: '#EB7D44',
    rimDark: '#8F3116',
    faceTop: '#F38B4E',
    faceBottom: '#A63A1B',
    bevel: '#FFD4A8',
    accent: '#FFF9EC',
    holoA: 'rgba(255, 210, 128, 0.32)',
    holoB: 'rgba(255, 118, 92, 0.25)',
    glow: 'rgba(235, 125, 68, 0.42)',
  },
  streak7: {
    shape: 'laurelShield',
    tag: '7D',
    rimLight: '#C8F7DF',
    rimMid: '#378B6B',
    rimDark: '#123628',
    faceTop: '#3E9674',
    faceBottom: '#164030',
    bevel: '#9AE8C4',
    accent: '#ECFDF5',
    holoA: 'rgba(130, 245, 200, 0.32)',
    holoB: 'rgba(120, 200, 255, 0.24)',
    glow: 'rgba(55, 139, 107, 0.4)',
  },
  streak14: {
    shape: 'prismHex',
    tag: '14',
    rimLight: '#E6F8FF',
    rimMid: '#689FB8',
    rimDark: '#264959',
    faceTop: '#7DB7D1',
    faceBottom: '#2F576B',
    bevel: '#CBEBFB',
    accent: '#F5FCFF',
    holoA: 'rgba(165, 232, 255, 0.38)',
    holoB: 'rgba(196, 181, 253, 0.28)',
    glow: 'rgba(104, 159, 184, 0.42)',
  },
  streak21: {
    shape: 'sunburst',
    tag: '21',
    rimLight: '#FFF3C4',
    rimMid: '#E3A738',
    rimDark: '#82520B',
    faceTop: '#F4C158',
    faceBottom: '#9A6310',
    bevel: '#FFE8A6',
    accent: '#FFFDF4',
    holoA: 'rgba(255, 238, 153, 0.38)',
    holoB: 'rgba(255, 179, 128, 0.26)',
    glow: 'rgba(227, 167, 56, 0.44)',
  },
  streak30: {
    shape: 'vinylCrown',
    tag: '30',
    rimLight: '#FFF2BA',
    rimMid: '#D8A848',
    rimDark: '#694C13',
    faceTop: '#2E3430',
    faceBottom: '#111412',
    bevel: '#F7D87C',
    accent: '#FCE29B',
    holoA: 'rgba(252, 211, 77, 0.32)',
    holoB: 'rgba(125, 211, 252, 0.24)',
    glow: 'rgba(216, 168, 72, 0.45)',
  },
  streak100: {
    shape: 'prismStar',
    tag: '100',
    rimLight: '#F6F2FF',
    rimMid: '#9B87E8',
    rimDark: '#3E2D7D',
    faceTop: '#4A3996',
    faceBottom: '#1E1647',
    bevel: '#E4DBFF',
    accent: '#FFF8D6',
    holoA: 'rgba(167, 243, 208, 0.42)',
    holoB: 'rgba(244, 114, 182, 0.36)',
    glow: 'rgba(155, 135, 232, 0.48)',
  },
  ai_first: {
    shape: 'viewfinder',
    tag: 'AI',
    rimLight: '#D8F5FF',
    rimMid: '#3C8DB5',
    rimDark: '#164159',
    faceTop: '#2B6E91',
    faceBottom: '#133447',
    bevel: '#AEE3FA',
    accent: '#F0FAFF',
    holoA: 'rgba(103, 232, 249, 0.4)',
    holoB: 'rgba(192, 132, 252, 0.28)',
    glow: 'rgba(60, 141, 181, 0.42)',
  },
  ai_10: {
    shape: 'vinylPrism',
    tag: '×10',
    rimLight: '#F5E8FF',
    rimMid: '#B57CE0',
    rimDark: '#4D2373',
    faceTop: '#31234A',
    faceBottom: '#160E26',
    bevel: '#E4C4FF',
    accent: '#FDF4FF',
    holoA: 'rgba(129, 230, 217, 0.4)',
    holoB: 'rgba(244, 114, 182, 0.34)',
    glow: 'rgba(181, 124, 224, 0.45)',
  },
  water_goal: {
    shape: 'teardrop',
    tag: '2L',
    rimLight: '#E0F7FF',
    rimMid: '#3CA5D8',
    rimDark: '#165378',
    faceTop: '#4BB8EB',
    faceBottom: '#1A628C',
    bevel: '#B5EBFF',
    accent: '#F2FBFF',
    holoA: 'rgba(186, 230, 253, 0.42)',
    holoB: 'rgba(110, 231, 183, 0.26)',
    glow: 'rgba(60, 165, 216, 0.42)',
  },
  exercise_5: {
    shape: 'wingDiamond',
    tag: '×5',
    rimLight: '#FFE5D6',
    rimMid: '#E36B3D',
    rimDark: '#7D2812',
    faceTop: '#EE7B4B',
    faceBottom: '#933116',
    bevel: '#FFC8B0',
    accent: '#FFF6F0',
    holoA: 'rgba(253, 186, 116, 0.38)',
    holoB: 'rgba(251, 113, 133, 0.28)',
    glow: 'rgba(227, 107, 61, 0.42)',
  },
  breakfast_3: {
    shape: 'sunriseSeal',
    tag: 'AM',
    rimLight: '#FFF2DA',
    rimMid: '#E69F52',
    rimDark: '#874E16',
    faceTop: '#F3B469',
    faceBottom: '#A65F1E',
    bevel: '#FFE0BA',
    accent: '#FFFBF2',
    holoA: 'rgba(254, 240, 138, 0.38)',
    holoB: 'rgba(253, 164, 175, 0.24)',
    glow: 'rgba(230, 159, 82, 0.4)',
  },
  protein_80: {
    shape: 'techHex',
    tag: 'PRO',
    rimLight: '#D4F7E6',
    rimMid: '#2D8A68',
    rimDark: '#123D2D',
    faceTop: '#359B76',
    faceBottom: '#154735',
    bevel: '#A5E8CA',
    accent: '#EEFFF7',
    holoA: 'rgba(110, 231, 183, 0.38)',
    holoB: 'rgba(125, 211, 252, 0.26)',
    glow: 'rgba(45, 138, 104, 0.42)',
  },
  full_day: {
    shape: 'compass',
    tag: '3/3',
    rimLight: '#E8EEFF',
    rimMid: '#4E6EC2',
    rimDark: '#1D2E66',
    faceTop: '#3C59A8',
    faceBottom: '#1A2959',
    bevel: '#C4D4FF',
    accent: '#FFF5D6',
    holoA: 'rgba(147, 197, 253, 0.4)',
    holoB: 'rgba(253, 224, 71, 0.3)',
    glow: 'rgba(78, 110, 194, 0.44)',
  },
};

function createStarPoints(
  cx: number,
  cy: number,
  points: number,
  outerR: number,
  innerR: number,
): string {
  const coords: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (Math.PI / points) * i - Math.PI / 2;
    coords.push(`${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`);
  }
  return coords.join(' ');
}

export function MedalBadge({
  id,
  unlocked,
  size = 'sm',
  interactive3D = false,
  flippable = false,
  code,
  title,
  inscription,
  unlockedAt,
}: MedalBadgeProps) {
  const theme = MEDAL_THEMES[id] ?? MEDAL_THEMES.first;
  const dim = size === 'lg' ? 148 : 66;
  const gradId = `medal-${id}-${size}-${flippable ? 'flip' : 'flat'}`;

  const containerRef = useRef<HTMLDivElement>(null);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const movedRef = useRef(false);

  const [tilt, setTilt] = useState({ rx: 0, ry: 0, active: false, gx: 50, gy: 35 });
  const [flipped, setFlipped] = useState(false);

  const rim1 = unlocked ? theme.rimLight : '#EFECE5';
  const rim2 = unlocked ? theme.rimMid : '#CECAC0';
  const rim3 = unlocked ? theme.rimDark : '#9E9B93';
  const face1 = unlocked ? theme.faceTop : '#DFDCD3';
  const face2 = unlocked ? theme.faceBottom : '#BEB9AE';
  const bevelColor = unlocked ? theme.bevel : '#E6E3DB';
  const iconColor = unlocked ? theme.accent : '#9D9A91';

  const updateTiltFromPoint = (clientX: number, clientY: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = Math.max(-1, Math.min(1, ((clientX - rect.left) / rect.width) * 2 - 1));
    const py = Math.max(-1, Math.min(1, ((clientY - rect.top) / rect.height) * 2 - 1));
    setTilt({
      rx: -py * 22,
      ry: px * 24,
      active: true,
      gx: Math.round(((px + 1) / 2) * 100),
      gy: Math.round(((py + 1) / 2) * 100),
    });
  };

  const resetTilt = () => {
    setTilt({ rx: 0, ry: 0, active: false, gx: 50, gy: 35 });
  };

  const renderBaseShape = (shape: MedalShape) => {
    switch (shape) {
      case 'octagonStar': {
        const outer = createStarPoints(48, 45, 8, 37, 32.5);
        const outerDepth = createStarPoints(48, 49, 8, 37, 32.5);
        const inner = createStarPoints(48, 45, 8, 29, 25.5);
        return (
          <>
            <polygon points={outerDepth} fill={`url(#${gradId}-depth)`} />
            <polygon points={outer} fill={`url(#${gradId}-rim)`} stroke={bevelColor} strokeWidth="1.2" />
            <polygon points={inner} fill={`url(#${gradId}-face)`} stroke={rim3} strokeWidth="1" />
            <polygon points={inner} fill={`url(#${gradId}-holo)`} />
          </>
        );
      }
      case 'shield':
      case 'laurelShield':
        return (
          <>
            {shape === 'laurelShield' && (
              <g opacity={unlocked ? 0.95 : 0.45}>
                <path
                  d="M17 62C10 52 10 35 19 25C15 36 16 49 23 57Z"
                  fill={`url(#${gradId}-rim)`}
                />
                <path
                  d="M79 62C86 52 86 35 77 25C81 36 80 49 73 57Z"
                  fill={`url(#${gradId}-rim)`}
                />
              </g>
            )}
            <path
              d="M48 13L76 23V46C76 64 63 77 48 84C33 77 20 64 20 46V23L48 13Z"
              fill={`url(#${gradId}-depth)`}
            />
            <path
              d="M48 9L76 19V42C76 60 63 73 48 80C33 73 20 60 20 42V19L48 9Z"
              fill={`url(#${gradId}-rim)`}
              stroke={bevelColor}
              strokeWidth="1.2"
            />
            <path
              d="M48 16L69 24V42C69 56 59 66 48 72C37 66 27 56 27 42V24L48 16Z"
              fill={`url(#${gradId}-face)`}
              stroke={rim3}
              strokeWidth="1"
            />
            <path
              d="M48 16L69 24V42C69 56 59 66 48 72C37 66 27 56 27 42V24L48 16Z"
              fill={`url(#${gradId}-holo)`}
            />
          </>
        );
      case 'prismHex':
      case 'techHex':
        return (
          <>
            <polygon points="48,12 80,29 80,65 48,82 16,65 16,29" fill={`url(#${gradId}-depth)`} />
            <polygon
              points="48,8 80,25 80,61 48,78 16,61 16,25"
              fill={`url(#${gradId}-rim)`}
              stroke={bevelColor}
              strokeWidth="1.2"
            />
            <polygon
              points="48,15 73,29 73,57 48,71 23,57 23,29"
              fill={`url(#${gradId}-face)`}
              stroke={rim3}
              strokeWidth="1"
            />
            <polygon points="48,15 73,29 73,57 48,71 23,57 23,29" fill={`url(#${gradId}-holo)`} />
            {shape === 'techHex' && (
              <>
                <circle cx="48" cy="12" r="2" fill={bevelColor} />
                <circle cx="76" cy="27" r="2" fill={bevelColor} />
                <circle cx="76" cy="59" r="2" fill={bevelColor} />
                <circle cx="48" cy="74" r="2" fill={bevelColor} />
                <circle cx="20" cy="59" r="2" fill={bevelColor} />
                <circle cx="20" cy="27" r="2" fill={bevelColor} />
              </>
            )}
          </>
        );
      case 'sunburst':
      case 'sunriseSeal': {
        const rays = createStarPoints(48, 45, 12, 38, 32);
        const raysDepth = createStarPoints(48, 49, 12, 38, 32);
        return (
          <>
            <polygon points={raysDepth} fill={`url(#${gradId}-depth)`} />
            <polygon points={rays} fill={`url(#${gradId}-rim)`} stroke={bevelColor} strokeWidth="1.1" />
            <circle cx="48" cy="45" r="27" fill={`url(#${gradId}-face)`} stroke={rim3} strokeWidth="1" />
            <circle cx="48" cy="45" r="27" fill={`url(#${gradId}-holo)`} />
          </>
        );
      }
      case 'prismStar': {
        const star = createStarPoints(48, 45, 6, 39, 27);
        const starDepth = createStarPoints(48, 49, 6, 39, 27);
        return (
          <>
            <polygon points={starDepth} fill={`url(#${gradId}-depth)`} />
            <polygon points={star} fill={`url(#${gradId}-rim)`} stroke={bevelColor} strokeWidth="1.2" />
            <circle cx="48" cy="45" r="24" fill={`url(#${gradId}-face)`} stroke={rim3} strokeWidth="1" />
            <circle cx="48" cy="45" r="24" fill={`url(#${gradId}-holo)`} />
          </>
        );
      }
      case 'viewfinder':
        return (
          <>
            <rect x="13" y="14" width="70" height="70" rx="20" fill={`url(#${gradId}-depth)`} />
            <rect
              x="13"
              y="10"
              width="70"
              height="70"
              rx="20"
              fill={`url(#${gradId}-rim)`}
              stroke={bevelColor}
              strokeWidth="1.2"
            />
            <rect
              x="20"
              y="17"
              width="56"
              height="56"
              rx="14"
              fill={`url(#${gradId}-face)`}
              stroke={rim3}
              strokeWidth="1"
            />
            <rect x="20" y="17" width="56" height="56" rx="14" fill={`url(#${gradId}-holo)`} />
          </>
        );
      case 'teardrop':
        return (
          <>
            <path
              d="M48 11C48 11 76 41 76 59C76 74.5 63.5 86 48 86C32.5 86 20 74.5 20 59C20 41 48 11 48 11Z"
              fill={`url(#${gradId}-depth)`}
            />
            <path
              d="M48 7C48 7 76 37 76 55C76 70.5 63.5 82 48 82C32.5 82 20 70.5 20 55C20 37 48 7 48 7Z"
              fill={`url(#${gradId}-rim)`}
              stroke={bevelColor}
              strokeWidth="1.2"
            />
            <path
              d="M48 16C48 16 69 40 69 54.5C69 66.2 59.6 75 48 75C36.4 75 27 66.2 27 54.5C27 40 48 16 48 16Z"
              fill={`url(#${gradId}-face)`}
              stroke={rim3}
              strokeWidth="1"
            />
            <path
              d="M48 16C48 16 69 40 69 54.5C69 66.2 59.6 75 48 75C36.4 75 27 66.2 27 54.5C27 40 48 16 48 16Z"
              fill={`url(#${gradId}-holo)`}
            />
          </>
        );
      case 'wingDiamond':
        return (
          <>
            <path d="M10 38L27 32V56L10 48Z" fill={`url(#${gradId}-rim)`} />
            <path d="M86 38L69 32V56L86 48Z" fill={`url(#${gradId}-rim)`} />
            <polygon points="48,12 80,48 48,84 16,48" fill={`url(#${gradId}-depth)`} />
            <polygon
              points="48,8 80,44 48,80 16,44"
              fill={`url(#${gradId}-rim)`}
              stroke={bevelColor}
              strokeWidth="1.2"
            />
            <polygon
              points="48,16 71,44 48,72 25,44"
              fill={`url(#${gradId}-face)`}
              stroke={rim3}
              strokeWidth="1"
            />
            <polygon points="48,16 71,44 48,72 25,44" fill={`url(#${gradId}-holo)`} />
          </>
        );
      case 'compass':
        return (
          <>
            <path
              d="M48 11L58 37L84 48L58 59L48 85L38 59L12 48L38 37Z"
              fill={`url(#${gradId}-depth)`}
            />
            <path
              d="M48 7L58 33L84 44L58 55L48 81L38 55L12 44L38 33Z"
              fill={`url(#${gradId}-rim)`}
              stroke={bevelColor}
              strokeWidth="1.2"
            />
            <circle cx="48" cy="44" r="24" fill={`url(#${gradId}-face)`} stroke={rim3} strokeWidth="1" />
            <circle cx="48" cy="44" r="24" fill={`url(#${gradId}-holo)`} />
          </>
        );
      case 'vinylCrown':
      case 'vinylPrism':
      default:
        return (
          <>
            <circle cx="48" cy="49" r="35" fill={`url(#${gradId}-depth)`} />
            <circle
              cx="48"
              cy="45"
              r="35"
              fill={`url(#${gradId}-rim)`}
              stroke={bevelColor}
              strokeWidth="1.3"
            />
            <circle
              cx="48"
              cy="45"
              r="28.5"
              fill={`url(#${gradId}-face)`}
              stroke={rim3}
              strokeWidth="1"
            />
            <circle
              cx="48"
              cy="45"
              r="24"
              stroke={bevelColor}
              strokeOpacity="0.45"
              strokeWidth="1"
              strokeDasharray="2 3"
            />
            <circle cx="48" cy="45" r="28.5" fill={`url(#${gradId}-holo)`} />
          </>
        );
    }
  };

  const renderEmblem = () => {
    switch (id) {
      case 'first':
        return (
          <path
            d="M48 26L52.6 37.8L64.4 42.4L52.6 47L48 58.8L43.4 47L31.6 42.4L43.4 37.8L48 26Z"
            fill={iconColor}
          />
        );
      case 'streak3':
        return (
          <path
            d="M49 24C49 24 61 33.5 61 44C61 51.6 55.2 57.5 48 57.5C40.8 57.5 35 51.6 35 44C35 38.8 37.8 34.5 40.5 31.5C40.5 35.8 42.6 37.8 44.8 37.8C43.8 32.5 45.8 27.2 49 24Z"
            fill={iconColor}
          />
        );
      case 'streak7':
        return (
          <path
            d="M48 26L52.6 36.2L63.5 37.7L55.6 45.2L57.5 56L48 50.8L38.5 56L40.4 45.2L32.5 37.7L43.4 36.2L48 26Z"
            fill={iconColor}
          />
        );
      case 'streak14':
        return (
          <>
            <circle cx="48" cy="42" r="13" stroke={iconColor} strokeWidth="3" />
            <path
              d="M42 42L46.2 46.2L54.5 38"
              stroke={iconColor}
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        );
      case 'streak21':
      case 'streak100':
        return (
          <path
            d="M31 50L34.5 32L43 39.5L48 28.5L53 39.5L61.5 32L65 50H31ZM33.5 54H62.5V57.5H33.5V54Z"
            fill={iconColor}
          />
        );
      case 'streak30':
        return (
          <path
            d="M36 29H60V39.5C60 46.5 54.6 52 48 52C41.4 52 36 46.5 36 39.5V29ZM30 32H36V39.5C32.2 39.5 30 36.5 30 32ZM60 32H66C66 36.5 63.8 39.5 60 39.5V32ZM45 52H51V58.5H45V52ZM38 58.5H58V62H38V58.5Z"
            fill={iconColor}
          />
        );
      case 'ai_first':
        return (
          <>
            <path
              d="M34 38V33H39M57 33H62V38M62 50V55H57M39 55H34V50"
              stroke={iconColor}
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M48 35L50.4 41.6L57 44L50.4 46.4L48 53L45.6 46.4L39 44L45.6 41.6L48 35Z"
              fill={iconColor}
            />
          </>
        );
      case 'ai_10':
        return (
          <>
            <circle cx="48" cy="43" r="12" stroke={iconColor} strokeWidth="2.4" />
            <circle cx="48" cy="43" r="5" fill={iconColor} />
          </>
        );
      case 'water_goal':
        return (
          <path
            d="M48 30C48 30 59 43 59 51.5C59 57.5 54.1 62.5 48 62.5C41.9 62.5 37 57.5 37 51.5C37 43 48 30 48 30Z"
            fill={iconColor}
          />
        );
      case 'exercise_5':
        return (
          <path
            d="M50 26L36 45H47L44 60L60 40H49L50 26Z"
            fill={iconColor}
          />
        );
      case 'breakfast_3':
        return (
          <>
            <path d="M35 49H61" stroke={iconColor} strokeWidth="2.8" strokeLinecap="round" />
            <path d="M39 46C39 41 43 37 48 37C53 37 57 41 57 46" fill={iconColor} />
            <path
              d="M48 29V33M37 35L40 37.5M59 35L56 37.5"
              stroke={iconColor}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </>
        );
      case 'protein_80':
        return (
          <>
            <polygon
              points="48,29 59,35.5 59,48.5 48,55 37,48.5 37,35.5"
              stroke={iconColor}
              strokeWidth="2.8"
            />
            <circle cx="48" cy="42" r="4.5" fill={iconColor} />
          </>
        );
      case 'full_day':
      default:
        return (
          <>
            <circle cx="48" cy="43" r="13" stroke={iconColor} strokeWidth="2.6" />
            <path
              d="M48 30V56M35 43H61"
              stroke={iconColor}
              strokeWidth="2"
              strokeOpacity="0.65"
            />
            <circle cx="48" cy="43" r="4.5" fill={iconColor} />
          </>
        );
    }
  };

  const frontFace = (
    <div
      style={{
        width: dim,
        height: dim,
        filter: unlocked ? `drop-shadow(0 8px 14px ${theme.glow})` : undefined,
        backfaceVisibility: 'hidden',
      }}
      className="relative inline-flex items-center justify-center overflow-hidden rounded-full select-none"
    >
      <svg
        width={dim}
        height={dim}
        viewBox="0 0 96 96"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id={`${gradId}-rim`} x1="12" y1="8" x2="84" y2="86" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={rim1} />
            <stop offset="48%" stopColor={rim2} />
            <stop offset="100%" stopColor={rim3} />
          </linearGradient>
          <linearGradient id={`${gradId}-depth`} x1="48" y1="18" x2="48" y2="92" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={rim2} />
            <stop offset="100%" stopColor={rim3} />
          </linearGradient>
          <linearGradient id={`${gradId}-face`} x1="22" y1="16" x2="74" y2="78" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={face1} />
            <stop offset="100%" stopColor={face2} />
          </linearGradient>
          <linearGradient
            id={`${gradId}-holo`}
            x1={`${tilt.gx}%`}
            y1="0%"
            x2={`${100 - tilt.gx}%`}
            y2="100%"
          >
            <stop offset="0%" stopColor={unlocked ? theme.holoA : 'rgba(255,255,255,0.12)'} />
            <stop offset="50%" stopColor="rgba(255,255,255,0.06)" />
            <stop offset="100%" stopColor={unlocked ? theme.holoB : 'rgba(255,255,255,0)'} />
          </linearGradient>
          <filter id={`${gradId}-emboss`} x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="1.8" stdDeviation="1.2" floodColor="#000000" floodOpacity="0.38" />
          </filter>
        </defs>

        {renderBaseShape(theme.shape)}

        {/* Embossed inner emblem */}
        <g filter={`url(#${gradId}-emboss)`}>{renderEmblem()}</g>

        {/* Micro tag pill at bottom of medal */}
        <g transform="translate(48, 66)">
          <rect
            x="-13"
            y="-6"
            width="26"
            height="12"
            rx="6"
            fill={unlocked ? rim3 : '#A8A49B'}
            stroke={bevelColor}
            strokeWidth="0.9"
          />
          <text
            x="0"
            y="2.8"
            textAnchor="middle"
            fontSize="7.5"
            fontWeight="700"
            letterSpacing="0.5"
            fill={unlocked ? iconColor : '#EFECE5'}
          >
            {theme.tag}
          </text>
        </g>
      </svg>

      {unlocked && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/45 to-transparent animate-[medal-sheen_3.8s_ease-in-out_infinite]"
        />
      )}
    </div>
  );

  if (!interactive3D) {
    return frontFace;
  }

  const backFace = (
    <div
      style={{
        width: dim,
        height: dim,
        transform: 'rotateY(180deg)',
        backfaceVisibility: 'hidden',
        filter: unlocked ? `drop-shadow(0 8px 14px ${theme.glow})` : undefined,
      }}
      className="absolute inset-0 flex flex-col items-center justify-center rounded-full border-2 p-3 text-center select-none"
    >
      <div
        style={{
          background: unlocked
            ? `radial-gradient(circle at 30% 25%, ${theme.rimLight}, ${theme.rimMid} 52%, ${theme.rimDark})`
            : 'linear-gradient(135deg, #EAE6DD, #C7C2B7)',
          borderColor: bevelColor,
        }}
        className="flex h-full w-full flex-col items-center justify-center rounded-full border-2 px-3 shadow-inner"
      >
        <span
          style={{ color: unlocked ? '#FFF9EC' : '#6B675E' }}
          className="text-[9px] font-bold tracking-[0.18em] uppercase opacity-85"
        >
          {code ?? 'CALSNAP'}
        </span>
        <p
          style={{ color: unlocked ? '#FFFFFF' : '#57534A' }}
          className="mt-1 line-clamp-3 text-[10px] font-semibold leading-tight"
        >
          {inscription ?? title ?? '自律印记'}
        </p>
        <span
          style={{
            color: unlocked ? theme.accent : '#6B675E',
            backgroundColor: unlocked ? 'rgba(0,0,0,0.22)' : 'rgba(0,0,0,0.08)',
          }}
          className="mt-1.5 rounded-full px-2 py-0.5 text-[8px] font-semibold tracking-wider"
        >
          {unlocked && unlockedAt ? unlockedAt : 'LOCKED'}
        </span>
      </div>
    </div>
  );

  return (
    <div
      ref={containerRef}
      style={{ perspective: '760px', width: dim, height: dim }}
      onPointerDown={(e) => {
        pointerStartRef.current = { x: e.clientX, y: e.clientY };
        movedRef.current = false;
        updateTiltFromPoint(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pointerStartRef.current) {
          const dx = Math.abs(e.clientX - pointerStartRef.current.x);
          const dy = Math.abs(e.clientY - pointerStartRef.current.y);
          if (dx > 7 || dy > 7) movedRef.current = true;
        }
        if (e.buttons > 0 || e.pointerType === 'touch') {
          updateTiltFromPoint(e.clientX, e.clientY);
        }
      }}
      onPointerUp={() => {
        if (flippable && !movedRef.current) {
          setFlipped((prev) => !prev);
        }
        pointerStartRef.current = null;
        resetTilt();
      }}
      onPointerLeave={() => {
        pointerStartRef.current = null;
        resetTilt();
      }}
      onPointerCancel={() => {
        pointerStartRef.current = null;
        resetTilt();
      }}
      className="relative inline-flex cursor-grab touch-none items-center justify-center active:cursor-grabbing"
    >
      <div
        style={{
          width: dim,
          height: dim,
          transformStyle: 'preserve-3d',
          transform: tilt.active
            ? `rotateX(${tilt.rx}deg) rotateY(${(flipped ? 180 : 0) + tilt.ry}deg) scale(1.06)`
            : flipped
              ? 'rotateY(180deg)'
              : undefined,
          transition: tilt.active
            ? 'transform 60ms linear'
            : 'transform 460ms cubic-bezier(0.22, 0.9, 0.32, 1)',
        }}
        className={
          !tilt.active && !flipped
            ? 'relative animate-[medal-float-3d_3.4s_ease-in-out_infinite]'
            : 'relative'
        }
      >
        {frontFace}
        {flippable && backFace}
      </div>
    </div>
  );
}
