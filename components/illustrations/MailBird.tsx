import React from 'react';

import { AnimatedIllustration, Cutout, Move } from './AnimatedIllustration';

const timing = { duration: 2600 };

const hover = [
  { transform: 'none' },
  { transform: 'translateY(3%)', offset: 0.07 },
  { transform: 'translateY(-4%) rotate(-3deg)', offset: 0.15 },
  { transform: 'translateY(-2%) rotate(-2deg)', offset: 0.23 },
  { transform: 'translateY(-8%) rotate(3deg)', offset: 0.31 },
  { transform: 'translateY(-6%) rotate(2deg)', offset: 0.39 },
  { transform: 'translateY(-11%) rotate(-3deg)', offset: 0.47 },
  { transform: 'translateY(-9%) rotate(-2deg)', offset: 0.55 },
  { transform: 'translateY(-11%) rotate(2deg)', offset: 0.63 },
  { transform: 'translateY(2%) rotate(-2deg)', offset: 0.83 },
  { transform: 'none' },
];

/** Four quick beats, then the wings hold the air on the way down */
const beat = (up: number, down: number) => [
  { transform: 'none' },
  ...[0.07, 0.23, 0.39, 0.55].flatMap(offset => [
    { transform: `skewY(${up}deg)`, offset },
    { transform: `skewY(${down}deg)`, offset: offset + 0.08 },
  ]),
  { transform: `skewY(${up}deg)`, offset: 0.75 },
  { transform: `skewY(${down * 0.2}deg)`, offset: 0.88 },
  { transform: 'none' },
];
const beatLeftWing = beat(20, -28);
const beatRightWing = beat(-12, 38);

const dangle = [
  { transform: 'none' },
  { transform: 'rotate(-6deg)', offset: 0.12 },
  { transform: 'rotate(12deg)', offset: 0.27 },
  { transform: 'rotate(-13deg)', offset: 0.43 },
  { transform: 'rotate(13deg)', offset: 0.59 },
  { transform: 'rotate(-14deg)', offset: 0.75 },
  { transform: 'rotate(7deg)', offset: 0.89 },
  { transform: 'none' },
];

export const MailBird = ({ className }: { className?: string }) => (
  <AnimatedIllustration
    src="/static/images/help-and-support/needHelp-illustration.png"
    width={70}
    height={71}
    alt="Need help illustration"
    className={className}
  >
    <Move joint="45 40" keyframes={hover} timing={timing}>
      {/* The wings are folded along the body rather than turned, and go a bit under it: no gap opens between them */}
      <Move joint="31 48" keyframes={beatLeftWing} timing={timing}>
        <Cutout outline="2.2 40.8, 8.5 50.6, 32.8 59.6, 33.8 58.4, 33.8 56.5, 31.8 52.2, 29 45.6, 28.2 41.6, 28.6 35.5, 6.5 35.5" />
      </Move>
      <Move joint="51 45" keyframes={beatRightWing} timing={timing}>
        <Cutout outline="67.8 26.9, 53.9 33, 52 34.5, 50.4 39.5, 49.4 45.6, 49.2 52, 49.4 57, 51 57.2, 67.6 40.4, 72.6 31.4" />
      </Move>
      <Move joint="46 73" keyframes={dangle} timing={timing}>
        <Cutout outline="31 71, 31.6 88, 58.6 90.4, 60.7 87.8, 61.3 71.5, 59.6 69.2, 48 69.4, 44 69.4, 32.6 68.5" />
      </Move>
      <Cutout outline="55.9 4.7, 45.9 7.6, 34.8 14.6, 28.1 25.2, 27 33, 27.5 36.3, 26.9 40, 27.5 44, 28.1 46, 31 52, 32.5 55.4, 33 58.3, 35 58.8, 39.4 63.6, 43.2 71, 46 75, 47.7 71, 49.4 64, 50.5 57, 50.1 54, 50 50, 50.3 45, 51.6 38, 52.6 33.5, 54.2 30.5, 56.9 24.8, 58.4 20, 62.6 14.9, 64.1 14.8, 65.6 7.3" />
    </Move>
  </AnimatedIllustration>
);
