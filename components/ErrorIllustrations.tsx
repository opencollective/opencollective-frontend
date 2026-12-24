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
const Prop = ({ src, className }: { src: string; className: string }) => (
  <Image
    src={`/static/images/error-pages/${src}`}
    alt=""
    width={72}
    height={72}
    unoptimized
    loading="eager"
    draggable={false}
    className={className}
  />
);

/**
 * 404: a bird looks for the page with a spyglass, while the page floats around right behind it.
 */
export const NotFoundIllustration = ({ className }: { className?: string }) => {
  const { sceneRef, eyeRef } = useGaze();
  return (
    <div ref={sceneRef} role="img" aria-label="404" className={cn('error-scene error-scene-not-found', className)}>
      <Layer src="sea.webp" className="not-found-sea" />
      <div className="error-scene-layer not-found-boat">
        <div className="error-scene-layer not-found-light">
          <Layer src="light.webp" />
          <Layer src="404.svg" className="not-found-code" />
        </div>
        <Layer src="boat.webp" />
        <Layer isInk src="sailor.svg" />
        <div ref={eyeRef} className="error-scene-layer error-scene-blink not-found-eye">
          <Layer isInk src="sailor-eye.svg" />
          <div className="error-scene-layer error-scene-gaze">
            <Layer isInk src="sailor-pupil.svg" className="error-scene-idle not-found-pupil" />
          </div>
        </div>
      </div>
      <Layer src="page-ripples.svg" className="not-found-ripples" />
      <Layer src="page.svg" className="not-found-page" />
    </div>
  );
};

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
