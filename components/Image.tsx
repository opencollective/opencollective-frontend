import React from 'react';
import type { ImageProps } from 'next/image';
import NextImage from 'next/image';

type Props = Omit<ImageProps, 'alt'> & {
  /**
   * Optional for legacy decorative illustrations that used to render without an `alt` attribute.
   * New usages should pass `alt=""` for decorative images, or a meaningful description otherwise.
   */
  alt?: string;
};

/**
 * `next/image` with responsive defaults. Images load through `lib/image-loader.ts` when `NEXT_IMAGES_URL` is set
 * (see `images.loaderFile` in `next.config.js`).
 */
const Image = ({ alt, ...props }: Props) => {
  return (
    <NextImage
      {...props}
      alt={alt as string}
      style={{
        maxWidth: '100%',
        height: 'auto',
        ...props.style,
      }}
    />
  );
};

export default Image;
