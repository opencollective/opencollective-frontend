import React from 'react';

import { AnimatedIllustration, Cutout, Move } from './AnimatedIllustration';

const timing = { duration: 3600 };

const VISITOR =
  '3 19.4, 18.2 49.1, 22.6 52.1, 26.1 46.1, 35.9 61.3, 40.2 57.6, 41.4 51.7, 29 40.6, 32.8 30.2, 32 26, 22.1 20.5';
const FEET = '27.6 41.6, 26.2 44, 33.5 59, 37.3 61.6, 40.2 57.6, 40.7 50.6, 28.9 40.5';
/** The line between a wing and the body belongs to both, so they are still complete when the wing opens */
const BODY =
  '3.3 20, 3.9 19.4, 10.7 23.2, 14.2 23, 15.9 24, 18 25.4, 20 27.2, 22 29.3, 23.5 31.4, 25.3 34.2, 26.9 37.7, 27.9 40.5, 27.8 41.8, 27.2 43.4, 26.3 44.2, 24.5 44.3, 22 43.3, 19.6 41.4, 17 39.1, 13 34, 11.6 32.2, 10.9 30.3, 10.3 28, 9.5 27.3, 3.5 21.3';
const GREEN_WING =
  '14.1 23, 14.1 24.2, 15.9 24.7, 16.9 25.3, 21.1 29.1, 23.2 31.7, 24.6 33.9, 26 36, 32.5 29.7, 32 26.7, 26.3 22.6, 16.1 21.2';
const YELLOW_WING =
  '9.1 27.9, 11 35.8, 18.3 48.4, 22.9 51.2, 23.7 48.1, 21.7 44.3, 20.6 42.2, 20.6 40.7, 19.2 39.8, 13.2 32.8, 11.8 30.6, 11 26.8, 9.8 27.2';
const RESIDENT =
  '51.5 59, 55.4 66.6, 55.4 72.2, 57 84.1, 57.4 84.6, 60.4 85.3, 64.6 84.3, 67.9 81.6, 69.9 79.5, 71.3 77.3, 72.3 74.2, 72.5 70.4, 69.5 64.8, 66 59.8, 62.3 56.9, 61.1 56, 57.8 55.7, 55.9 55.6';

const loop = [
  { transform: 'none' },
  { transform: 'rotate(-14deg)', offset: 0.1, easing: 'cubic-bezier(0.45, 0, 0.35, 1)' },
  { transform: 'rotate(370deg)', offset: 0.58 },
  { transform: 'rotate(357deg)', offset: 0.7 },
  { transform: 'rotate(360deg)', offset: 0.8 },
  { transform: 'rotate(360deg)' },
];

/** Gathers speed, dives with folded wings, then brakes */
const flap = (angle: number) => [
  { transform: 'none' },
  { transform: `rotate(${angle}deg)`, offset: 0.08 },
  { transform: `rotate(${angle * -0.1}deg)`, offset: 0.12 },
  { transform: `rotate(${angle}deg)`, offset: 0.165 },
  { transform: `rotate(${angle * -0.1}deg)`, offset: 0.205 },
  { transform: `rotate(${angle * 0.9}deg)`, offset: 0.25 },
  { transform: `rotate(${angle * 0.1}deg)`, offset: 0.29 },
  { transform: `rotate(${angle * 0.6}deg)`, offset: 0.32 },
  { transform: `rotate(${angle * 0.2}deg)`, offset: 0.4 },
  { transform: `rotate(${angle}deg)`, offset: 0.57 },
  { transform: 'none', offset: 0.62 },
  { transform: `rotate(${angle * 0.7}deg)`, offset: 0.67 },
  { transform: 'none', offset: 0.72 },
  { transform: `rotate(${angle * 0.3}deg)`, offset: 0.77 },
  { transform: 'none', offset: 0.83 },
  { transform: 'none' },
];
const flapGreenWing = flap(-50);
const flapYellowWing = flap(50);

/** The feet are always a bit late on the body */
const trail = [
  { transform: 'none' },
  { transform: 'rotate(8deg)', offset: 0.12 },
  { transform: 'rotate(-20deg)', offset: 0.32 },
  { transform: 'rotate(-10deg)', offset: 0.48 },
  { transform: 'rotate(16deg)', offset: 0.62 },
  { transform: 'rotate(-6deg)', offset: 0.75 },
  { transform: 'none', offset: 0.86 },
  { transform: 'none' },
];

/** Looks up to watch the loop, then nods */
const cheer = [
  { transform: 'none' },
  { transform: 'none', offset: 0.1 },
  { transform: 'scale(1.02, 0.94)', offset: 0.18 },
  { transform: 'rotate(2deg) scale(0.98, 1.18)', offset: 0.33 },
  { transform: 'rotate(1deg) scale(0.98, 1.15)', offset: 0.5 },
  { transform: 'scale(1.02, 0.95)', offset: 0.61 },
  { transform: 'scale(0.98, 1.12)', offset: 0.7 },
  { transform: 'scale(1.01, 0.96)', offset: 0.79 },
  { transform: 'scale(1, 1.05)', offset: 0.87 },
  { transform: 'none', offset: 0.95 },
  { transform: 'none' },
];

export const LoopingBird = ({ className, alt = '' }: { className?: string; alt?: string }) => (
  <AnimatedIllustration
    src="/static/images/become-a-host/whoAreFiscalHost-illustration.png"
    width={676}
    height={432}
    sizes="260px"
    alt={alt}
    className={className}
  >
    <Cutout without={[VISITOR, RESIDENT]} />
    <Move joint="64 86" keyframes={cheer} timing={timing}>
      <Cutout outline={RESIDENT} />
    </Move>
    <Move joint="26.2 18.5" keyframes={loop} timing={timing}>
      <Move joint="27.3 42.8" keyframes={trail} timing={timing}>
        <Cutout outline={FEET} />
      </Move>
      <Move joint="14.4 24" keyframes={flapGreenWing} timing={timing}>
        <Cutout outline={GREEN_WING} />
      </Move>
      <Move joint="10.6 27.6" keyframes={flapYellowWing} timing={timing}>
        <Cutout outline={YELLOW_WING} />
      </Move>
      <Cutout outline={BODY} />
    </Move>
  </AnimatedIllustration>
);
