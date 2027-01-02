import React from 'react';

import { AnimatedIllustration, Cutout, Move } from './AnimatedIllustration';
import { Eye, getEyePieces } from './Eye';

const timing = { duration: 1800 };

const EYE = {
  joint: '35 25.2',
  depth: 0.7,
  lid: '27.6 23.8, 29.5 21.9, 30.6 21, 29.8 18.6, 31.8 18, 33.2 20, 36.8 19.7, 37.2 18, 39.2 18, 39.2 20.4, 40.4 21.8, 41.6 21, 42.6 22.2, 41.4 23.6, 42 24.6, 40 24.6, 38.8 23.1, 37 21.9, 34.5 21.7, 32 22.5, 30.2 23.6, 28.8 25',
  pupil: '32.5 24.6, 33 23, 34.8 22, 36.6 23, 37.2 24.6, 36.5 26.5, 34.8 27.4, 33 26.5',
};
const MEDAL =
  '29.8 39.5, 32 39, 34 40.6, 35.4 38.6, 38 38.4, 39.8 37.2, 41.4 39, 45 40.4, 48 39.8, 47.6 43.4, 49.8 44.4, 49.4 46.6, 48.4 48.4, 49.6 50.4, 49 52, 47.8 53.4, 48.4 56, 45.8 56.4, 46 70, 44 70.4, 40.2 66, 36.4 71.6, 34.4 73, 33.4 71.4, 33.6 58, 32 57.8, 31.4 54, 26.8 52.6, 27 50, 29.4 48.6, 27 46, 27.2 43.8, 30.6 43';
const WING =
  '50 35.2, 51.2 34, 59 37.2, 70 41.6, 84 47.2, 92 48.6, 94 51, 92 55, 86 59.6, 74 62.5, 66 63.8, 56 63.4, 51.6 62.8, 52 60.4, 52.7 57, 53.1 52, 52.9 48, 52.3 44, 51 40, 49.9 37';

const swellWithPride = [
  { transform: 'none' },
  { transform: 'scale(1.01, 0.965)', offset: 0.17 },
  { transform: 'scale(0.99, 1.045)', offset: 0.4 },
  { transform: 'scale(1, 1.03)', offset: 0.64 },
  { transform: 'scaleY(0.99)', offset: 0.86 },
  { transform: 'none' },
];
const raiseWing = [
  { transform: 'none' },
  { transform: 'skewY(5deg)', offset: 0.18 },
  { transform: 'skewY(-15deg)', offset: 0.43 },
  { transform: 'skewY(-9deg)', offset: 0.55 },
  { transform: 'skewY(-12deg)', offset: 0.67 },
  { transform: 'skewY(2deg)', offset: 0.88 },
  { transform: 'none' },
];
/** The medal has less room on the side of the wing */
const swing = [
  { transform: 'none' },
  { transform: 'rotate(-4deg)', offset: 0.18 },
  { transform: 'rotate(15deg)', offset: 0.37 },
  { transform: 'rotate(-5deg)', offset: 0.54 },
  { transform: 'rotate(9deg)', offset: 0.71 },
  { transform: 'rotate(-2deg)', offset: 0.87 },
  { transform: 'none' },
];

export const ProudBird = ({ alt, className }: { alt: string; className?: string }) => (
  <AnimatedIllustration src="/static/images/signup/org.png" width={100} height={104} alt={alt} className={className}>
    <Move joint="32 96" keyframes={swellWithPride} timing={timing}>
      <Cutout without={[...getEyePieces([EYE]), MEDAL, WING]} />
      <Eye eye={EYE} closed={[[0.13, 0.17]]} timing={timing} />
      <Move joint="39.6 41" keyframes={swing} timing={timing}>
        <Cutout outline={MEDAL} />
      </Move>
      <Move joint="51 48" keyframes={raiseWing} timing={timing}>
        <Cutout outline={WING} />
      </Move>
    </Move>
  </AnimatedIllustration>
);
