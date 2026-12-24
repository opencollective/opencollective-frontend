import React from 'react';

import { AnimatedIllustration, Cutout, Move } from './AnimatedIllustration';

type Limb = { joint: string; outline: string; keyframes: Keyframe[] };

/** They are all made in the same way: a brush stroke, some legs, and a wing drawn on top of the paint */
const LittleBird = ({
  src,
  width,
  height,
  joint,
  keyframes,
  timing,
  wing,
  legs = [],
}: {
  /** There is another picture next to it, ending with `-behind`, that shows the paint under the wing */
  src: string;
  width: number;
  height: number;
  joint: string;
  keyframes: Keyframe[];
  timing: KeyframeAnimationOptions;
  wing: Limb;
  legs?: Limb[];
}) => (
  <AnimatedIllustration src={src} width={width} height={height} alt="Bird illustration">
    <Move joint={joint} keyframes={keyframes} timing={timing}>
      <Cutout without={[wing, ...legs].map(({ outline }) => outline)} />
      <Cutout outline={wing.outline} src={src.replace('.png', '-behind.webp')} />
      {[...legs, wing].map(limb => (
        <Move key={limb.joint} joint={limb.joint} keyframes={limb.keyframes} timing={timing}>
          <Cutout outline={limb.outline} />
        </Move>
      ))}
    </Move>
  </AnimatedIllustration>
);

/** Beats of the wing between `start` and `end`. `hinge` is the angle of the line along which it's attached. */
const flap = (hinge: number, beats: number, start: number, end: number) => {
  const pose = (spread: number, offset: number) => ({
    transform: `rotate(${hinge}deg) scaleY(${spread}) rotate(${-hinge}deg)`,
    offset,
  });
  const beat = (end - start) / beats;
  return [
    pose(1, 0),
    pose(1, start),
    ...Array.from({ length: beats }).flatMap((_, i) => [
      pose(-0.8, start + beat * (i + 0.5)),
      pose(1, start + beat * (i + 1)),
    ]),
    pose(1, 1),
  ];
};
/** A list of [offset, angle] */
const swing = (...angles: [number, number][]) => [
  { transform: 'none' },
  ...angles.map(([offset, angle]) => ({ transform: `rotate(${angle}deg)`, offset })),
  { transform: 'none' },
];

/** Tries to reach the screenshot */
export const TakingOffBird = () => (
  <LittleBird
    src="/static/images/become-a-host/keepTrackBird.png"
    width={147}
    height={120}
    joint="50 50"
    timing={{ duration: 2400 }}
    keyframes={[
      { transform: 'none' },
      { transform: 'translate(-3%, 4%) scale(0.95)', offset: 0.13 },
      { transform: 'translate(9%, -13%) rotate(-5deg)', offset: 0.34 },
      { transform: 'translate(6%, -7%) rotate(1deg)', offset: 0.48 },
      { transform: 'translate(10%, -14%) rotate(-5deg)', offset: 0.62 },
      { transform: 'translate(-1.5%, 2%) rotate(3deg)', offset: 0.87 },
      { transform: 'none' },
    ]}
    wing={{
      joint: '62 45.2',
      keyframes: flap(-29, 5, 0.12, 0.84),
      outline:
        '67.8 40.6, 65.7 42.5, 64.4 48.5, 62.1 53.9, 59.6 57.1, 57.2 59, 56.2 57.2, 58 49.7, 57 48.4, 56 48.5, 55.1 49.6, 53.3 55.3, 53 58.5, 53.3 60.4, 54.8 63, 57.4 62.4, 60.8 59.5, 65.8 52.8, 68.1 47.6, 68.9 42.3',
    }}
    legs={[
      {
        joint: '26.5 69.8',
        keyframes: swing([0.13, 14], [0.34, -16], [0.48, 8], [0.62, -14], [0.84, 16], [0.94, -5]),
        outline:
          '27.3 68.2, 25.8 68.1, 14.1 78.2, 8.9 80.9, 1.3 84.1, 0.2 86.8, 1.3 88, 3.3 86.8, 4.4 89, 6.8 91.3, 5.5 94.6, 7.5 96.2, 11 88.5, 12.9 84.2, 16 80.9, 26.9 71.8, 28.3 69.8',
      },
      {
        joint: '34 72.4',
        keyframes: swing([0.16, 14], [0.38, -14], [0.52, 9], [0.66, -12], [0.88, 14], [0.96, -4]),
        outline:
          '34.2 71.1, 31.4 73.2, 20.8 84.8, 14.6 86.6, 12.4 88.2, 12.3 89.2, 14.8 91.6, 13.2 93.5, 14.5 95.6, 16.7 93.9, 17.6 95.1, 16.8 97.9, 17.6 99.9, 19 99.9, 21.3 92.7, 23 89.3, 23.5 86.6, 35.1 73.5',
      },
    ]}
  />
);

