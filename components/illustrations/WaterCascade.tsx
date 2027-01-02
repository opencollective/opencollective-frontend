import React from 'react';

import { AnimatedIllustration, Cutout, Move } from './AnimatedIllustration';

const DURATION = 4200;
const timing = { duration: DURATION };

/** The first person, from the jug to the pointing hand */
const POURER =
  '57 -1, 50.5 0.5, 47.5 8, 46.6 16.5, 43.6 20, 43.8 23.5, 45.6 25.3, 48.3 25.9, 49.8 25.5, 51.3 22.6, 60 21, 61.9 23.5, 61.8 26.5, 57 34, 52.8 46.5, 58.2 46.6, 60.6 39.6, 67 37.2, 72.5 33, 74.6 26, 74.5 22.6, 76.8 19.5, 75.5 14, 72.5 9, 71.6 4.5, 68 3.4, 64 5, 63.7 0.5, 62 -1';
const tipJug = [
  { transform: 'none' },
  { transform: 'rotate(2.5deg)', offset: 0.07 },
  { transform: 'rotate(-6.5deg)', offset: 0.17 },
  { transform: 'rotate(-5deg)', offset: 0.28 },
  { transform: 'rotate(-6.5deg)', offset: 0.42 },
  { transform: 'rotate(-5deg)', offset: 0.54 },
  { transform: 'rotate(1.5deg)', offset: 0.7 },
  { transform: 'none', offset: 0.8 },
  { transform: 'none' },
];
const POURER_HAND = '58.2 36.2, 60 38.4, 58.2 46.6, 52.8 46.5, 57 34.5';
const dangle = [
  { transform: 'none' },
  { transform: 'rotate(-7deg)', offset: 0.1 },
  { transform: 'rotate(14deg)', offset: 0.21 },
  { transform: 'rotate(-3deg)', offset: 0.32 },
  { transform: 'rotate(7deg)', offset: 0.46 },
  { transform: 'rotate(-10deg)', offset: 0.73 },
  { transform: 'rotate(3deg)', offset: 0.84 },
  { transform: 'none' },
];

/** The streams without their reflections, and the reflections alone */
const CLEAN_WATER = '/static/images/become-a-sponsor/folk-illustration-behind.webp';
const REFLECTIONS = '/static/images/become-a-sponsor/folk-illustration-glints.webp';
/** Reflections run down the stream, again and again */
const flow = (x: number, y: number) => [
  { transform: 'none', opacity: 1, easing: 'ease-in' },
  ...[0.2, 0.4, 0.6, 0.8].flatMap(offset => [
    { transform: `translate(${x}%, ${y}%)`, opacity: 0, offset, easing: 'linear' },
    { transform: 'scaleY(0.1)', opacity: 0, offset, easing: 'linear' },
    { transform: 'none', opacity: 1, offset: offset + 0.08, easing: 'linear' },
  ]),
  { transform: 'none', opacity: 1 },
];
/** More water: the stream gets wider. `tilt` is its angle. */
const swell = (tilt: number, start: number) =>
  [1, 1, 1.22, 1.08, 1.18, 1.08, 1, 1].map((width, i) => ({
    transform: `rotate(${tilt}deg) scaleX(${width}) rotate(${-tilt}deg)`,
    offset: [0, start, start + 0.1, start + 0.2, start + 0.31, start + 0.41, start + 0.54, 1][i],
  }));

const FIRST_STREAM =
  '47.9 21.5, 47 22.8, 45.7 24.7, 44.4 27, 43.6 30.4, 43.1 36, 42.95 41, 42.95 45.7, 46.2 47.6, 46.95 47, 46.95 37, 47.3 31.5, 47.8 27.8, 48.35 25.4, 48.9 24.4, 49 23.2, 48.5 22';
const SECOND_STREAM =
  '48.3 47.6, 48.2 48.4, 50.1 51.2, 51.2 54, 52 59, 52.8 66, 53.1 72, 54.2 72.9, 56.1 71.4, 55.4 66, 54 59.5, 52.6 55, 51.5 51.5, 50 49';

const FOAM =
  '41.9 45, 43.1 45.1, 43.3 45.6, 43.8 45.1, 44.4 45.5, 44.6 46, 45 45.5, 45.3 45.9, 46 46.6, 46.5 46.3, 47.1 46.1, 47.4 46.7, 47.95 47.1, 47.8 47.6, 47.1 47.7, 46.6 48.7, 46 49, 45 48.7, 43.6 47.9, 42.3 47';
const bubble = [
  { transform: 'none' },
  { transform: 'none', offset: 0.15 },
  { transform: 'scale(1.25, 1.6) rotate(4deg)', offset: 0.22 },
  { transform: 'scale(1.1, 0.9) rotate(-2deg)', offset: 0.28 },
  { transform: 'scale(1.22, 1.5) rotate(-4deg)', offset: 0.35 },
  { transform: 'scale(1.1, 0.9) rotate(2deg)', offset: 0.41 },
  { transform: 'scale(1.2, 1.4) rotate(3deg)', offset: 0.48 },
  { transform: 'scale(1.05)', offset: 0.56 },
  { transform: 'none', offset: 0.64 },
  { transform: 'none' },
];

