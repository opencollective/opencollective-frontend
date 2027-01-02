import React from 'react';

import { AnimatedIllustration, Cutout, Move } from './AnimatedIllustration';

const DURATION = 4600;
const timing = { duration: DURATION };

const PLANT =
  '37.9 6.3, 30.6 9.1, 23.5 16.7, 18.9 9.8, 13 9.6, 9.2 18.8, 0 21.2, 3.6 30.5, 15 37.5, 19 48, 20.3 65.6, 23.6 65.6, 24.6 47.6, 31.5 42.3, 33.1 34.4, 30 31.2, 26.2 30.6, 29 25.7, 33.8 23.9, 42 13.4, 41.9 8.4';
const LEFT_LEAF = '9.2 18.8, 0 21.2, 3.6 30.5, 16 36.4, 17.8 36.2, 18.8 35, 18.9 33, 18 30.2, 16.2 28, 13.3 25';
const RIGHT_LEAF =
  '26.3 30.7, 24.2 32.5, 23.2 35.5, 21.9 38, 21.7 40.2, 21.2 42, 21.1 43.5, 21.3 45, 21.9 46.5, 22.2 47.2, 24 47.6, 31.5 42.3, 33.1 34.4, 30 31.2';

const PILE =
  '43 5.5, 57 7.5, 68 10, 80 19, 91 20, 92 24, 92 28, 97.5 29, 96 42, 84 53, 70 55, 69.5 64.5, 80 67.5, 88 66.5, 91 70, 84 77.8, 77 79, 73.8 78.2, 70.8 78.3, 70.6 79.4, 63 78.8, 62.8 77.5, 59.8 77, 57 77.3, 49 73.5, 44 68, 42 63, 37.5 54, 48 56, 58 57.9, 46 46, 46 41, 37 40, 32.8 31.3, 26.2 30.6, 29 25.7, 33.8 23.9, 40 27, 46 21, 47.5 16, 43 9.5';
const BLUE_BIRD =
  '37.5 54, 42 63, 44 68, 49 73.5, 57 77.2, 60 78, 70.3 79.3, 73.1 79, 84 77.8, 91 70, 88 66.5, 80 67.5, 70 65.5, 67.9 65, 66.5 64.1, 62.6 61.7, 61.2 60.9, 58 57.9, 48 56';
const YELLOW_BIRD =
  '91.8 28.1, 81.6 32.5, 75.6 37.4, 75 38.1, 73.5 39.3, 69.9 41.4, 68.2 42.2, 66 42.6, 48.8 42.8, 46 46, 60.9 59, 61.1 61.3, 62.5 62, 62.9 60.5, 66.5 62.5, 66.6 64.7, 67.9 65.3, 69.3 54.5, 84 53, 96 42, 97.5 29';
const PINK_BIRD =
  '43 5.5, 43 9.5, 47.5 15, 48.8 16.8, 49.3 18.2, 50.2 19.7, 51 21, 52 22.2, 53 23.2, 54 24.2, 55.2 25, 57.1 26.4, 65.7 30.1, 67.8 41.5, 68.2 42.5, 69.9 41.9, 70.3 40.8, 73.2 38.9, 73.5 39.6, 75.1 38.5, 75.4 36.9, 80.8 30.8, 92 24, 91 20, 80 19, 68 10, 57 7.5';
/** With the wing that holds it */
const CAN =
  '49 17, 46 21, 40 27, 33.8 23.9, 29 25.7, 26.2 30.6, 32.8 31.3, 37 39.1, 53.2 39.9, 57.5 37.1, 55.5 24.8, 54 23.8, 53 22.8, 52 21.7, 51 20.4, 50 18.9, 49.4 17.6';

/** Cut out of the blue bird */
const DROP = '55 65.5, 56.2 67.2, 56.2 67.8, 55.8 68.1, 55.3 68.3, 54.7 68.3, 54.2 68.1, 53.8 67.8, 53.8 67.2';

