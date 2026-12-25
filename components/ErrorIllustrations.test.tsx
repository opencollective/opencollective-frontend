import fs from 'fs';
import path from 'path';

import React from 'react';
import { render } from '@testing-library/react';

import { NotFoundIllustration, UnexpectedErrorIllustration } from './ErrorIllustrations';

const STATIC_DIR = path.join(__dirname, '../public/static');

const getLayers = (root: ParentNode) =>
  Array.from(root.querySelectorAll('.error-scene img')).map(img => ({
    file: img.getAttribute('src')!.replace(/^.*images\//, ''),
    // Without what depends on JavaScript or on the theme
    classes: Array.from(img.classList).filter(name => name !== 'error-scene-idle' && !name.startsWith('dark:')),
  }));

describe('ErrorIllustrations', () => {
  it.each([
    ['NotFoundIllustration', NotFoundIllustration],
    ['UnexpectedErrorIllustration', UnexpectedErrorIllustration],
  ])('%s only uses existing images', (_, Illustration) => {
    const layers = getLayers(render(<Illustration />).container);
    expect(layers.length).toBeGreaterThan(0);
    for (const { file } of layers) {
      expect(fs.existsSync(path.join(STATIC_DIR, 'images', file))).toBe(true);
    }
  });

  it('has the same layers in application-error.html, which is served when the app is down', () => {
    const html = fs.readFileSync(path.join(STATIC_DIR, 'application-error.html'), 'utf8');
    const staticPage = new DOMParser().parseFromString(html, 'text/html');
    expect(getLayers(staticPage)).toEqual(getLayers(render(<UnexpectedErrorIllustration />).container));
  });
});
