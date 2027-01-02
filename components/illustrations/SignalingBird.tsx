import React from 'react';

import { AnimatedIllustration, Cutout, Move } from './AnimatedIllustration';
import { Eye, getEyePieces } from './Eye';
import { mapPoints } from './points';

const WATER =
  '0 57.5, 18.2 57.5, 24 58.6, 30.2 58.7, 34.1 57.9, 37.8 56.5, 40.9 54.6, 43.3 52.5, 44.8 50.5, 46.9 46, 100 46, 100 100, 0 100';
const BOAT =
  '27.3 10.8, 18.5 34, 12.8 42.5, 12 48.4, 18.2 57.5, 19.1 56.8, 24 58.6, 30.2 58.7, 34.1 57.9, 37.8 56.5, 40.9 54.6, 43.3 52.5, 44.8 50.5, 46.9 45.7, 44.4 43.8, 43.4 43.4, 40 43.9, 36 44.5, 32.8 44.4, 29.5 45.1, 29 12.1';
const BIRD =
  '42 15.9, 34.9 16.3, 30.8 22.2, 29.8 36.4, 31.6 45.1, 45.3 43.8, 45.1 39.2, 45.1 33.1, 45.5 32.4, 49 30.8, 50.7 27.3';
const UPPER_LID =
  '32.9 25.5, 33 21.2, 37.3 18.9, 41.7 20.1, 43.4 25.2, 42 25.6, 40.8 24.2, 39 23.1, 36.6 23.1, 35 24.1, 34 25.5';
const PUPIL = '36.7 24, 37.8 23.1, 39.1 23.5, 39.2 25.3, 38.3 26.4, 37 26';
const TORCH =
  '44.8 32.3, 45.5 32.4, 47.5 32, 55 31.8, 56.1 32.3, 56.1 39.8, 45.2 39.9, 44.9 39.4, 44.9 38.3, 45.4 38, 45.4 33.6, 45 33.2';
const LIGHT =
  '87.3 16.5, 81.7 10.6, 75.3 10.2, 72.6 13, 70.3 20.1, 57.5 31.2, 56.1 33, 56.1 38.5, 72.7 42.8, 76 43.9, 80 44.2, 89.4 27.8, 90 22.4';

/** Rocked by the waves, the bird sweeps the horizon with its torch, then sends two flashes: found you! */
const search = {
  timing: { duration: 4400 },
  closed: [
    [0.64, 0.655],
    [0.78, 0.795],
  ] as [number, number][],
  water: [
    { transform: 'none' },
    { transform: 'skewX(1.5deg)', offset: 0.14 },
    { transform: 'skewX(-1.5deg)', offset: 0.32 },
    { transform: 'skewX(1.2deg)', offset: 0.5 },
    { transform: 'skewX(-0.8deg)', offset: 0.68 },
    { transform: 'skewX(0.4deg)', offset: 0.84 },
    { transform: 'none' },
  ],
  boat: [
    { transform: 'none' },
    { transform: 'rotate(1.5deg)', offset: 0.06 },
    { transform: 'translateY(-1%) rotate(-6deg)', offset: 0.2 },
    { transform: 'translateY(0.8%) rotate(5deg)', offset: 0.38 },
    { transform: 'translateY(-0.6%) rotate(-4deg)', offset: 0.55 },
    { transform: 'rotate(2.5deg)', offset: 0.72 },
    { transform: 'rotate(-1deg)', offset: 0.87 },
    { transform: 'none' },
  ],
  bird: [
    { transform: 'none' },
    { transform: 'rotate(-1.5deg)', offset: 0.1 },
    { transform: 'rotate(4deg)', offset: 0.26 },
    { transform: 'rotate(-4deg)', offset: 0.44 },
    { transform: 'rotate(3deg)', offset: 0.61 },
    { transform: 'rotate(-1.5deg)', offset: 0.78 },
    { transform: 'none' },
  ],
  torch: [
    { transform: 'none' },
    { transform: 'rotate(5deg)', offset: 0.08 },
    { transform: 'rotate(-10deg)', offset: 0.24 },
    { transform: 'rotate(7deg)', offset: 0.42 },
    { transform: 'rotate(-3deg)', offset: 0.56 },
    { transform: 'none', offset: 0.66 },
    { transform: 'none' },
  ],
  light: [
    { transform: 'none', opacity: 1 },
    { transform: 'none', opacity: 1, offset: 0.6 },
    { transform: 'scale(0.1)', opacity: 0, offset: 0.64 },
    { transform: 'scale(1.08)', opacity: 1, offset: 0.7 },
    { transform: 'none', opacity: 1, offset: 0.75 },
    { transform: 'scale(0.1)', opacity: 0, offset: 0.78 },
    { transform: 'scale(1.08)', opacity: 1, offset: 0.84 },
    { transform: 'none', opacity: 1, offset: 0.9 },
    { transform: 'none', opacity: 1 },
  ],
};

