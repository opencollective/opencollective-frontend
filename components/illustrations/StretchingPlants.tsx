import React from 'react';

import { AnimatedIllustration, Cutout, Move } from './AnimatedIllustration';
import { mapPoints } from './points';

/** Crouches, then stretches as high as it can. `base` is the angle of the line that stays on the ground. */
const stretch = (growth: number, lean: number, base = 0) =>
  [
    { height: 1, skew: 0, offset: 0 },
    { height: 1 - growth, skew: lean * -0.6, offset: 0.22 },
    { height: 1 + growth, skew: lean, offset: 0.5 },
    { height: 1 - growth * 0.3, skew: lean * -0.5, offset: 0.74 },
    { height: 1, skew: 0, offset: 1 },
  ].map(({ height, skew, offset }) => ({
    transform: `rotate(${base}deg) skewX(${skew}deg) scaleY(${height}) rotate(${-base}deg)`,
    offset,
  }));
/** Droops, then perks up */
const perkUp = (angle: number, growth = 0) => [
  { transform: 'none' },
  { transform: `rotate(${angle * -0.6}deg) scale(${1 - growth})`, offset: 0.22 },
  { transform: `rotate(${angle}deg) scale(${1 + growth})`, offset: 0.5 },
  { transform: `rotate(${angle * -0.4}deg) scale(${1 - growth * 0.2})`, offset: 0.74 },
  { transform: 'none' },
];

const popUp = [
  { transform: 'none' },
  { transform: 'scale(0.55) rotate(8deg)', offset: 0.2 },
  { transform: 'scale(0.55) rotate(8deg)', offset: 0.55 },
  { transform: 'scale(1.13) rotate(-8deg)', offset: 0.68 },
  { transform: 'scale(0.95) rotate(7deg)', offset: 0.78 },
  { transform: 'scale(1.04) rotate(-4deg)', offset: 0.88 },
  { transform: 'none' },
];

const IVY =
  '14 44.6, 7.1 60, 7.1 77.5, 14.6 77.5, 17.9 67, 15.6 56.8, 23.7 59.6, 24.8 59.6, 25.2 58.3, 23.7 52.1, 21 52.3, 20.5 49, 18 46';
const SPROUT = '32.8 52.6, 27.8 53.4, 27.4 58.1, 26.3 59.7, 27.4 59.7, 28.9 58.5, 31.1 58.9, 33 57.6, 33.3 55';
const BIG_LEAVES =
  '63.5 27.4, 57.9 21.9, 52.5 24.7, 48.1 33.3, 43.8 26.2, 34.3 26.9, 28.9 37.6, 21.1 38.9, 19 44.9, 25.4 51.1, 24.9 52.4, 23.8 52.4, 25.2 54.9, 25.3 59.6, 26.2 59.5, 27.2 57.9, 27.3 56.5, 26 53, 26.6 52.2, 31.3 52.2, 32.6 51.6, 34 57.6, 35.3 57.6, 35.8 50, 38.5 49.5, 43 47.4, 44.5 48.2, 46.5 48.7, 48.8 48.6, 49.3 47.4, 50.3 46.4, 51.9 43.1, 52.4 43.4, 54.5 43.3, 55 43.2, 57.5 42.4, 60.7 44.8, 63.4 44.6, 64 44.7, 65.9 44.6';
const OAK_LEAVES =
  '81.9 29.2, 77 33.1, 73.5 42.3, 67.7 41.6, 66 43.9, 67.9 48.6, 67.6 50.3, 68.7 51.3, 69.5 52.3, 71.5 53.4, 73 53.9, 76.9 57, 78.2 57.5, 78.3 57.7, 78.2 58.6, 78.5 58.8, 78.6 60.4, 79.2 60.1, 79.9 60.2, 80.3 59.7, 81 59.6, 81.1 59.4, 82.2 60, 82.2 59.5, 82.8 58.3, 83.1 57, 87.9 55.1, 91.9 51.2, 93.1 43.7, 91.4 41.2, 88.5 40.5, 90.4 36.9, 90.7 31.9';