/**
 * Pecks twice, then ruffles its feathers. It only moves away from the title and back,
 * because on some screens it already touches the last letter at rest.
 */
export const PeckingBird = () => (
  <LittleBird
    src="/static/images/become-a-host/easyExpenseBird.png"
    width={126}
    height={78}
    joint="66 66"
    timing={{ duration: 2200 }}
    keyframes={[
      { transform: 'none' },
      { transform: 'translate(3%, 1%) rotate(14deg)', offset: 0.14, easing: 'ease-in' },
      { transform: 'none', offset: 0.21 },
      { transform: 'translate(3%, 1%) rotate(12deg)', offset: 0.34, easing: 'ease-in' },
      { transform: 'none', offset: 0.41 },
      { transform: 'none', offset: 0.5 },
      { transform: 'rotate(7deg)', offset: 0.58 },
      { transform: 'none', offset: 0.65 },
      { transform: 'rotate(6deg)', offset: 0.72 },
      { transform: 'none', offset: 0.79 },
      { transform: 'rotate(3deg)', offset: 0.86 },
      { transform: 'none', offset: 0.94 },
      { transform: 'none' },
    ]}
    wing={{
      joint: '48 51',
      keyframes: flap(5, 3, 0.5, 0.86),
      outline:
        '40.5 48.5, 39.2 50.6, 39.4 54.6, 40.1 55.9, 40.8 62.4, 42.9 69.2, 44.7 72.3, 47.5 74.6, 50.7 74.6, 53.5 70.5, 54.9 66.6, 56.3 59.6, 56.6 52.7, 55.2 50.4, 53.6 52.2, 51.2 67.1, 50.1 69, 47 69, 45.3 66.4, 42.3 53.8, 42.2 50.4',
    }}
    legs={[
      {
        joint: '63.8 69',
        keyframes: swing(
          [0.14, -14],
          [0.22, 3],
          [0.34, -12],
          [0.42, 3],
          [0.5, 0],
          [0.59, -8],
          [0.66, 0],
          [0.73, -6],
          [0.8, 0],
          [0.87, -3],
          [0.95, 0],
        ),
        outline:
          '62.5 69, 62.3 70.2, 73.6 86.9, 74.3 95.6, 75.8 99.9, 77.4 99.9, 78.4 98.2, 80 99.2, 83.7 93.4, 83.7 91.9, 81.8 89, 76.7 84.4, 65.8 68.7, 63.8 66.9',
      },
      {
        joint: '70.3 61.5',
        keyframes: swing(
          [0.14, -14],
          [0.24, 4],
          [0.34, -12],
          [0.44, 4],
          [0.52, 0],
          [0.6, -8],
          [0.67, 0],
          [0.74, -6],
          [0.81, 0],
          [0.88, -3],
          [0.96, 0],
        ),
        outline:
          '70.1 59.7, 69.1 62.8, 81.3 79.1, 84.7 95.9, 86.6 99, 88.5 96.2, 88.5 94.5, 93.1 86.9, 93 85.5, 89.7 81.3, 83.1 75.6, 76 65.6',
      },
    ]}
  />
);

