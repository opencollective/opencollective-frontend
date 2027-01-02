import React from 'react';

import { AnimatedIllustration, Cutout, Move } from './AnimatedIllustration';
import { mapPoints } from './points';

const timing = { duration: 3600 };

const BACK_WHEEL = '24.7 89.9, 24.2 93.7, 27.1 99.4, 30.1 98.8, 31.6 95.9, 30.8 90.5, 28.7 89.5, 26.6 89.5';
const FRONT_WHEEL = '74.3 89.7, 73.9 94.2, 75.3 97.8, 79.5 98.8, 81.9 94.8, 81.6 90.7, 78.9 88.9, 77.1 88.9';
const BOARD =
  '90.7 80.9, 88.6 79.2, 79.7 85.7, 35.4 86.3, 20.8 85, 18.1 81.1, 16.7 83.5, 18.5 87.8, 26.6 89.5, 28.7 89.5, 77.1 88.9, 78.9 88.9, 88.6 85.9';
/** Goes a bit under the line of the face and of the shoulder, to not leave a gap */
const HAIR =
  '40.6 10.2, 36.3 6.5, 30.1 8.5, 22 4.3, 10.6 12, 9.1 30.9, 12.2 37.2, 16.6 39.3, 17.2 37.4, 18.3 35, 19.8 32.9, 21.3 30.8, 23.2 29, 24.7 27.6, 26.3 26.4, 27.8 25.8, 29.3 25.6, 29.4 23.5, 29.5 22, 30 20.2, 30.7 18.4, 31.6 16.8, 32.8 15.3, 34 14.4, 35 14.1, 35.9 14.5, 36.8 16, 38 18.3, 38.7 19.6, 40.8 17.4';
const HAND = '79.9 32.8, 89.5 32.2, 91 33, 91 35, 86.6 36.2, 86.2 41, 81 41.3, 79.9 38.2';
const RIDERS =
  '80.3 38.9, 80.4 33.6, 79.6 32.2, 71.7 29.1, 61.2 19.8, 62.1 5.8, 60.5 0.3, 53.8 0.3, 47.5 4.8, 45.3 10.5, 48.5 19, 41.9 25.4, 38.4 18, 37.2 15.3, 36.2 13.6, 35 13.2, 33.7 13.5, 32.4 14.4, 31.1 16, 30.2 17.8, 29.5 19.8, 29 21.8, 28.8 23.5, 28.8 24.9, 27.5 25, 26 25.6, 24.4 26.7, 22.9 28.1, 21 30, 19.4 32.1, 17.9 34.4, 17 36.3, 16.8 37.2, 15.5 39.3, 17.2 59.3, 23.8 61.4, 31.1 59.5, 25.9 81.1, 34.9 86.4, 35.5 83.2, 33.2 80.3, 39.4 63, 44.2 68.5, 47.6 82.4, 49.4 83.7, 60.5 78.6, 65.5 60.5, 72.1 80.2, 86.2 74, 86.9 71.2, 80.6 69.4, 74.7 51.9, 66.7 44.6, 68.6 41.2';

/** Where they are, in % of the picture: they pull back, then off they go! */
const ride = [
  { x: 0 },
  { x: -5, offset: 0.13, easing: 'cubic-bezier(0.4, 0, 0.3, 1)' },
  { x: 15, offset: 0.4 },
  { x: 15, offset: 0.52 },
  { x: 0, offset: 0.92 },
  { x: 0 },
];
const roll = ride.map(({ x, ...pose }) => ({ ...pose, transform: `translateX(${x}%)` }));
const spin = ride.map(({ x, ...pose }) => ({ ...pose, transform: `rotate(${x * 20}deg)` }));

const wheelie = [
  { transform: 'none' },
  { transform: 'none', offset: 0.13 },
  { transform: 'rotate(-13deg)', offset: 0.27 },
  { transform: 'rotate(-10deg)', offset: 0.34 },
  { transform: 'rotate(-12deg)', offset: 0.4, easing: 'ease-in' },
  { transform: 'none', offset: 0.48, easing: 'ease-out' },
  { transform: 'rotate(-2deg)', offset: 0.52, easing: 'ease-in' },
  { transform: 'none', offset: 0.56 },
  { transform: 'none' },
];

