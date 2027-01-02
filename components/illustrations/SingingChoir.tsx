import React from 'react';

import { AnimatedIllustration, Cutout, Move } from './AnimatedIllustration';

const timing = { duration: 4700 };

/** They sing one after the other, starting at their `solo`, then all together from the chord to the cut */
const CHORD = 0.59;
const CUT = 0.83;

/** They hold each other, so they all lean together towards the one who sings */
const lean = [
  { transform: 'none' },
  { transform: 'skewX(-1.5deg)', offset: 0.07 },
  { transform: 'skewX(3deg)', offset: 0.17 },
  { transform: 'skewX(0.5deg)', offset: 0.3 },
  { transform: 'skewX(-3deg)', offset: 0.43 },
  { transform: 'scaleY(0.97)', offset: CHORD - 0.02 },
  { transform: 'scaleY(1.04)', offset: CHORD + 0.05 },
  { transform: 'scaleY(1.03)', offset: CUT },
  { transform: 'scaleY(0.98)', offset: CUT + 0.05 },
  { transform: 'none', offset: CUT + 0.11 },
  { transform: 'none' },
];

const stretch = (solo: number) => [
  { transform: 'none' },
  { transform: 'scaleY(0.98)', offset: solo },
  { transform: 'scaleY(1.04)', offset: solo + 0.05 },
  { transform: 'scaleY(1.03)', offset: solo + 0.14 },
  { transform: 'none', offset: solo + 0.2 },
  { transform: 'none' },
];

const openBeak = (angle: number, solo: number) => [
  { transform: 'none' },
  { transform: 'none', offset: solo },
  { transform: `rotate(${angle}deg)`, offset: solo + 0.04 },
  { transform: `rotate(${angle * 0.6}deg)`, offset: solo + 0.08 },
  { transform: `rotate(${angle}deg)`, offset: solo + 0.12 },
  { transform: 'none', offset: solo + 0.17 },
  { transform: 'none', offset: CHORD },
  { transform: `rotate(${angle * 1.1}deg)`, offset: CHORD + 0.05 },
  { transform: `rotate(${angle * 0.8}deg)`, offset: CHORD + 0.11 },
  { transform: `rotate(${angle * 1.1}deg)`, offset: CHORD + 0.17 },
  { transform: `rotate(${angle * 0.9}deg)`, offset: CUT },
  { transform: 'none', offset: CUT + 0.03 },
  { transform: 'none' },
];

