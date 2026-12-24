import React from 'react';

import { AnimatedIllustration, Cutout, Move } from './AnimatedIllustration';
import { Eye, getEyePieces } from './Eye';
import { mapPoints } from './points';

const timing = { duration: 1700 };

const UPPER_LID =
  '20.9 35.2, 21.4 33.9, 19 30.6, 20.5 30, 24 31.5, 26 27.4, 27.5 27.2, 30 29.6, 33 28.3, 34.5 28.6, 35 30.5, 37.5 31, 38.5 32.3, 38.9 35, 36.8 35.2, 35 34.1, 33 33, 30.8 32.3, 28 32.3, 26 32.7, 24 33.8, 22.5 35.3';
const PUPIL = '27.3 35, 27.8 33.6, 29 32.8, 30.3 33.3, 31 35, 30.7 36.8, 29.6 37.4, 28.2 36.8';
const HAT_TIP =
  '32.2 17.1, 33.6 15.9, 36 14, 40 10.6, 44 9.8, 47 11.6, 48.6 11.5, 46 3, 46 1, 47.5 0, 50 0, 49.5 2.5, 50 6.5, 52 9, 51.5 12.5, 50 14, 50.5 17, 48.5 21, 46 23.2, 41 25.8, 40 25, 39.4 23.8, 38 21.6, 36 19.5, 34 17.7';
const CHEST = '42.3 48.5, 44.4 48.5, 44.4 50.2, 44 50.6, 44.2 52, 45.5 52.6, 46.5 54.5, 46 56, 44.7 55.5, 43 53';
const BELLY = '40.2 83.4, 41.6 84, 44.4 80.4, 42.4 79.5, 41 81.2';
const WING_WITH_LETTER =
  '5 62, 5.6 61, 8 64.5, 12 68.2, 18 71.8, 28 60, 35 52, 36.4 50.6, 37.8 50.8, 43 53.8, 44.7 55.5, 46 56, 46.5 54.5, 45.5 52.6, 44.2 52, 44 50.6, 45 49.9, 52 51.4, 62 54.2, 68 47.6, 70.5 47.4, 89 61, 89 63, 64 89, 60.5 89, 46.5 79.4, 36 79.4, 22 76.6, 16 73.9, 9 69, 5 64';
const SHINE = '60 43, 61.5 38, 76 38, 99 50, 99 71, 89.4 71, 89.4 58.5, 72 46.4, 64.5 46.8';

/** A small bend, then ta-da! */
const stretch = [
  { transform: 'none' },
  { transform: 'scaleY(0.96)', offset: 0.16 },
  { transform: 'scaleY(1.035)', offset: 0.38 },
  { transform: 'scaleY(1.015)', offset: 0.62 },
  { transform: 'scaleY(0.99)', offset: 0.84 },
  { transform: 'none' },
];
const wingAngles = [
  { offset: 0, angle: 0 },
  { offset: 0.17, angle: 2 },
  { offset: 0.4, angle: -6.5 },
  { offset: 0.52, angle: -4.5 },
  { offset: 0.64, angle: -5.5 },
  { offset: 0.86, angle: 0.7 },
  { offset: 1, angle: 0 },
];
const present = wingAngles.map(({ offset, angle }) => ({ offset, transform: `rotate(${angle}deg)` }));
/** The lines of the chest and of the belly stop at the wing: they get shorter or longer to follow it */
const followWing = (stretchPerDegree: number) =>
  wingAngles.map(({ offset, angle }) => ({ offset, transform: `scaleY(${1 + angle * stretchPerDegree})` }));
const shortenChest = followWing(0.077);
const lengthenBelly = followWing(-0.16);
const shine = [
  { transform: 'none', opacity: 1 },
  { transform: 'scale(0.9)', opacity: 0, offset: 0.12 },
  { transform: 'scale(0.85)', opacity: 0, offset: 0.28 },
  { transform: 'scale(1.09)', opacity: 1, offset: 0.44 },
  { transform: 'none', opacity: 1, offset: 0.56 },
  { transform: 'scale(1.06)', opacity: 1, offset: 0.68 },
  { transform: 'none', opacity: 1, offset: 0.84 },
  { transform: 'none', opacity: 1 },
];
const wobble = [
  { transform: 'none' },
  { transform: 'rotate(-8deg)', offset: 0.22 },
  { transform: 'rotate(10deg)', offset: 0.46 },
  { transform: 'rotate(-7deg)', offset: 0.64 },
  { transform: 'rotate(4deg)', offset: 0.82 },
  { transform: 'none' },
];

/** The same drawing exists with more or less paper around. Coordinates are those of the portrait one. */
const PICTURES = {
  portrait: {
    src: '/static/images/signup/pidgeon.png',
    width: 100,
    height: 116,
    place: (points: string) => points,
  },
  square: {
    src: '/static/images/pidgeon.png',
    width: 132,
    height: 132,
    place: (points: string) => mapPoints(points, (x, y) => [x * 0.6856 + 20.08, y * 0.7954 + 8.33]),
  },
};

export const CarrierPigeon = ({
  format,
  alt,
  className,
}: {
  format: keyof typeof PICTURES;
  alt: string;
  className?: string;
}) => {
  const { place, ...picture } = PICTURES[format];
  const eye = { joint: place('30 35.2'), depth: 0.7, lid: place(UPPER_LID), pupil: place(PUPIL) };
  return (
    <AnimatedIllustration {...picture} alt={alt} className={className}>
      <Move joint={place('28 98')} keyframes={stretch} timing={timing}>
        <Cutout without={[...getEyePieces([eye]), ...[HAT_TIP, CHEST, BELLY, WING_WITH_LETTER, SHINE].map(place)]} />
        <Eye eye={eye} closed={[[0.13, 0.17]]} timing={timing} />
        <Move joint={place('36.5 21')} keyframes={wobble} timing={timing}>
          <Cutout outline={place(HAT_TIP)} />
        </Move>
        <Move joint={place('43.5 48.5')} keyframes={shortenChest} timing={timing}>
          <Cutout outline={place(CHEST)} />
        </Move>
        <Move joint={place('40.8 83.8')} keyframes={lengthenBelly} timing={timing}>
          <Cutout outline={place(BELLY)} />
        </Move>
        <Move joint={place('5 63')} keyframes={present} timing={timing}>
          <Cutout outline={place(WING_WITH_LETTER)} />
          <Move joint={place('68 68')} keyframes={shine} timing={timing}>
            <Cutout outline={place(SHINE)} />
          </Move>
        </Move>
      </Move>
    </AnimatedIllustration>
  );
};
