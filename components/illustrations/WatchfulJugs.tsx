import React from 'react';
import { useInView } from 'react-intersection-observer';

import { canPlayDecorativeAnimations } from '@/lib/animations';
import { cn } from '@/lib/utils';

import Image from '../Image';

import { AnimatedIllustration, Cutout, Move } from './AnimatedIllustration';
import { lookAt } from './lookAt';

const SIZE = { width: 558, height: 418 };
/** What's behind the pupils */
const EMPTY_EYES = '/static/images/how-it-works/transparentByDesign-behind.webp';
const PUPILS = '/static/images/how-it-works/transparentByDesign-pupils.webp';

const BIG_JUG = { x: 60, y: 40 };
const SMALL_JUG = { x: 16, y: 68 };
const EYES = [
  { x: 59.8, y: 40, left: 6, right: 3.2, vertical: 1.4, friend: SMALL_JUG },
  { x: 43.5, y: 29, left: 3.2, right: 3.3, vertical: 0.6, friend: SMALL_JUG },
  { x: 15.8, y: 68, left: 3.3, right: 4.2, vertical: 1, friend: BIG_JUG },
  { x: 27, y: 58.9, left: 2.5, right: 2.3, vertical: 0.15, friend: BIG_JUG },
];

type Eye = (typeof EYES)[number];

/** All together to the right, then at the other jug */
const lookAround = (eye: Eye) => [
  { transform: 'none' },
  { transform: lookAt({ x: 200, y: 40 }, eye), offset: 0.12 },
  { transform: lookAt({ x: 200, y: 40 }, eye), offset: 0.36 },
  { transform: lookAt(eye.friend, eye), offset: 0.48 },
  { transform: lookAt(eye.friend, eye), offset: 0.86 },
  { transform: 'none' },
];

/** A box around the pupil: the picture has the four of them */
const cutPupil = ({ x, y }: Eye) => `${x - 4} ${y - 5}, ${x + 4} ${y - 5}, ${x + 4} ${y + 5}, ${x - 4} ${y + 5}`;

const canFollowMouse = () =>
  canPlayDecorativeAnimations() && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

const subscribeToNothing = () => () => {};

/** Covers the eyes of the still picture as soon as the mouse moves. Only rendered while they are on screen. */
const EyesFollowingMouse = () => {
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const eyes = ref.current!;
    const pictures = Array.from(eyes.querySelectorAll('img'));
    const pupils = pictures.slice(1);
    const listeners = new AbortController();

    const follow = (event: PointerEvent) => {
      const { left, top, width, height } = eyes.getBoundingClientRect();
      const mouse = { x: ((event.clientX - left) / width) * 100, y: ((event.clientY - top) / height) * 100 };
      EYES.forEach((eye, index) => {
        pupils[index].style.transform = lookAt(mouse, eye);
      });
      eyes.style.opacity = '1';
    };
    const rest = () => pupils.forEach(pupil => (pupil.style.transform = 'none'));

    // Wait for all the pictures, to not show an eye without its pupil. If one fails to load, keep the still picture.
    Promise.all(pictures.map(picture => picture.decode())).then(
      () => {
        const options = { passive: true, signal: listeners.signal };
        window.addEventListener('pointermove', follow, options);
        document.documentElement.addEventListener('pointerleave', rest, options);
      },
      () => {},
    );
    return () => listeners.abort();
  }, []);

  return (
    <div ref={ref} aria-hidden className="absolute inset-0 opacity-0">
      <Image src={EMPTY_EYES} alt="" {...SIZE} loading="eager" className="absolute inset-0 w-full" />
      {EYES.map(eye => (
        <Image
          key={eye.x}
          src={PUPILS}
          alt=""
          {...SIZE}
          loading="eager"
          className="absolute inset-0 w-full transition-transform duration-200 ease-out"
          style={{ clipPath: `circle(5% at ${eye.x}% ${eye.y}%)` }}
        />
      ))}
    </div>
  );
};

/**
 * There are many eyes on the money: they follow the mouse. On touch screens, they look around then at each other.
 */
export const WatchfulJugs = ({ className }: { className?: string }) => {
  const isFollowingMouse = React.useSyncExternalStore(subscribeToNothing, canFollowMouse, () => false);
  const { ref, inView } = useInView({ skip: !isFollowingMouse });

  // `pointer-events-none`: they are already busy with the mouse, hovering them must not start the other scene
  return (
    <div ref={ref} className={cn('relative', isFollowingMouse && 'pointer-events-none', className)}>
      <AnimatedIllustration
        src="/static/images/how-it-works/transparentByDesign-illustration.png"
        {...SIZE}
        alt="Transparent by design"
        autoPlay={!isFollowingMouse}
      >
        <Cutout />
        <Cutout src={EMPTY_EYES} />
        {EYES.map((eye, index) => (
          <Move key={eye.x} keyframes={lookAround(eye)} timing={{ duration: 2700, delay: 200 + index * 80 }}>
            <Cutout src={PUPILS} outline={cutPupil(eye)} />
          </Move>
        ))}
      </AnimatedIllustration>
      {inView && <EyesFollowingMouse />}
    </div>
  );
};