/** Each bird overcorrects the one below, a bit later */
const wobble = (angle: number, delay: number) => [
  { transform: 'none' },
  { transform: `rotate(${angle * 0.8}deg)`, offset: 0.1 + delay },
  { transform: `rotate(${-angle}deg)`, offset: 0.24 + delay },
  { transform: `rotate(${-angle * 0.75}deg)`, offset: 0.31 + delay },
  { transform: `rotate(${-angle}deg)`, offset: 0.38 + delay },
  { transform: `rotate(${-angle * 0.8}deg)`, offset: 0.44 + delay },
  { transform: `rotate(${angle * 0.7}deg)`, offset: 0.56 + delay },
  { transform: `rotate(${-angle * 0.35}deg)`, offset: 0.67 + delay },
  { transform: `rotate(${angle * 0.15}deg)`, offset: 0.77 + delay },
  { transform: 'none', offset: 0.86 + delay },
  { transform: 'none' },
];
const swing = [
  { transform: 'none' },
  { transform: 'rotate(-4deg)', offset: 0.19 },
  { transform: 'rotate(-17deg)', offset: 0.32 },
  { transform: 'rotate(-13deg)', offset: 0.39 },
  { transform: 'rotate(-17deg)', offset: 0.46 },
  { transform: 'rotate(-13deg)', offset: 0.52 },
  { transform: 'rotate(-6deg)', offset: 0.65 },
  { transform: 'rotate(3deg)', offset: 0.77 },
  { transform: 'rotate(-1.5deg)', offset: 0.87 },
  { transform: 'none', offset: 0.96 },
  { transform: 'none' },
];

const fall = (x: number) => [
  { transform: `translate(${x}%, -33%) scale(0.3)`, opacity: 0 },
  { transform: `translate(${x}%, -31%)`, opacity: 1, offset: 0.2, easing: 'ease-in' },
  { transform: `translate(${x - 2}%, -1%)`, opacity: 1, offset: 0.9 },
  { transform: `translate(${x - 2}%, 0) scale(1.6, 0.2)`, opacity: 0 },
];

/** Steps back when the pile gets too close, then stands up with pride */
const grow = [
  { transform: 'none' },
  { transform: 'none', offset: 0.18 },
  { transform: 'rotate(-2.7deg)', offset: 0.33 },
  { transform: 'rotate(-2.2deg)', offset: 0.46 },
  { transform: 'rotate(2.4deg) scale(1.03)', offset: 0.6 },
  { transform: 'rotate(-1.5deg) scale(1.02)', offset: 0.73 },
  { transform: 'rotate(0.7deg)', offset: 0.85 },
  { transform: 'none', offset: 0.95 },
  { transform: 'none' },
];
const flutter = (angle: number) => [
  { transform: 'none' },
  { transform: 'none', offset: 0.18 },
  { transform: `rotate(${angle}deg)`, offset: 0.36 },
  { transform: `rotate(${angle * 0.8}deg)`, offset: 0.48 },
  { transform: `rotate(${-angle}deg)`, offset: 0.63 },
  { transform: `rotate(${angle * 0.5}deg)`, offset: 0.76 },
  { transform: 'none', offset: 0.9 },
  { transform: 'none' },
];

export const BalancingBirds = ({ className }: { className?: string }) => (
  <AnimatedIllustration
    src="/static/images/fiscal-hosting/birds-nurturing.png"
    width={500}
    height={738}
    alt=""
    className={className}
  >
    <Cutout without={[PLANT, PILE]} />
    <Move joint="21.9 65.6" keyframes={grow} timing={timing}>
      <Move joint="17.1 36.1" keyframes={flutter(-6)} timing={timing}>
        <Cutout outline={LEFT_LEAF} />
      </Move>
      <Move joint="23.1 47.3" keyframes={flutter(7)} timing={timing}>
        <Cutout outline={RIGHT_LEAF} />
      </Move>
      <Cutout outline={PLANT} without={[LEFT_LEAF, RIGHT_LEAF]} />
    </Move>
    {[-22, -23, -21.5, -22.5, -21].map((x, i) => (
      <Move
        key={x}
        isProp
        joint="55 67.5"
        keyframes={fall(x)}
        timing={{ duration: DURATION * 0.11, delay: DURATION * (0.29 + i * 0.045) }}
      >
        <Cutout outline={DROP} />
      </Move>
    ))}
    <Move joint="66.5 78" keyframes={wobble(5, 0)} timing={timing}>
      <Cutout outline={BLUE_BIRD} />
      <Move joint="64.5 63.7" keyframes={wobble(-8, 0.035)} timing={timing}>
        <Cutout outline={YELLOW_BIRD} />
        <Move joint="71.8 40.7" keyframes={wobble(12, 0.07)} timing={timing}>
          <Move joint="49.8 17.8" keyframes={swing} timing={timing}>
            <Cutout outline={CAN} />
          </Move>
          <Cutout outline={PINK_BIRD} />
        </Move>
      </Move>
    </Move>
  </AnimatedIllustration>
);
