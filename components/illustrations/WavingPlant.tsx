import React from 'react';

import { AnimatedIllustration, Cutout, Move } from './AnimatedIllustration';
import { lookAt } from './lookAt';

/** The watercolor behind the pupil and the leaves of the frame. It's on the paper: it doesn't move with them. */
const PAINT = '/static/images/how-it-works/openIsBetter-behind.webp';
/** The same without the watercolor */
const INK = '/static/images/how-it-works/openIsBetter-ink.webp';

const PUPIL =
  '46.15 34.5, 46.3 33.5, 46.75 32.7, 47.4 32.05, 48.3 31.75, 49.3 31.85, 50.05 32.45, 50.55 33.4, 50.8 34.9, 50.65 36.3, 50.1 37.5, 49.3 38.2, 48.4 38.35, 47.6 38.15, 46.85 37.45, 46.4 36.3';
const EYE = { x: 48.5, y: 35, left: 4, right: 2.3, vertical: 1 };

const LOWER_LEAF =
  '24.9 56.6, 25.5 56, 26.3 56.15, 28.4 56.2, 29.4 55.9, 31 55.4, 32 55.05, 33.3 54.95, 34.4 55.15, 36.1 55.7, 37.1 56.2, 38.2 56.9, 38.9 57.6, 39 59.3, 38.1 60, 37.1 60.95, 36.1 61.85, 35.1 62.6, 34.1 63.15, 32.7 63.3, 31 63.15, 29.9 62.8, 28.8 62, 27.8 61, 27.1 60.1, 26.7 59, 26 57.9, 25.4 57.3';
const MIDDLE_LEAF =
  '29.2 33.3, 29.7 33.7, 30.5 34.3, 31.5 35.7, 32.2 37.2, 32.7 38.8, 32.9 40.5, 32.8 42.6, 32.4 44.2, 31.7 45.6, 30.9 46.5, 30.1 47.3, 29.1 48.2, 28 48.8, 27.5 48.7, 26.9 48.15, 26.5 47.4, 26.1 46.3, 25.8 45.1, 25.65 43.5, 25.6 42.5, 25.9 41.3, 26.6 40.1, 27.5 38.8, 28.3 37.4, 28.7 36.4, 28.9 35.3, 28.8 33.9';
/** The one that grew out of the frame */
const FREE_LEAF =
  '12 14.5, 13.3 14.4, 19 16.1, 21.5 18.7, 22.9 21.5, 22.9 24.5, 22 27.3, 21.75 28.6, 21.75 29.2, 20.8 29.2, 18 28.5, 15.5 26.1, 14.5 22.5, 13.9 18.5, 12.8 16.6, 12 15.7';
const FREE_LEAF_AND_STEM = FREE_LEAF.replace('21.75 29.2, 20.8 29.2', '21.75 29.2, 21.9 37.5, 20.9 37.5, 20.8 29.2');

const rustle = [
  { transform: 'none' },
  { transform: 'rotate(4deg)', offset: 0.2 },
  { transform: 'rotate(-6deg)', offset: 0.45 },
  { transform: 'rotate(3deg)', offset: 0.7 },
  { transform: 'none' },
];

const sway = [
  { transform: 'none' },
  { transform: 'rotate(1.5deg)', offset: 0.1 },
  { transform: 'rotate(-3.5deg)', offset: 0.24 },
  { transform: 'rotate(2deg)', offset: 0.38 },
  { transform: 'rotate(-3deg)', offset: 0.52 },
  { transform: 'rotate(2deg)', offset: 0.66 },
  { transform: 'rotate(-1.5deg)', offset: 0.8 },
  { transform: 'none' },
];

const wave = [
  { transform: 'none' },
  { transform: 'rotate(8deg)', offset: 0.1 },
  { transform: 'rotate(-16deg)', offset: 0.24 },
  { transform: 'rotate(10deg)', offset: 0.38 },
  { transform: 'rotate(-15deg)', offset: 0.52 },
  { transform: 'rotate(9deg)', offset: 0.66 },
  { transform: 'rotate(-7deg)', offset: 0.8 },
  { transform: 'rotate(3deg)', offset: 0.91 },
  { transform: 'none' },
];

/** From leaf to leaf, up to the free one */
const look = [
  { transform: 'none' },
  { transform: lookAt({ x: 31, y: 59 }, EYE), offset: 0.14 },
  { transform: lookAt({ x: 29, y: 41 }, EYE), offset: 0.24 },
  { transform: `${lookAt({ x: 15, y: 20 }, EYE)} scale(1.1)`, offset: 0.36 },
  { transform: `${lookAt({ x: 15, y: 20 }, EYE)} scale(1.05)`, offset: 0.86 },
  { transform: 'none' },
];

export const WavingPlant = ({ className }: { className?: string }) => (
  <AnimatedIllustration
    src="/static/images/how-it-works/openIsBetter-illustration.png"
    width={555}
    height={452}
    alt="Open is better"
    className={className}
  >
    <Cutout src={PAINT} />
    <Cutout without={[PUPIL, LOWER_LEAF, MIDDLE_LEAF, FREE_LEAF_AND_STEM]} />
    <Move joint="48.5 35" keyframes={look} timing={{ duration: 3300 }}>
      <Cutout src={INK} outline={PUPIL} />
    </Move>
    <Move joint="39.3 58.6" keyframes={rustle} timing={{ duration: 800, delay: 150 }}>
      <Cutout src={INK} outline={LOWER_LEAF} />
    </Move>
    <Move joint="27.4 48.4" keyframes={rustle} timing={{ duration: 800, delay: 400 }}>
      <Cutout src={INK} outline={MIDDLE_LEAF} />
    </Move>
    <Move joint="21.4 37.5" keyframes={sway} timing={{ duration: 2350, delay: 700 }}>
      <Cutout outline={FREE_LEAF_AND_STEM} without={[FREE_LEAF]} />
      <Move joint="21.25 28.9" keyframes={wave} timing={{ duration: 2350, delay: 780 }}>
        <Cutout outline={FREE_LEAF} />
      </Move>
    </Move>
  </AnimatedIllustration>
);
