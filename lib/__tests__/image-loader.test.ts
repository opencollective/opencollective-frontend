import imageLoader from '../image-loader';

describe('lib/image-loader', () => {
  const originalUrl = process.env.NEXT_IMAGES_URL;

  beforeEach(() => {
    process.env.NEXT_IMAGES_URL = 'https://next-images.opencollective.com';
  });

  afterAll(() => {
    process.env.NEXT_IMAGES_URL = originalUrl;
  });

  it('optimizes images through NEXT_IMAGES_URL, with quality 75 by default', () => {
    expect(imageLoader({ src: '/static/images/welcome/jar.png', width: 256 })).toBe(
      'https://next-images.opencollective.com/_next/image?url=%2Fstatic%2Fimages%2Fwelcome%2Fjar.png&w=256&q=75',
    );
  });

  it('snaps the quality to images.qualities, as /_next/image rejects other values', () => {
    expect(imageLoader({ src: '/_next/static/media/logo.0a1b2c3d.png', width: 640, quality: 50 })).toBe(
      'https://next-images.opencollective.com/_next/image?url=%2F_next%2Fstatic%2Fmedia%2Flogo.0a1b2c3d.png&w=640&q=75',
    );
  });

  it('serves SVGs as-is', () => {
    expect(imageLoader({ src: '/static/images/logotype.svg', width: 256 })).toBe('/static/images/logotype.svg');
    expect(imageLoader({ src: '/static/images/logotype.svg?v=2', width: 256 })).toBe('/static/images/logotype.svg?v=2');
  });
});
