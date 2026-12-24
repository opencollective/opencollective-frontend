import React from 'react';

import { AnimatedIllustration, Cutout, Move } from './AnimatedIllustration';

const timing = { duration: 4700 };

/** What the pieces are hiding: the poster behind the stick, the legs of the pink bird... */
const BEHIND = '/static/images/birds-behind.webp';

/** The background is almost empty: only the legs of the teacher don't move */
const LESSON =
  '10.2 66.1, 20.2 57, 22.6 50, 29.6 39, 33.8 36.9, 49.2 34.3, 51.1 24.4, 52.9 21.7, 57.9 22.6, 59.8 24.6, 74.3 22.8, 79.6 18.5, 84.7 21.1, 84.9 45.3, 85 48, 83.3 51.2, 64.3 51.4, 58.6 53.6, 54.6 52.9, 47.3 53, 46.3 56, 44.8 59.5, 41 63.3, 37.1 65, 35.2 65.3, 30.4 68, 29.1 68.2, 26.2 70.1, 11.2 68.4';
const PUPILS =
  '50.5 70.9, 51.5 69.4, 55.2 69.3, 60.1 63.5, 64.5 62.3, 71.6 65.4, 78.1 64.1, 82.4 67.1, 85.8 72.9, 92 77.1, 92.2 78.6, 84.7 86.5, 75 86.5, 72 80, 66.7 90.2, 59.6 90.2, 57.3 84.3, 53.8 81.4, 57.6 78, 52.6 73.7';

const POSTER =
  '84.7 21.1, 79.6 18.5, 74.3 22.8, 59.8 24.6, 57.9 22.6, 52.9 21.7, 51.1 24.4, 53.4 31, 53.8 36.5, 55.2 39.3, 56.9 38.7, 56.9 40, 56.2 40.7, 55.4 41, 55.3 43.2, 53.3 50.4, 54.6 52.9, 58.6 53.6, 64.3 51.4, 83.3 51.2, 85 48, 84.9 45.3';
const TEACHER =
  '49.2 34.3, 33.8 36.9, 29.6 39, 22.6 50, 20.2 57, 10.2 66.1, 11.2 68.4, 26.2 70.1, 29.1 68.2, 30.4 68, 35.2 65.3, 37.1 65, 41 63.3, 44.8 59.5, 46.3 56, 47 53.5, 46.5 51.4, 46.7 46.7, 46.2 44.3, 46.3 41.6';
const WING =
  '53.7 40.9, 45.6 41.4, 45.2 41.5, 45.1 44, 45.5 44.9, 45.7 46.7, 45.6 52, 46.9 52.6, 55.5 43.4, 55.1 42, 54 41.9, 54.1 41.5';
const STICK = '61.6 34.4, 60.6 34.1, 55.9 39.6, 53.8 40.9, 54.1 41.9, 55.4 41.6, 57.1 40.1, 61 35.7';

/** Goes down the list, line by line, then insists on the last one */
const lean = [
  { transform: 'none' },
  { transform: 'rotate(-3deg)', offset: 0.06 },
  { transform: 'rotate(1deg)', offset: 0.11 },
  { transform: 'rotate(1deg)', offset: 0.22 },
  { transform: 'rotate(3deg)', offset: 0.28 },
  { transform: 'rotate(3deg)', offset: 0.37 },
  { transform: 'rotate(7deg)', offset: 0.43 },
  { transform: 'rotate(7deg)', offset: 0.68 },
  { transform: 'rotate(-2deg)', offset: 0.82 },
  { transform: 'none', offset: 0.93 },
  { transform: 'none' },
];
const point = [
  { transform: 'none' },
  { transform: 'rotate(-3deg)', offset: 0.06 },
  { transform: 'none', offset: 0.11 },
  { transform: 'none', offset: 0.22 },
  { transform: 'rotate(6deg)', offset: 0.28 },
  { transform: 'rotate(6deg)', offset: 0.37 },
  { transform: 'rotate(13deg)', offset: 0.43 },
  { transform: 'rotate(13deg)', offset: 0.68 },
  { transform: 'rotate(-2deg)', offset: 0.82 },
  { transform: 'none', offset: 0.93 },
  { transform: 'none' },
];
const tap = [
  { transform: 'none' },
  { transform: 'rotate(-16deg)', offset: 0.075, easing: 'ease-in' },
  { transform: 'rotate(5deg)', offset: 0.11 },
  { transform: 'none', offset: 0.15 },
  { transform: 'rotate(-14deg)', offset: 0.245, easing: 'ease-in' },
  { transform: 'rotate(5deg)', offset: 0.28 },
  { transform: 'none', offset: 0.32 },
  { transform: 'rotate(-14deg)', offset: 0.395, easing: 'ease-in' },
  { transform: 'rotate(5deg)', offset: 0.43 },
  { transform: 'none', offset: 0.47 },
  { transform: 'none', offset: 0.53 },
  { transform: 'rotate(-22deg)', offset: 0.565, easing: 'ease-in' },
  { transform: 'rotate(6deg)', offset: 0.585 },
  { transform: 'rotate(-22deg)', offset: 0.615, easing: 'ease-in' },
  { transform: 'rotate(6deg)', offset: 0.635 },
  { transform: 'none', offset: 0.68 },
  { transform: 'none' },
];
const wobble = [
  { transform: 'none' },
  { transform: 'none', offset: 0.11 },
  { transform: 'rotate(1.2deg)', offset: 0.13 },
  { transform: 'rotate(-0.7deg)', offset: 0.17 },
  { transform: 'none', offset: 0.21 },
  { transform: 'none', offset: 0.28 },
  { transform: 'rotate(1.2deg)', offset: 0.3 },
  { transform: 'rotate(-0.7deg)', offset: 0.34 },
  { transform: 'none', offset: 0.38 },
  { transform: 'none', offset: 0.43 },
  { transform: 'rotate(1.2deg)', offset: 0.45 },
  { transform: 'rotate(-0.7deg)', offset: 0.49 },
  { transform: 'none', offset: 0.53 },
  { transform: 'none', offset: 0.585 },
  { transform: 'rotate(2deg)', offset: 0.6 },
  { transform: 'none', offset: 0.635 },
  { transform: 'rotate(2.6deg)', offset: 0.65 },
  { transform: 'rotate(-1.6deg)', offset: 0.69 },
  { transform: 'rotate(0.8deg)', offset: 0.73 },
  { transform: 'none', offset: 0.78 },
  { transform: 'none' },
];

