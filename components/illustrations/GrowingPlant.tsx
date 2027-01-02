import React from 'react';

import { AnimatedIllustration, Cutout, Move } from './AnimatedIllustration';

const DURATION = 4800;
const timing = { duration: DURATION };

/** What the pieces hide: the finger under the feet of the bird, and paper where the sleeve is transparent */
const BEHIND = '/static/images/home/nurturing-illustration-behind.webp';
const SLEEVE = '26 40, 47 40, 47 63, 26 63';
const FINGER = '79 18.3, 79 20.5, 78.6 21, 75 23.1, 73.6 23.8, 72.4 23.8, 72.4 21.2';

const JUG =
  '45.75 46.3, 46.4 46.4, 48 47, 49 47.5, 50 48.2, 51 49.15, 52 50.3, 53.2 51.1, 54 52.1, 56.2 56.6, 53.5 56.6, 52.2 58.5, 51.8 66.5, 50 70.3, 45.5 75.1, 40 77.6, 36.5 76.3, 33.5 73, 31.8 67, 32 63, 33.3 59.8, 34 58.9, 35 57.7, 36 56.8, 42 53.3, 43 52.8, 44 51.8, 45 50.4, 45.6 49, 45.8 47.5';
/** The back of the hand is also the edge of the sleeve behind it, so it's kept in the background */
const JUG_HOLE =
  '46 46.7, 46.4 46.75, 48 47.4, 49 47.85, 50 48.6, 51 49.5, 52 50.7, 53 50.4, 54 51.5, 56.2 56.6, 53.5 56.6, 52.2 58.5, 51.8 66.5, 50 70.3, 45.5 75.1, 40 77.6, 36.5 76.3, 33.5 73, 31.8 67, 32 63, 32.6 60.9, 34 59.3, 35 57.95, 36 56.95, 42 53.4, 43 52.95, 44 51.9, 45 50.65, 45.7 49.1, 45.95 47.5';

const EYE = '36.2 19.4, 36.1 21.5, 36.4 22.8, 36.5 23.6, 37.6 25.4, 40 25.6, 42.2 24.4, 42.3 22, 41.5 18, 38.3 17.6';
const PUPIL =
  '39.1 20.3, 39.9 20.25, 40.35 20.75, 40.65 21.6, 40.65 22.8, 40.3 23.7, 39.8 24.15, 39.1 24.1, 38.6 23.3, 38.6 22.2';

const SMALL_LEAF =
  '64.2 55.6, 62.7 54.4, 54.6 57.7, 52.9 60.6, 53.2 62.9, 55.9 63.9, 56.4 65.2, 59.4 64.7, 60.4 61.1, 61.3 60.5, 62 59.8, 64.2 58';
const MIDDLE_LEAF =
  '93.5 47, 91.5 46.2, 89.5 48.6, 87 49.9, 83 50.2, 77.4 48.9, 71.1 51.7, 67.4 56.2, 67.6 62.3, 68.5 62.9, 69.2 63.7, 69.8 64.4, 70.5 64.9, 72.2 65, 73.2 65.3, 75 66.4, 77.8 68.5, 80.3 68.7, 87 63.6, 90.6 59, 93 53';
const TOP_LEAF =
  '100 21.2, 91.8 21.2, 84.3 27.1, 78 33.2, 77.7 38.5, 77.7 42, 78.2 43.8, 78.5 45, 78.6 47.7, 83 48.9, 86.5 49.2, 88.8 48.3, 95.5 44.5, 100 36';

const HAND_AND_BIRD =
  '64 26.6, 65.2 27.6, 66.1 29, 66.2 32.4, 69.2 31.5, 71 33.6, 75 32.2, 77 29, 77 24.5, 81 22, 82.8 19, 81.5 17.2, 78.6 17, 81 13.6, 84.6 12, 85 9.5, 82.6 7, 85.7 2, 85.7 0, 76.8 0, 73.5 4.4, 71.1 12, 66.9 15.5, 67.3 18.5, 71 20, 73.4 19, 73.4 20.4, 66.2 24.9';
const HAND =
  '64 26.6, 65.2 27.6, 66.1 29, 66.2 32.4, 69.2 31.5, 71 33.6, 75 32.2, 77 29, 77 24.5, 81 22, 82.8 19, 81.5 17.2, 79 18.3, 79 20.5, 78.6 21, 75 23.1, 73.6 23.8, 72.4 23.8, 72.4 21.2, 66.2 24.9';