/** It touches the leaf on its left: their common outline is also kept in the background */
const OAK_LEAVES_HOLE =
  '81.9 29.2, 77 33.1, 73.5 42.3, 67.7 41.6, 66 43.9, 67.6 47.6, 68.6 48.9, 69.9 50.8, 70.2 52.3, 71.5 53.4, 73 53.9, 76.9 57, 78.2 57.5, 78.3 57.7, 78.2 58.6, 78.5 58.8, 78.6 60.4, 79.2 60.1, 79.9 60.2, 80.3 59.7, 81 59.6, 81.1 59.4, 82.2 60, 82.2 59.5, 82.8 58.3, 83.1 57, 87.9 55.1, 91.9 51.2, 93.1 43.7, 91.4 41.2, 88.5 40.5, 90.4 36.9, 90.7 31.9';

/** Everyone stretches in turn. The smallest one ducks, then pops up last. */
const plants = [
  { start: 0.1, end: 1, joint: '26.9 59.7', outline: SPROUT, keyframes: popUp },
  { start: 0, end: 0.52, joint: '24.4 59.8', outline: IVY, keyframes: perkUp(9) },
  { start: 0.08, end: 0.62, joint: '49 48.7', outline: BIG_LEAVES, keyframes: stretch(0.15, -7, -23) },
  { start: 0.22, end: 0.8, joint: '80.3 60', outline: OAK_LEAVES, keyframes: stretch(0.15, -8) },
];

/** `fit` adapts the outlines to another format of the drawing */
const Plants = ({
  fit = points => points,
  duration,
  delay = 0,
}: {
  fit?: (points: string) => string;
  duration: number;
  delay?: number;
}) => (
  <React.Fragment>
    <Cutout without={[SPROUT, IVY, BIG_LEAVES, OAK_LEAVES_HOLE].map(fit)} />
    {plants.map(({ start, end, joint, outline, keyframes }) => (
      <Move
        key={joint}
        joint={fit(joint)}
        keyframes={keyframes}
        timing={{ delay: delay + start * duration, duration: (end - start) * duration }}
      >
        <Cutout outline={fit(outline)} />
      </Move>
    ))}
  </React.Fragment>
);

export const StretchingPlants = ({ className }: { className?: string }) => (
  <AnimatedIllustration
    src="/static/images/become-a-sponsor/supportCommunities-illustration.png"
    width={576}
    height={405}
    alt="Communities and their supporters"
    className={className}
  >
    <Plants duration={2600} />
  </AnimatedIllustration>
);

/** The same drawing, squeezed in a square */
const fitInSquare = (points: string) => mapPoints(points, (x, y) => [x * 1.178 - 8.92, y * 1.0244 - 1.42]);

export const SquareStretchingPlants = ({ className, autoPlay }: { className?: string; autoPlay?: boolean }) => (
  <AnimatedIllustration
    src="/static/images/illustrations/plants-512.png"
    width={512}
    height={512}
    alt=""
    className={className}
    autoPlay={autoPlay}
  >
    <Plants fit={fitInSquare} duration={1500} delay={150} />
  </AnimatedIllustration>
);

const POT = '36 55.7, 60 55.7, 60 78, 36 78';
const MIDDLE_LEAVES =
  '61.7 34.6, 60.7 36.9, 57.4 38.1, 54.4 36.5, 47.2 40.6, 45.9 41, 44.7 41, 42.4 41.9, 42 45.1, 45.1 47.7, 46.3 50.1, 47.7 54.2, 48 55.2, 48 55.6, 49.6 55.6, 50.5 54.3, 51.3 53.6, 52.7 53.5, 58.7 56.6, 68.3 50.7, 68.6 48, 62.8 39.1, 60.8 38.7, 61.1 37, 62.3 35';
