export const DISABLE_ANIMATIONS = (['e2e', 'ci'] as Array<string | undefined>).includes(process.env.OC_ENV);

/**
 * Whether it's OK to play an animation that's only there to please the eye: false for people who prefer reduced motion,
 * and when running tests. Can only be used client-side.
 */
export const canPlayDecorativeAnimations = (): boolean =>
  !DISABLE_ANIMATIONS && Boolean(window.matchMedia?.('(prefers-reduced-motion: no-preference)').matches);
