import React from 'react';

import { AnimatedIllustration, Cutout, Move } from './AnimatedIllustration';

const timing = { duration: 3600 };

/** One, two, three... then it keeps the beat while singing */
const tapToes = [
  { transform: 'none' },
  ...[0.05, 0.155, 0.26, 0.365, 0.47, 0.575, 0.68, 0.785, 0.89].flatMap(offset => [
    { transform: 'none', offset: offset - 0.04 },
    { transform: 'rotate(-24deg)', offset },
    { transform: 'none', offset: offset + 0.035 },
  ]),
  { transform: 'none' },
];

const lean = [
  { transform: 'none' },
  { transform: 'rotate(1.5deg)', offset: 0.085 },
  { transform: 'none', offset: 0.14 },
  { transform: 'rotate(1.5deg)', offset: 0.19 },
  { transform: 'none', offset: 0.245 },
  { transform: 'rotate(4deg)', offset: 0.295 },
  { transform: 'rotate(-8deg) scale(1.02)', offset: 0.37 },
  { transform: 'rotate(-6deg) scale(1.01)', offset: 0.5 },
  { transform: 'rotate(1deg)', offset: 0.58 },
  { transform: 'rotate(-8deg) scale(1.02)', offset: 0.66 },
  { transform: 'rotate(-6deg) scale(1.01)', offset: 0.8 },
  { transform: 'none', offset: 0.93 },
  { transform: 'none' },
];

const openBeak = (angle: number) => [
  { transform: 'none' },
  { transform: 'none', offset: 0.29 },
  { transform: `rotate(${angle}deg)`, offset: 0.37 },
  { transform: `rotate(${angle * 0.6}deg)`, offset: 0.44 },
  { transform: `rotate(${angle}deg)`, offset: 0.5 },
  { transform: 'none', offset: 0.56 },
  { transform: 'none', offset: 0.59 },
  { transform: `rotate(${angle}deg)`, offset: 0.66 },
  { transform: `rotate(${angle * 0.6}deg)`, offset: 0.74 },
  { transform: `rotate(${angle}deg)`, offset: 0.8 },
  { transform: 'none', offset: 0.88 },
  { transform: 'none' },
];
const openUpperBeak = openBeak(-14);
const openLowerBeak = openBeak(10);

/** The note floats away while the bird counts, then a new one comes out of the beak at `start` */
const singNote = (fromBeak: string, start: number) => [
  { transform: 'none', opacity: 1, easing: 'ease-in' },
  { transform: 'translate(2%, -5%) rotate(10deg)', opacity: 0, offset: 0.14 },
  { transform: `translate(${fromBeak}) scale(0.15) rotate(-40deg)`, opacity: 0, offset: 0.15 },
  { transform: `translate(${fromBeak}) scale(0.15) rotate(-40deg)`, opacity: 0, offset: start, easing: 'ease-out' },
  { opacity: 1, offset: start + 0.04 },
  { transform: 'translateY(-1.5%) rotate(9deg)', offset: start + 0.18 },
  { transform: 'translateY(0.5%) rotate(-5deg)', offset: start + 0.25 },
  { transform: 'none', opacity: 1, offset: start + 0.32 },
  { transform: 'none', opacity: 1 },
];
const singPinkNote = singNote('25%, 4%', 0.36);
const singGreenNote = singNote('-13%, -9%', 0.65);

