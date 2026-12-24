import React from 'react';

import { AnimatedIllustration, Cutout, Move } from './AnimatedIllustration';

/** The watercolor behind the birds. It's on the paper: it doesn't move with them. */
const PAINT = '/static/images/how-it-works/moneyManagement-behind.webp';
/** The birds without the watercolor */
const INK = '/static/images/how-it-works/moneyManagement-ink.webp';

/** In the order they nod, from left to right */
const BIRDS = [
  {
    body: '12 55.5, 14.6 51.6, 15 48.5, 16.3 46, 18.2 44.2, 20.6 43.4, 23 43.7, 25.5 45.5, 27.3 48.5, 28.3 54, 28.4 58, 28 66, 27.2 69.2, 25.3 69.4, 23.2 66.7, 18 66.6, 15.8 64.5, 14.8 61.5, 14.4 57.9',
    feet: '20.5 66',
    lean: 'rotate(-3deg)',
    glance: 'translate(1.8%, 0)',
    eye: '15.9 52.3, 16.2 51, 17 49.9, 18.4 49.1, 20.3 48.7, 22.2 48.9, 23.7 49.75, 24.8 51, 24.8 52, 24 52, 23 53.2, 21.9 54.1, 20.3 54.35, 18.9 54.2, 17.6 53.5, 16.9 52.3',
    pupil:
      '18.5 51.8, 18.9 50.4, 19.7 49.86, 20.6 49.78, 21.4 50.2, 21.85 51.5, 21.5 53.1, 20.6 54, 19.5 54, 18.8 53.2',
    upperLid:
      '15.9 52.3, 16.2 51, 17 49.9, 18.4 49.1, 20.3 48.7, 22.2 48.9, 23.7 49.75, 24.8 51, 24.8 52, 24 52, 23.1 51.1, 21.9 50.3, 21.3 50.1, 20.5 49.78, 19.7 49.86, 18.7 50.3, 17.5 51.3, 16.9 52.3',
    corners: '20.3 52.1',
    closed: 'scaleY(-0.95)',
  },
  {
    body: '26 36.7, 28.3 34.1, 29.2 31.9, 31.7 29.3, 33.4 28.6, 35.4 29, 38.5 31.5, 40 34.4, 40.8 38.2, 40.3 40.1, 38.9 41.6, 36.4 42.3, 33.5 42.4, 30.7 41.9, 28.7 39.9, 27.8 38.4',
    feet: '34 41.6',
    lean: 'rotate(-3deg)',
    glance: 'translate(1.7%, 0.4%)',
    eye: '29.2 35.3, 30.4 33.3, 32 32, 34 31.4, 36 31.95, 37.6 33.3, 38.9 35.5, 37.9 35.5, 36 36.2, 34 36.5, 32 36.3, 30.1 35.4',
    pupil: '32.3 34.4, 32.6 33.4, 33.5 32.8, 34.4 32.8, 35.3 33.6, 35.5 34.8, 34.9 35.8, 33.8 36.1, 32.7 35.6',
    upperLid:
      '29.2 35.3, 30.4 33.3, 32 32, 34 31.4, 36 31.95, 37.6 33.3, 38.9 35.5, 37.9 35.5, 36.6 33.8, 35.3 32.9, 34.4 32.65, 33.5 32.65, 32.5 32.95, 31.4 33.8, 30.1 35.4',
    corners: '34 35.4',
    closed: 'scaleY(-0.48)',
  },
  {
    body: '60.1 38.3, 61.3 34.4, 63.4 30.4, 65.2 25.4, 67.3 20.8, 68.9 18.9, 71.6 18.8, 73.6 20.4, 74.4 21.5, 77.1 22.8, 80.1 25.1, 81.6 27.9, 81.1 29.3, 76.1 31.2, 76 34, 74 38.1, 71.1 40.6, 67 41.5, 62.4 41',
    feet: '67.5 40.5',
    lean: 'rotate(3deg)',
    glance: 'translate(-1.4%, 0.4%)',
    eye: '66.7 26.2, 67.7 24.1, 68.9 22.6, 70.5 21.9, 72.2 22.6, 73.3 23.8, 74.4 26.2, 73.6 26.2, 72.4 27, 70.5 27.42, 68.7 27, 67.5 26.2',
    pupil:
      '69.1 25.3, 69.25 24, 69.9 23.6, 71.2 23.65, 71.8 24.3, 71.95 25.8, 71.4 27.1, 70.5 27.4, 69.6 27.1, 69.2 26.3',
    upperLid:
      '66.7 26.2, 67.7 24.1, 68.9 22.6, 70.5 21.9, 72.2 22.6, 73.3 23.8, 74.4 26.2, 73.6 26.2, 72.8 24.6, 71.9 23.75, 71.2 23.45, 69.9 23.45, 69.1 23.9, 68.3 24.8, 67.5 26.2',
    corners: '70.5 26.2',
    closed: 'scaleY(-0.46)',
  },
  {
    body: '67.6 59.5, 68.3 57, 75.4 52, 78 50.3, 80.2 49.7, 82.5 50.4, 84.1 52, 87.8 54.3, 84.1 57.5, 81.2 60.6, 77.6 61.9, 73 62.4, 69.9 62, 68.1 61',
    feet: '75.5 61.5',
    lean: 'rotate(3deg)',
    glance: 'translate(-1.3%, 0)',
    eye: '76.4 54.2, 77.6 52.5, 78.9 51.6, 80.3 51.25, 81.6 51.6, 82.8 52.8, 83.4 54.2, 82.6 54.2, 81.6 55, 80.1 55.37, 78.5 55, 77.4 54.2',
    pupil: '78.95 53.7, 79.25 52.8, 79.9 52.38, 80.7 52.38, 81.35 52.9, 81.5 53.8, 81 55, 80.1 55.35, 79.2 54.8',
    upperLid:
      '76.4 54.2, 77.6 52.5, 78.9 51.6, 80.3 51.25, 81.6 51.6, 82.8 52.8, 83.4 54.2, 82.6 54.2, 82 53.3, 81.2 52.65, 80.7 52.33, 79.9 52.33, 79.2 52.7, 78.4 53.3, 77.4 54.2',
    corners: '80 54.2',
    closed: 'scaleY(-0.64)',
  },
];

