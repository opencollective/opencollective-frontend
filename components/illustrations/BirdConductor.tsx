import React from 'react';

import { AnimatedIllustration, Cutout, Move } from './AnimatedIllustration';

const timing = { duration: 3800 };

/** The beat travels around the loop: it starts at the tip of the finger and comes back next to the face */
const beatAt = (position: number) => ({ delay: 380 + position * 190, duration: 1500 });

const HAIR_LENGTHS =
  '16.2 37.7, 7.8 39.4, 7.8 68.6, 9.6 68.6, 11.6 66.8, 12.6 65.4, 13.3 63.8, 14.4 60.4, 14.6 59.4, 15 58, 16.2 55.8';
const HAIR_TIPS = '8 39.4, 7.6 39.5, 0 52.6, 0 56.6, 6.1 68.6, 8 68.6';
const HAIR =
  '16 37.7, 7.6 39.5, 0 52.6, 0 56.6, 6.1 68.6, 9.6 68.6, 11.6 66.8, 12.6 65.4, 13.3 63.8, 14.4 60.4, 14.6 59.4, 15 58, 16 55.9';
const EYE = '29.9 36.3, 30.6 35.7, 32.2 35.6, 32.7 35.8, 32.7 38.3, 29.9 38.3';
const OTHER_EYE = '33.5 36.1, 34 36.1, 34 37.6, 33.5 37.6';
const FINGER = '53.3 49.2, 51.3 48.6, 46.9 52.2, 47.4 52.9, 47.6 53.9, 47.9 53.7, 48.7 54.6, 50.1 53, 52.7 51.6';
const HAND = '53.9 55.9, 51.6 52.6, 50.2 53, 48.7 54.7, 47.7 54.1, 46.9 52.2, 41.9 57.2, 42.4 62.6, 43.5 62.8, 53.8 58';
const HAND_AND_FINGER =
  '53.9 55.9, 51.6 52.6, 52.7 51.6, 53.3 49.2, 51.3 48.6, 41.9 57.2, 42.4 62.6, 43.5 62.8, 53.8 58';

const giveTheCue = [
  { transform: 'none' },
  { transform: 'rotate(8deg)', offset: 0.08 },
  { transform: 'rotate(-11deg)', offset: 0.16 },
  { transform: 'rotate(-7deg)', offset: 0.24 },
  { transform: 'rotate(-9deg)', offset: 0.6 },
  { transform: 'rotate(1.5deg)', offset: 0.84 },
  { transform: 'none' },
];
const flickFinger = [
  { transform: 'none' },
  { transform: 'rotate(14deg)', offset: 0.1 },
  { transform: 'rotate(-14deg)', offset: 0.18 },
  { transform: 'none', offset: 0.28 },
  { transform: 'none' },
];
const blink = [
  { transform: 'none' },
  { transform: 'scaleY(0.1)', offset: 0.2 },
  { transform: 'none', offset: 0.4 },
  { transform: 'none', offset: 0.6 },
  { transform: 'scaleY(0.1)', offset: 0.8 },
  { transform: 'none' },
];
/** Bends the hair without breaking the lines: skewing doesn't move what's on the line of the joint */
const wave = (angle: number, start: number) => [
  { transform: 'none' },
  { transform: 'none', offset: start },
  { transform: `skewY(${angle}deg)`, offset: start + 0.17 },
  { transform: `skewY(${angle * -0.7}deg)`, offset: start + 0.36 },
  { transform: `skewY(${angle * 0.4}deg)`, offset: start + 0.56 },
  { transform: `skewY(${angle * -0.15}deg)`, offset: start + 0.72 },
  { transform: 'none' },
];

const fly = (x: number, y: number) => [
  { transform: 'none' },
  { transform: `translate(${-x * 0.2}%, ${-y * 0.2}%) rotate(3deg)`, offset: 0.12 },
  { transform: `translate(${x}%, ${y}%) rotate(-7deg)`, offset: 0.48 },
  { transform: `translate(${-x * 0.1}%, ${-y * 0.1}%) rotate(2deg)`, offset: 0.86 },
  { transform: 'none' },
];
/** `hinge` is the angle of the line along which the wing is attached */
const flap = (hinge: number, up: number, down: number) =>
  [1, up, down, up, down, up, 1, 1].map((spread, i) => ({
    transform: `rotate(${hinge}deg) scaleY(${spread}) rotate(${-hinge}deg)`,
    offset: [0, 0.1, 0.22, 0.34, 0.46, 0.58, 0.76, 1][i],
  }));
