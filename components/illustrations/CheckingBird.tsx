import React from 'react';

import { AnimatedIllustration, Cutout, Move } from './AnimatedIllustration';

const timing = { duration: 3600 };

/** Everything but the legs, that keep a bit of the line of the body to stay attached to it */
const MOVING =
  '8 8, 92 8, 92 62, 40.2 62, 38.9 60.2, 38.4 59.9, 37 59.9, 36.8 61.9, 34 64.5, 31 65.9, 28 66.5, 25.9 66.4, 25.7 65, 24.4 65, 24.2 66.3, 21.4 65.2, 19.7 63.6, 17 62, 8 58';
const PAD =
  '67.3 29.5, 71.4 25.3, 88 24.9, 91.6 31, 91 36, 90.1 58.9, 87.5 60.5, 72.5 60.4, 66.5 57.1, 68.2 46, 69.6 44.9, 72 43.9, 74.7 42.3, 76.4 39.9, 76.3 37.4, 74.5 36.5, 71.7 35.7, 70 34.9, 68.5 34.3, 67.5 32.7';
const CHECK_MARK = '73.6 45.3, 75.4 45.2, 78 47.8, 84.7 39.1, 86.4 39, 87 41.6, 79 52.2, 77.7 52.2, 73.6 47.6';
/** The line between a wing and the body belongs to both, so they are still complete when the wing opens */
const BODY =
  '58.9 8.5, 45.8 11.8, 41.8 10.2, 38.1 11.6, 31.3 18.7, 29.5 20.7, 26.7 24.5, 23.7 30.1, 21 35.5, 19.4 39.9, 18.5 45.3, 18 49.7, 18.1 54.1, 18.6 60.6, 19.7 63, 21.4 65, 24.9 66, 28 66.2, 31 65.6, 34.3 64.2, 36.8 62, 38.8 60.2, 44.2 52.3, 46.7 47.3, 48.7 42.6, 49.7 38.2, 50.3 34.9, 51 32.8, 51.5 30.1, 51.6 28.2, 53.5 26.7, 57.1 21.1, 61 11.8, 60.8 9.8';
const LEFT_WING =
  '34.1 15.2, 18.6 28, 13.6 34, 9.3 45.7, 9.1 53, 11.1 56.1, 14.5 56.7, 17.7 55.2, 18.6 53.4, 19.9 52.4, 20.1 45.9, 20.9 41.2, 22.8 35.9, 25.3 30.5, 28.1 25.5, 34 18, 34.5 15.9';
const RIGHT_WING =
  '44.4 48.9, 50.5 50, 66 47.3, 69.9 44.8, 74.5 42.3, 76.3 39.9, 76.3 37.5, 70.1 34.9, 68.5 34.3, 54.1 26.2, 51.3 25.6, 50.1 27.2, 49.4 33.1, 47.1 40.9, 46.4 44.6';

/** Takes a run-up, leans on the pad to draw the check mark, then nods */
const lean = [
  { transform: 'none' },
  { transform: 'rotate(-5deg)', offset: 0.1 },
  { transform: 'rotate(-6deg)', offset: 0.15 },
  { transform: 'rotate(6deg)', offset: 0.22 },
  { transform: 'rotate(11deg)', offset: 0.28 },
  { transform: 'rotate(11deg)', offset: 0.35 },
  { transform: 'rotate(2deg)', offset: 0.43 },
  { transform: 'rotate(1deg)', offset: 0.54 },
  { transform: 'rotate(6deg)', offset: 0.66 },
  { transform: 'none', offset: 0.74 },
  { transform: 'rotate(4deg)', offset: 0.82 },
  { transform: 'none', offset: 0.92 },
  { transform: 'none' },
];

/** With the lean of the body, the tip of the wing goes along the check mark */
const draw = [
  { transform: 'none' },
  { transform: 'rotate(-22deg)', offset: 0.1 },
  { transform: 'rotate(-24deg)', offset: 0.15 },
  { transform: 'rotate(9deg)', offset: 0.22 },
  { transform: 'rotate(6deg)', offset: 0.28 },
  { transform: 'rotate(-20deg)', offset: 0.35 },
  { transform: 'rotate(-32deg)', offset: 0.42 },
  { transform: 'rotate(-28deg)', offset: 0.53 },
  { transform: 'rotate(3deg)', offset: 0.64 },
  { transform: 'none', offset: 0.7 },
  { transform: 'none' },
];

const balance = [
  { transform: 'none' },
  { transform: 'rotate(-3deg)', offset: 0.13 },
  { transform: 'rotate(8deg)', offset: 0.28 },
  { transform: 'rotate(18deg)', offset: 0.43 },
  { transform: 'rotate(14deg)', offset: 0.54 },
  { transform: 'rotate(-3deg)', offset: 0.67 },
  { transform: 'none', offset: 0.77 },
  { transform: 'none' },
];

const shake = [
  { transform: 'none' },
  { transform: 'none', offset: 0.2 },
  { transform: 'translateY(1%) rotate(3deg)', offset: 0.28 },
  { transform: 'translateY(-1%) rotate(-4deg)', offset: 0.37 },
  { transform: 'rotate(2deg)', offset: 0.46 },
  { transform: 'rotate(-1deg)', offset: 0.55 },
  { transform: 'none', offset: 0.63 },
  { transform: 'none' },
];

const check = [
  { clipPath: 'inset(0 13% 0 0)' },
  { clipPath: 'inset(0 13% 0 0)', offset: 0.03 },
  { clipPath: 'inset(0 27% 0 0)', offset: 0.1 },
  { clipPath: 'inset(0 27% 0 0)', offset: 0.21, easing: 'linear' },
  { clipPath: 'inset(0 22% 0 0)', offset: 0.28, easing: 'linear' },
  { clipPath: 'inset(0 13% 0 0)', offset: 0.37 },
  { clipPath: 'inset(0 13% 0 0)' },
];

export const CheckingBird = ({ className }: { className?: string }) => (
  <AnimatedIllustration
    src="/static/images/fiscal-hosting/certified.png"
    width={500}
    height={500}
    alt=""
    className={className}
  >
    <Cutout without={[MOVING]} />
    <Move joint="79 31" keyframes={shake} timing={timing}>
      {/* The edge of the pad, behind the wing */}
      <Cutout src="/static/images/fiscal-hosting/certified-behind.webp" />
      <Cutout outline={PAD} without={[CHECK_MARK]} />
      <Move keyframes={check} timing={timing}>
        <Cutout outline={CHECK_MARK} />
      </Move>
    </Move>
    <Move joint="26 64.5" keyframes={lean} timing={timing}>
      <Move joint="32 19" keyframes={balance} timing={timing}>
        <Cutout outline={LEFT_WING} />
      </Move>
      <Move joint="51.5 27.3" keyframes={draw} timing={timing}>
        <Cutout outline={RIGHT_WING} />
      </Move>
      <Cutout outline={BODY} />
    </Move>
  </AnimatedIllustration>
);
