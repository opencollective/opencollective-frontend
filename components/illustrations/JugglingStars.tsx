import React from 'react';

import { AnimatedIllustration, Cutout, Move } from './AnimatedIllustration';
import { Eye, getEyePieces } from './Eye';

const timing = { duration: 3400 };

const HAND =
  '61.6 17, 61.8 19.5, 62.8 24.4, 64.2 25, 66.7 25.8, 67.2 26.6, 68.4 26.5, 72.2 26.4, 73.2 26.2, 80.6 25.5, 81.9 24.8, 81.7 23.9, 82.9 22.9, 83.2 21.4, 80.4 19.5, 65.4 19.7, 64.9 17.4, 63.2 15.9';
const BIG_STAR =
  '70.7 2.3, 68.3 7.9, 64.8 5.1, 63.7 6.1, 66.7 10, 62.2 11.8, 61.7 12.7, 65.7 13.4, 65.2 15.3, 65.7 16.9, 68.2 14.6, 71.3 18.4, 71.9 17.7, 71.3 13.6, 74.7 14.2, 76.7 13.7, 76.2 12.5, 73.1 10.7, 76.8 7.5, 75.6 6.9, 71.6 8.3, 71.6 2.9';
const SMALL_STAR = '78.2 9.2, 77 11.5, 77 16, 79.4 17.6, 82.6 17.6, 84.4 14.3, 84 9.7';

/** The one on the left makes a wish while the stars are flying */
const EYE = {
  joint: '29.8 48.2',
  tilt: 29,
  lid: '27.5 47.7, 27.4 47.2, 27.9 46, 28.8 46, 29.4 46.3, 30.4 46.3, 32.1 47.5, 32.3 48, 31.9 48.5, 32.6 49.1, 32.3 49.7, 31.3 49.6, 30.95 49.2, 30.8 48.8, 30.75 48.35, 30.55 48.05, 30.1 47.8, 29.4 47.85, 28.4 47.85',
  pupil: '29.2 48.6, 29.5 47.95, 30.1 47.8, 30.55 48.05, 30.75 48.35, 30.8 48.8, 30.5 49.3, 29.6 49.35',
};

/** A big throw, then a small one. The hand goes down with the stars when it catches them. */
const juggle = [
  { transform: 'none' },
  { transform: 'rotate(6deg)', offset: 0.1 },
  { transform: 'rotate(-12deg)', offset: 0.17 },
  { transform: 'rotate(-3deg)', offset: 0.28 },
  { transform: 'rotate(-3deg)', offset: 0.36 },
  { transform: 'rotate(7deg)', offset: 0.44 },
  { transform: 'rotate(-7deg)', offset: 0.51 },
  { transform: 'rotate(-1deg)', offset: 0.6 },
  { transform: 'rotate(4deg)', offset: 0.7 },
  { transform: 'none', offset: 0.8 },
  { transform: 'none' },
];

const flyHigh = [
  { transform: 'none' },
  { transform: 'translate(0, 1.5%) rotate(0)', offset: 0.1, easing: 'ease-out' },
  { transform: 'translate(-1%, -8%) rotate(150deg)', offset: 0.28, easing: 'ease-in' },
  { transform: 'translate(0, 1.5%) rotate(257deg)', offset: 0.44, easing: 'ease-out' },
  { transform: 'translate(-0.5%, -4%) rotate(310deg)', offset: 0.58, easing: 'ease-in' },
  { transform: 'translate(0, 1%) rotate(360deg)', offset: 0.7 },
  { transform: 'translate(0, 0) rotate(360deg)', offset: 0.8 },
  { transform: 'translate(0, 0) rotate(360deg)' },
];

const flyLow = [
  { transform: 'none' },
  { transform: 'translate(0, 2.5%) rotate(0)', offset: 0.1, easing: 'ease-out' },
  { transform: 'translate(2%, -6%) rotate(-110deg)', offset: 0.25, easing: 'ease-in' },
  { transform: 'translate(0, 2.5%) rotate(-225deg)', offset: 0.41, easing: 'ease-out' },
  { transform: 'translate(1%, -3%) rotate(-300deg)', offset: 0.55, easing: 'ease-in' },
  { transform: 'translate(0, 1.5%) rotate(-360deg)', offset: 0.68 },
  { transform: 'translate(0, 0) rotate(-360deg)', offset: 0.78 },
  { transform: 'translate(0, 0) rotate(-360deg)' },
];

export const JugglingStars = ({ alt, className }: { alt: string; className?: string }) => (
  <AnimatedIllustration
    src="/static/images/create-collective/communityIllustration.png"
    width={256}
    height={256}
    alt={alt}
    className={className}
  >
    <Cutout without={[HAND, BIG_STAR, SMALL_STAR, ...getEyePieces([EYE])]} />
    <Move joint="65.5 25.5" keyframes={juggle} timing={timing}>
      <Cutout outline={HAND} isOpaque />
    </Move>
    <Move joint="69.5 11.2" keyframes={flyHigh} timing={timing}>
      <Cutout outline={BIG_STAR} />
    </Move>
    <Move joint="80.4 13.3" keyframes={flyLow} timing={timing}>
      <Cutout outline={SMALL_STAR} />
    </Move>
    <Eye eye={EYE} closed={[[0.2, 0.42]]} timing={timing} />
  </AnimatedIllustration>
);