const dangle = [
  { transform: 'none' },
  { transform: 'rotate(-8deg)', offset: 0.2 },
  { transform: 'rotate(10deg)', offset: 0.58 },
  { transform: 'rotate(-4deg)', offset: 0.84 },
  { transform: 'none' },
];

/** The line of the bellies, visible when the wings are up */
const BELLIES = '/static/images/become-a-host/fiscalSponsorship-illustration-behind.webp';
const birds = [
  {
    position: 0,
    joint: '68.5 48.5',
    flight: fly(2.5, -6),
    outline:
      '54.7 45.8, 53.6 47.6, 56.1 52.1, 59.6 51, 58.7 55, 64.2 57.1, 69.6 53.4, 77.4 48.4, 77.2 46, 72 44.4, 71.7 39.3, 69.1 34.5, 67.7 35.6, 66.8 45.6, 61.2 43.1, 59.5 44.8, 60 46.2',
    body: '59.5 44.8, 60.4 46.5, 61.2 46.6, 61.3 47.2, 60.6 47.6, 61.4 48.9, 62.2 48.7, 62.4 49.4, 61.7 50.4, 62.8 50.4, 64.1 51, 65.3 51.7, 67.2 52.3, 69.3 52.3, 69.6 53.4, 77.4 48.4, 77.2 46, 72 44.4, 72 45.2, 70.5 45.7, 68.2 46.2, 66.8 46.1, 61.2 43.1',
    feet: {
      joint: '61.7 48.1',
      outline: '62.5 48.6, 61.6 48.6, 61.5 46.7, 54.7 45.8, 53.6 47.6, 56.1 52.1, 61.8 49.8, 62.6 49.4',
    },
    backWing: {
      joint: '69.3 45.9',
      hinge: -7,
      outline: '69.1 34.5, 67.7 35.6, 66.8 46.4, 69.2 46.4, 72 45.5, 71.7 39.3',
    },
    frontWing: {
      joint: '67.5 50',
      hinge: 7,
      outline:
        '70.2 50, 68.3 49.3, 66.2 49, 64.8 49.2, 64.2 51.1, 63.8 51.4, 59.8 52.7, 58.7 55, 64.2 57.1, 69.6 53.4, 69.2 52.4, 69.8 51.1',
    },
  },
  {
    position: 1,
    joint: '88 40',
    flight: fly(1.4, -5),
    outline:
      '92.9 29.9, 87.8 36, 83.4 38.9, 83.1 41.3, 84.6 41.8, 82.2 43.1, 82.6 44.5, 78.6 47.8, 78.4 51.3, 81.6 51.9, 85.1 46.3, 90 44.6, 91.1 47.6, 93.6 43.5, 93.3 37.7, 94.2 32.2',
    body: '92.9 29.9, 87.8 36, 88.5 36.9, 87.3 39.6, 85.8 41.2, 82.2 43.1, 83.1 44.4, 84.1 43.9, 85.1 44.6, 85.1 46.3, 90 44.6, 90.3 42.7, 91.5 41.4, 92.3 39.8, 92.5 38.2, 93.3 37.7, 94.2 32.2',
    feet: { joint: '84.6 44.3', outline: '85.2 44.4, 84.2 43.7, 82.6 44.5, 78.6 47.8, 78.4 51.3, 81.6 51.9, 85 46.3' },
    backWing: {
      joint: '87.2 39',
      hinge: -50,
      outline: '88.7 37.1, 87.8 36.1, 83.4 38.9, 83.1 41.3, 84.8 41.9, 86.1 41.4, 87.5 39.8',
    },
    frontWing: {
      joint: '91 39.5',
      hinge: -49,
      outline: '92 37.4, 90.9 38.6, 89.8 41.1, 90.5 43.5, 90.1 43.9, 91.1 47.6, 93.6 43.5, 93.3 37.9',
    },
  },
  {
    position: 7,
    joint: '61.5 23.5',
    flight: fly(1.6, -4),
    outline:
      '65 19.2, 62.7 19.7, 58.1 22.6, 58.9 24, 58.3 25.4, 58.4 26.2, 56.7 27.4, 57 28.1, 56.1 28.9, 57 31.3, 58.6 30.9, 59.8 27.6, 61.6 27.7, 63.6 24.3, 65.6 20.7',
    body: '65 19.2, 62.9 19.7, 62.9 20.6, 61.3 22, 60 23.7, 59.6 23.6, 58.3 25.4, 58.9 25.9, 59.4 25.5, 59.9 25.8, 59.8 27.6, 60.4 27.7, 60.7 25.8, 61.5 25.6, 62.6 24.5, 63.6 24.2, 65.6 20.7',
    feet: {
      joint: '59.7 25.8',
      outline: '60 25.6, 59.5 25.3, 58.4 26.6, 56.7 27.4, 57.1 28.1, 56.1 28.9, 57 31.3, 58.6 30.9',
    },
    backWing: {
      joint: '61.5 22',
      hinge: -34,
      outline: '62.7 19.9, 58.1 22.6, 58.9 24, 59.6 23.8, 60.2 23.9, 61.5 22.2, 62.9 21.2',
    },
    frontWing: {
      joint: '62 23.2',
      hinge: -24,
      outline:
        '63.1 22.7, 62.8 22.5, 62.1 22.7, 60.9 23.6, 60.8 25.1, 60.5 26.1, 60.5 27.5, 61.6 27.7, 63.6 24.4, 63.2 23.8',
    },
  },
  {
    position: 8,
    joint: '49.5 35',
    flight: fly(0, -5),
    outline:
      '55.6 28.3, 50 29.4, 46.8 30.2, 41.4 35.7, 41 37.7, 43 38.4, 42.9 39.4, 37.7 43.4, 39.9 48.5, 45.1 41.8, 46 42, 46.9 44.9, 49.4 44.8, 54.2 35, 57 30.2',
    body: '57 30.2, 55.6 28.3, 50.3 29.3, 50.1 30.5, 48.6 31.8, 45.5 35.4, 45 37, 44 38.2, 43.1 38.2, 42.9 39.2, 44 39.5, 44.6 39, 45.4 40, 45.1 41.8, 47.3 40.4, 49.5 39.7, 51.5 38, 52.9 35.8, 54.2 35',
    feet: { joint: '45 39.6', outline: '44.9 38.8, 42.9 39.4, 37.7 43.4, 39.9 48.5, 45.6 39.9' },
    backWing: {
      joint: '47.4 33.8',
      hinge: -43,
      outline: '50 29.4, 46.8 30.2, 41.4 35.7, 41 37.7, 44 38.4, 45.2 37.2, 45.5 35.7, 47.3 33.4, 50.2 30.9',
    },
    frontWing: {
      joint: '50.6 34.9',
      hinge: -10,
      outline: '53.1 34.1, 52.6 33.8, 50.4 34.1, 48 34.9, 47.5 39, 46.6 41.6, 45.9 42, 46.9 44.9, 49.4 44.8, 53.3 34.8',
    },
  },
];

