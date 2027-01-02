import React from 'react';

import { AnimatedIllustration, Cutout, Move } from './AnimatedIllustration';

const DURATION = 4400;
const timing = { duration: DURATION };

/** Everything that flies, removed from the background as a single piece to not leave traces of it */
const FLYING =
  '50.2 54, 51.9 56.5, 54.9 56.3, 63.1 62.1, 67.2 63.7, 77.7 69.1, 89.1 70.1, 89.7 63.4, 82.2 50.9, 68.4 44.3, 54.5 49.9, 53.2 49.9, 50.9 50.7';
const FEET =
  '75.7 66.4, 78.2 69.1, 84.7 70, 89.2 69.9, 86 65.7, 85.7 65.4, 85.5 65.3, 83.9 65.3, 82.9 65.1, 81.9 64.5, 77.9 64.4';
const BIRD_WITH_CAN =
  '50.2 54, 51.9 56.5, 54.9 56.3, 63.1 62.1, 67.8 63.9, 81.9 64.5, 82.9 65, 85.8 65.3, 87.4 66.2, 89.7 64.1, 87.9 58.3, 78.6 48.1, 66.1 44.6, 54.5 49.9, 53.2 49.9, 50.9 50.7';

/** Flies up, tips the watering can, then lands back where it was */
const hover = [
  { transform: 'none' },
  { transform: 'translateY(1%) rotate(2deg)', offset: 0.05 },
  { transform: 'translate(1%, -8%) rotate(5deg)', offset: 0.16 },
  { transform: 'translate(-1%, -7%) rotate(-13deg)', offset: 0.27 },
  { transform: 'translate(-1.5%, -9%) rotate(-15deg)', offset: 0.36 },
  { transform: 'translate(-1%, -7%) rotate(-13deg)', offset: 0.45 },
  { transform: 'translate(-1.5%, -9%) rotate(-15deg)', offset: 0.54 },
  { transform: 'translate(1%, -8%) rotate(4deg)', offset: 0.66 },
  { transform: 'translateY(1%)', offset: 0.8 },
  { transform: 'none', offset: 0.88 },
  { transform: 'none' },
];

const dangle = [
  { transform: 'none' },
  { transform: 'rotate(-18deg)', offset: 0.16 },
  { transform: 'rotate(16deg)', offset: 0.29 },
  { transform: 'rotate(-4deg)', offset: 0.4 },
  { transform: 'rotate(12deg)', offset: 0.52 },
  { transform: 'rotate(-14deg)', offset: 0.68 },
  { transform: 'rotate(5deg)', offset: 0.82 },
  { transform: 'none' },
];

/** Drops are cut from the pot, that has the right blue, and fall from the watering can */
const DROP = '42 65.4, 42.8 67.1, 43 68, 42.7 68.7, 42 69, 41.3 68.7, 41 68, 41.2 67.1';
const drops = [
  { delay: 0.26, x: 9.4, y: -16.5 },
  { delay: 0.3, x: 7.8, y: -17.4 },
  { delay: 0.34, x: 8.9, y: -16 },
  { delay: 0.38, x: 7.4, y: -17 },
  { delay: 0.42, x: 9.2, y: -16.6 },
  { delay: 0.46, x: 8, y: -16.2 },
  { delay: 0.5, x: 8.8, y: -17 },
];

