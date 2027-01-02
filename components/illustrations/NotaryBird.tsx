import React from 'react';

import { AnimatedIllustration, Cutout, Move } from './AnimatedIllustration';

const timing = { duration: 4000 };

/** Everything but the legs */
const MOVING =
  '0 69.7, 13.4 55.9, 21.1 38.9, 25.8 33.8, 52 27, 52 8, 97 8, 97 54, 48 54, 43.3 60.5, 39.5 64.2, 32.7 67.7, 24.6 71.8, 20.6 74, 8.7 75, 0 72';
const BODY =
  '49.7 28.1, 25.8 33.8, 21.1 38.9, 13.4 55.9, 0 69.7, 0 72, 8.7 75, 20.6 74, 24.6 71.8, 32.7 67.7, 39.5 64.2, 43.3 60.5, 45.6 56, 47.4 52.1, 46.5 50.7, 46.5 49.2, 46.9 46.3, 46.7 43.4, 46.2 41.3, 45.5 39.5, 45.5 37.3, 45.8 37.7, 46.8 37.9, 50.5 30.6';
const WING_WITH_POINTER =
  '66.2 28.6, 65.2 28.3, 59.9 34.1, 56.1 36.9, 46.8 37.9, 45.8 37.7, 45.4 37.3, 45.6 39.5, 46.3 41.3, 46.8 43.4, 46.9 46.3, 46.5 49.2, 46.5 50.7, 47.6 51.4, 58.2 40, 58.1 39.3, 57.7 38.1, 61.8 34, 65.6 30';
const CERTIFICATE =
  '95.7 11.5, 89.5 8.1, 84.3 11, 64.6 16.3, 56.1 12.3, 53 13.8, 57.3 35.5, 60 34.1, 60 35.9, 57.8 38.1, 58.3 40, 55.3 49.6, 56.5 52.3, 63.1 53.1, 95.1 49.1, 96.6 44.7, 94.4 22.2';
const SIGNATURE = '72.4 43.1, 73 45.4, 78.1 45, 82.9 43.7, 85.4 42.1, 85 40, 80.9 40, 77.9 39.4, 73.3 40.6';

/** Taps on each line, then signs */
const point = [
  { transform: 'none' },
  { transform: 'rotate(-5deg)', offset: 0.08 },
  { transform: 'rotate(-2deg)', offset: 0.14 },
  { transform: 'rotate(-5deg)', offset: 0.2 },
  { transform: 'rotate(11deg)', offset: 0.26 },
  { transform: 'rotate(6deg)', offset: 0.32 },
  { transform: 'rotate(25deg)', offset: 0.38 },
  { transform: 'rotate(20deg)', offset: 0.44 },
  { transform: 'rotate(27deg)', offset: 0.51 },
  { transform: 'rotate(21deg)', offset: 0.55 },
  { transform: 'rotate(27deg)', offset: 0.59 },
  { transform: 'rotate(20deg)', offset: 0.63 },
  { transform: 'rotate(25deg)', offset: 0.67 },
  { transform: 'rotate(-5deg)', offset: 0.78 },
  { transform: 'rotate(2deg)', offset: 0.88 },
  { transform: 'none', offset: 0.96 },
  { transform: 'none' },
];

const bow = [
  { transform: 'none' },
  { transform: 'rotate(-5deg)', offset: 0.08 },
  { transform: 'rotate(-2deg)', offset: 0.15 },
  { transform: 'rotate(-3deg)', offset: 0.21 },
  { transform: 'rotate(1deg)', offset: 0.27 },
  { transform: 'none', offset: 0.33 },
  { transform: 'rotate(3deg)', offset: 0.39 },
  { transform: 'rotate(2deg)', offset: 0.44 },
  { transform: 'rotate(7deg)', offset: 0.52 },
  { transform: 'rotate(9deg)', offset: 0.67 },
  { transform: 'rotate(-6deg)', offset: 0.8 },
  { transform: 'rotate(1deg)', offset: 0.91 },
  { transform: 'none' },
];

const sway = [
  { transform: 'none' },
  { transform: 'none', offset: 0.13 },
  { transform: 'rotate(-1.2deg) scale(0.97)', offset: 0.16 },
  { transform: 'rotate(0.3deg)', offset: 0.22 },
  { transform: 'rotate(0.3deg)', offset: 0.25 },
  { transform: 'rotate(-1.2deg) scale(0.97)', offset: 0.28 },
  { transform: 'rotate(0.3deg)', offset: 0.34 },
  { transform: 'rotate(0.3deg)', offset: 0.37 },
  { transform: 'rotate(-1.2deg) scale(0.97)', offset: 0.4 },
  { transform: 'none', offset: 0.47 },
  { transform: 'none', offset: 0.67 },
  { transform: 'rotate(2deg) scale(1.05)', offset: 0.78 },
  { transform: 'rotate(-1deg)', offset: 0.88 },
  { transform: 'none', offset: 0.96 },
  { transform: 'none' },
];

const sign = [
  { clipPath: 'inset(0 14% 0 0)' },
  { clipPath: 'inset(0 14% 0 0)', offset: 0.03 },
  { clipPath: 'inset(0 28% 0 0)', offset: 0.1 },
  { clipPath: 'inset(0 28% 0 0)', offset: 0.52, easing: 'linear' },
  { clipPath: 'inset(0 14% 0 0)', offset: 0.67 },
  { clipPath: 'inset(0 14% 0 0)' },
];

export const NotaryBird = ({ className }: { className?: string }) => (
  <AnimatedIllustration
    src="/static/images/fiscal-hosting/legal.png"
    width={500}
    height={500}
    alt=""
    className={className}
  >
    <Cutout without={[MOVING]} />
    <Move joint="75 17" keyframes={sway} timing={timing}>
      <Cutout outline={CERTIFICATE} />
      {/* The paper without the pointer and the signature */}
      <Cutout src="/static/images/fiscal-hosting/legal-behind.webp" />
      <Move keyframes={sign} timing={timing}>
        <Cutout outline={SIGNATURE} />
      </Move>
    </Move>
    <Move joint="29 69.3" keyframes={bow} timing={timing}>
      <Move joint="46 40" keyframes={point} timing={timing}>
        <Cutout outline={WING_WITH_POINTER} />
      </Move>
      <Cutout outline={BODY} />
    </Move>
  </AnimatedIllustration>
);
