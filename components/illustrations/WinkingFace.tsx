import React from 'react';

import { AnimatedIllustration, Cutout, Move } from './AnimatedIllustration';
import { Eye, getEyePieces } from './Eye';

const timing = { duration: 1400 };

const EYE = {
  joint: '40 24',
  depth: 0.7,
  lid: '0 14.8, 2.4 14.8, 12 19, 19.6 12.2, 16.8 7.5, 17.4 4.4, 22 4.2, 26.4 7.6, 38 4.1, 45 4, 47.8 0, 55.2 0, 55 2.4, 51.8 6.2, 58 9, 61.6 12.2, 66.4 7.8, 70 8, 70.2 10.6, 65.6 17, 68.4 21, 70.6 22.6, 70.6 24, 62 24, 61.2 22, 57.4 21.2, 55.6 19.2, 52.6 16.2, 49 14, 42.6 11, 36 11.8, 30.6 14.2, 25.6 16, 23.6 18, 20.2 18.8, 18 21.2, 17.4 23.6, 8 23.9, 0 21.6',
  pupil:
    '39.2 11.6, 42.4 11.8, 44.4 14.2, 48.2 16.8, 49.6 21, 48.8 26, 45.4 30, 41 31.1, 38 31, 34 29.2, 32 24, 33.4 17.6, 36.4 13.4',
};
const SMILE = '54 82, 92 82, 92 100, 54 100';

const nod = [
  { transform: 'none' },
  { transform: 'rotate(-1.5deg)', offset: 0.14 },
  { transform: 'rotate(5deg)', offset: 0.4 },
  { transform: 'rotate(4deg)', offset: 0.58 },
  { transform: 'rotate(-1deg)', offset: 0.82 },
  { transform: 'none' },
];

/** The corner of the mouth goes up to the eye that winks */
const smile = [
  { transform: 'none' },
  { transform: 'none', offset: 0.16 },
  { transform: 'translate(-2%, -2.5%) rotate(12deg) scale(1.2)', offset: 0.42 },
  { transform: 'translate(-2%, -2%) rotate(10deg) scale(1.15)', offset: 0.6 },
  { transform: 'none', offset: 0.88 },
  { transform: 'none' },
];

export const WinkingFace = ({ className }: { className?: string }) => (
  <AnimatedIllustration src="/static/images/signup/face.png" width={64} height={101} alt="Face" className={className}>
    <Move joint="75 100" keyframes={nod} timing={timing}>
      <Cutout without={[...getEyePieces([EYE]), SMILE]} />
      <Eye eye={EYE} closed={[[0.26, 0.42]]} timing={timing} />
      <Move joint="73 94" keyframes={smile} timing={timing}>
        <Cutout outline={SMILE} />
      </Move>
    </Move>
  </AnimatedIllustration>
);
