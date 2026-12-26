/**
 * Values of `q` accepted by the `/_next/image` endpoint (`images.qualities` in `next.config.js`). Any other value
 * gets a 400, so `lib/image-loader.ts` snaps the requested quality to the closest one.
 */
export const IMAGE_QUALITIES = [75];