const singers = [
  {
    solo: 0.09,
    feet: '28 89',
    body: '25.4 58, 23.7 62.5, 23.5 63.5, 22.7 65.2, 22.1 67, 21.9 68.3, 21.9 69.2, 21 69.5, 21 78, 24.6 83.5, 23.6 89, 25.2 90.7, 31.5 90.7, 31.9 87, 30 81.7, 31.6 78, 31.8 75.9, 33 75.8, 33.7 74.6, 33.2 71.3, 31.5 62.1, 28 58',
    beak: [
      {
        joint: '23.7 63.1',
        tip: '19.7 62.5',
        angle: 18,
        outline: '19.2 61.5, 23.3 61.8, 23.7 62.5, 23.5 63.5, 23.2 63.8, 20.2 63.4, 20 63.5, 19.5 63.5, 19.1 62.9',
        inside: '19.5 61.9, 23.3 61.9, 23.7 62.5, 23.5 63.5, 23 63.6, 19.6 62.8',
        fold: 27,
      },
      {
        joint: '22 68.8',
        tip: '19.3 63.9',
        angle: -14,
        outline: '18.7 63.1, 19.5 63.5, 20 63.5, 20 64.1, 19.7 64.2, 21.9 68.3, 21.9 69.2, 21.5 69.4, 18.6 64.8',
        inside: '18.9 64, 19.6 64, 21.9 68.3, 21.9 69.2, 21.5 69.2, 18.8 64.6',
        fold: -29,
      },
    ],
  },
  {
    solo: 0.22,
    feet: '39 89',
    body: '35.3 64.7, 33.2 71.3, 33.7 74.6, 33 75.8, 32.6 76.1, 34 82, 34.4 91.3, 43.3 91.3, 43.3 87.5, 41.3 83.5, 42.6 78, 42 73.3, 41.7 72.1, 41.1 69, 40.7 67.9, 40.4 67.4, 39.3 66, 38.3 65.7, 37.7 65.5, 37.4 64.7',
    beak: [
      {
        joint: '38 65.7',
        tip: '40.4 60.5',
        angle: -16,
        outline: '40 59.4, 41 59.6, 40.9 60.9, 40.5 61.4, 40.3 61.6, 38.3 65.7, 37.7 65.5, 37.4 64.7',
        inside: '40.1 59.8, 40.6 60.3, 40.5 60.9, 38.3 65.7, 37.7 65.5',
        fold: -21,
      },
      {
        joint: '40.9 68',
        tip: '41.4 61.3',
        angle: 14,
        outline:
          '40.9 60.9, 41.3 60.3, 42.1 61, 41.2 67.4, 41 67.9, 40.7 67.9, 40.6 67.4, 40.9 62.5, 40.3 61.6, 40.5 61.4',
        inside: '41.1 61, 41.9 61, 41.2 67.4, 41 67.9, 40.7 67.9, 40.6 67.4',
        fold: 21,
      },
    ],
  },
  {
    solo: 0.35,
    feet: '52 89',
    body: '48.2 51.1, 41.3 66.9, 41.2 67.4, 41 67.9, 40.8 68.2, 41 68.5, 42 73, 49.4 80.7, 46.8 88.8, 47.1 91.2, 55.6 91.2, 57.1 88.4, 54.5 80.1, 57.6 77.9, 58 66.3, 56.1 60, 55.8 59.3, 55.5 57.8, 54.9 56.3, 54.1 54.9, 53.2 53.9, 52.8 53.1, 53.8 51.5',
    beak: [
      {
        joint: '53 53.5',
        tip: '58.3 51.7',
        angle: -18,
        outline: '53.8 51.5, 57.8 50.4, 59.1 51.1, 58.6 52.6, 58.3 52.7, 57.7 52.8, 54.5 53.7, 53.2 53.9, 52.8 53.1',
        inside: '52.8 53.1, 54 52.3, 57.8 50.9, 58.5 51.4, 58.3 52.1, 54.5 53.7, 53.2 53.9',
        fold: -25,
      },
      {
        joint: '55.8 59.6',
        tip: '58.9 53.1',
        angle: 14,
        outline:
          '57.7 52.8, 58.3 52.7, 58.6 52.6, 59.5 52.3, 59.4 54.6, 56.1 60, 55.8 59.3, 58 55, 58.5 53.6, 57.7 53.6',
        inside: '58.7 53.1, 59.3 53.1, 59.4 54.6, 56.1 60, 55.8 59.3, 58 55, 58.6 53.9',
        fold: 26,
      },
    ],
  },
];

/** The note floats away, then a new one flies from the beak of the singer to the clouds */
const flyFrom = ({ beak, solo }: { beak: string; solo: number }) => [
  { transform: 'none', opacity: 1, easing: 'ease-in' },
  { transform: 'translate(0.5%, -6%) rotate(8deg)', opacity: 0, offset: 0.07 },
  { transform: `translate(${beak}) scale(0.2) rotate(-40deg)`, opacity: 0, offset: 0.08 },
  { transform: `translate(${beak}) scale(0.2) rotate(-40deg)`, opacity: 0, offset: solo + 0.02, easing: 'ease-out' },
  { opacity: 1, offset: solo + 0.06 },
  { transform: 'translateY(-2%) rotate(9deg)', offset: solo + 0.2 },
  { transform: 'translateY(0.5%) rotate(-5deg)', offset: solo + 0.28 },
  { transform: 'none', opacity: 1, offset: solo + 0.36 },
  { transform: 'none', opacity: 1 },
];

const dance = (direction: number) => [
  { transform: 'none' },
  { transform: 'none', offset: CHORD },
  { transform: `translateY(-3%) rotate(${direction * 10}deg)`, offset: CHORD + 0.07 },
  { transform: `translateY(0.5%) rotate(${direction * -8}deg)`, offset: CHORD + 0.15 },
  { transform: `translateY(-2%) rotate(${direction * 6}deg)`, offset: CHORD + 0.23 },
  { transform: 'none', offset: 0.93 },
  { transform: 'none' },
];