const BIRD =
  '85.7 0, 76.8 0, 73.5 4.4, 71.1 12, 66.9 15.5, 67.3 18.5, 71 20, 73.7 18.6, 73.7 21.2, 72.9 23.5, 73.35 23.5, 73.9 22.2, 74.3 23, 74.7 23.2, 74.95 22.7, 74.65 21.9, 75.6 22.3, 75.95 21.9, 74.6 21, 74.35 20.6, 74.5 18.4, 75.9 17.7, 76.3 20, 76.15 20.9, 76.4 21.8, 76.8 21.6, 76.8 20.6, 77.4 21.4, 77.85 21, 77.3 20.3, 78.1 20.7, 78.45 20.2, 77.4 19.4, 76.8 19.2, 76.6 17.6, 78.6 16, 80 13.1, 80.3 12.2, 81 11, 81.5 10, 81.9 8.7, 82.4 6.6, 82.8 6.2, 85.7 2';
const BIRD_WING =
  '79.7 13, 80 12, 80.7 10.9, 81.2 9.9, 81.6 8.6, 82 8.2, 84.5 9.2, 84.9 10, 84.4 11.3, 82.5 12.9, 80.5 13.4';

/** Cut out of the blue of the bird */
const DROP =
  '77.5 6.9, 78.5 9.9, 78.6 10.5, 78.5 11.2, 78.2 11.7, 77.7 12, 77.3 12, 76.8 11.7, 76.5 11.2, 76.4 10.5, 76.5 9.9';
const DROP_TIMES = [0.19, 0.255, 0.32, 0.385];

const pour = [
  { transform: 'none' },
  { transform: 'none', offset: 0.06 },
  { transform: 'rotate(-2.5deg)', offset: 0.1 },
  { transform: 'rotate(17deg)', offset: 0.2 },
  { transform: 'rotate(14deg)', offset: 0.28 },
  { transform: 'rotate(17deg)', offset: 0.36 },
  { transform: 'rotate(15deg)', offset: 0.43 },
  { transform: 'rotate(-1.5deg)', offset: 0.55 },
  { transform: 'none', offset: 0.61 },
  { transform: 'none' },
];
const fall = [
  { transform: 'translate(-24.4%, 52%) scale(0.2)', opacity: 0 },
  { transform: 'translate(-24.4%, 52%)', opacity: 1, offset: 0.3, easing: 'ease-in' },
  { transform: 'translate(-24.4%, 64%)', opacity: 1, offset: 0.9 },
  { transform: 'translate(-24.4%, 67%) scale(1.6, 0.2)', opacity: 0 },
];

/** Nods under each drop, then stands up */
const nod = [
  { transform: 'none' },
  { transform: 'rotate(-6deg)', offset: 0.08 },
  ...DROP_TIMES.flatMap(time => [
    { transform: 'rotate(-5deg)', offset: time + 0.03 },
    { transform: 'rotate(-13deg)', offset: time + 0.055 },
  ]),
  { transform: 'rotate(13deg) scale(1.1)', offset: 0.53 },
  { transform: 'rotate(-4deg)', offset: 0.62 },
  { transform: 'rotate(2deg)', offset: 0.7 },
  { transform: 'none', offset: 0.77 },
  { transform: 'none' },
];
/** Sags, thirsty, then stands up with pride */
const grow = (sag: number, pride: number, start: number) => [
  { transform: 'none' },
  { transform: `rotate(${sag * 0.7}deg)`, offset: 0.08 },
  { transform: `rotate(${sag}deg) scale(0.98)`, offset: start },
  { transform: `rotate(${-pride}deg) scale(1.05)`, offset: start + 0.12 },
  { transform: `rotate(${pride * 0.2}deg)`, offset: start + 0.23 },
  { transform: `rotate(${-pride * 0.3}deg) scale(1.01)`, offset: start + 0.33 },
  { transform: 'none', offset: start + 0.42 },
  { transform: 'none' },
];