/** Swims in the air */
export const SwimmingBird = () => (
  <LittleBird
    src="/static/images/become-a-host/combineFundingBird.png"
    width={156}
    height={78}
    joint="50 45"
    timing={{ duration: 2600 }}
    keyframes={[
      { transform: 'none' },
      { transform: 'translateX(-3%) rotate(3deg)', offset: 0.12 },
      { transform: 'translate(7%, -9%) rotate(-5deg)', offset: 0.3 },
      { transform: 'translate(3%, -3%) rotate(3deg)', offset: 0.46 },
      { transform: 'translate(9%, -11%) rotate(-5deg)', offset: 0.64 },
      { transform: 'translate(-1%, 1%) rotate(2deg)', offset: 0.9 },
      { transform: 'none' },
    ]}
    wing={{
      joint: '56 42',
      keyframes: swing([0.12, 26], [0.3, -14], [0.46, 26], [0.64, -14], [0.84, 6]),
      outline:
        '58.5 40.3, 56.5 36.5, 54.4 35.3, 51.4 35.3, 47.2 37.4, 42.7 43.3, 35.3 55.5, 29.8 60.3, 27.9 63.9, 27.4 67.6, 29.7 72.5, 35.5 75.6, 38.7 75.8, 43.2 74.4, 48.7 71.3, 53.9 65, 57.3 58.3, 59 50.7, 59.2 46.1',
    }}
    legs={[
      {
        joint: '20.8 55',
        keyframes: swing([0.1, 16], [0.24, -16], [0.38, 16], [0.52, -16], [0.66, 14], [0.8, -8]),
        outline:
          '21.6 54.8, 20.1 52.5, 16.7 54.2, 7.4 61.8, 0 62.1, 0 68.1, 0.6 69.4, 0 70.8, 0.4 78.4, 2.1 80.6, 9 67.1, 20.4 58',
      },
      {
        joint: '24.5 65.8',
        keyframes: swing([0.1, -14], [0.24, 14], [0.38, -14], [0.52, 14], [0.66, -14], [0.8, 8]),
        outline:
          '25.6 66.2, 23.7 63.3, 11.4 76.5, 3.7 81.5, 2.5 84.8, 4.2 88.2, 3.2 91, 4.8 94.8, 3.9 97.3, 4 98.9, 4.4 99.9, 7 99.9, 7.6 97.2, 15.1 78.7, 24.6 69.2',
      },
    ]}
  />
);

/** Looks up at the report, thinks about it, and nods */
export const NoddingBird = () => (
  <LittleBird
    src="/static/images/become-a-host/indepthReportBird1.png"
    width={136}
    height={55}
    joint="78 88"
    timing={{ duration: 2600 }}
    keyframes={[
      { transform: 'none' },
      { transform: 'rotate(-2deg)', offset: 0.08 },
      { transform: 'rotate(12deg)', offset: 0.24 },
      { transform: 'rotate(10deg)', offset: 0.36 },
      { transform: 'rotate(12deg)', offset: 0.48 },
      { transform: 'rotate(-3deg)', offset: 0.58 },
      { transform: 'rotate(7deg)', offset: 0.68 },
      { transform: 'rotate(-3deg)', offset: 0.78 },
      { transform: 'rotate(4deg)', offset: 0.88 },
      { transform: 'none' },
    ]}
    wing={{
      joint: '64 60',
      keyframes: flap(-2, 2, 0.56, 0.84),
      outline:
        '76 61.7, 74.8 58.4, 73.8 58.6, 72.5 61.7, 71 74, 68.7 79.3, 66.5 78.5, 61.9 73.6, 54.8 60, 53.6 59.8, 52.5 63.5, 58.1 75.6, 63.6 85, 66.8 88.3, 69.2 88.9, 70.6 88.1, 72.6 83.4, 74.4 75',
    }}
  />
);

/** Listens to the previous one, then hops with enthusiasm */
export const HoppingBird = () => (
  <LittleBird
    src="/static/images/become-a-host/indepthReportBird2.png"
    width={138}
    height={68}
    joint="50 96"
    timing={{ duration: 3200 }}
    keyframes={[
      { transform: 'none' },
      { transform: 'rotate(-7deg)', offset: 0.1 },
      { transform: 'rotate(-5deg)', offset: 0.2 },
      { transform: 'rotate(-7deg)', offset: 0.3 },
      { transform: 'scale(1.05, 0.86)', offset: 0.42 },
      { transform: 'translateY(-24%) rotate(-5deg) scale(0.97, 1.05)', offset: 0.52 },
      { transform: 'scale(1.06, 0.86)', offset: 0.62 },
      { transform: 'translateY(-24%) rotate(4deg) scale(0.97, 1.05)', offset: 0.72 },
      { transform: 'scale(1.05, 0.9)', offset: 0.82 },
      { transform: 'scale(0.99, 1.03)', offset: 0.91 },
      { transform: 'none' },
    ]}
    wing={{
      joint: '42 56.5',
      keyframes: flap(2, 4, 0.42, 0.82),
      outline:
        '32.2 81.9, 34 85.1, 34.8 85.3, 38.8 81.2, 44.7 72.3, 49.8 61.4, 50.6 57.9, 49 55.9, 43.3 68.3, 37.3 77.2, 35.9 78, 34.9 76, 35.9 57.9, 34.7 55.1, 33.9 55.1, 32.2 60.1, 31.4 66.5, 31.4 78',
    }}
  />
);
