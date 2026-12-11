import { useEffect, useRef, type CSSProperties } from 'react';

interface Circle {
  /** Stable key. */
  id: string;
  /** Diameter in rem. */
  size: number;
  /** Position as a percentage of the panel. */
  top: number;
  left: number;
  /** Parallax strength in px at the panel edge; negative moves against the pointer. */
  depth: number;
  kind: 'ring' | 'dot' | 'disc';
  /** Float cycle in seconds, and its offset. */
  float: number;
  delay: number;
}

const CIRCLES: Circle[] = [
  { id: 'a', size: 9, top: 8, left: 62, depth: 18, kind: 'ring', float: 11, delay: 0 },
  { id: 'b', size: 3.5, top: 22, left: 84, depth: -26, kind: 'disc', float: 8, delay: -2 },
  { id: 'c', size: 0.75, top: 30, left: 70, depth: 34, kind: 'dot', float: 6, delay: -1 },
  { id: 'd', size: 5, top: 40, left: 82, depth: -14, kind: 'ring', float: 13, delay: -4 },
  { id: 'e', size: 0.5, top: 18, left: 40, depth: 40, kind: 'dot', float: 7, delay: -3 },
  { id: 'f', size: 14, top: 64, left: 70, depth: 10, kind: 'ring', float: 16, delay: -6 },
  { id: 'g', size: 2.25, top: 72, left: 8, depth: -30, kind: 'disc', float: 9, delay: -5 },
  { id: 'h', size: 0.625, top: 80, left: 44, depth: 28, kind: 'dot', float: 5.5, delay: -2.5 },
];

const KIND_CLASS: Record<Circle['kind'], string> = {
  ring: 'rounded-full border border-gold/30',
  disc: 'rounded-full bg-gold/10 ring-1 ring-gold/20',
  dot: 'rounded-full bg-gold/60',
};

function prefersReducedMotion() {
  return (
    typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Decorative floating circles for the sign-in branding panel. They drift slowly, shift
 * with the pointer (parallax) and a gold ring follows the cursor while it is over the
 * panel. Pointer effects are skipped for reduced-motion users and on touch input.
 */
export function AmbientCircles() {
  const rootRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const panel = root?.parentElement;
    if (!root || !panel || prefersReducedMotion()) return;
    let frame = 0;

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const rect = panel.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        // -1 … 1 from the panel centre, used by each circle's parallax offset.
        root.style.setProperty('--px', ((x / rect.width) * 2 - 1).toFixed(3));
        root.style.setProperty('--py', ((y / rect.height) * 2 - 1).toFixed(3));
        root.style.setProperty('--cx', `${x}px`);
        root.style.setProperty('--cy', `${y}px`);
        cursorRef.current?.setAttribute('data-active', 'true');
      });
    };
    const onLeave = () => {
      cancelAnimationFrame(frame);
      root.style.setProperty('--px', '0');
      root.style.setProperty('--py', '0');
      cursorRef.current?.removeAttribute('data-active');
    };

    panel.addEventListener('pointermove', onMove);
    panel.addEventListener('pointerleave', onLeave);
    return () => {
      cancelAnimationFrame(frame);
      panel.removeEventListener('pointermove', onMove);
      panel.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  return (
    <div ref={rootRef} aria-hidden className="login-fade pointer-events-none absolute inset-0">
      {CIRCLES.map((c) => (
        <div
          key={c.id}
          className="absolute transition-transform duration-700 ease-out"
          style={
            {
              top: `${c.top}%`,
              left: `${c.left}%`,
              width: `${c.size}rem`,
              height: `${c.size}rem`,
              transform: `translate(calc(var(--px, 0) * ${c.depth}px), calc(var(--py, 0) * ${c.depth}px))`,
            } as CSSProperties
          }
        >
          <div
            className={`login-float size-full ${KIND_CLASS[c.kind]}`}
            style={{ animationDuration: `${c.float}s`, animationDelay: `${c.delay}s` }}
          />
        </div>
      ))}
      {/* Cursor-following ring, visible only while a mouse is over the panel. */}
      <div
        ref={cursorRef}
        className="absolute left-0 top-0 size-14 -translate-x-1/2 -translate-y-1/2 rounded-full border border-gold/50 opacity-0 transition-[opacity,left,top] duration-300 ease-out data-[active]:opacity-100"
        style={{ left: 'var(--cx, 0)', top: 'var(--cy, 0)' }}
      >
        <span className="absolute left-1/2 top-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gold" />
      </div>
    </div>
  );
}
