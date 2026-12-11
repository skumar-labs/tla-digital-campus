import { useId, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { photoFor, portraitFor, type HairStyle } from '@/lib/portraits';

/** Hair drawn behind the head and shoulders (long styles). */
function hairBack(style: HairStyle, color: string): ReactNode {
  switch (style) {
    case 'long':
      return <path d="M19.5 26C19 14 25 10 32 10s13 4 12.5 16L46 50c-6 2-22 2-28 0Z" fill={color} />;
    case 'bob':
      return <path d="M19 27C18.5 14 25 10 32 10s13.5 4 13 17l.5 11.5c-4.5 2-22.5 2-27 0Z" fill={color} />;
    case 'ponytail':
      return <ellipse cx="44.5" cy="31" rx="4" ry="9.5" fill={color} transform="rotate(-12 44.5 31)" />;
    default:
      return null;
  }
}

/** Hair drawn over the top of the head. */
function hairFront(style: HairStyle, color: string): ReactNode {
  switch (style) {
    case 'short':
      return (
        <path
          d="M21.2 25C20.5 15.5 26 12 32.5 12S44 15.5 42.8 25c-1.8-5-5.3-6.5-10.8-6.5-5 0-9 2-10.8 6.5Z"
          fill={color}
        />
      );
    case 'crop':
      return (
        <path
          d="M21.6 23c-.1-7 4.4-10 10.4-10s10.5 3 10.4 10c-2.4-4.2-5.9-5.5-10.4-5.5s-8 1.3-10.4 5.5Z"
          fill={color}
        />
      );
    case 'shaved':
      return (
        <path
          d="M21.6 23c-.1-7 4.4-10 10.4-10s10.5 3 10.4 10c-2.4-4.2-5.9-5.5-10.4-5.5s-8 1.3-10.4 5.5Z"
          fill={color}
          opacity="0.45"
        />
      );
    case 'side':
    case 'ponytail':
      return (
        <path
          d="M20.5 27C19 15 25.5 11 33 11s12.5 5 10.5 16c-1-6-3.5-9-7.5-9.5-3 3.5-10 5.5-15.5 9.5Z"
          fill={color}
        />
      );
    case 'long':
    case 'bob':
      return (
        <path
          d="M20.8 27C20 15 26 11.5 32 11.5S44 15 43.2 27c-1.7-7-5.2-10-11.2-10-4.5 2-8.5 5-11.2 10Z"
          fill={color}
        />
      );
    case 'bun':
      return (
        <>
          <circle cx="32" cy="9.5" r="5.5" fill={color} />
          <path
            d="M21.2 25C20.5 15.5 26 12 32.5 12S44 15.5 42.8 25c-1.8-5-5.3-6.5-10.8-6.5-5 0-9 2-10.8 6.5Z"
            fill={color}
          />
        </>
      );
    case 'curly':
      return (
        <g fill={color}>
          {[
            [21.5, 24, 3.6],
            [22.5, 18, 4.4],
            [26.5, 13.5, 4.8],
            [32, 11.5, 5],
            [37.5, 13.5, 4.8],
            [41.5, 18, 4.4],
            [42.5, 24, 3.6],
          ].map(([cx, cy, r]) => (
            <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} />
          ))}
        </g>
      );
  }
}

/**
 * A person's profile picture: an owner-provided photo where one exists, otherwise an
 * illustrated portrait. Decorative, because the name is always shown alongside. Size it
 * with a `size-*` class.
 */
export function PersonAvatar({ personId, className }: { personId: string; className?: string }) {
  const p = portraitFor(personId);
  const photo = photoFor(personId);
  const clipId = `portrait-${useId().replace(/[^\w-]/g, '')}`;
  if (photo) {
    return (
      <img
        src={photo}
        alt=""
        aria-hidden
        width={192}
        height={192}
        decoding="async"
        data-portrait={personId}
        className={cn('size-8 shrink-0 rounded-full object-cover ring-1 ring-black/5', className)}
      />
    );
  }
  return (
    <svg
      viewBox="0 0 64 64"
      aria-hidden
      focusable="false"
      data-portrait={personId}
      className={cn('size-8 shrink-0 rounded-full ring-1 ring-black/5', className)}
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx="32" cy="32" r="32" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <rect width="64" height="64" fill={p.background} />
        {hairBack(p.hairStyle, p.hair)}
        <rect x="27.5" y="33" width="9" height="12" rx="3" fill={p.skin} />
        <rect x="27.5" y="33" width="9" height="12" rx="3" fill="#000" opacity="0.12" />
        <path d="M9 66c0-15 10.5-21.5 18.5-22.5L32 49l4.5-5.5C44.5 44.5 55 51 55 66Z" fill={p.shirt} />
        <circle cx="21.6" cy="27.5" r="2.3" fill={p.skin} />
        <circle cx="42.4" cy="27.5" r="2.3" fill={p.skin} />
        <ellipse cx="32" cy="26.5" rx="10.5" ry="12.5" fill={p.skin} />
        {p.beard && (
          <path
            d="M21.8 28c0 9 4.8 12.5 10.2 12.5S42.2 37 42.2 28c-2 5-5.6 7-10.2 7s-8.2-2-10.2-7Z"
            fill={p.hair}
          />
        )}
        {hairFront(p.hairStyle, p.hair)}
        {p.glasses && (
          <g fill="none" stroke="#23272a" strokeWidth="1.2">
            <circle cx="27.6" cy="27.5" r="3.2" />
            <circle cx="36.4" cy="27.5" r="3.2" />
            <path d="M30.8 27.5h2.4" />
          </g>
        )}
      </g>
    </svg>
  );
}
