import adminPhotoUrl from '@/assets/people/admin-khushboo.webp';

/**
 * Profile portraits. The fictional demo people get illustrated SVG portraits: seeded
 * people have hand-picked looks, and anyone created during a demo gets a stable look
 * derived from their ID. The admin persona (the academy founder) uses a photo the owner
 * provided. Presentation only: nothing here is stored with the demo data.
 */
export type HairStyle = 'short' | 'crop' | 'side' | 'long' | 'bob' | 'bun' | 'ponytail' | 'curly' | 'shaved';

export interface Portrait {
  background: string;
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  shirt: string;
  glasses?: boolean;
  beard?: boolean;
}

/** The admin persona's portrait key. */
export const ADMIN_PORTRAIT_ID = 'admin';

/** Owner-provided photos, which take the place of the illustration. */
const PHOTOS: Record<string, string> = {
  [ADMIN_PORTRAIT_ID]: adminPhotoUrl,
};

/** The owner-provided photo URL for a person, if there is one. */
export function photoFor(personId: string): string | undefined {
  return PHOTOS[personId];
}

const BG = { sage: '#e7efec', sand: '#f6ecdc', mist: '#e5eef5', blush: '#f3e7e3' } as const;

const SEEDED: Record<string, Portrait> = {
  [ADMIN_PORTRAIT_ID]: {
    background: BG.sand,
    skin: '#e8b996',
    hair: '#3b2a20',
    hairStyle: 'bob',
    shirt: '#173b35',
    glasses: true,
  },
  'tch-sofia-martinez': {
    background: BG.sage,
    skin: '#d9a77e',
    hair: '#2a1d17',
    hairStyle: 'long',
    shirt: '#b4533a',
  },
  'tch-daniel-okafor': {
    background: BG.sand,
    skin: '#6b4029',
    hair: '#1f1a17',
    hairStyle: 'crop',
    shirt: '#2b587a',
    beard: true,
  },
  'tch-camille-tremblay': {
    background: BG.mist,
    skin: '#f2d3bc',
    hair: '#a8743f',
    hairStyle: 'bun',
    shirt: '#173b35',
    glasses: true,
  },
  'stu-emma-wilson': {
    background: BG.sand,
    skin: '#f5d5be',
    hair: '#c9a15a',
    hairStyle: 'ponytail',
    shirt: '#3e6b5e',
  },
  'stu-omar-haddad': {
    background: BG.sage,
    skin: '#c68a5e',
    hair: '#1f1a17',
    hairStyle: 'short',
    shirt: '#565e5b',
    beard: true,
  },
  'stu-liam-obrien': {
    background: BG.blush,
    skin: '#f3cfb4',
    hair: '#b5532f',
    hairStyle: 'side',
    shirt: '#2b587a',
  },
  'stu-mei-chen': {
    background: BG.mist,
    skin: '#efc9a6',
    hair: '#1a1614',
    hairStyle: 'bob',
    shirt: '#9b4a3c',
  },
  'stu-diego-ramirez': {
    background: BG.sage,
    skin: '#c08a62',
    hair: '#2a1d17',
    hairStyle: 'short',
    shirt: '#7a4f17',
  },
  'stu-arjun-mehta': {
    background: BG.sand,
    skin: '#a86b45',
    hair: '#1f1a17',
    hairStyle: 'side',
    shirt: '#173b35',
    glasses: true,
  },
  'stu-aisha-rahman': {
    background: BG.sage,
    skin: '#8a5535',
    hair: '#1f1a17',
    hairStyle: 'long',
    shirt: '#5b4b7a',
  },
  'stu-hannah-kowalski': {
    background: BG.blush,
    skin: '#f5d8c4',
    hair: '#d9b472',
    hairStyle: 'long',
    shirt: '#2b587a',
  },
  'stu-kwame-asante': {
    background: BG.mist,
    skin: '#5c3622',
    hair: '#1f1a17',
    hairStyle: 'shaved',
    shirt: '#b8863f',
  },
  'stu-lucia-fernandes': {
    background: BG.sand,
    skin: '#d6a07a',
    hair: '#3b2a20',
    hairStyle: 'curly',
    shirt: '#3e6b5e',
  },
  'stu-noah-bergstrom': {
    background: BG.mist,
    skin: '#f7dcc8',
    hair: '#c9a15a',
    hairStyle: 'crop',
    shirt: '#565e5b',
    glasses: true,
  },
  'stu-priya-nair': {
    background: BG.sage,
    skin: '#9c6241',
    hair: '#1a1614',
    hairStyle: 'bun',
    shirt: '#b4533a',
  },
};

const SKINS = ['#f5d5be', '#e8b996', '#d6a07a', '#c08a62', '#a86b45', '#8a5535', '#6b4029', '#5c3622'];
const HAIRS = ['#1f1a17', '#3b2a20', '#6b4a2f', '#a8743f', '#c9a15a', '#8c8c8c'];
const STYLES: HairStyle[] = ['short', 'crop', 'side', 'long', 'bob', 'bun', 'ponytail', 'curly'];
const SHIRTS = ['#173b35', '#2b587a', '#3e6b5e', '#7a4f17', '#565e5b', '#b4533a', '#5b4b7a'];
const BACKGROUNDS = Object.values(BG);

/** Small, stable string hash (FNV-1a). */
function hash(value: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

const pick = <T>(list: readonly T[], seed: number, salt: number): T => list[(seed >>> salt) % list.length]!;

/** The portrait for a person ID: hand-picked for seeded people, otherwise derived from the ID. */
export function portraitFor(personId: string): Portrait {
  const seeded = SEEDED[personId];
  if (seeded) return seeded;
  const h = hash(personId);
  return {
    background: pick(BACKGROUNDS, h, 0),
    skin: pick(SKINS, h, 3),
    hair: pick(HAIRS, h, 7),
    hairStyle: pick(STYLES, h, 11),
    shirt: pick(SHIRTS, h, 15),
    glasses: (h >>> 19) % 5 === 0,
  };
}
