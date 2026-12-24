import React from 'react';
import { useInView } from 'react-intersection-observer';

import { canPlayDecorativeAnimations } from '@/lib/animations';
import { cn } from '@/lib/utils';

import Image from '../Image';

type Picture = Pick<React.ComponentProps<typeof Image>, 'src' | 'width' | 'height' | 'sizes'>;

const PuppetContext = React.createContext<{ picture: Picture; isPlaying: boolean } | null>(null);

const usePuppet = () => {
  const context = React.useContext(PuppetContext);
  if (!context) {
    throw new Error('<Cutout> and <Move> must be used inside an <AnimatedIllustration>');
  }
  return context;
};

/** `12 30, 45.5 60` => `12% 30%, 45.5% 60%` */
const toPercentages = (coordinates: string) => coordinates.replace(/[\d.]+/g, '$&%');

const WHOLE_PICTURE = '0 0, 100 0, 100 100, 0 100';

const toClipPath = (outline: string, holes: string[]) => {
  const firstPoint = (shape: string) => shape.split(',')[0];
  const start = firstPoint(outline);
  // Go around each hole, then back to the start by the same way: the round trip has no thickness, only the hole remains
  const path = [outline, start, ...holes.flatMap(hole => [hole, firstPoint(hole), start])].join(', ');
  return `polygon(evenodd, ${toPercentages(path)})`;
};

/**
 * A piece of the illustration, cut out with scissors.
 */
export const Cutout = ({
  outline = WHOLE_PICTURE,
  without = [],
  isOpaque,
  src,
}: {
  /** Where to cut, as `x y` points in % of the picture. Takes the whole picture when omitted. */
  outline?: string;
  /**
   * Outlines of the pieces to remove, usually because they are moving on their own. They must not overlap, nor stick
   * out of `outline`: where they do, the picture is painted instead of removed.
   */
  without?: string[];
  /** The white of the paper is transparent in our pictures: set this to hide what passes behind this piece. */
  isOpaque?: boolean;
  /** To cut from another picture, e.g. a retouched one that shows what's behind a moving part. */
  src?: string;
}) => {
  const { picture } = usePuppet();
  return (
    <Image
      {...picture}
      src={src ?? picture.src}
      alt=""
      loading="eager"
      className={cn('absolute inset-0 w-full', isOpaque && 'bg-white')}
      style={{ clipPath: toClipPath(outline, without) }}
    />
  );
};

/**
 * Moves everything it contains. Nest them to build limbs: a wing inside a body follows the body.
 */
export const Move = ({
  joint,
  keyframes,
  timing,
  isProp,
  children,
}: {
  /** The `x y` point it turns around, in % of the picture. */
  joint?: string;
  /**
   * The successive poses. Must start and end at rest, so the drawing looks untouched before and after. Stick to
   * `transform` and `opacity`. Slows down around each pose, unless the keyframe has its own `easing`.
   */
  keyframes: Keyframe[];
  /** Must last less than 5 seconds in total, including delays and iterations (WCAG 2.2.2). */
  timing: KeyframeAnimationOptions;
  /** For things that are not in the drawing, like drops of water: only visible when `keyframes` set their opacity. */
  isProp?: boolean;
  children: React.ReactNode;
}) => {
  const { isPlaying } = usePuppet();
  const ref = React.useRef<HTMLDivElement>(null);
  const start = React.useEffectEvent(() =>
    ref.current!.animate(
      keyframes.map(keyframe => ({ easing: 'ease-in-out', ...keyframe })),
      timing,
    ),
  );

  React.useEffect(() => {
    if (isPlaying) {
      const animation = start();
      return () => animation.cancel();
    }
  }, [isPlaying]);

  return (
    <div
      ref={ref}
      className={cn('absolute inset-0', isProp && 'opacity-0')}
      style={{ transformOrigin: joint && toPercentages(joint) }}
    >
      {children}
    </div>
  );
};

/**
 * Brings one of our illustrations to life, like a paper puppet: `children` are `<Cutout>`s of the picture, attached to
 * `<Move>`s. It plays once when scrolled into view, then again each time it's hovered (or tapped).
 *
 * Only the plain picture is rendered at rest. The puppet, which looks the same, takes its place for the time of the
 * performance, once all its pieces are loaded. It never does for people who prefer reduced motion.
 */
export const AnimatedIllustration = ({
  src,
  width,
  height,
  sizes,
  className,
  autoPlay = true,
  children,
  ...imageProps
}: Omit<React.ComponentProps<typeof Image>, 'style' | 'fill'> & {
  /** Disable it where people work and come often: the illustration then only moves if they play with it. */
  autoPlay?: boolean;
  children: React.ReactNode;
}) => {
  const puppetRef = React.useRef<HTMLDivElement>(null);
  const [status, setStatus] = React.useState<'still' | 'loading' | 'playing'>('still');
  const isPlaying = status === 'playing';
  const puppet = React.useMemo(
    () => ({ picture: { src, width, height, sizes }, isPlaying }),
    [src, width, height, sizes, isPlaying],
  );

  const play = () => {
    if (status === 'still' && canPlayDecorativeAnimations()) {
      setStatus('loading');
    }
  };

  const { ref } = useInView({
    skip: !autoPlay,
    threshold: 0.5,
    triggerOnce: true,
    fallbackInView: false,
    onChange: inView => inView && play(),
  });

  React.useEffect(() => {
    let isCurrent = true;
    const goTo = (nextStatus: typeof status) => () => isCurrent && setStatus(nextStatus);

    if (status === 'loading') {
      // Wait for all the pieces, to not show a bird without its wings. If one fails to load, keep the still picture.
      const pieces = Array.from(puppetRef.current!.querySelectorAll('img'));
      Promise.all(pieces.map(piece => piece.decode())).then(goTo('playing'), goTo('still'));
    } else if (status === 'playing') {
      // The effects of the children run first: all the animations are started at this point
      const animations = puppetRef.current!.getAnimations({ subtree: true });
      Promise.allSettled(animations.map(animation => animation.finished)).then(goTo('still'));
    }

    return () => {
      isCurrent = false;
    };
  }, [status]);

  return (
    <div
      ref={ref}
      className={cn('relative', className)}
      onPointerEnter={event => event.pointerType === 'mouse' && play()} // Fingers also enter when scrolling
      onPointerUp={play}
    >
      <Image
        {...imageProps}
        src={src}
        width={width}
        height={height}
        sizes={sizes}
        className={cn('w-full', isPlaying && 'opacity-0')}
      />
      {status !== 'still' && (
        <div
          ref={puppetRef}
          aria-hidden
          className={cn('pointer-events-none absolute inset-0 contain-layout', !isPlaying && 'invisible')}
        >
          {/* With `contain-layout`, pieces can fly out of the picture without making the page scroll sideways. Firefox
              ignores it for absolutely positioned children, hence this second box. */}
          <div className="relative size-full">
            <PuppetContext.Provider value={puppet}>{children}</PuppetContext.Provider>
          </div>
        </div>
      )}
    </div>
  );
};
