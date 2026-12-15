import { Folder } from 'lucide-react';

const fold = (value: string) =>
  value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

/** Iconițe vectoriale minimale per specialitate/capitol, în stil Apple. */
export default function SpecialtyIcon({ name, size = 22 }: { name: string; size?: number }) {
  const k = fold(name);
  const props = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
  };

  // Cardiologie & Hipertensiune
  if (k.includes('cardio') || k.includes('hipertensiune')) {
    return (
      <svg {...props}>
        <path d="M12 20.5s-7.5-4.6-9-9.2C1.9 7.8 4.4 4.5 7.8 4.5c1.9 0 3.4 1 4.2 2.4.8-1.4 2.3-2.4 4.2-2.4 3.4 0 5.9 3.3 4.8 6.8-1.5 4.6-9 9.2-9 9.2Z" />
        <path d="M7.5 12h2l1.3-2.5 2.2 5 1.4-2.5h2.1" />
      </svg>
    );
  }

  // Nefrologie / Tulburări renale
  if (k.includes('nefro') || k.includes('renal') || k.includes('urinar')) {
    return (
      <svg {...props}>
        <path d="M8.5 4.5C5.5 4.5 3.5 7.2 3.5 11c0 4.2 2.4 8 5.8 8 1.5 0 2.2-1 2.2-2.4 0-1.1-.8-1.8-.8-3.1 0-1.4.8-2.2.8-3.5 0-2.6-1-5.5-3-5.5Z" />
        <path d="M15.5 4.5c3 0 5 2.7 5 6.5 0 4.2-2.4 8-5.8 8-1.5 0-2.2-1-2.2-2.4 0-1.1.8-1.8.8-3.1 0-1.4-.8-2.2-.8-3.5 0-2.6 1-5.5 3-5.5Z" />
      </svg>
    );
  }

  // Pneumologie
  if (k.includes('pneumo') || k.includes('respirat') || k.includes('pulmon')) {
    return (
      <svg {...props}>
        <path d="M12 3.5v7" />
        <path d="M12 10.5c-1.5 0-2.5 1-3.5 2.5L5 17.5c-.8 1-.2 2.5 1 2.5h3.5c1 0 1.5-.8 1.5-2V11" />
        <path d="M12 10.5c1.5 0 2.5 1 3.5 2.5L19 17.5c.8 1 .2 2.5-1 2.5h-3.5c-1 0-1.5-.8-1.5-2V11" />
      </svg>
    );
  }

  // Neurologie
  if (k.includes('neuro')) {
    return (
      <svg {...props}>
        <path d="M9.5 4.5a3.5 3.5 0 0 0-3.4 4.2A3.5 3.5 0 0 0 5 15.2a3.5 3.5 0 0 0 4.5 4.3h2.5v-15H9.5Z" />
        <path d="M14.5 4.5a3.5 3.5 0 0 1 3.4 4.2 3.5 3.5 0 0 1 1.1 6.5 3.5 3.5 0 0 1-4.5 4.3H12v-15h2.5Z" />
        <path d="M8.5 10.5h1.5m4 3h1.5" />
      </svg>
    );
  }

  // Reumatologie
  if (k.includes('reumat')) {
    return (
      <svg {...props}>
        <path d="M8 4.5c0 2.2 1.8 4 4 4s4-1.8 4-4" />
        <path d="M8 19.5c0-2.2 1.8-4 4-4s4 1.8 4 4" />
        <rect x="7" y="10.2" width="10" height="3.6" rx="1.8" />
      </svg>
    );
  }

  // Hematologie / Boală venoasă tromboembolică
  if (k.includes('hemato') || k.includes('venoas') || k.includes('trombo')) {
    return (
      <svg {...props}>
        <path d="M12 3.5c-3.5 4.6-6 7.9-6 11a6 6 0 0 0 12 0c0-3.1-2.5-6.4-6-11Z" />
        <path d="M9.5 15a2.5 2.5 0 0 0 2.5 2.5" />
      </svg>
    );
  }

  // Endocrinologie
  if (k.includes('endocrin') || k.includes('tiroid')) {
    return (
      <svg {...props}>
        <path d="M9 6.5c-2.5 0-4 2.2-4 5.5s1.5 5.5 4 5.5c1.5 0 2.2-1 2.5-2.5h1c.3 1.5 1 2.5 2.5 2.5 2.5 0 4-2.2 4-5.5S17.5 6.5 15 6.5c-1.5 0-2.2 1-2.5 2.5h-1C11.2 7.5 10.5 6.5 9 6.5Z" />
        <path d="M12 4v16" opacity="0.45" />
      </svg>
    );
  }

  // Diabet
  if (k.includes('diabet')) {
    return (
      <svg {...props}>
        <path d="M12 3.5c-3 4-5.2 6.8-5.2 9.6a5.2 5.2 0 0 0 10.4 0c0-2.8-2.2-5.6-5.2-9.6Z" />
        <path d="M12 10.5v5m-2.5-2.5h5" />
      </svg>
    );
  }

  // Echilibru hidro-electrolitic
  if (k.includes('echilibr') || k.includes('hidro') || k.includes('electrolit')) {
    return (
      <svg {...props}>
        <path d="M12 4v16M6 20h12" />
        <path d="M5 8h14" />
        <path d="M5 8l-2 5h4l-2-5Zm14 0-2 5h4l-2-5Z" />
      </svg>
    );
  }

  // Sepsis / ITS și HIV / Infecții
  if (k.includes('sepsis') || k.includes('its') || k.includes('hiv') || k.includes('infect')) {
    return (
      <svg {...props}>
        <circle cx="12" cy="12" r="5" />
        <path d="M12 3.5V7m0 10v3.5M3.5 12H7m10 0h3.5M6 6l2.5 2.5m7 7L18 18M18 6l-2.5 2.5m-7 7L6 18" />
      </svg>
    );
  }

  // Terapie intensivă
  if (k.includes('terapie') || k.includes('intensiv')) {
    return (
      <svg {...props}>
        <rect x="3.5" y="5" width="17" height="12" rx="2.5" />
        <path d="M6.5 11.5h2.5l1.5-3.5 2.2 6 1.5-2.5h3" />
        <path d="M9 20h6" />
      </svg>
    );
  }

  // Gastroenterologie / Boli hepatice
  if (k.includes('gastro') || k.includes('hepat')) {
    return (
      <svg {...props}>
        <path d="M4.5 12c0-3.5 3-6 7.5-6 4.2 0 7.5 2.2 7.5 5.2 0 2.5-2 4.3-4.8 4.3-1.8 0-3-.8-4.2-1.8-1.2 2.2-2.6 3.8-4.2 3.8-1.1 0-1.8-2.3-1.8-5.5Z" />
      </svg>
    );
  }

  return <Folder size={size} strokeWidth={1.8} aria-hidden />;
}
