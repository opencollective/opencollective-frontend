import React from 'react';

import { AnimatedIllustration, Cutout, Move } from './AnimatedIllustration';
import { lookAt } from './lookAt';

/** The ball, in a corner, and the paint behind the pupil of the door */
const EXTRAS = '/static/images/how-it-works/builtWithResilient-behind.webp';
const BALL = { x: 8, y: 8, outline: '5 5, 11 5, 11 11, 5 11' };

const WALL = {
  outline: '24.4 38, 42.2 38, 43 47, 43.3 53, 43.4 60, 24.5 60',
  pupil:
    '32.8 48.4, 33 47.3, 33.4 46.5, 34.3 45.95, 35 46.1, 35.5 46.9, 35.8 48.2, 35.5 49.4, 34.9 50.1, 34 50.5, 33.2 50.1, 32.9 49.3',
  eye: { x: 34.3, y: 48.2, left: 3, right: 2.8, vertical: 0.6 },
};
const DOOR = {
  pupil:
    '56.6 73.3, 56.75 72.8, 57.3 72.4, 58.2 72.2, 58.9 72.6, 59.1 73.1, 59.35 73.6, 58.9 74.1, 58 74.35, 57.2 74.2, 56.8 73.8',
  eye: { x: 58, y: 73.3, left: 3.2, right: 3.2, vertical: 0.8 },
};

const timing = { duration: 4600 };
const COMES_BACK = 2360;
/** When the ball touches the stairs (in ms), and where */
const BOUNCES = [
  { time: 150, x: 66, y: 7 },
  { time: 480, x: 63.2, y: 16.2 },
  { time: 740, x: 58.1, y: 21.8 },
  { time: 1000, x: 52.5, y: 31.5 },
  { time: 1260, x: 47.5, y: 40 },
  // Behind the wall
  { time: 1520, x: 41, y: 53 },
  { time: 2100, x: 31, y: 53 },
  { time: COMES_BACK, x: 21, y: 51 },
  { time: 2620, x: 25.6, y: 56.9 },
  { time: 2880, x: 30.8, y: 62.2 },
  { time: 3140, x: 35.4, y: 67.8 },
  { time: 3400, x: 40, y: 73.7 },
  { time: 3660, x: 44.7, y: 79.5 },
  // Through the door
  { time: 3960, x: 55, y: 83.2, hop: 1 },
  { time: 4300, x: 58.5, y: 81.5 },
];
const at = (time: number) => time / timing.duration;

const goSideways = BOUNCES.map(({ time, x }, index) => ({
  transform: `translateX(${x - BALL.x}%)`,
  opacity: index ? 1 : 0,
  offset: at(time),
  easing: 'linear',
}));

/** Slows down when it goes up, accelerates when it falls */
const bounce = BOUNCES.flatMap(({ time, y, hop = 3.5 }, index) => {
  const touchDown = {
    transform: `translateY(${y - BALL.y}%)`,
    offset: at(time),
    easing: 'cubic-bezier(0.5, 1, 0.89, 1)',
  };
  const next = BOUNCES[index + 1];
  if (!next) {
    return [touchDown];
  }
  const top = Math.min(y, next.y) - hop;
  return [
    touchDown,
    {
      transform: `translateY(${top - BALL.y}%)`,
      offset: at(time + (next.time - time) * 0.38),
      easing: 'cubic-bezier(0.11, 0, 0.5, 0)',
    },
  ];
});

const squash = [
  { transform: 'none' },
  ...BOUNCES.slice(1, -1).flatMap(({ time }) => [
    { transform: 'none', offset: at(time - 50) },
    { transform: 'scale(1.18, 0.8)', offset: at(time) },
    { transform: 'none', offset: at(time + 70) },
  ]),
  { transform: 'scale(0)', offset: at(4300) },
  { transform: 'none' },
];

const hideBall = [
  { opacity: 1 },
  { opacity: 1, offset: at(COMES_BACK) },
  { opacity: 0, offset: at(COMES_BACK) },
  { opacity: 0 },
];

const followBall = (eye: typeof WALL.eye) => [
  { transform: 'none' },
  ...BOUNCES.map(ball => ({ transform: lookAt(ball, eye), offset: at(ball.time) })),
  { transform: 'none' },
];

export const BouncingBall = ({ className }: { className?: string }) => (
  <AnimatedIllustration
    src="/static/images/how-it-works/builtWithResilient-illustration.png"
    width={558}
    height={429}
    alt="Built with resilience in mind"
    className={className}
  >
    <Cutout without={[WALL.pupil]} />
    <Cutout src={EXTRAS} outline="55 70, 61 70, 61 77, 55 77" />
    <Move isProp keyframes={goSideways} timing={timing}>
      <Move keyframes={bounce} timing={timing}>
        <Move joint={`${BALL.x} ${BALL.y + 2.5}`} keyframes={squash} timing={timing}>
          <Cutout src={EXTRAS} outline={BALL.outline} />
        </Move>
      </Move>
    </Move>
    {/* In front of the ball until it comes back */}
    <Move isProp keyframes={hideBall} timing={timing}>
      <Cutout outline={WALL.outline} without={[WALL.pupil]} isOpaque />
    </Move>
    {[WALL, DOOR].map(({ pupil, eye }) => (
      <Move key={pupil} keyframes={followBall(eye)} timing={timing}>
        <Cutout outline={pupil} />
      </Move>
    ))}
  </AnimatedIllustration>
);
