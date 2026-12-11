import type { ImageLoaderProps } from 'next/image';

/**
 * Loader for every `next/image`, registered as `images.loaderFile` in `next.config.js` when `NEXT_IMAGES_URL`
 * is set. It sends image optimization to that domain (Vercel, faster than optimizing on Heroku). Without
 * `NEXT_IMAGES_URL`, Next.js keeps its default loader.
 */
export default function imageLoader({ src, width, quality }: ImageLoaderProps): string {
  if (src.split('?', 1)[0].endsWith('.svg')) {
    // Serve SVGs as-is, like the default loader: the Image Optimization API does not handle them.
    // See https://nextjs.org/docs/pages/api-reference/components/image#dangerouslyallowsvg
    return src;
  }

  return `${process.env.NEXT_IMAGES_URL}/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=${quality || 75}`;
}