/** Folds, then pops open and rises along the stick. `tilt` is the angle of the stick at rest. */
const popOpen = ({ tilt, rise, width }: { tilt: number; rise: number; width: number }) =>
  [
    { swing: 0, y: 0, x: 1, offset: 0 },
    { swing: 0, y: 1, x: 0.65, offset: 0.14 },
    { swing: 8, y: -rise, x: width, offset: 0.34 },
    { swing: -8, y: -rise * 0.5, x: 1, offset: 0.6 },
    { swing: 4, y: 0.2, x: 1, offset: 0.82 },
    { swing: 0, y: 0, x: 1, offset: 1 },
  ].map(({ swing, y, x, offset }) => ({
    transform: `rotate(${tilt + swing}deg) translateY(${y}%) scaleX(${x}) rotate(${-tilt}deg)`,
    offset,
  }));

/** In the middle of the loop, birds have become umbrellas. They still know how to flap. */
const umbrellas = [
  {
    position: 2,
    joint: '96.6 23',
    pop: popOpen({ tilt: 14, rise: 0.5, width: 1.8 }),
    outline: '97.1 18.9, 94.2 24.2, 95.8 28.3, 98.7 24.5, 98.5 20.3',
  },
  {
    position: 3,
    joint: '97 12.5',
    pop: popOpen({ tilt: -8, rise: 3.5, width: 1.15 }),
    outline: '96.6 8.2, 94.4 10.9, 93.6 15.3, 98.3 19.2, 100 13.5, 100 9.9',
  },
  {
    position: 4,
    joint: '90 5.5',
    pop: popOpen({ tilt: -6, rise: 4.5, width: 1.2 }),
    outline: '89.3 1.3, 86.6 3.9, 85.8 7.9, 91.4 13.3, 94.1 6.8, 93.1 2.4',
  },
  {
    position: 5,
    joint: '80.6 8.5',
    pop: popOpen({ tilt: 12, rise: 4.5, width: 1.2 }),
    outline: '81.5 4.4, 78.6 5.3, 76.5 8.6, 79.6 14, 83.9 10.6',
  },
  {
    position: 6,
    joint: '72.8 14',
    pop: popOpen({ tilt: 52, rise: 3.5, width: 1.2 }),
    outline: '75.6 11.7, 73.6 10.4, 69.7 11.6, 67.8 18.8, 73.1 18.8, 75.3 15.6',
  },
];

