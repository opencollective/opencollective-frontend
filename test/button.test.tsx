import React from 'react';
import type { NextPageContext } from 'next';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { ServerStyleSheet } from 'styled-components';

import Button from '../pages/button';

import { snapshot } from './snapshot-helpers';

const getButtonProps = (query: NextPageContext['query']) =>
  Button.getInitialProps({
    query,
    res: { removeHeader: jest.fn() },
  } as unknown as NextPageContext) as React.ComponentProps<typeof Button>;

/** Renders the button page on the server, with its styles in <head> like `pages/_document.tsx` */
const renderButtonDocument = (props: React.ComponentProps<typeof Button>) => {
  const sheet = new ServerStyleSheet();
  try {
    const body = renderToString(sheet.collectStyles(<Button {...props} />));
    const styles = renderToStaticMarkup(<React.Fragment>{sheet.getStyleElement()}</React.Fragment>);
    const html = `<!DOCTYPE html><html><head>${styles}</head><body>${body}</body></html>`;
    const document = new DOMParser().parseFromString(html, 'text/html');
    const styleText = Array.from(document.querySelectorAll('style'))
      .map(style => style.textContent)
      .join('\n');
    return { document, styleText };
  } finally {
    sheet.seal();
  }
};

describe('Donate Button', () => {
  it('Button links to /:collectiveSlug/donate"', () => {
    snapshot(<Button collectiveSlug="webpack" />);
  });

  describe('getInitialProps', () => {
    it('removes the X-Frame-Options header so the button can be embedded', () => {
      const res = { removeHeader: jest.fn() };
      Button.getInitialProps({ query: {}, res } as unknown as NextPageContext);
      expect(res.removeHeader).toHaveBeenCalledWith('X-Frame-Options');
    });

    it('uses the blue contribute button when requested', () => {
      const props = getButtonProps({ collectiveSlug: 'webpack', color: 'blue', verb: 'contribute' });
      expect(props).toEqual({ collectiveSlug: 'webpack', color: 'blue', verb: 'contribute' });
      const { styleText } = renderButtonDocument(props);
      expect(styleText).toContain('url(/static/images/buttons/contribute-button-blue.svg)');
      expect(styleText).toContain('width:338px');
    });

    it('uses the white donate button by default', () => {
      const props = getButtonProps({ collectiveSlug: 'webpack' });
      expect(props).toEqual({ collectiveSlug: 'webpack', color: 'white', verb: 'donate' });
      const { styleText } = renderButtonDocument(props);
      expect(styleText).toContain('url(/static/images/buttons/donate-button-white.svg)');
      expect(styleText).toContain('width:300px');
    });

    it('falls back to the default button for repeated query parameters', () => {
      const props = getButtonProps({ collectiveSlug: 'webpack', color: ['blue', 'blue'], verb: ['contribute'] });
      expect(props).toEqual({ collectiveSlug: 'webpack', color: 'white', verb: 'donate' });
    });

    it('falls back to the default button for unknown color and verb', () => {
      const props = getButtonProps({
        collectiveSlug: 'webpack',
        color: 'green',
        verb: 'give',
      });
      expect(props).toEqual({ collectiveSlug: 'webpack', color: 'white', verb: 'donate' });
      const { styleText } = renderButtonDocument(props);
      expect(styleText).toContain('url(/static/images/buttons/donate-button-white.svg)');
    });
  });
});