/** Drops are cut from the first stream. They jump out of the water, up to `top`, then fall at `end`. */
const DROP = '45.3 37.8, 45.8 39.2, 45.95 40, 45.7 40.7, 45.3 41, 44.9 40.7, 44.65 40, 44.8 39.2';
const jump = (start: [number, number], top: [number, number], end: [number, number]) => {
  const to = ([x, y]: [number, number]) => `translate(${x - 45.3}%, ${y - 39.5}%)`;
  return [
    { transform: `${to(start)} scale(0.3)`, opacity: 0, easing: 'ease-out' },
    { opacity: 1, offset: 0.12 },
    { transform: `${to(top)} scale(1.25)`, offset: 0.48, easing: 'ease-in' },
    { transform: `${to(end)} scale(1.25)`, opacity: 1, offset: 0.9 },
    { transform: `${to(end)} scale(2.2, 0.4)`, opacity: 0 },
  ];
};
const drops = [
  { delay: 0.19, keyframes: jump([43.5, 45], [41.5, 37], [40, 46.5]) },
  { delay: 0.22, keyframes: jump([46.5, 46], [48.8, 38.5], [50, 47]) },
  // Right on the nose!
  { delay: 0.27, keyframes: jump([42.5, 45], [36.5, 25], [30.4, 32]) },
  { delay: 0.33, keyframes: jump([46, 46], [49.6, 40], [51, 48.5]) },
  { delay: 0.37, keyframes: jump([43, 45], [40.8, 38.5], [39.6, 46]) },
  { delay: 0.43, keyframes: jump([54, 71], [51.2, 64], [50, 72]) },
  { delay: 0.49, keyframes: jump([55, 71], [57.4, 65], [58.6, 72]) },
];

const HEAD_WITH_BOWL =
  '28 19.4, 24.9 25.1, 24.8 33.6, 25.8 33.6, 27.3 37.4, 28.9 39.1, 30.4 37.8, 31 35.7, 31.5 34.5, 33.9 35.4, 35.5 35.7, 36.5 35.3, 34.7 27.2, 30.7 20';
const EYES_WITH_BOWL = [
  { joint: '28.1 29', closed: 'scale(1.9, 0.3)', outline: '27.4 28, 28.8 28, 28.8 30, 27.4 30' },
  { joint: '31 29', closed: 'scaleY(0.3)', outline: '30.25 28.2, 31.5 28.2, 31.5 29.8, 30.25 29.8' },
];
const getSplashed = [
  { transform: 'none' },
  { transform: 'none', offset: 0.14 },
  { transform: 'rotate(6deg)', offset: 0.24 },
  { transform: 'rotate(4deg)', offset: 0.38 },
  { transform: 'rotate(-9deg)', offset: 0.45 },
  { transform: 'rotate(5deg)', offset: 0.53 },
  { transform: 'rotate(-3deg)', offset: 0.61 },
  { transform: 'rotate(1deg)', offset: 0.7 },
  { transform: 'none', offset: 0.78 },
  { transform: 'none' },
];
const squint = (closed: string) => [
  { transform: 'none' },
  { transform: 'none', offset: 0.38 },
  { transform: closed, offset: 0.41 },
  { transform: closed, offset: 0.53 },
  { transform: 'none', offset: 0.56 },
  { transform: 'none', offset: 0.62 },
  { transform: closed, offset: 0.645 },
  { transform: 'none', offset: 0.67 },
  { transform: 'none' },
];

const HEAD_WITH_VASE =
  '73.9 54.7, 67.3 56.8, 65.3 62.9, 65.9 69.8, 67 69.9, 67.4 71.5, 67.8 73.1, 68.4 75, 70.4 76.8, 72.4 76, 75.2 72, 76.1 72.5, 80.6 68.5, 80 62, 78.5 57';
const EYES_WITH_VASE = [
  {
    joint: '68.2 67.2',
    open: 'scale(1.15, 1.4)',
    closed: 'scale(1.25, 0.3)',
    outline: '67.75 66.4, 68.7 66.4, 68.6 68, 67.75 68',
  },
  {
    joint: '71.2 67.4',
    open: 'scale(1.12, 1.5)',
    closed: 'scaleY(0.2)',
    outline: '69.4 65.9, 73.2 65.9, 73.2 68.9, 69.4 68.9',
  },
];
const SMILE = '69 73.7, 70.9 73.7, 70.9 75.2, 69.6 75.2, 69.05 74.7';
const beDelighted = [
  { transform: 'none' },
  { transform: 'none', offset: 0.36 },
  { transform: 'rotate(6deg)', offset: 0.46 },
  { transform: 'rotate(4deg)', offset: 0.6 },
  { transform: 'rotate(-4deg)', offset: 0.7 },
  { transform: 'rotate(1.5deg)', offset: 0.79 },
  { transform: 'none', offset: 0.87 },
  { transform: 'none' },
];
const openEyes = (open: string, closed: string) => [
  { transform: 'none' },
  { transform: 'none', offset: 0.38 },
  { transform: open, offset: 0.46 },
  { transform: open, offset: 0.6 },
  { transform: closed, offset: 0.64 },
  { transform: 'none', offset: 0.68 },
  { transform: 'none', offset: 0.74 },
  { transform: closed, offset: 0.77 },
  { transform: 'none', offset: 0.8 },
  { transform: 'none' },
];
const smile = [
  { transform: 'none' },
  { transform: 'none', offset: 0.44 },
  { transform: 'scale(1.5, 1.6)', offset: 0.54 },
  { transform: 'scale(1.5, 1.6)', offset: 0.84 },
  { transform: 'none', offset: 0.94 },
  { transform: 'none' },
];