export const BirdConductor = ({ className }: { className?: string }) => (
  <AnimatedIllustration
    src="/static/images/become-a-host/fiscalSponsorship-illustration.png"
    width={558}
    height={414}
    alt="Fiscal sponsorship illustration"
    className={className}
  >
    <Cutout
      without={[HAIR, EYE, OTHER_EYE, HAND_AND_FINGER, ...[...birds, ...umbrellas].map(({ outline }) => outline)]}
    />
    <Move joint="16 50" keyframes={wave(3, 0.12)} timing={timing}>
      <Cutout outline={HAIR_LENGTHS} />
      <Move joint="8 50" keyframes={wave(5, 0.17)} timing={timing}>
        <Cutout outline={HAIR_TIPS} />
      </Move>
    </Move>
    <Move joint="31.4 37.1" keyframes={blink} timing={{ delay: 2650, duration: 560 }}>
      <Cutout outline={EYE} />
      <Cutout outline={OTHER_EYE} />
    </Move>
    <Move joint="42.2 59.8" keyframes={giveTheCue} timing={timing}>
      <Cutout outline={HAND} />
      <Move joint="47.9 54" keyframes={flickFinger} timing={timing}>
        <Cutout outline={FINGER} />
      </Move>
    </Move>
    {umbrellas.map(({ position, joint, pop, outline }) => (
      <Move key={position} joint={joint} keyframes={pop} timing={beatAt(position)}>
        <Cutout outline={outline} />
      </Move>
    ))}
    {birds.map(({ position, joint, flight, outline, body, feet, backWing, frontWing }) => (
      <Move key={position} joint={joint} keyframes={flight} timing={beatAt(position)}>
        <Move joint={backWing.joint} keyframes={flap(backWing.hinge, 1.2, 0.2)} timing={beatAt(position)}>
          <Cutout outline={backWing.outline} />
        </Move>
        <Move joint={feet.joint} keyframes={dangle} timing={beatAt(position)}>
          <Cutout outline={feet.outline} />
        </Move>
        <Cutout outline={body} />
        <Cutout outline={outline} src={BELLIES} />
        <Move joint={frontWing.joint} keyframes={flap(frontWing.hinge, -0.35, 1.1)} timing={beatAt(position)}>
          <Cutout outline={frontWing.outline} />
        </Move>
      </Move>
    ))}
  </AnimatedIllustration>
);