const NOD = 780;
const nodStart = (index: number) => 900 + index * 270;

const nod = (lean: string) => [
  { transform: 'none' },
  { transform: 'scale(0.98, 1.05)', offset: 0.18 },
  { transform: `scale(1.05, 0.88) ${lean}`, offset: 0.42 },
  { transform: 'scale(0.98, 1.04)', offset: 0.68 },
  { transform: 'scale(1.01, 0.985)', offset: 0.86 },
  { transform: 'none' },
];

/** At the bottom of the nod */
const blink = (closed: string) => [
  { transform: 'none' },
  { transform: 'none', offset: 0.22 },
  { transform: closed, offset: 0.36 },
  { transform: closed, offset: 0.52 },
  { transform: 'none', offset: 0.68 },
  { transform: 'none' },
];

/** Looks at the money in the middle, until the eye is closed */
const look = (glance: string) => [
  { transform: 'none' },
  { transform: glance, offset: 0.25 },
  { transform: glance, offset: 0.98 },
  { transform: 'none' },
];

export const NoddingBirds = ({ className }: { className?: string }) => (
  <AnimatedIllustration
    src="/static/images/how-it-works/moneyManagement-illustration.png"
    width={555}
    height={452}
    alt="Hassle-free money management"
    className={className}
  >
    <Cutout src={PAINT} />
    <Cutout without={BIRDS.map(bird => bird.body)} />
    {BIRDS.map(({ body, feet, lean, glance, eye, pupil, upperLid, corners, closed }, index) => {
      const timing = { duration: NOD, delay: nodStart(index) };
      return (
        <Move key={feet} joint={feet} keyframes={nod(lean)} timing={timing}>
          <Cutout src={INK} outline={body} without={[eye]} />
          <Move keyframes={look(glance)} timing={{ duration: nodStart(index) + NOD * 0.44 }}>
            <Move joint={corners} keyframes={blink('scaleY(0)')} timing={timing}>
              <Cutout src={INK} outline={pupil} />
            </Move>
          </Move>
          <Move joint={corners} keyframes={blink(closed)} timing={timing}>
            <Cutout src={INK} outline={upperLid} />
          </Move>
        </Move>
      );
    })}
  </AnimatedIllustration>
);