/** They move one after the other, on top of the movement of the whole plant */
const otherLeaves = [
  {
    start: 0,
    joint: '47.7 55.4',
    keyframes: perkUp(14),
    outline: '47.6 55.4, 42.9 49, 41 48, 37.9 50.7, 34.6 51.2, 34 55.9, 36.8 56.8, 40.6 54.6, 46.5 55.9',
  },
  {
    start: 100,
    joint: '47.8 55.4',
    keyframes: perkUp(9),
    outline:
      '28.5 36.5, 28.5 48.5, 34.8 51.2, 37.9 50.6, 42.2 48.3, 47.6 55.4, 48 55.3, 47.2 52.3, 45.4 49.3, 44.5 46.7, 41.1 42, 40.8 40.8, 39 39, 37 37',
  },
  {
    start: 220,
    joint: '46.8 40.8',
    keyframes: perkUp(14),
    outline: '40 27.7, 37 35.2, 39 38.7, 40.6 40.1, 45 39.9, 45.8 40.9, 47.1 40.6, 47.3 32.6, 44.8 28.6',
  },
  {
    start: 350,
    joint: '57.5 37.6',
    keyframes: perkUp(-10, 0.05),
    outline: '50.1 25.2, 48.8 31.2, 54.4 36.3, 57.4 38, 60.6 36.9, 63.5 29.3, 60.2 24.1',
  },
  {
    start: 480,
    joint: '61.3 38.4',
    keyframes: perkUp(-16),
    outline: '69.5 29.6, 63.4 31.7, 62.5 34.8, 61.2 37, 60.9 38.7, 62.8 39.1, 68.4 38, 70.8 33',
  },
];

export const StretchingPlant = ({ className, autoPlay }: { className?: string; autoPlay?: boolean }) => (
  <AnimatedIllustration
    src="/static/images/illustrations/plant-512.png"
    width={512}
    height={512}
    alt=""
    className={className}
    autoPlay={autoPlay}
  >
    <Cutout outline={POT} />
    <Move joint="48 55.7" keyframes={stretch(0.12, -4)} timing={{ duration: 1100 }}>
      <Cutout outline={MIDDLE_LEAVES} />
      {otherLeaves.map(({ start, joint, keyframes, outline }) => (
        <Move key={outline} joint={joint} keyframes={keyframes} timing={{ delay: start, duration: 900 }}>
          <Cutout outline={outline} />
        </Move>
      ))}
    </Move>
  </AnimatedIllustration>
);

/** The frame of the greenhouse stays still in front of the plants */
const GREENHOUSE_PLANTS = '/static/images/illustrations/greenhouse-512-plants.webp';
const GREENHOUSE_FRAME = '/static/images/illustrations/greenhouse-512-frame.webp';
const greenhousePlants = [
  { joint: '26.5 63.3', outline: '19.5 46, 33 45, 34 51.5, 29 63.2, 25 63.2, 19.5 52' },
  {
    joint: '48.6 69.2',
    outline: '40.5 50, 47.5 41, 51.5 41, 52 47.5, 54 48, 53.2 52.5, 53 64, 50 69.2, 47.5 69.2, 43 62.5',
  },
  {
    joint: '58.8 67',
    outline:
      '53.2 52.6, 55.5 48.8, 58.5 48.8, 62.9 51, 62.9 56, 68.8 56, 68.8 58.8, 66.5 60.3, 66.5 64.5, 60 67, 57.5 67, 53.1 64.5',
  },
  {
    joint: '71 58',
    outline:
      '60 40.5, 66.5 40.5, 68 37.4, 72.5 37.4, 79.6 43.6, 79.6 50, 77 58, 70.6 58.2, 69 55.9, 63 55.9, 63 47.5, 60 44.5',
  },
  { joint: '52.3 33.7', outline: '45 28.5, 50 23.5, 54.5 23.5, 59.5 28.5, 59.5 30.5, 54 33.7, 51.5 33.8, 45 31' },
];

export const StretchingGreenhouse = ({ className, autoPlay }: { className?: string; autoPlay?: boolean }) => (
  <AnimatedIllustration
    src="/static/images/illustrations/greenhouse-512.png"
    width={512}
    height={512}
    alt=""
    className={className}
    autoPlay={autoPlay}
  >
    <Cutout src={GREENHOUSE_PLANTS} without={greenhousePlants.map(({ outline }) => outline)} />
    {greenhousePlants.map(({ joint, outline }, i) => (
      <Move key={joint} joint={joint} keyframes={stretch(0.18, -7)} timing={{ delay: 300 + i * 130, duration: 950 }}>
        <Cutout src={GREENHOUSE_PLANTS} outline={outline} />
      </Move>
    ))}
    <Cutout src={GREENHOUSE_FRAME} />
  </AnimatedIllustration>
);
