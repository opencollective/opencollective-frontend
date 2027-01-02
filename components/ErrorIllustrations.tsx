import React from 'react';
import Image from 'next/image';

import { cn } from '../lib/utils';

/** How long the bird keeps looking at a cursor that stopped moving */
const GAZE_TIMEOUT = 2500;

/**
 * Makes the bird look at the cursor, by setting `--gaze-x` and `--gaze-y` (from -1 to 1) on the scene.
 * Everything else is animated in CSS, to keep working when the page crashed before hydration.
 */
const useGaze = () => {
  const sceneRef = React.useRef<HTMLDivElement>(null);
  const eyeRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    let timeout: ReturnType<typeof setTimeout>;
    const stopGazing = () => {
      sceneRef.current?.removeAttribute('data-gazing');
      sceneRef.current?.style.removeProperty('--gaze-x');
      sceneRef.current?.style.removeProperty('--gaze-y');
    };
    const onPointerMove = (event: PointerEvent) => {
      const scene = sceneRef.current;
      const eye = eyeRef.current;
      if (!scene || !eye || event.pointerType === 'touch') {
        return;
      }

      // Layers cover the whole scene, the position of the eye is given by its transform origin
      const rect = scene.getBoundingClientRect();
      const [originX, originY] = getComputedStyle(eye).transformOrigin.split(' ').map(parseFloat);
      const deltaX = event.clientX - (rect.left + originX);
      const deltaY = event.clientY - (rect.top + originY);
      // Look further to the side as the cursor gets away, up to the width of the scene
      const strength = Math.min(1, Math.hypot(deltaX, deltaY) / (rect.width / 2));
      const angle = Math.atan2(deltaY, deltaX);
      scene.style.setProperty('--gaze-x', (Math.cos(angle) * strength).toFixed(2));
      scene.style.setProperty('--gaze-y', (Math.sin(angle) * strength).toFixed(2));
      scene.setAttribute('data-gazing', '');
      clearTimeout(timeout);
      timeout = setTimeout(stopGazing, GAZE_TIMEOUT);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      clearTimeout(timeout);
    };
  }, []);

  return { sceneRef, eyeRef };
};

/**
 * A layer of the scene. All layers share the same canvas, see `error-illustrations.css`.
 * Set `isInk` for lines drawn directly on the page background, they turn white in dark mode.
 */
const Layer = ({ src, className, isInk }: { src: string; className?: string; isInk?: boolean }) => (
  <Image
    src={`/static/images/error-pages/${src}`}
    alt=""
    fill
    unoptimized
    loading="eager"
    draggable={false}
    className={cn('error-scene-layer', isInk && 'dark:invert', className)}
  />
);

/** Part of the scene that has its own canvas, positioned in CSS */
const Prop = ({ src, className, style }: { src: string; className: string; style?: React.CSSProperties }) => (
  <Image
    src={`/static/images/error-pages/${src}`}
    alt=""
    width={72}
    height={72}
    unoptimized
    loading="eager"
    draggable={false}
    className={className}
    style={style}
  />
);

/** Position of the bird prints on the canvas, in the order they are made */
const TRACKS = [
  { x: 54, y: 304, angle: 107 },
  { x: 117, y: 297, angle: 92 },
  { x: 177, y: 317, angle: 90 },
  { x: 235, y: 289, angle: 77 },
  { x: 298, y: 301, angle: 88 },
  { x: 357, y: 277, angle: 88 },
  { x: 414, y: 307, angle: 112 },
  { x: 477, y: 319, angle: 133 },
  { x: 473, y: 376, angle: -143 },
  { x: 438, y: 427, angle: -118 },
  { x: 378, y: 408, angle: -67 },
  { x: 315, y: 392, angle: -40 },
  { x: 328, y: 328, angle: 13 },
  { x: 319, y: 265, angle: 10 },
  { x: 362, y: 218, angle: 41 },
  { x: 387, y: 160, angle: 39 },
];

/** The print where the trail comes across itself */
const CROSSING_INDEX = 12;

/** When a print is made, in seconds. The walker hesitates when it meets its own trail. */
const getTrackDelay = (index: number) => 0.22 * index + (index >= CROSSING_INDEX ? 0.6 : 0);

/**
 * 404: a trail that wanders, comes across itself, and stops where a feather lands. It is symbolic on purpose: visitors
 * don't need to know what a "404" is.
 */
export const NotFoundIllustration = ({ className }: { className?: string }) => (
  <div aria-hidden className={cn('error-scene error-scene-not-found', className)}>
    <Layer src="wash.webp" className="not-found-wash" />
    <div className="error-scene-layer">
      {TRACKS.map(({ x, y, angle }, index) => (
        <Prop
          key={`${x}-${y}`}
          src="track.svg"
          className="not-found-track"
          style={
            {
              '--x': x,
              '--y': y,
              '--angle': `${angle}deg`,
              '--delay': `${getTrackDelay(index).toFixed(2)}s`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
    <Prop src="feather.svg" className="not-found-feather" />
  </div>
);

/**
 * 500 and other unexpected errors: a bird waits for the storm to pass, when a loose nut falls from the cloud.
 *
 * `application-error.html` has a copy of this markup (checked in `ErrorIllustrations.test.tsx`).
 */
export const UnexpectedErrorIllustration = ({ className }: { className?: string }) => {
  const { sceneRef, eyeRef } = useGaze();
  return (
    <div ref={sceneRef} aria-hidden className={cn('error-scene error-scene-unexpected', className)}>
      <Layer src="puddle.webp" className="unexpected-puddle" />
      <div className="error-scene-layer">
        <Prop src="drop.webp" className="unexpected-drop" />
        <Prop src="drop.webp" className="unexpected-drop" />
        <Prop src="drop.webp" className="unexpected-drop" />
      </div>
      <div className="error-scene-layer unexpected-startle">
        <Layer isInk src="storm-bird.svg" />
        <div ref={eyeRef} className="error-scene-layer error-scene-blink unexpected-eye">
          <Layer isInk src="storm-bird-eye.svg" />
          <div className="error-scene-layer error-scene-gaze">
            <Layer isInk src="storm-bird-pupil.svg" className="error-scene-idle unexpected-pupil" />
          </div>
        </div>
        <Layer isInk src="umbrella.svg" className="unexpected-umbrella" />
      </div>
      <Prop src="nut.svg" className="unexpected-nut" />
      <Layer src="cloud.webp" className="unexpected-cloud" />
    </div>
  );
};
