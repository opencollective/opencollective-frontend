import React from 'react';

import { AnimatedIllustration, Cutout, Move } from './AnimatedIllustration';

const timing = { duration: 4600 };

const SEA =
  '5 57.6, 17 57.8, 20 58, 24 58.5, 28 58.4, 32 57.6, 36 56.4, 40 54.7, 42.4 52.8, 44 50.9, 47 49.9, 62 48.3, 92 48, 92 88, 5 88';
/** With the toes. It goes a bit under the sea, to not leave a gap when the boat rocks. */
const HULL =
  '7 46.6, 24.6 46.4, 28 46, 30 44.95, 31.3 45.4, 35 45.4, 37 45.2, 40 44.85, 43 44.5, 44.6 44, 46.6 45.5, 46.4 48, 44.6 51.5, 43 54.5, 40 56.5, 36 58, 32 59.2, 28 60, 22 60, 19 59, 17 57.8, 10.5 53.5';
const SAIL = '7.6 43.2, 18.8 26.2, 23.3 13.7, 26.6 14.2, 27 46.9, 25.1 47, 24.5 45.9, 8.4 46';
const BODY =
  '41.3 18, 33 18, 28 23.8, 27.1 38, 28.2 43.5, 30 44.95, 31.3 45.4, 35 45.4, 37 45.2, 40 44.85, 43 44.5, 44.9 43, 44.5 40.1, 44.65 38, 44.65 35, 44.5 34.1, 45.1 33.85, 51 29.3';
const EYE =
  '31 23.2, 33.5 22.6, 35.2 21.6, 36.4 21.6, 38 22.6, 40.6 22.8, 42.4 26.9, 40 29.6, 36 30.2, 31.5 29.4, 30.4 27.6, 30.7 25';
const UPPER_LID =
  '31 23.2, 33.5 22.6, 35.2 21.6, 36.4 21.6, 38 22.6, 40.6 22.8, 42.4 26.9, 40.9 27.1, 38.5 28, 36 28.15, 34 28.1, 32 27.55, 30.4 27.6, 30.7 25';
const LOWER_LID = '42.4 26.9, 40.9 27.1, 38.5 28, 36 28.15, 34 28.1, 32 27.55, 30.4 27.6, 31.5 29.4, 36 30.2, 40 29.6';
const PUPIL = '35.2 24.9, 37.4 24.9, 38 26.4, 37.4 28, 35.2 28, 34.7 26.4';
const WING =
  '44.2 33.6, 44.9 33.4, 45.1 33.85, 46.95 35.15, 47.4 35.85, 48.9 37.2, 48.8 37.6, 47.8 38.3, 46.8 39.2, 44.8 40.2, 44.2 40, 44.2 39.6, 44.65 39.3, 44.65 35, 44.5 34.1';
const TELESCOPE =
  '46.4 35.15, 46.9 35.85, 47.4 35.85, 48.9 37.2, 48.8 37.6, 47.8 38.3, 47.2 38.4, 46.1 39.1, 46.8 39.25, 47 39.7, 53.8 39.7, 55.5 40.3, 57 40.3, 57 33.4, 55.6 33.4, 53.8 34.6, 47 34.8';
const LIGHT = '57 32.8, 66 25.5, 73.2 21.3, 78.3 12.5, 86.3 12.5, 95 20, 95.3 29, 84 45, 77.4 45.3, 57 40.3';

const rock = [
  { transform: 'none' },
  { transform: 'translateY(1%) rotate(-4deg)', offset: 0.1 },
  { transform: 'translateY(0.8%) rotate(3.5deg)', offset: 0.25 },
  { transform: 'translateY(0.8%) rotate(-3deg)', offset: 0.4 },
  { transform: 'translateY(0.6%) rotate(2.5deg)', offset: 0.54 },
  { transform: 'translateY(0.4%) rotate(-1deg)', offset: 0.61 },
  { transform: 'translateY(1.5%) rotate(2deg)', offset: 0.67 },
  { transform: 'translateY(0.4%) rotate(-2deg)', offset: 0.77 },
  { transform: 'translateY(0.2%) rotate(1deg)', offset: 0.87 },
  { transform: 'none', offset: 0.96 },
  { transform: 'none' },
];
const swell = [
  { transform: 'none' },
  { transform: 'rotate(1deg)', offset: 0.14 },
  { transform: 'rotate(-1deg)', offset: 0.3 },
  { transform: 'rotate(1deg)', offset: 0.45 },
  { transform: 'rotate(-0.8deg)', offset: 0.6 },
  { transform: 'rotate(0.8deg)', offset: 0.74 },
  { transform: 'rotate(-0.4deg)', offset: 0.87 },
  { transform: 'none' },
];
const billow = [
  { transform: 'none' },
  { transform: 'scale(1.06, 1) rotate(-2deg)', offset: 0.13 },
  { transform: 'scale(0.96, 1) rotate(1.5deg)', offset: 0.28 },
  { transform: 'scale(1.06, 1) rotate(-1.5deg)', offset: 0.43 },
  { transform: 'scale(0.97, 1) rotate(1deg)', offset: 0.57 },
  { transform: 'scale(1.08, 1) rotate(-2deg)', offset: 0.7 },
  { transform: 'scale(0.98, 1)', offset: 0.82 },
  { transform: 'none', offset: 0.92 },
  { transform: 'none' },
];

