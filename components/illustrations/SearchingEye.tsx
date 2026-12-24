import React from 'react';

import { AnimatedIllustration, Cutout, Move } from './AnimatedIllustration';
import { Eye, getEyePieces } from './Eye';
import { mapPoints } from './points';

const timing = { duration: 3400 };

const MAGNIFIER =
  '74.8 54.9, 86.3 51.8, 94.7 43.4, 97.8 31.9, 94.7 20.4, 86.3 12, 74.8 8.9, 63.3 12, 54.9 20.4, 51.8 31.9, 54.9 43.4, 57.6 46.6, 52.6 53.6, 49.8 57.4, 45.6 61.8, 44 62.6, 44 64.1, 52.6 64.1, 56.7 58.4, 63.3 51';
/** The other end of its handle, below the thumb */
const HANDLE_END = '38 72.4, 40 71.85, 43.5 70.95, 46 70.1, 48.2 69.4, 48.6 70, 34.8 90, 32.2 91, 26.4 87, 26.2 84.4';
const EYE = {
  joint: '74.8 34',
  tilt: 2,
  depth: 0.48,
  lid: '59.6 33.3, 59.4 27, 62 21.3, 67.5 17, 75 15.4, 82.5 17, 88.2 21.7, 90.9 28, 90.4 34.4, 86.4 34.2, 84.6 32.6, 82.4 30.2, 79.8 27.6, 77.6 25.45, 74.4 24.45, 71.5 25, 68.4 26.8, 66.6 28.9, 64.6 31.6, 63.2 33.3',
  pupil:
    '70 31, 70.8 28, 72.3 25.4, 74.4 24.45, 77.6 25.45, 79.2 28.2, 79.6 31, 78.4 35.6, 76.4 37.6, 73.4 37.6, 70.8 35',
};

/** Looks on the left, looks on the right... Nothing. */
const sweep = [
  { transform: 'none' },
  { transform: 'rotate(2deg)', offset: 0.06 },
  { transform: 'rotate(-11deg)', offset: 0.2 },
  { transform: 'rotate(-10deg)', offset: 0.32 },
  { transform: 'rotate(9deg)', offset: 0.5 },
  { transform: 'rotate(8deg)', offset: 0.64 },
  { transform: 'rotate(-2deg)', offset: 0.8 },
  { transform: 'none', offset: 0.9 },
  { transform: 'none' },
];

/** The magnifier is heavy: it follows the hand a bit late, and goes a bit too far */
const swing = [
  { transform: 'none' },
  { transform: 'rotate(5deg)', offset: 0.12 },
  { transform: 'rotate(-5deg)', offset: 0.24 },
  { transform: 'rotate(-2deg)', offset: 0.32 },
  { transform: 'rotate(-6deg)', offset: 0.41 },
  { transform: 'rotate(5deg)', offset: 0.55 },
  { transform: 'rotate(2deg)', offset: 0.64 },
  { transform: 'rotate(5deg)', offset: 0.72 },
  { transform: 'rotate(-3deg)', offset: 0.85 },
  { transform: 'none', offset: 0.94 },
  { transform: 'none' },
];

const lookAround = [
  { transform: 'none' },
  { transform: 'translate(-4%, 0.5%)', offset: 0.1 },
  { transform: 'translate(-4%, 0.5%)', offset: 0.34 },
  { transform: 'translate(3.5%, 1.5%)', offset: 0.42 },
  { transform: 'translate(3.5%, 1.5%)', offset: 0.64 },
  { transform: 'none', offset: 0.72 },
  { transform: 'none' },
];

/** There's a smaller file with the same drawing, cropped */
const crop = (points: string) => mapPoints(points, (x, y) => [1.0991 * x - 4.765, 1.2905 * y - 14.216]);

export const SearchingEye = ({
  isCropped = false,
  ...props
}: { isCropped?: boolean } & Pick<
  React.ComponentProps<typeof AnimatedIllustration>,
  'alt' | 'className' | 'sizes' | 'autoPlay'
>) => {
  const place = isCropped ? crop : (outline: string) => outline;
  const eye = { ...EYE, joint: place(EYE.joint), lid: place(EYE.lid), pupil: place(EYE.pupil) };

  return (
    <AnimatedIllustration
      {...props}
      {...(isCropped
        ? { src: '/static/images/empty-search.png', width: 103, height: 88 }
        : { src: '/static/images/no-results.png', width: 160, height: 160 })}
    >
      <Move joint={place('5 82')} keyframes={sweep} timing={timing}>
        <Move joint={place('46 68')} keyframes={swing} timing={timing}>
          <Cutout outline={place(HANDLE_END)} />
          <Cutout outline={place(MAGNIFIER)} without={getEyePieces([eye])} />
          <Eye eye={eye} closed={[[0.7, 0.74]]} timing={timing}>
            <Move keyframes={lookAround} timing={timing}>
              <Cutout outline={eye.pupil} />
            </Move>
          </Eye>
        </Move>
        <Cutout without={[place(MAGNIFIER), place(HANDLE_END)]} />
      </Move>
    </AnimatedIllustration>
  );
};