const notes = [
  {
    center: '16.4 29',
    sungBy: { solo: 0.09, beak: '2.8%, 33%' },
    outline:
      '16.1 22.5, 15.7 22.9, 14.8 29.5, 14.2 28.8, 13.7 28.7, 13.4 29.9, 14.4 31.3, 14.9 31.2, 16.2 23.7, 17.8 26.3, 18.8 27.1, 17.6 32.6, 16.9 32, 16.4 32, 16.1 32.5, 16.3 33.6, 17 34.6, 17.5 34.8, 18.4 32, 19.3 26.6, 17.3 24.1, 16.5 22.5',
  },
  {
    center: '27 31',
    outline:
      '27.4 25.7, 27 25.7, 26.9 26.4, 26.2 27.2, 24 28.2, 25.5 35.1, 24.6 35.4, 24.6 36.1, 25.4 36.8, 26.2 36.4, 26.2 35.4, 24.8 29, 26.2 28.4, 27.2 27.4, 27.8 29.8, 29 33.1, 28.5 33.5, 28.2 34, 28.3 34.6, 28.6 35, 29.1 34.9, 29.8 34, 29.6 32.6, 28.4 29.7',
  },
  {
    center: '38.2 21.3',
    sungBy: { solo: 0.22, beak: '3%, 37%' },
    outline:
      '38.6 16.7, 37.8 18, 37.1 18.3, 37 19, 38.5 23.9, 37.8 24.3, 37.7 24.9, 38.3 25.6, 39.3 25.8, 39.5 24.6, 38.8 23.1, 37.8 19.2, 38.9 17.5, 38.9 16.9',
  },
  {
    center: '52.2 26.2',
    outline:
      '52.8 20.5, 52.4 20.8, 52.2 22.3, 50.9 23.4, 50.9 24.3, 52.8 29.5, 51.5 30.4, 51.5 31.2, 52 31.9, 53.2 31.5, 53.6 30.4, 53.5 29.3, 51.6 23.8, 53 22.1, 53.1 21',
  },
  {
    center: '57.4 34.7',
    sungBy: { solo: 0.35, beak: '1.6%, 16%' },
    outline:
      '55.9 30.2, 55.6 30.7, 55.8 35.6, 55.1 35.6, 54.9 36.5, 56.3 37.9, 56.6 37.3, 56.5 31.7, 58.2 32.3, 58.9 37.6, 57.9 37.7, 57.8 38.6, 58.4 39.2, 59.7 39.1, 59.8 38.1, 58.9 31.9',
  },
  {
    center: '82 34',
    outline:
      '81.4 29.4, 80.8 34.5, 80.1 34.4, 79.9 35.3, 80.6 36.3, 81 36, 81.7 30.7, 83.1 31.9, 83.3 32.4, 82.8 36.6, 82 36.5, 81.9 36.9, 82.2 38, 83 38.5, 83.2 38.1, 83.2 36.4, 83.9 31.3',
  },
];

/** The conductor gives the start of each solo, raises everyone for the chord, holds it, and cuts it. 1 is up, -1 is down. */
const gestures = [
  [0.05, 0.8],
  [0.1, -0.6],
  [0.17, 0.5],
  [0.23, -0.6],
  [0.3, 0.5],
  [0.36, -0.6],
  [0.5, 1],
  [CHORD, -0.6],
  [CHORD + 0.07, 0.8],
  [CHORD + 0.1, 0.6],
  [CHORD + 0.13, 0.8],
  [CHORD + 0.16, 0.6],
  [CUT - 0.05, 0.9],
  [CUT, -1],
  [CUT + 0.07, 0.2],
  [CUT + 0.13, 0],
];
const conduct = (getPose: (energy: number) => string) => [
  { transform: 'none' },
  ...gestures.map(([offset, energy]) => ({ offset, transform: getPose(energy) })),
  { transform: 'none' },
];
const conductor = {
  body: conduct(energy => `scaleY(${1 + energy * 0.04}) skewX(${energy * -1.5}deg)`),
  leftWing: conduct(energy => `rotate(${energy * 9}deg)`),
  leftBaton: conduct(energy => `rotate(${energy * 9}deg)`),
  rightWing: conduct(energy => `rotate(${energy * 5}deg)`),
  rightBaton: conduct(energy => `rotate(${energy * 28}deg)`),
};

