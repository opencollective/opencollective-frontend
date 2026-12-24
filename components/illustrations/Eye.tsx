import React from 'react';

import { Cutout, Move } from './AnimatedIllustration';

type EyeOutlines = {
  /** The middle of the line between the two corners of the eye. The lid folds over this line. */
  joint: string;
  /** Angle of this line, in degrees */
  tilt?: number;
  /** Depth of the eye below this line, compared to its height above. The closed lid stops there. */
  depth?: number;
  /** The upper line with its lashes. The lower line doesn't move, it stays in the background. */
  lid: string;
  pupil: string;
};

/** The pieces to remove from the background */
export const getEyePieces = (eyes: EyeOutlines[]) => eyes.flatMap(({ lid, pupil }) => [lid, pupil]);

/**
 * An eye that closes one or several times during the animation, and opens wide right after.
 */
export const Eye = ({
  eye: { joint, tilt = 0, depth = 0.95, lid, pupil },
  closed,
  timing,
  children = <Cutout outline={pupil} />,
}: {
  eye: EyeOutlines;
  /** The moments when it's closed. Leave more than 0.1 in between. */
  closed: [start: number, end: number][];
  timing: KeyframeAnimationOptions;
  /** The pupil, if it also moves on its own */
  children?: React.ReactNode;
}) => {
  const [, lastEnd] = closed[closed.length - 1];
  const moveLid = [
    { opening: 1 },
    ...closed.flatMap(([start, end]) => [
      { opening: 1, offset: start - 0.05 },
      { opening: -depth, offset: start }, // Upside down, on the lower line of the eye
      { opening: -depth, offset: end },
      { opening: 1.3, offset: end + 0.05 },
    ]),
    { opening: 1, offset: Math.min(lastEnd + 0.25, 1) },
    { opening: 1 },
  ].map(({ opening, ...pose }) => ({
    ...pose,
    transform: `rotate(${tilt}deg) scaleY(${opening}) rotate(${-tilt}deg)`,
  }));
  const hidePupil = [
    { transform: 'none' },
    ...closed.flatMap(([start, end]) => [
      { transform: 'none', offset: start - 0.04 },
      { transform: 'scaleY(0)', offset: start - 0.015 },
      { transform: 'scaleY(0)', offset: end + 0.01 },
      { transform: 'scale(1.2)', offset: end + 0.05 },
    ]),
    { transform: 'none', offset: Math.min(lastEnd + 0.25, 1) },
    { transform: 'none' },
  ];

  return (
    <React.Fragment>
      <Move joint={joint} keyframes={hidePupil} timing={timing}>
        {children}
      </Move>
      <Move joint={joint} keyframes={moveLid} timing={timing}>
        <Cutout outline={lid} />
      </Move>
    </React.Fragment>
  );
};