/** "Yes, yes", from `start` */
const nod = (angle: number, start: number) => [
  { transform: 'none' },
  { transform: 'none', offset: start },
  { transform: `rotate(${-angle * 0.4}deg)`, offset: start + 0.025 },
  { transform: `rotate(${angle}deg)`, offset: start + 0.06 },
  { transform: `rotate(${angle * 0.1}deg)`, offset: start + 0.09 },
  { transform: `rotate(${angle * 0.8}deg)`, offset: start + 0.12 },
  { transform: 'none', offset: start + 0.16 },
  { transform: 'none' },
];

/** Was dreaming, and is startled by the last taps */
const jumpLate = [
  { transform: 'none' },
  { transform: 'none', offset: 0.64, easing: 'ease-out' },
  { transform: 'translateY(-6%) scale(0.95, 1.08)', offset: 0.68, easing: 'ease-in' },
  { transform: 'none', offset: 0.72, easing: 'ease-out' },
  { transform: 'translateY(-1.2%)', offset: 0.74, easing: 'ease-in' },
  { transform: 'none', offset: 0.76 },
  { transform: 'none' },
];
const jumpTogether = [
  { transform: 'none' },
  { transform: 'none', offset: 0.78 },
  { transform: 'scale(1.03, 0.9)', offset: 0.81, easing: 'ease-out' },
  { transform: 'translateY(-5%) scale(0.98, 1.04)', offset: 0.86, easing: 'ease-in' },
  { transform: 'scale(1.03, 0.92)', offset: 0.91 },
  { transform: 'none', offset: 0.95 },
  { transform: 'none' },
];

export const TeachingBird = ({ className }: { className?: string }) => (
  <AnimatedIllustration
    src="/static/images/birds.png"
    width={1035}
    height={1035}
    alt="Organizations illustration"
    loading="eager"
    className={className}
  >
    <Cutout without={[LESSON, PUPILS]} />
    <Move joint="68.5 24" keyframes={wobble} timing={timing}>
      <Cutout outline={POSTER} />
      <Cutout src={BEHIND} outline="56 32, 63 32, 63 41, 56 41" />
    </Move>
    <Move joint="29.6 68" keyframes={lean} timing={timing}>
      <Move joint="45.6 42" keyframes={point} timing={timing}>
        <Move joint="54.3 41.9" keyframes={tap} timing={timing}>
          <Cutout outline={STICK} />
        </Move>
        <Cutout outline={WING} />
      </Move>
      <Cutout outline={TEACHER} />
    </Move>

    <Move joint="70 88" keyframes={jumpTogether} timing={timing}>
      <Cutout src={BEHIND} outline="57 73, 65 73, 67 78, 67 84, 57 84" />
      <Cutout outline="59.4 74.8, 58.6 74.9, 57.6 79.1, 58.4 79.3, 58.7 78.6, 59.2 78.3" />
      <Move joint="59.2 74.4" keyframes={nod(14, 0.12)} timing={timing}>
        <Cutout outline="71.5 65.4, 64.5 62.3, 60.1 63.5, 55.2 69.3, 51.5 69.4, 50.5 70.9, 52.6 73.7, 60.8 74.9, 65.4 71.8, 67.6 70.2, 68.3 70.2, 68.5 70.8, 68.55 71.5, 68.7 72.8, 69.5 72.9, 70 72.3, 70.8 72.2, 70.7 71.5" />
      </Move>
      <Cutout outline="77.5 78, 75 82, 75 86.5, 84.6 86.5, 83.8 79.7, 82.2 79.2, 81.2 79.2, 78.3 78.6" />
      <Move joint="83.6 79.4" keyframes={nod(-14, 0.29)} timing={timing}>
        <Cutout outline="70.8 71.5, 71 73.4, 77 78.6, 78.6 78.6, 83.3 79.5, 84.7 80.4, 92.2 78.6, 92 77.1, 85.8 72.9, 82.4 67.1, 78.1 64.1, 71.6 65.6" />
      </Move>
      <Move joint="62.5 89" keyframes={jumpLate} timing={timing}>
        <Cutout outline="63.9 83.1, 61.4 83.5, 61 83.6, 59.6 88.1, 62.1 90.2, 66.6 88.9, 66.7 86.2" />
        <Cutout src={BEHIND} outline="65 69, 70 69, 70 76, 65 76" />
        <Cutout outline="70.9 72.3, 70 72.4, 69.5 72.9, 69.1 72.9, 68.8 73.6, 68.7 72.9, 68.55 71.5, 68.5 70.8, 68.3 70.2, 67.6 70.2, 65.4 71.8, 62.1 73.9, 61.4 74.7, 58.8 78.6, 58.4 79.4, 53.8 81.4, 57.3 84.3, 61.4 83.4, 61.9 83.6, 63.3 83.1, 67.1 82.7, 69.7 80.1, 71.6 74.6, 71 73.5" />
      </Move>
    </Move>
  </AnimatedIllustration>
);
