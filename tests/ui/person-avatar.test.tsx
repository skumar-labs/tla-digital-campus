import { render } from '@testing-library/react';
import { PersonAvatar } from '@/components/common/PersonAvatar';
import { createSeed } from '@/data/seed';
import { ADMIN_PORTRAIT_ID, photoFor, portraitFor } from '@/lib/portraits';

const seed = createSeed({ now: () => new Date('2026-12-09T15:00:00Z') });
const seededIds = [...Object.keys(seed.students), ...Object.keys(seed.teachers), ADMIN_PORTRAIT_ID];

describe('portraits', () => {
  it('gives every seeded person and the admin a hand-picked, distinct portrait', () => {
    const looks = seededIds.map((id) => JSON.stringify(portraitFor(id)));
    expect(new Set(looks).size).toBe(seededIds.length);
  });

  it('derives a stable portrait for people created during a demo', () => {
    const id = 'stu-runtime-1234';
    expect(portraitFor(id)).toEqual(portraitFor(id));
    expect(portraitFor(id).skin).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('renders a decorative SVG with unique clip-path ids per instance', () => {
    const { container } = render(
      <>
        <PersonAvatar personId="stu-emma-wilson" />
        <PersonAvatar personId="stu-emma-wilson" />
      </>,
    );
    const svgs = container.querySelectorAll('svg');
    expect(svgs).toHaveLength(2);
    svgs.forEach((svg) => expect(svg).toHaveAttribute('aria-hidden', 'true'));
    const clipIds = [...container.querySelectorAll('clipPath')].map((c) => c.id);
    expect(new Set(clipIds).size).toBe(2);
  });

  it('shows the owner-provided photo for the admin, decoratively, and illustrations for everyone else', () => {
    expect(photoFor(ADMIN_PORTRAIT_ID)).toBeTruthy();
    expect(photoFor('stu-emma-wilson')).toBeUndefined();
    const { container } = render(<PersonAvatar personId={ADMIN_PORTRAIT_ID} />);
    const img = container.querySelector('img');
    expect(img).toHaveAttribute('alt', '');
    expect(img).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelector('svg')).toBeNull();
  });
});