/** They crouch, lean back as the board takes off, and bounce when it lands */
const lean = [
  { transform: 'none' },
  { transform: 'rotate(5deg) scaleY(0.95)', offset: 0.13 },
  { transform: 'rotate(-5deg)', offset: 0.27 },
  { transform: 'rotate(-2deg)', offset: 0.4 },
  { transform: 'rotate(4deg) scaleY(0.92)', offset: 0.5, easing: 'ease-out' },
  { transform: 'translateY(-7%)', offset: 0.58, easing: 'ease-in' },
  { transform: 'rotate(1deg) scaleY(0.96)', offset: 0.66 },
  { transform: 'rotate(2deg)', offset: 0.73 },
  { transform: 'rotate(-1.5deg)', offset: 0.93 },
  { transform: 'none' },
];

const float = [
  { transform: 'none' },
  { transform: 'rotate(-5deg)', offset: 0.14 },
  { transform: 'rotate(12deg)', offset: 0.29 },
  { transform: 'rotate(7deg)', offset: 0.35 },
  { transform: 'rotate(11deg)', offset: 0.42 },
  { transform: 'rotate(-4deg)', offset: 0.52 },
  { transform: 'rotate(8deg)', offset: 0.62 },
  { transform: 'rotate(-3deg)', offset: 0.76 },
  { transform: 'rotate(3deg)', offset: 0.93 },
  { transform: 'none' },
];

const point = [
  { transform: 'none' },
  { transform: 'rotate(10deg)', offset: 0.15 },
  { transform: 'rotate(-16deg)', offset: 0.3 },
  { transform: 'rotate(-9deg)', offset: 0.37 },
  { transform: 'rotate(-14deg)', offset: 0.43 },
  { transform: 'rotate(12deg)', offset: 0.53 },
  { transform: 'rotate(-6deg)', offset: 0.62 },
  { transform: 'none', offset: 0.72 },
  { transform: 'none' },
];

/** The onboarding has a smaller copy of the drawing, where they ride to the left */
const flipPoints = (points: string) => mapPoints(points, (x, y) => [93.93 - 0.878 * x, 6.09 + 0.8774 * y]);
const flipPoses = (poses: Keyframe[]) =>
  poses.map(pose => ({
    ...pose,
    transform: String(pose.transform).replace(/(rotate|translateX)\((.+?)\)/g, '$1(calc(-1 * $2))'),
  }));

export const SkateboardRide = ({
  isFlipped = false,
  alt = '',
  className,
}: {
  isFlipped?: boolean;
  alt?: string;
  className?: string;
}) => {
  const at = isFlipped ? flipPoints : (points: string) => points;
  const to = isFlipped ? flipPoses : (poses: Keyframe[]) => poses;
  const picture = isFlipped
    ? { src: '/static/images/create-collective/onboardingAdminsIllustration.png', width: 160, height: 112 }
    : { src: '/static/images/success-illustration.jpg', width: 216, height: 152 };

  return (
    <AnimatedIllustration {...picture} alt={alt} className={className}>
      <Move keyframes={to(roll)} timing={timing}>
        <Move joint={at('27.9 93.8')} keyframes={to(wheelie)} timing={timing}>
          <Move joint={at('54 84')} keyframes={to(lean)} timing={timing}>
            <Move joint={at('35.5 17')} keyframes={to(float)} timing={timing}>
              <Cutout outline={at(HAIR)} />
            </Move>
            <Move joint={at('80.2 36')} keyframes={to(point)} timing={timing}>
              <Cutout outline={at(HAND)} />
            </Move>
            <Cutout outline={at(RIDERS)} />
          </Move>
          <Cutout outline={at(BOARD)} />
          <Move joint={at('77.8 93.1')} keyframes={to(spin)} timing={timing}>
            <Cutout outline={at(FRONT_WHEEL)} />
          </Move>
        </Move>
        <Move joint={at('27.9 93.8')} keyframes={to(spin)} timing={timing}>
          <Cutout outline={at(BACK_WHEEL)} />
        </Move>
      </Move>
    </AnimatedIllustration>
  );
};
