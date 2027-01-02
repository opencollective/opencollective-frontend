import React from 'react';

import { AnimatedIllustration, Cutout, Move } from './AnimatedIllustration';

const timing = { duration: 3800 };

const lean = [
  { transform: 'none' },
  { transform: 'rotate(3deg)', offset: 0.07 },
  { transform: 'rotate(-7deg) scale(1.02)', offset: 0.16 },
  { transform: 'rotate(-6deg) scale(1.01)', offset: 0.34 },
  { transform: 'rotate(2deg)', offset: 0.45 },
  { transform: 'rotate(-7deg) scale(1.02)', offset: 0.54 },
  { transform: 'rotate(-6deg) scale(1.01)', offset: 0.74 },
  { transform: 'none', offset: 0.88 },
  { transform: 'none' },
];

const openBeak = (angle: number) => [
  { transform: 'none' },
  { transform: 'none', offset: 0.09 },
  { transform: `rotate(${angle}deg)`, offset: 0.17 },
  { transform: `rotate(${angle * 0.6}deg)`, offset: 0.25 },
  { transform: `rotate(${angle}deg)`, offset: 0.32 },
  { transform: 'none', offset: 0.4 },
  { transform: 'none', offset: 0.47 },
  { transform: `rotate(${angle}deg)`, offset: 0.55 },
  { transform: `rotate(${angle * 0.6}deg)`, offset: 0.63 },
  { transform: `rotate(${angle}deg)`, offset: 0.71 },
  { transform: 'none', offset: 0.8 },
  { transform: 'none' },
];
const openUpperBeak = openBeak(-14);
const openLowerBeak = openBeak(10);

/** The note floats away, then a new one comes out of the beak at `start` */
const singNote = (fromBeak: string, start: number) => [
  { transform: 'none', opacity: 1, easing: 'ease-in' },
  { transform: 'translate(2%, -7%) rotate(10deg)', opacity: 0, offset: 0.11 },
  { transform: `translate(${fromBeak}) scale(0.15) rotate(-40deg)`, opacity: 0, offset: 0.12 },
  { transform: `translate(${fromBeak}) scale(0.15) rotate(-40deg)`, opacity: 0, offset: start, easing: 'ease-out' },
  { opacity: 1, offset: start + 0.05 },
  { transform: 'translateY(-1.5%) rotate(9deg)', offset: start + 0.26 },
  { transform: 'translateY(0.5%) rotate(-5deg)', offset: start + 0.36 },
  { transform: 'none', opacity: 1 },
];
const singPinkNote = singNote('26%, 1%', 0.17);
const singGreenNote = singNote('-15%, -13%', 0.55);

export const SingingBird = ({ className }: { className?: string }) => (
  <AnimatedIllustration
    src="/static/images/fiscal-hosting/music.png"
    width={500}
    height={500}
    alt=""
    className={className}
  >
    <Move joint="37 23" keyframes={singPinkNote} timing={timing}>
      <Cutout outline="25 14, 33 13, 47 21, 47 26, 40 32, 37 32, 28 19, 25 18" />
    </Move>
    <Move joint="80 38" keyframes={singGreenNote} timing={timing}>
      <Cutout outline="67 32, 81 25, 84 27, 92 37, 92 42, 86 48, 81 47, 81 51, 72 51, 67 37" />
    </Move>
    <Cutout outline="35.5 67.6, 38.5 67.6, 41 70, 45.6 59.1, 48.6 59.1, 62 76, 62 83, 58 88, 42 88, 34 78" />
    <Move joint="42 64" keyframes={lean} timing={timing}>
      <Cutout outline="7 54, 20 46, 38 40, 48 29, 54 29, 55.5 31.9, 60 31.6, 62.5 34, 60 37, 60 38.4, 62.5 38.4, 62 44, 53 55, 49 59, 45.6 59, 40 67.5, 24 71, 14 68, 7 60" />
      <Move joint="55.2 31.2" keyframes={openUpperBeak} timing={timing}>
        <Cutout outline="54.4 31.8, 54.4 29.8, 64 23.6, 66.5 24, 66 26.2, 65.2 26.4, 63.6 26.4, 56 31.9" />
      </Move>
      <Move joint="60.6 38.1" keyframes={openLowerBeak} timing={timing}>
        <Cutout outline="60 38.4, 60 37, 65 28.8, 63.8 27.6, 63.8 26.4, 65.2 26.4, 66 26.2, 68 27, 67.4 28.6, 61.6 38.4" />
      </Move>
    </Move>
  </AnimatedIllustration>
);