/** Leaves perk up one after the other, from the pot to the tips */
const leaves = [
  {
    joint: '40 54',
    angle: 6,
    delay: 0.36,
    outline:
      '31 42, 31 44, 34 44, 38 48, 39 54.4, 40.7 54.4, 42.8 51.7, 45.8 47.3, 45.8 41.9, 43.7 39.9, 43 41, 42.5 40.6, 42.3 40.8, 41.5 40.5, 41.5 39.3, 32.7 41.6',
  },
  {
    joint: '56 40',
    angle: 12,
    delay: 0.41,
    outline:
      '46.1 30.7, 44.9 33.2, 51 40.9, 56.2 40.1, 57.2 39.6, 54.6 35.6, 54.1 34.7, 54.9 33.7, 53.5 33.7, 53.2 33.2, 53.4 31.7',
  },
  {
    joint: '56.5 46.5',
    angle: -10,
    delay: 0.44,
    outline: '65.6 36.1, 56.9 45.1, 56 46.8, 56.4 46.8, 57 47.8, 68.1 41.5, 68.9 36.8',
  },
  {
    joint: '59.8 33.4',
    angle: 9,
    delay: 0.5,
    outline:
      '56.4 14.1, 54.6 15.8, 54.8 30, 55.9 29.6, 57.8 33, 58.4 33.4, 60.2 33.4, 61.3 33.8, 66.4 26.2, 66.5 21.5, 62.8 16.5',
  },
  {
    joint: '56 65.4',
    angle: 11,
    delay: 0.4,
    outline: '54.9 56.4, 53.5 63.1, 55.2 65.4, 56.9 65.4, 57.7 66.2, 59.2 58.9, 58.5 58.9',
  },
  {
    joint: '53.4 70.4',
    angle: -11,
    delay: 0.44,
    outline: '54.6 69.5, 53.4 70.2, 53.4 72.7, 57.8 76.7, 62 75.2, 61.7 71.8, 58.1 68.5',
  },
  {
    joint: '16.4 67.2',
    angle: 11,
    delay: 0.46,
    outline: '6.7 60.4, 14.5 68.3, 15.3 67.3, 16.7 67.1, 17.8 67.5, 18.4 63, 13.8 59.1, 10.5 58.1',
  },
  {
    joint: '19.8 76.4',
    angle: -9,
    delay: 0.5,
    outline:
      '18.5 76.4, 19.7 77.9, 19.9 81, 18.8 81.7, 21.7 85.6, 22.4 84.6, 24.1 84.9, 24.9 85.7, 27.4 81.7, 26.2 78.1, 21.5 75.4',
  },
  {
    joint: '32.6 76.6',
    angle: 9,
    delay: 0.52,
    outline: '27.9 78.7, 29 79.4, 29 80.4, 28.2 81.2, 30 84.7, 33.9 86.5, 36 78.7, 33.2 76.9, 32.2 76.6, 30.4 77.1',
  },
];

export const WateringBird = ({ className, priority }: { className?: string; priority?: boolean }) => (
  <AnimatedIllustration
    src="/static/images/fiscal-hosting/hero.png"
    width={639}
    height={619}
    alt=""
    className={className}
    priority={priority}
  >
    <Cutout without={[FLYING, ...leaves.map(leaf => leaf.outline)]} />
    {leaves.map(({ joint, angle, delay, outline }) => (
      <Move
        key={joint}
        joint={joint}
        keyframes={[
          { transform: 'none' },
          { transform: `rotate(${angle}deg) scale(1.12)`, offset: 0.3 },
          { transform: `rotate(${-angle * 0.6}deg) scale(1.08)`, offset: 0.52 },
          { transform: `rotate(${angle * 0.3}deg) scale(1.04)`, offset: 0.75 },
          { transform: 'none' },
        ]}
        timing={{ duration: DURATION * 0.48, delay: DURATION * delay }}
      >
        <Cutout outline={outline} />
      </Move>
    ))}
    {drops.map(({ delay, x, y }) => (
      <Move
        key={delay}
        isProp
        joint="42 67.2"
        keyframes={[
          { transform: `translate(${x}%, ${y}%) scale(0.3)`, opacity: 0 },
          { transform: `translate(${x}%, ${y + 0.5}%)`, opacity: 1, offset: 0.2, easing: 'ease-in' },
          { transform: `translate(${x - 1.5}%, ${y + 11}%)`, opacity: 1, offset: 0.9 },
          { transform: `translate(${x - 1.5}%, ${y + 12}%) scale(1.5, 0.3)`, opacity: 0 },
        ]}
        timing={{ duration: DURATION * 0.14, delay: DURATION * delay }}
      >
        <Cutout outline={DROP} />
      </Move>
    ))}
    <Move joint="70 56" keyframes={hover} timing={timing}>
      <Move joint="82.5 64.8" keyframes={dangle} timing={timing}>
        <Cutout outline={FEET} />
      </Move>
      <Cutout outline={BIRD_WITH_CAN} />
    </Move>
  </AnimatedIllustration>
);