/** Counts the beat with its foot, then sings */
export const ToeTappingBird = () => (
  <AnimatedIllustration
    src="/static/images/become-a-host/ABetterExperience-icon.png"
    width={208}
    height={208}
    alt="A Better Experience Icon"
  >
    <Cutout
      without={[
        '32 3, 37.5 1.5, 40 2.5, 45 9, 51 9, 51 13, 45.5 18.5, 43 18.5, 38 6, 32 6.5',
        '68.5 18.5, 80 12.5, 82.5 13.5, 85 24, 88 22, 90.5 23, 90.5 26.5, 84.5 31.5, 80.5 31.5, 76 35, 72 35, 72 29.5',
        '61.7 17.2, 63 18.3, 63.9 20.15, 62.4 22.5, 62.2 23.4, 63 24.1, 64.8 22.3, 65 23.1, 64.2 26.6, 63.3 28.7, 62.1 30.6, 57.3 34.4, 56.6 34.4, 53.4 37.6, 53.4 38.3, 54.4 39.3, 54.1 40, 52.5 41.4, 50.6 41.3, 50.4 42.5, 48.2 44.3, 45.6 46.9, 45.1 46.5, 44.5 46.5, 43.8 47.2, 42.4 47.2, 41.4 47.7, 40.7 48.6, 39 48.9, 29.7 48.6, 28 48.4, 27.3 47.7, 26.3 47.7, 24.9 46.9, 24 47.8, 19.4 43.4, 18.4 41.7, 18.1 39.4, 19.6 38.6, 21.8 36.4, 21.2 35.5, 22.9 33.8, 27.5 31.9, 33 30.9, 35.2 30.2, 39 27.8, 40.9 27, 49.6 19.1, 54.4 16.2, 56.9 15.7, 57.6 17.2, 58.3 18, 59 17.9, 60 17.2',
        '57.6 17.2, 58.4 15.8, 65 11.9, 66.2 10.8, 67.4 11.1, 68.1 12.3, 67.9 12.95, 66.2 13.05, 62 16.1, 59 17.9, 58.3 18',
        '66.2 13.05, 67.9 12.95, 68.6 13, 69.4 13.9, 64.8 22.3, 63 24.1, 62.2 23.4, 62.4 22.5, 67.5 14.5, 67.4 14.1, 66.4 14.4, 65.6 13.9',
        '53.2 56.6, 52.8 57, 52.6 59.1, 58.7 64.3, 59.1 64.2, 59.6 63.7, 59.5 63, 57.3 60.9, 57.9 60.4, 60 61, 61.3 60.9, 61.7 60.3, 59.8 58.8, 60.3 58.3, 62.5 58.2, 63 57.8, 62 56.7, 57.3 57.1, 54.6 57.6, 53.7 56.4',
      ]}
    />
    <Cutout src="/static/images/become-a-host/ABetterExperience-icon-behind.webp" />
    <Move joint="44 14" keyframes={singPinkNote} timing={timing}>
      <Cutout outline="32 3, 37.5 1.5, 40 2.5, 45 9, 51 9, 51 13, 45.5 18.5, 43 18.5, 38 6, 32 6.5" />
    </Move>
    <Move joint="78 28" keyframes={singGreenNote} timing={timing}>
      <Cutout outline="68.5 18.5, 80 12.5, 82.5 13.5, 85 24, 88 22, 90.5 23, 90.5 26.5, 84.5 31.5, 80.5 31.5, 76 35, 72 35, 72 29.5" />
    </Move>
    <Move joint="53.4 58.2" keyframes={tapToes} timing={timing}>
      <Cutout outline="53.2 56.6, 52.8 57, 52.6 59.1, 58.7 64.3, 59.1 64.2, 59.6 63.7, 59.5 63, 57.3 60.9, 57.9 60.4, 60 61, 61.3 60.9, 61.7 60.3, 59.8 58.8, 60.3 58.3, 62.5 58.2, 63 57.8, 62 56.7, 57.3 57.1, 54.6 57.6, 53.7 56.4" />
    </Move>
    <Move joint="46.5 46" keyframes={lean} timing={timing}>
      <Cutout outline="61.7 17.2, 63 18.3, 63.9 20.15, 62.4 22.5, 62.2 23.4, 63 24.1, 64.8 22.3, 65 23.1, 64.2 26.6, 63.3 28.7, 62.1 30.6, 57.3 34.4, 56.6 34.4, 53.4 37.6, 53.4 38.3, 54.4 39.3, 54.1 40, 52.5 41.4, 50.6 41.3, 50.4 42.5, 48.2 44.3, 45.6 46.9, 45.1 46.5, 44.5 46.5, 43.8 47.2, 42.4 47.2, 41.4 47.7, 40.7 48.6, 39 48.9, 29.7 48.6, 28 48.4, 27.3 47.7, 26.3 47.7, 24.9 46.9, 24 47.8, 19.4 43.4, 18.4 41.7, 18.1 39.4, 19.6 38.6, 21.8 36.4, 21.2 35.5, 22.9 33.8, 27.5 31.9, 33 30.9, 35.2 30.2, 39 27.8, 40.9 27, 49.6 19.1, 54.4 16.2, 56.9 15.7, 57.6 17.2, 58.3 18, 59 17.9, 60 17.2" />
      <Move joint="58.4 17.2" keyframes={openUpperBeak} timing={timing}>
        <Cutout outline="57.6 17.2, 58.4 15.8, 65 11.9, 66.2 10.8, 67.4 11.1, 68.1 12.3, 67.9 12.95, 66.2 13.05, 62 16.1, 59 17.9, 58.3 18" />
      </Move>
      <Move joint="63 23.2" keyframes={openLowerBeak} timing={timing}>
        <Cutout outline="66.2 13.05, 67.9 12.95, 68.6 13, 69.4 13.9, 64.8 22.3, 63 24.1, 62.2 23.4, 62.4 22.5, 67.5 14.5, 67.4 14.1, 66.4 14.4, 65.6 13.9" />
      </Move>
    </Move>
  </AnimatedIllustration>
);
