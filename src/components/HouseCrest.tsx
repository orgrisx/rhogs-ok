import type { HogwartsHouse } from '../types/game';

interface HouseCrestProps {
  house: HogwartsHouse;
  size?: number;
}

const HOUSE_PALETTE: Record<HogwartsHouse, { bg: string; accent: string; initial: string }> = {
  Gryffindor: { bg: '#6e1419', accent: '#d4af37', initial: 'G' },
  Slytherin: { bg: '#13442d', accent: '#b7c7c2', initial: 'S' },
  Ravenclaw: { bg: '#162d57', accent: '#c99b52', initial: 'R' },
  Hufflepuff: { bg: '#a67b14', accent: '#1a1816', initial: 'H' },
};

export function HouseCrest({ house, size = 34 }: HouseCrestProps) {
  const pal = HOUSE_PALETTE[house];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 44"
      fill="none"
      aria-label={`${house} Crest`}
      className="shrink-0"
    >
      <path
        d="M20 2L36 7.5V21.5C36 31.8 28.8 39.2 20 42C11.2 39.2 4 31.8 4 21.5V7.5L20 2Z"
        fill={pal.bg}
        stroke={pal.accent}
        strokeWidth="2"
      />
      <path
        d="M20 5.5L32.5 9.8V21.2C32.5 29.6 26.8 35.6 20 38.2C13.2 35.6 7.5 29.6 7.5 21.2V9.8L20 5.5Z"
        stroke={pal.accent}
        strokeOpacity="0.45"
        strokeWidth="1"
      />
      <text
        x="20"
        y="26.5"
        textAnchor="middle"
        fill={pal.accent}
        fontSize="16"
        fontWeight="700"
        fontFamily="Cinzel, Georgia, serif"
      >
        {pal.initial}
      </text>
    </svg>
  );
}
