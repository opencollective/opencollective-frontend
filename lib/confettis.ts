import confetti from 'canvas-confetti';

/** Like the paint of our illustrations, but more vivid since confettis fade out */
const PAINT_COLORS = ['#f2849e', '#7c9be8', '#f5d547', '#7dbe6a', '#b79be0'];

const drawShape = (path: string) => ({
  type: 'path' as const,
  path,
  matrix: [2.3, 0, 0, 2.3, 0, 0] as unknown as DOMMatrix, // The library wants an array, its types are wrong
});

/** Feathers, lost by our birds in the excitement */
const FEATHER = drawShape(
  'M0-5C3-3.9 3.6-1 2.4 1.2L1.2 1.2 2 1.9C1.6 2.6 1 3.1.4 3.3L.2 5-.2 5-.4 3.3C-3 1.9-3.6-2.4 0-5Z',
);
/** The hand-drawn stars of our illustrations */
const STAR = drawShape(
  'M0-5L.6-1.5 2.5-2.5 1.5-.6 5 0 1.5.6 2.5 2.5.6 1.5 0 5-.6 1.5-2.5 2.5-1.5.6-5 0-1.5-.6-2.5-2.5-.6-1.5Z',
);

/**
 * Produce an animated fireworks with feathers, stars and drops of paint popping all over the screen that slowly
 * fade out. For big celebrations, like a successful order or a collective freshly created.
 * Can only be used client-side.
 *
 * @param {number} durationInMilliseconds: duration for the full animation
 * @param {object} libConfettiParams: passed down to `canvas-confetti`
 */
export const confettiFireworks = (
  durationInMilliseconds = 10000,
  libConfettiParams: Record<string, unknown> = {},
): void => {
  const animationEnd = Date.now() + durationInMilliseconds;
  const randomInRange = (min: number, max: number) => Math.random() * (max - min) + min;
  const confettisParams = {
    disableForReducedMotion: true, // see https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion
    startVelocity: 30,
    spread: 360,
    ticks: 80,
    gravity: 0.7,
    scalar: 1.4,
    shapes: [FEATHER, FEATHER, FEATHER, STAR, 'circle' as const],
    colors: PAINT_COLORS,
    zIndex: 0,
    ...libConfettiParams,
  };

  const interval = setInterval(() => {
    const timeLeft = animationEnd - Date.now();
    if (timeLeft <= 0) {
      return clearInterval(interval);
    } else {
      const particleCount = 50 * (timeLeft / durationInMilliseconds);
      confetti({ ...confettisParams, particleCount, origin: { x: randomInRange(0, 0.3), y: Math.random() - 0.2 } });
      confetti({ ...confettisParams, particleCount, origin: { x: randomInRange(0.7, 1), y: Math.random() - 0.2 } });
    }
  }, 250);
};