export const SingingChoir = ({ className }: { className?: string }) => (
  <AnimatedIllustration
    src="/static/images/sign-in-illustration.png"
    width={624}
    height={402}
    alt=""
    className={className}
  >
    <Cutout src="/static/images/sign-in-illustration-behind.webp" />
    <Cutout outline="0 0, 100 0, 100 47, 0 47" without={notes.map(note => note.outline)} />
    {notes.map(({ outline, center, sungBy }, i) => (
      <Move key={center} joint={center} keyframes={dance(i % 2 ? -1 : 1)} timing={timing}>
        {sungBy ? (
          <Move joint={center} keyframes={flyFrom(sungBy)} timing={timing}>
            <Cutout outline={outline} />
          </Move>
        ) : (
          <Cutout outline={outline} />
        )}
      </Move>
    ))}
    <Move joint="39 89" keyframes={lean} timing={timing}>
      {singers.map(({ solo, feet, body, beak }) => (
        <Move key={feet} joint={feet} keyframes={stretch(solo)} timing={timing}>
          <Cutout outline={body} />
          {beak.map(({ joint, tip, angle, outline, inside, fold }) => (
            <Move key={joint} joint={joint} keyframes={openBeak(angle, solo)} timing={timing}>
              <Cutout outline={outline} />
              {/* The inner line of the open beak is a copy of the outer one, that unfolds from it */}
              <Move
                isProp
                joint={tip}
                keyframes={openBeak(fold, solo).map(pose => ({ ...pose, opacity: pose.transform === 'none' ? 0 : 1 }))}
                timing={timing}
              >
                <Cutout outline={inside} />
              </Move>
            </Move>
          ))}
        </Move>
      ))}
    </Move>
    <Cutout outline="62.5 71.6, 58.1 72.8, 57.2 75.9, 57.9 83.5, 61.5 83.3, 60.2 90.4, 66.5 87.8, 63.3 82.6, 66 81, 66 79.8, 65.6 79.5, 62.9 74.5, 63.4 72.6" />
    <Move joint="73.5 88" keyframes={conductor.body} timing={timing}>
      <Cutout outline="64.5 65.9, 65.7 69.9, 66.3 70.7, 67 71, 70.4 70, 73.8 67.9, 76.5 74.3, 74.3 80.3, 67.9 80.2, 66 76.4, 65.7 75.8, 65.3 75.5, 65.3 77, 66 79.8, 66 81, 68.3 89.8, 78.2 89.3, 78.8 87.1, 76 84.7, 77.8 75.1, 77.6 73.5, 76.3 68, 75.9 66.7, 73.2 61.2, 65 64.1" />
      <Move joint="68.4 75" keyframes={conductor.leftWing} timing={timing}>
        <Move joint="63.8 71" keyframes={conductor.leftBaton} timing={timing}>
          <Cutout outline="62.7 58.7, 63.6 70, 64.1 70, 64.5 59" />
          <Cutout outline="63.5 72.2, 63.1 76, 64.6 76, 64.1 73.2, 63.9 72.4" />
        </Move>
        <Cutout outline="62.8 69, 63 72, 64.1 73.8, 65.3 75.4, 65.6 75.8, 66 76.4, 66.6 78.2, 67.9 79, 69.8 71.5, 67 70.9, 66.3 70.5, 65.2 69.7, 64.3 69.6, 63.5 69.7" />
      </Move>
      <Move joint="77 71" keyframes={conductor.rightWing} timing={timing}>
        <Cutout outline="76.9 62.3, 77.3 63, 77 64, 76 66.2, 75.9 67.4, 76.1 68.3, 76.6 68.3, 77.5 72.4, 77.3 74, 77.4 74.6, 77.7 75, 79.6 67.4, 78.6 62.3" />
        <Move joint="77.1 63.6" keyframes={conductor.rightBaton} timing={timing}>
          <Cutout outline="71.2 54.6, 71.1 56.7, 76 64.3, 77.2 63.9, 77.4 63.2, 72.6 54.9" />
        </Move>
      </Move>
    </Move>
  </AnimatedIllustration>
);
