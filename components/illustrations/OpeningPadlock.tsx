import React from 'react';

import { AnimatedIllustration, Cutout, Move } from './AnimatedIllustration';
import { Eye, getEyePieces } from './Eye';

const timing = { duration: 3400 };

const SHACKLE =
  '41.7 50.8, 41.7 48.2, 42 46.4, 42.6 44.5, 43.4 42.9, 44.4 41.7, 45.2 41.2, 46.5 40.6, 48.5 40.3, 51 40.7, 52.6 41.5, 54.2 43, 54.3 44.4, 52.4 45.4, 51 44.6, 49.6 44.1, 48.2 43.9, 46.6 44.4, 45.6 45.4, 45.1 46.8, 45 48.6, 45.2 50.8';
const LOCK = '41.6 50.5, 41.8 50.2, 47 49.8, 53.8 49.9, 54 55, 54.1 59.4, 42.1 59.2';
/** What's removed from the background: all the padlock, except the part of its line where the hair stops */
const PADLOCK =
  '42.1 59.2, 41.6 50.5, 41.7 47.6, 42.8 47, 43.1 45.4, 43.9 43.8, 44.9 42.5, 45.4 41.9, 45.3 41.2, 46.5 40.6, 48.5 40.3, 51 40.7, 52.6 41.5, 54.2 43, 54.3 44.4, 52.4 45.4, 51 44.6, 49.6 44.1, 48.2 43.9, 46.6 44.4, 45.6 45.4, 45.1 46.8, 45 48.6, 45.2 50, 53.8 49.9, 54 55, 54.1 59.4';

/** Snaps shut, then springs open */
const spring = [
  { transform: 'none' },
  { transform: 'translateY(0) rotate(-7deg) scaleY(1.08)', offset: 0.08, easing: 'ease-in' },
  { transform: 'translateY(6.3%) rotate(0) scaleY(1)', offset: 0.15 },
  { transform: 'translateY(6.3%) rotate(0) scaleY(1)', offset: 0.42 },
  { transform: 'translateY(5.4%) rotate(2deg) scaleY(1)', offset: 0.45 },
  { transform: 'translateY(6.3%) rotate(-1deg) scaleY(1)', offset: 0.48, easing: 'ease-in' },
  { transform: 'translateY(0) rotate(-20deg) scaleY(1.15)', offset: 0.53 },
  { transform: 'translateY(0) rotate(11deg) scaleY(0.97)', offset: 0.61 },
  { transform: 'translateY(0) rotate(-7deg) scaleY(1.04)', offset: 0.69 },
  { transform: 'translateY(0) rotate(3deg) scaleY(1)', offset: 0.77 },
  { transform: 'none', offset: 0.85 },
  { transform: 'none' },
];

const shake = [
  { transform: 'none' },
  { transform: 'none', offset: 0.14 },
  { transform: 'scaleY(0.92)', offset: 0.17 },
  { transform: 'none', offset: 0.24 },
  { transform: 'none', offset: 0.42 },
  { transform: 'rotate(1.5deg)', offset: 0.45 },
  { transform: 'rotate(-1.5deg)', offset: 0.48 },
  { transform: 'scaleY(1.07)', offset: 0.53 },
  { transform: 'scaleY(0.97)', offset: 0.6 },
  { transform: 'none', offset: 0.67 },
  { transform: 'none' },
];

/** Behind the shackle, there's more of the green sweater: this piece is taken on the right */
const SWEATER =
  '54.1 50.6, 54.1 47.2, 54.6 45.4, 55.5 43.9, 56.4 42.8, 56.4 40.4, 59 40, 61.5 40.4, 63.3 41.2, 65 42.8, 65 45, 62.9 46.4, 61.5 45.6, 60.1 45.1, 58.7 44.9, 57.6 45.3, 56.9 46, 56.5 47.2, 56.5 50.6';
const showSweater = [
  { transform: 'translateX(-10.5%)', opacity: 0 },
  { opacity: 1, offset: 0.08 },
  { opacity: 1, offset: 0.85 },
  { transform: 'translateX(-10.5%)', opacity: 0 },
];