/** At the plant, then at the bird */
const look = [
  { transform: 'none' },
  { transform: 'none', offset: 0.03 },
  { transform: 'translate(0.8%, 0.5%)', offset: 0.07 },
  { transform: 'translate(0.8%, 0.5%)', offset: 0.55 },
  { transform: 'translate(0.9%, -0.3%)', offset: 0.57 },
  { transform: 'translate(0.9%, -0.3%)', offset: 0.9 },
  { transform: 'none', offset: 0.92 },
  { transform: 'none' },
];
const blink = [
  { transform: 'none' },
  ...[0.56, 0.91].flatMap(time => [
    { transform: 'none', offset: time - 0.02 },
    { transform: 'scaleY(0.1)', offset: time },
    { transform: 'none', offset: time + 0.02 },
  ]),
  { transform: 'none' },
];

const hop = [
  { transform: 'none' },
  { transform: 'none', offset: 0.55 },
  { transform: 'scale(1.04, 0.92)', offset: 0.58, easing: 'ease-out' },
  { transform: 'translate(0, -3%) rotate(-4deg)', offset: 0.62, easing: 'ease-in' },
  { transform: 'scale(1.04, 0.92)', offset: 0.67, easing: 'ease-out' },
  { transform: 'translate(0.5%, -4.5%) rotate(5deg)', offset: 0.72, easing: 'ease-in' },
  { transform: 'scale(1.03, 0.94)', offset: 0.775 },
  { transform: 'none', offset: 0.82 },
  { transform: 'none' },
];
const flap = [
  { transform: 'none' },
  { transform: 'none', offset: 0.57 },
  ...[0.6, 0.66, 0.715, 0.77].flatMap(time => [
    { transform: 'rotate(-38deg)', offset: time },
    { transform: 'rotate(8deg)', offset: time + 0.03 },
  ]),
  { transform: 'none', offset: 0.83 },
  { transform: 'none' },
];
/** Under the weight of the bird */
const bend = [
  { transform: 'none' },
  { transform: 'none', offset: 0.55 },
  { transform: 'rotate(1.5deg)', offset: 0.58 },
  { transform: 'rotate(-1deg)', offset: 0.62 },
  { transform: 'rotate(1.8deg)', offset: 0.675 },
  { transform: 'rotate(-1deg)', offset: 0.72 },
  { transform: 'rotate(2deg)', offset: 0.78 },
  { transform: 'rotate(-0.7deg)', offset: 0.83 },
  { transform: 'none', offset: 0.88 },
  { transform: 'none' },
];

export const GrowingPlant = (
  props: Pick<React.ComponentProps<typeof AnimatedIllustration>, 'alt' | 'className' | 'loading'>,
) => (
  <AnimatedIllustration {...props} src="/static/images/home/nurturing-illustration.png" width={1024} height={731}>
    {/* First, because it slides under the sleeve */}
    <Move joint="46 46.4" keyframes={pour} timing={timing}>
      <Cutout outline={JUG} />
    </Move>
    <Cutout src={BEHIND} outline={SLEEVE} />
    <Cutout without={[JUG_HOLE, EYE, HAND_AND_BIRD, SMALL_LEAF, MIDDLE_LEAF, TOP_LEAF]} />

    <Move joint="39.3 22.6" keyframes={blink} timing={timing}>
      <Cutout outline={EYE} without={[PUPIL]} />
      <Move keyframes={look} timing={timing}>
        <Cutout outline={PUPIL} />
      </Move>
    </Move>

    {DROP_TIMES.map(time => (
      <Move
        key={time}
        isProp
        joint="77.5 7"
        keyframes={fall}
        timing={{ duration: DURATION * 0.12, delay: DURATION * time }}
      >
        <Cutout outline={DROP} />
      </Move>
    ))}
    <Move joint="60.9 60.7" keyframes={nod} timing={timing}>
      <Cutout outline={SMALL_LEAF} />
    </Move>
    <Move joint="68.3 62.7" keyframes={grow(5, 3, 0.46)} timing={timing}>
      <Cutout outline={MIDDLE_LEAF} />
    </Move>
    <Move joint="78.5 45.7" keyframes={grow(7, 8, 0.44)} timing={timing}>
      <Cutout outline={TOP_LEAF} />
    </Move>

    <Move joint="65.3 29.4" keyframes={bend} timing={timing}>
      <Cutout outline={HAND} />
      <Cutout src={BEHIND} outline={FINGER} />
      <Move joint="75.5 21" keyframes={hop} timing={timing}>
        <Move joint="80.3 12.6" keyframes={flap} timing={timing}>
          <Cutout outline={BIRD_WING} />
        </Move>
        <Cutout outline={BIRD} />
      </Move>
    </Move>
  </AnimatedIllustration>
);
