import type { SpellId } from '../types/game';

interface SpellIconProps {
  spell: SpellId | 'broom';
  color?: string;
}

export function SpellIcon({ spell, color = '#f3ead8' }: SpellIconProps) {
  if (spell === 'lumos') {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="9" r="4" stroke={color} strokeWidth="1.8" />
        <path d="M12 2V3.5M12 14.5V16M5.5 9H4M20 9H18.5M7.4 4.4L8.5 5.5M16.6 4.4L15.5 5.5" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
        <path d="M12 16L12 22" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (spell === 'incendio') {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M12 2C12 2 17.5 7.2 17.5 13C17.5 16.6 15 19.8 12 21C9 19.8 6.5 16.6 6.5 13C6.5 10.2 8.2 7.8 9.2 6.6C9.5 8.8 10.9 9.8 10.9 9.8C10.9 9.8 10.4 5.5 12 2Z"
          stroke={color}
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (spell === 'leviosa') {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M5 17C8.5 17 15.5 17 19 17" stroke={color} strokeWidth="1.7" strokeLinecap="round" />
        <path d="M8 13C10 9 14 9 16 13" stroke={color} strokeWidth="1.7" strokeLinecap="round" />
        <path d="M12 4V11M12 4L9.5 6.5M12 4L14.5 6.5" stroke={color} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (spell === 'expelliarmus') {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M13 3L5 14H12L11 21L19 10H12L13 3Z" stroke={color} strokeWidth="1.7" strokeLinejoin="round" />
      </svg>
    );
  }
  if (spell === 'alohomora') {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="9" cy="10" r="4.5" stroke={color} strokeWidth="1.7" />
        <path d="M13.5 10H21V14M18 10V13" stroke={color} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (spell === 'patronum') {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M12 3L19 7V13C19 17.2 15.9 20.4 12 21.5C8.1 20.4 5 17.2 5 13V7L12 3Z" stroke={color} strokeWidth="1.7" strokeLinejoin="round" />
        <path d="M12 7.5V16.5M8.5 11.5H15.5" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M3 19L15 7M15 7L18 4M15 7L19 11" stroke={color} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4 16L8 20" stroke={color} strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}
