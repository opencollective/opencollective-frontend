import React from 'react';

import { AnimatedIllustration, Cutout, Move } from './AnimatedIllustration';

const timing = { duration: 3600 };

const HAIR = '59 5, 87.48 5, 87.48 34.6, 86.9 35.1, 86.4 35.7, 82.9 35.7, 82.2 36.3, 59 36.3';
/** From the head to the tips. They overlap by a hair (0.02%), to hide the seams. */
const HAIR_STRIPS = [
  { joint: '87.5 20', outline: '81.23 5, 87.5 5, 87.5 34.6, 86.9 35.1, 86.4 35.7, 82.9 35.7, 82.2 36.3, 81.23 36.3' },
  { joint: '81.25 20', outline: '74.98 5, 81.25 5, 81.25 36.3, 74.98 36.3' },
  { joint: '75 20', outline: '68.73 5, 75 5, 75 36.3, 68.73 36.3' },
  { joint: '68.75 20', outline: '62.48 5, 68.75 5, 68.75 36.3, 62.48 36.3' },
  { joint: '62.5 20', outline: '59 5, 62.5 5, 62.5 36.3, 59 36.3' },
];
const LENS =
  '80.7 41, 80.75 39.4, 81.15 37.9, 81.9 36.6, 83 35.7, 84.4 35.7, 85.5 36.3, 86.3 38, 86.6 40.2, 86.5 41.7, 86.2 42.9, 85.7 43.9, 84.9 44.6, 84 45, 82.8 44.9, 81.7 44, 81.1 42.55, 80.9 41.6';
const EYE = '83.1 36.8, 81.4 39.4, 81.6 41.8, 83 43.1, 84.5 42.9, 85.6 41.5, 85.8 38.9, 85.2 37.2';
/** Follows the inside of the eyelids where it touches them, so that they stay in place */
const PUPIL =
  '82.5 40, 82.68 39.5, 82.98 39.12, 83.2 38.92, 83.65 39.2, 84 39.8, 84.2 40.4, 84.3 41.2, 84.15 41.98, 83.75 42.12, 83.42 42.16, 83.25 42.12, 82.9 41.8, 82.7 41.2';
const OTHER_EYE = '88.7 36.9, 88.2 38, 89 39.8, 89.5 38.5';
const MOUTH = '89.9 46.7, 89.4 46.4, 87.6 48.8, 89.2 49';
const PAPER =
  '65.2 55.4, 72.05 53.05, 72.2 53.2, 72.55 54.5, 73.38 57, 74.45 60, 75.2 62, 76.12 64, 77 66, 78.25 68.45, 75 68.42, 73 68.6, 72 68.35, 71 67.95, 70 67.25, 69.5 67, 69.15 65.8, 69.05 64, 69.25 62.6, 69 62, 68.65 62.4, 68.4 63.8, 68.3 64.9, 67.3 63.6, 66.4 60.8, 65.8 58.7';

const wave = [
  { transform: 'none' },
  { transform: 'skewY(-0.9deg)', offset: 0.12 },
  { transform: 'skewY(2.2deg)', offset: 0.3 },
  { transform: 'skewY(-2.2deg)', offset: 0.5 },
  { transform: 'skewY(1.7deg)', offset: 0.68 },
  { transform: 'skewY(-0.8deg)', offset: 0.84 },
  { transform: 'none' },
];

const lookCloser = [
  { transform: 'none' },
  { transform: 'scale(0.96)', offset: 0.04 },
  { transform: 'scale(1.2)', offset: 0.13 },
  { transform: 'scale(1.17)', offset: 0.19 },
  { transform: 'scale(1.17)', offset: 0.76 },
  { transform: 'scale(0.98)', offset: 0.88 },
  { transform: 'none', offset: 0.95 },
  { transform: 'none' },
];

/** Reads two lines from left to right, jumping back quickly in between */
const read = (endOfLine: string) => [
  { transform: 'none' },
  { transform: 'none', offset: 0.18, easing: 'linear' },
  { transform: `translate(${endOfLine})`, offset: 0.31 },
  { transform: 'none', offset: 0.345 },
  { transform: 'none', offset: 0.37, easing: 'linear' },
  { transform: `translate(${endOfLine})`, offset: 0.5 },
  { transform: 'none', offset: 0.535 },
  { transform: 'none' },
];
const readWithMagnifiedEye = read('0.9%, -0.55%');
const readWithOtherEye = read('0.35%, -0.2%');

const blinkTwice = [
  { transform: 'none' },
  { transform: 'none', offset: 0.58 },
  { transform: 'scaleY(0.1)', offset: 0.605 },
  { transform: 'none', offset: 0.63 },
  { transform: 'none', offset: 0.64 },
  { transform: 'scaleY(0.1)', offset: 0.665 },
  { transform: 'none', offset: 0.69 },
  { transform: 'none' },
];

const flutter = [
  { transform: 'none' },
  { transform: 'none', offset: 0.3 },
  { transform: 'rotate(0.6deg)', offset: 0.34 },
  { transform: 'rotate(-4deg)', offset: 0.44 },
  { transform: 'rotate(-2.4deg)', offset: 0.53 },
  { transform: 'rotate(-3.7deg)', offset: 0.63 },
  { transform: 'rotate(0.6deg)', offset: 0.8 },
  { transform: 'none', offset: 0.88 },
  { transform: 'none' },
];

const smile = [
  { transform: 'none' },
  { transform: 'none', offset: 0.66 },
  { transform: 'scale(1.35) rotate(4deg)', offset: 0.74 },
  { transform: 'scale(1.3) rotate(4deg)', offset: 0.88 },
  { transform: 'none' },
];

/** The strips hang on to each other and get the same wave one after the other, like a flag */
const Hair = ({ strip = 0 }: { strip?: number }) => (
  <Move joint={HAIR_STRIPS[strip].joint} keyframes={wave} timing={{ duration: 3100, delay: strip * 125 }}>
    <Cutout outline={HAIR_STRIPS[strip].outline} />
    {strip < HAIR_STRIPS.length - 1 && <Hair strip={strip + 1} />}
  </Move>
);

export const ExpenseReview = ({
  alt,
  className,
  priority,
}: {
  alt: string;
  className?: string;
  priority?: boolean;
}) => (
  <AnimatedIllustration
    src="/static/images/hero-illustration.png"
    width={2586}
    height={1597}
    alt={alt}
    className={className}
    priority={priority}
  >
    <Cutout without={[HAIR, LENS, OTHER_EYE, MOUTH, PAPER]} />
    <Hair />
    <Move joint="68.8 64.4" keyframes={flutter} timing={timing}>
      <Cutout outline={PAPER} />
    </Move>
    <Move joint="88.8 47.9" keyframes={smile} timing={timing}>
      <Cutout outline={MOUTH} />
    </Move>
    <Move keyframes={readWithOtherEye} timing={timing}>
      <Move joint="88.9 38.4" keyframes={blinkTwice} timing={timing}>
        <Cutout outline={OTHER_EYE} />
      </Move>
    </Move>
    <Move joint="81.1 41.6" keyframes={lookCloser} timing={timing}>
      <Cutout outline={LENS} without={[EYE]} />
      <Move joint="83.7 41.9" keyframes={blinkTwice} timing={timing}>
        <Cutout outline={EYE} without={[PUPIL]} />
        <Move keyframes={readWithMagnifiedEye} timing={timing}>
          <Cutout outline={PUPIL} />
        </Move>
      </Move>
    </Move>
  </AnimatedIllustration>
);