/** Water goes from the jug to the bowl, then to the vase, and makes everyone move on its way */
export const WaterCascade = ({ className }: { className?: string }) => (
  <AnimatedIllustration
    src="/static/images/become-a-sponsor/folk-illustration-lg.png"
    width={558}
    height={414}
    alt="Folks Illustration"
    className={className}
    priority
  >
    <Cutout without={[POURER, HEAD_WITH_BOWL, HEAD_WITH_VASE]} />
    <Move joint="47.6 23" keyframes={tipJug} timing={timing}>
      <Cutout outline={POURER} without={[POURER_HAND]} />
      <Move joint="58.7 37.6" keyframes={dangle} timing={timing}>
        <Cutout outline={POURER_HAND} />
      </Move>
    </Move>
    <Move joint="45.2 34" keyframes={swell(0, 0.08)} timing={timing}>
      <Cutout outline={FIRST_STREAM} />
      <Cutout outline={FIRST_STREAM} src={CLEAN_WATER} />
      <Move joint="47.5 22.7" keyframes={flow(-1, 6)} timing={{ delay: 300, duration: 2500 }}>
        <Cutout
          outline="49 21.5, 49 25, 46.7 33.5, 45.7 33.5, 45.7 27, 44.8 28.6, 43.8 28.6, 45.5 24"
          src={REFLECTIONS}
        />
      </Move>
      <Move joint="44.5 28.7" keyframes={flow(-0.2, 8)} timing={{ delay: 420, duration: 2500 }}>
        <Cutout outline="45.6 28.4, 43.5 28.6, 43.5 37, 45.6 37" src={REFLECTIONS} />
      </Move>
      <Move joint="44.8 40" keyframes={flow(0, 4)} timing={{ delay: 540, duration: 2500 }}>
        <Cutout outline="43 39.5, 46.7 39.5, 46.7 45.5, 43 45.5" src={REFLECTIONS} />
      </Move>
    </Move>
    <Move joint="53.2 61" keyframes={swell(-13, 0.26)} timing={timing}>
      <Cutout outline={SECOND_STREAM} />
      <Cutout outline={SECOND_STREAM} src={CLEAN_WATER} />
      <Move joint="53 60.6" keyframes={flow(0.8, 7)} timing={{ delay: 1000, duration: 2300 }}>
        <Cutout outline="52 59.5, 54.5 59.5, 55 65, 52.6 65" src={REFLECTIONS} />
      </Move>
      <Move joint="53.8 69" keyframes={flow(0.1, 1)} timing={{ delay: 1120, duration: 2300 }}>
        <Cutout outline="53 67.5, 55.4 67.5, 55.6 72.5, 53.4 72.5" src={REFLECTIONS} />
      </Move>
    </Move>
    <Move joint="45 48" keyframes={bubble} timing={timing}>
      <Cutout outline={FOAM} />
    </Move>
    <Move joint="28.8 36.6" keyframes={getSplashed} timing={timing}>
      <Cutout outline={HEAD_WITH_BOWL} without={EYES_WITH_BOWL.map(eye => eye.outline)} />
      {EYES_WITH_BOWL.map(({ joint, closed, outline }) => (
        <Move key={joint} joint={joint} keyframes={squint(closed)} timing={timing}>
          <Cutout outline={outline} />
        </Move>
      ))}
    </Move>
    <Move joint="71 75" keyframes={beDelighted} timing={timing}>
      <Cutout outline={HEAD_WITH_VASE} without={[...EYES_WITH_VASE.map(eye => eye.outline), SMILE]} />
      {EYES_WITH_VASE.map(({ joint, open, closed, outline }) => (
        <Move key={joint} joint={joint} keyframes={openEyes(open, closed)} timing={timing}>
          <Cutout outline={outline} />
        </Move>
      ))}
      <Move joint="70 74.6" keyframes={smile} timing={timing}>
        <Cutout outline={SMILE} />
      </Move>
    </Move>
    {drops.map(({ delay, keyframes }) => (
      <Move
        key={delay}
        isProp
        joint="45.3 39.5"
        keyframes={keyframes}
        timing={{ delay: DURATION * delay, duration: DURATION * 0.14 }}
      >
        <Cutout outline={DROP} />
      </Move>
    ))}
  </AnimatedIllustration>
);