/** On tiptoe to see higher, leaning over to see lower... then the big surprise */
const stretch = [
  { transform: 'none' },
  { transform: 'scale(1.04, 0.95)', offset: 0.07 },
  { transform: 'scale(0.97, 1.08) skewX(6deg)', offset: 0.19 },
  { transform: 'scale(0.98, 1.06) skewX(5deg)', offset: 0.3 },
  { transform: 'scale(1.03, 0.94) skewX(-7deg)', offset: 0.42 },
  { transform: 'scale(1.02, 0.96) skewX(-6deg)', offset: 0.5 },
  { transform: 'none', offset: 0.58 },
  { transform: 'scale(1.06, 0.9)', offset: 0.64 },
  { transform: 'scale(0.94, 1.12)', offset: 0.69 },
  { transform: 'scale(1.04, 0.95)', offset: 0.75 },
  { transform: 'scale(0.98, 1.03)', offset: 0.81 },
  { transform: 'none', offset: 0.87 },
  { transform: 'none' },
];
/** The shoulder and the hand share the work */
const search = (share: number) => [
  { transform: 'none' },
  { transform: `rotate(${share * 4}deg)`, offset: 0.07 },
  { transform: `rotate(${share * -20}deg)`, offset: 0.19 },
  { transform: `rotate(${share * -15}deg)`, offset: 0.3 },
  { transform: `rotate(${share * 14}deg)`, offset: 0.42 },
  { transform: `rotate(${share * 10}deg)`, offset: 0.5 },
  { transform: `rotate(${share * -5}deg)`, offset: 0.57 },
  { transform: `rotate(${share * 2}deg)`, offset: 0.61 },
  { transform: 'none', offset: 0.64 },
  { transform: 'none' },
];
const shine = [
  { transform: 'none', opacity: 1 },
  { transform: 'scale(1.04)', opacity: 1, offset: 0.04 },
  { transform: 'scale(0.15)', opacity: 1, offset: 0.13 },
  { transform: 'scale(0.05)', opacity: 0, offset: 0.15 },
  { transform: 'scale(0.05)', opacity: 0, offset: 0.63 },
  { transform: 'scale(0.3)', opacity: 1, offset: 0.64 },
  { transform: 'scale(1.12)', opacity: 1, offset: 0.69 },
  { transform: 'scale(0.95)', opacity: 1, offset: 0.75 },
  { transform: 'scale(1.04)', opacity: 1, offset: 0.82 },
  { transform: 'none', opacity: 1, offset: 0.88 },
  { transform: 'none', opacity: 1 },
];

const look = [
  { transform: 'none' },
  { transform: 'none', offset: 0.08 },
  { transform: 'translate(0.9%, -1%)', offset: 0.17 },
  { transform: 'translate(0.9%, -1%)', offset: 0.3 },
  { transform: 'translate(0.9%, 0.8%)', offset: 0.4 },
  { transform: 'translate(0.9%, 0.8%)', offset: 0.52 },
  { transform: 'translate(1.2%, 1%) scaleY(0)', offset: 0.54 },
  { transform: 'translate(1.2%, 1%) scaleY(0)', offset: 0.56 },
  { transform: 'translate(1.2%, 0)', offset: 0.58 },
  { transform: 'translate(1.2%, 0)', offset: 0.86 },
  { transform: 'none', offset: 0.92 },
  { transform: 'none' },
];
/** Can't believe it: the upper lid turns over, onto the lower one */
const blink = [
  { transform: 'none' },
  { transform: 'none', offset: 0.52 },
  { transform: 'scaleY(-0.45)', offset: 0.54 },
  { transform: 'scaleY(-0.45)', offset: 0.56 },
  { transform: 'none', offset: 0.58 },
  { transform: 'none' },
];
const stare = [
  { transform: 'none' },
  { transform: 'none', offset: 0.65 },
  { transform: 'scale(1.12, 1.3)', offset: 0.7 },
  { transform: 'scale(1.06, 1.2)', offset: 0.76 },
  { transform: 'scale(1.06, 1.2)', offset: 0.86 },
  { transform: 'none', offset: 0.92 },
  { transform: 'none' },
];

export const LookoutBird = ({ className }: { className?: string }) => (
  <AnimatedIllustration
    src="/static/images/fiscal-hosting/find.png"
    width={500}
    height={500}
    alt=""
    className={className}
  >
    <Move joint="27 58" keyframes={rock} timing={timing}>
      <Move joint="25.5 46.8" keyframes={billow} timing={timing}>
        <Cutout outline={SAIL} />
      </Move>
      <Cutout outline={HULL} />
      <Move joint="36 44.8" keyframes={stretch} timing={timing}>
        <Cutout outline={BODY} without={[EYE]} />
        <Move joint="36.3 26.6" keyframes={stare} timing={timing}>
          <Cutout outline={LOWER_LID} />
          <Move joint="36.3 27.4" keyframes={blink} timing={timing}>
            <Cutout outline={UPPER_LID} without={[PUPIL]} />
          </Move>
          <Move joint="36.3 26.4" keyframes={look} timing={timing}>
            <Cutout outline={PUPIL} />
          </Move>
        </Move>
        <Move joint="44.4 37" keyframes={search(0.4)} timing={timing}>
          <Cutout outline={WING} />
          <Move joint="47.6 37.3" keyframes={search(0.6)} timing={timing}>
            <Move joint="57 36.6" keyframes={shine} timing={timing}>
              <Cutout outline={LIGHT} />
            </Move>
            <Cutout outline={TELESCOPE} />
          </Move>
        </Move>
      </Move>
    </Move>
    <Move joint="48 68" keyframes={swell} timing={timing}>
      <Cutout outline={SEA} />
    </Move>
  </AnimatedIllustration>
);