const EYES = [
  {
    joint: '25.6 40.1',
    tilt: 23,
    lid: '22.5 38.9, 23 37.3, 23.8 37.2, 25.7 36.7, 26.6 36.7, 28.6 38.1, 29.4 40.4, 29.2 41.1, 28.4 41.3, 27.8 41.2, 27.5 40.4, 27 39.7, 26.2 39.1, 25 38.9, 24 39.1, 23.4 39.5',
    pupil: '25.3 40.5, 26 39.9, 26.9 40, 27.1 40.9, 26.7 41.6, 26 41.8, 25.4 41.6',
  },
  {
    joint: '50.4 25',
    lid: '47.2 24.9, 47 23.4, 47.8 23.3, 49.3 22.1, 49.9 22.2, 51.7 22.2, 52 22.8, 53.4 23.6, 53.4 24.3, 53.2 25, 52.6 25.1, 52 24.8, 51.3 24.4, 50.2 24.2, 49.2 24.5, 48.4 24.9, 48.1 25.2',
    pupil: '49.2 25.4, 49.6 24.6, 50.6 24.6, 51 25.4, 50.6 26.2, 49.6 26.2',
  },
  {
    joint: '76.4 44.1',
    tilt: 21,
    lid: '73.5 43.25, 73.5 42.2, 74.4 42.1, 74.6 41.3, 75.8 41.3, 76.1 42.2, 76.4 41.8, 77.1 41.9, 77.1 42.8, 77.7 43, 78.1 42.8, 78.9 42.9, 78.9 43.6, 79.7 43.4, 79.9 44.2, 79.3 44.7, 79.4 45.1, 78.45 45.1, 78.2 44.55, 77.5 44.15, 76.8 43.7, 76.6 43.45, 76.2 43.3, 75.7 43.2, 75.2 43.05, 74.6 43.1, 74.5 43.35',
    pupil: '75.1 44, 75.1 43.4, 75.35 43.2, 75.7 43.25, 76.2 43.35, 76.6 43.5, 76.8 44, 76.3 44.35, 75.4 44.3',
  },
];

const BIG_STAR =
  '0.8 10, 4 9.5, 10 13.5, 11.2 8, 13.2 8, 13.8 13, 17.3 9.8, 18.8 9.9, 19.3 10.8, 17.5 16, 22.4 16.9, 22.4 19, 18 20.5, 22.8 25.2, 21.8 26.8, 17 24.8, 16.6 29.6, 14.7 30.2, 12.5 26, 7.8 31.2, 5.8 30.9, 8 24.5, 1 26, 0.9 23.8, 6 20.3, 3.8 19, 3.8 17, 6.6 16.2, 2.8 11.8';
const SMALL_STAR = '20.1 3.2, 17.4 5.6, 17 9.4, 18.9 9.6, 19.5 11.6, 22.6 12.3, 25.2 10.4, 27 6.3, 23.8 4.2';
const dimAndShine = [
  { transform: 'none' },
  { transform: 'none', offset: 0.13 },
  { transform: 'scale(0.7) rotate(-15deg)', offset: 0.24 },
  { transform: 'scale(0.7) rotate(-15deg)', offset: 0.5 },
  { transform: 'scale(1.12) rotate(20deg)', offset: 0.6 },
  { transform: 'scale(0.95) rotate(8deg)', offset: 0.72 },
  { transform: 'scale(1.04) rotate(14deg)', offset: 0.82 },
  { transform: 'none' },
];

export const OpeningPadlock = ({ alt, className }: { alt: string; className?: string }) => (
  <AnimatedIllustration
    src="/static/images/create-collective/openSourceIllustration.png"
    width={256}
    height={256}
    alt={alt}
    className={className}
  >
    <Cutout without={[PADLOCK, BIG_STAR, SMALL_STAR, ...getEyePieces(EYES)]} />
    <Move isProp keyframes={showSweater} timing={timing}>
      <Cutout outline={SWEATER} />
    </Move>
    <Move joint="43.3 50.3" keyframes={spring} timing={timing}>
      <Cutout outline={SHACKLE} isOpaque />
    </Move>
    <Move joint="48 59.5" keyframes={shake} timing={timing}>
      <Cutout outline={LOCK} isOpaque />
    </Move>
    {EYES.map(eye => (
      <Eye key={eye.joint} eye={eye} closed={[[0.18, 0.5]]} timing={timing} />
    ))}
    <Move joint="12 19.6" keyframes={dimAndShine} timing={timing}>
      <Cutout outline={BIG_STAR} />
    </Move>
    <Move joint="21.6 7.7" keyframes={dimAndShine} timing={timing}>
      <Cutout outline={SMALL_STAR} />
    </Move>
  </AnimatedIllustration>
);
