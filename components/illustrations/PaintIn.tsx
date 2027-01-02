import React from 'react';

import { canPlayDecorativeAnimations } from '@/lib/animations';

/** Uncovers the content from left to right, with the soft edge of a wet brush */
const brush = {
  maskImage: 'linear-gradient(100deg, #000 45%, transparent 55%)',
  maskSize: '300% 100%',
  maskRepeat: 'no-repeat',
};
const paint = [
  { ...brush, maskPosition: '90% 0' }, // Just outside
  { ...brush, maskPosition: '0% 0' },
];

/**
 * Paints a brush stroke or a watercolor background the first time it's scrolled into view.
 *
 * `children` are rendered already painted by default. They stay that way if they are on screen when the page loads, or
 * for people who prefer reduced motion.
 */
export const PaintIn = ({
  duration = 1000,
  delay = 0,
  className,
  children,
}: {
  duration?: number;
  delay?: number;
  className?: string;
  children: React.ReactNode;
}) => {
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const element = ref.current!;
    const isBelowTheFold = element.getBoundingClientRect().top > window.innerHeight;
    if (isBelowTheFold && canPlayDecorativeAnimations()) {
      // Wait on the first frame, where nothing is painted yet
      const animation = element.animate(paint, {
        duration,
        delay,
        easing: 'cubic-bezier(0.3, 0, 0.3, 1)',
        fill: 'backwards',
      });
      animation.pause();
      const observer = new IntersectionObserver(
        ([{ isIntersecting }]) => {
          if (isIntersecting) {
            observer.disconnect();
            const pictures = Array.from(element.querySelectorAll('img'));
            Promise.allSettled(pictures.map(picture => picture.decode())).then(() => {
              if (animation.playState === 'paused') {
                animation.play();
              }
            });
          }
        },
        { rootMargin: '0px 0px -25%' },
      );
      observer.observe(element);
      return () => {
        observer.disconnect();
        animation.cancel();
      };
    }
  }, [duration, delay]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
};
