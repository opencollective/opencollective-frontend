import React from 'react';

import { AnimatedIllustration, Cutout, Move } from './AnimatedIllustration';

const BIG_STAR = '29.5 22, 34 15.3, 43 15.3, 45.5 29, 43 36, 36 39.5, 33.5 39, 30 34';
const MIDDLE_STAR = '49 23, 51.5 18, 55 16.2, 56 16.5, 60 22.7, 59.2 28.9, 55 31.9, 51 30.9, 49 24.5';
const SMALL_STAR = '55.3 11, 57 5.5, 61 5.4, 63.6 8.5, 64 14.5, 62 17.4, 57 16.7, 55.3 12';
const SKY = '0 0, 100 0, 100 32.2, 50 32.2, 50 40, 0 40';

/** The bushes cover the bottom of the buildings */
const LEFT_BUILDING =
  '35.5 42.6, 47.9 42.1, 48.7 49.7, 49.6 64.9, 49.6 66.5, 47.5 69.8, 43 70.6, 42.2 72, 41.2 68, 38.4 67, 38 64.2, 36.4 62.8, 36.1 60';
const MIDDLE_BUILDING = '47.9 49.8, 56.4 49.3, 56.9 62.5, 56.3 63.5, 54 64, 53.8 67.2, 50 68, 49 66';
const RIGHT_BUILDING =
  '54.9 33.3, 55 32.5, 63.9 32.5, 64.9 42, 65.6 59.5, 65.6 61.8, 63 62.2, 59 62.9, 56.3 63, 56 61.5, 55.4 50';
const PLANTER =
  '26 74.5, 27.8 74.2, 28 65, 30 63, 32 61.8, 33.5 59.2, 35.2 58.8, 36.1 60, 36.7 61.2, 37 62.5, 38.2 63.2, 38.6 64.8, 38.8 65.7, 41.2 66.1, 41.9 67.6, 42.2 69.2, 42.6 69.3, 43.4 68.6, 44.4 69.3, 45 68.3, 47 68.3, 47.1 65.8, 47.6 65, 48.2 64.6, 49 64.9, 49.7 66.8, 50.5 66.1, 51.6 66, 52.1 66.4, 52.4 65.9, 53.1 65.9, 53.2 64.1, 53.9 62.9, 55.1 62.4, 55.6 61.8, 56.2 62.4, 56.4 60.9, 57.2 60.4, 58.3 60.7, 59 61.7, 60 60.2, 60.8 60, 61.6 60.5, 62.5 60.5, 63.1 61.1, 64 60.9, 64.9 60.9, 65 59.7, 65.8 58.6, 67.4 58.3, 69 61.5, 71 64, 72 67, 73.5 69.8, 74.2 71, 75.5 72, 76.5 80, 76 87, 66 91, 45 94, 27 90, 26 89';

/** The building hides behind the bushes, then grows again */
const sprout = [
  { transform: 'none' },
  { transform: 'translateY(0) scaleY(1.08)', offset: 0.09 },
  { transform: 'translateY(13%) scaleY(0.4)', offset: 0.22 },
  { transform: 'translateY(13%) scaleY(0.4)', offset: 0.42 },
  { transform: 'translateY(0) scaleY(1.14)', offset: 0.56 },
  { transform: 'translateY(0) scaleY(0.92)', offset: 0.68 },
  { transform: 'translateY(0) scaleY(1.04)', offset: 0.8 },
  { transform: 'none', offset: 0.9 },
  { transform: 'none' },
];

const twinkle = [
  { transform: 'none' },
  { transform: 'scale(1.3) rotate(-25deg)', offset: 0.35 },
  { transform: 'scale(0.9) rotate(10deg)', offset: 0.7 },
  { transform: 'none' },
];

export const SproutingCity = ({ alt, className }: { alt: string; className?: string }) => (
  <AnimatedIllustration
    src="/static/images/create-collective/onboardingWelcomeIllustration.png"
    width={160}
    height={114}
    alt={alt}
    className={className}
  >
    <Cutout outline={SKY} without={[BIG_STAR, MIDDLE_STAR, SMALL_STAR]} />
    <Move joint="37.4 26.5" keyframes={twinkle} timing={{ duration: 900, delay: 1400 }}>
      <Cutout outline={BIG_STAR} />
    </Move>
    <Move joint="54.5 24.2" keyframes={twinkle} timing={{ duration: 900, delay: 1600 }}>
      <Cutout outline={MIDDLE_STAR} />
    </Move>
    <Move joint="60 11" keyframes={twinkle} timing={{ duration: 900, delay: 1800 }}>
      <Cutout outline={SMALL_STAR} />
    </Move>
    <Move joint="52 66" keyframes={sprout} timing={{ duration: 2600, delay: 150 }}>
      <Cutout outline={MIDDLE_BUILDING} />
    </Move>
    <Move joint="42 69" keyframes={sprout} timing={{ duration: 2600 }}>
      <Cutout outline={LEFT_BUILDING} />
    </Move>
    <Move joint="60 62" keyframes={sprout} timing={{ duration: 2600, delay: 300 }}>
      <Cutout outline={RIGHT_BUILDING} />
    </Move>
    <Cutout outline={PLANTER} isOpaque />
  </AnimatedIllustration>
);