/** The message was received: the boat jumps for joy, with a flash each time */
const celebrate = {
  timing: { duration: 3200 },
  closed: [[0.14, 0.2]] as [number, number][],
  water: [
    { transform: 'none' },
    { transform: 'scaleY(0.98)', offset: 0.1 },
    { transform: 'scaleY(1.03) skewX(2deg)', offset: 0.24 },
    { transform: 'scaleY(0.96) skewX(-2deg)', offset: 0.38 },
    { transform: 'scaleY(1.02) skewX(1.5deg)', offset: 0.52 },
    { transform: 'scaleY(0.98) skewX(-1deg)', offset: 0.67 },
    { transform: 'none', offset: 0.9 },
    { transform: 'none' },
  ],
  boat: [
    { transform: 'none' },
    { transform: 'translateY(2.5%) rotate(3deg)', offset: 0.1 },
    { transform: 'translateY(-10%) rotate(-12deg)', offset: 0.24 },
    { transform: 'translateY(3%) rotate(8deg)', offset: 0.38 },
    { transform: 'translateY(-5%) rotate(-7deg)', offset: 0.52 },
    { transform: 'translateY(1.5%) rotate(4deg)', offset: 0.67 },
    { transform: 'rotate(-2deg)', offset: 0.83 },
    { transform: 'none' },
  ],
  bird: [
    { transform: 'none' },
    { transform: 'rotate(5deg)', offset: 0.28 },
    { transform: 'rotate(-5deg)', offset: 0.43 },
    { transform: 'rotate(4deg)', offset: 0.57 },
    { transform: 'rotate(-2deg)', offset: 0.73 },
    { transform: 'none' },
  ],
  torch: [
    { transform: 'none' },
    { transform: 'rotate(10deg)', offset: 0.12 },
    { transform: 'rotate(-14deg)', offset: 0.27 },
    { transform: 'rotate(8deg)', offset: 0.42 },
    { transform: 'rotate(-10deg)', offset: 0.56 },
    { transform: 'none', offset: 0.75 },
    { transform: 'none' },
  ],
  light: [
    { transform: 'none', opacity: 1 },
    { transform: 'scale(0.1)', opacity: 0, offset: 0.12 },
    { transform: 'scale(1.1)', opacity: 1, offset: 0.24 },
    { transform: 'scale(0.1)', opacity: 0, offset: 0.4 },
    { transform: 'scale(1.1)', opacity: 1, offset: 0.52 },
    { transform: 'none', opacity: 1, offset: 0.65 },
    { transform: 'none', opacity: 1 },
  ],
};

/** The same drawing exists with more or less paper on the sides. Coordinates are those of the large one. */
const PICTURES = {
  large: {
    src: '/static/images/help-and-support/top-illustration.png',
    waterUnderBoat: '/static/images/help-and-support/top-illustration-behind.webp',
    width: 286,
    height: 236,
    place: (points: string) => points,
  },
  small: {
    src: '/static/images/help-and-support/success-illustration.png',
    waterUnderBoat: '/static/images/help-and-support/success-illustration-behind.webp',
    width: 96,
    height: 96,
    place: (points: string) => mapPoints(points, (x, y) => [x * 1.213 - 10.9, y]),
  },
};

export const SignalingBird = ({ className, isCelebrating }: { className?: string; isCelebrating?: boolean }) => {
  const { waterUnderBoat, place, ...picture } = isCelebrating ? PICTURES.small : PICTURES.large;
  const { timing, closed, ...poses } = isCelebrating ? celebrate : search;
  const eye = { joint: place('38 25.4'), depth: 0.7, lid: place(UPPER_LID), pupil: place(PUPIL) };
  return (
    <AnimatedIllustration {...picture} alt="How Open Collective works" loading="eager" className={className}>
      <Move joint={place('50 90')} keyframes={poses.water} timing={timing}>
        <Cutout src={waterUnderBoat} />
        <Cutout outline={place(WATER)} />
      </Move>
      <Move joint={place('29.3 36')} keyframes={poses.boat} timing={timing}>
        <Cutout outline={place(BOAT)} />
        <Move joint={place('38 45')} keyframes={poses.bird} timing={timing}>
          <Cutout outline={place(BIRD)} without={getEyePieces([eye])} />
          <Eye eye={eye} closed={closed} timing={timing} />
          <Move joint={place('45.2 36')} keyframes={poses.torch} timing={timing}>
            <Cutout outline={place(TORCH)} />
            <Move joint={place('56.6 35.6')} keyframes={poses.light} timing={timing}>
              <Cutout outline={place(LIGHT)} />
            </Move>
          </Move>
        </Move>
      </Move>
    </AnimatedIllustration>
  );
};
