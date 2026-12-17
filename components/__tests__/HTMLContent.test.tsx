import '@testing-library/jest-dom';
import 'jest-styled-components';

import React from 'react';
import { render } from '@testing-library/react';
import { polyfill as polyfillInterweaveSSR } from 'interweave-ssr';
import { renderToString } from 'react-dom/server';

import { withRequiredProviders } from '../../test/providers';
import { snapshot } from '../../test/snapshot-helpers';

import HTMLContent, { isEmptyHTMLValue, normalizeRichTextContent } from '../HTMLContent';

describe('HTMLContent', () => {
  it('renders simple HTML string', () => {
    snapshot(<HTMLContent content="A <strong>short</strong> string" />);
  });

  it('cannot inject malicious content', () => {
    snapshot(
      <HTMLContent
        content={`
          <div>
            Script:
            <script> alert('hello'); </script>

            Iframe:
            <iframe src="https://example.com/image.png"></iframe>

            Normal string:
            A <strong>short</strong> string

            Another script:
            A <script src="https://example.com/image.png" />

            Some more text:
            Hello World
          </div>
        `}
      />,
    );
  });

  it('drops iframes with an invalid URL', () => {
    const { container } = render(
      withRequiredProviders(
        <HTMLContent
          content={`<p>Before</p><iframe src="/relative/path"></iframe><iframe></iframe><iframe src="https://www.youtube-nocookie.com/embed/xxx"></iframe><p>After</p>`}
        />,
      ),
    );
    expect(container).toHaveTextContent('Before');
    expect(container).toHaveTextContent('After');
    const iframes = container.querySelectorAll('iframe');
    expect(iframes).toHaveLength(1);
    expect(iframes[0].getAttribute('src')).toBe('https://www.youtube-nocookie.com/embed/xxx');
  });

  it('handles broken HTML', () => {
    snapshot(<HTMLContent content="<p>Broken <strong>HTML</body></html>" />);
  });

  describe('attributes', () => {
    const content =
      '<div id="section-title">x</div><p id="a" name="b">y</p><a name="section" href="https://example.com">z</a><img name="i" src="https://example.com/i.png">';

    it('rich text content does not keep id attributes, nor name attributes outside of links', () => {
      const { container } = render(withRequiredProviders(<HTMLContent content={content} />));
      const ids = Array.from(container.querySelectorAll('[id]')).map(element => element.getAttribute('id'));
      expect(ids).not.toContain('section-title');
      expect(ids).not.toContain('a');
      expect(container.querySelector('p[name]')).toBeNull();
      expect(container.querySelector('img[name]')).toBeNull();

      // Text, links and images are kept
      expect(container).toHaveTextContent('x');
      expect(container).toHaveTextContent('y');
      const link = container.querySelector('a[name="section"]')!;
      expect(link).not.toBeNull();
      expect(link).toHaveTextContent('z');
      expect(link.getAttribute('href')).toBe('https://example.com');
      expect(container.querySelector('img')!.getAttribute('src')).toBe('https://example.com/i.png');
    });

    it('rich text content does not keep id attributes when rendered on the server', () => {
      polyfillInterweaveSSR();
      try {
        const html = renderToString(
          withRequiredProviders(
            <HTMLContent content={`${content}<a id="l" href="https://example.com/l">l</a>`} openLinksInNewTab />,
          ),
        );
        expect(html).not.toMatch(/\sid=/);
        expect(html).not.toMatch(/<p[^>]*\sname=/);
        expect(html).not.toMatch(/<img[^>]*\sname=/);
        expect(html).toMatch(/<a[^>]*\sname="section"/);
        expect(html).toMatch(/<a[^>]*href="https:\/\/example.com\/l"[^>]*target="_blank"/);
        expect(html).toContain('href="https://example.com"');
      } finally {
        delete (global as { INTERWEAVE_SSR_POLYFILL?: unknown }).INTERWEAVE_SSR_POLYFILL;
      }
    });

    it('rich text content does not keep class or style attributes', () => {
      const styled =
        '<div class="fixed inset-0" style="color:red">x</div><p><a class="c" style="color:red" href="https://example.com">z</a></p>';
      const { container } = render(withRequiredProviders(<HTMLContent content={styled} />));
      expect(container.querySelector('[style]')).toBeNull();
      expect(container.querySelector('.inset-0')).toBeNull();
      expect(container.querySelector('a')!.hasAttribute('class')).toBe(false);
      expect(container).toHaveTextContent('x');
      expect(container.querySelector('a')!.getAttribute('href')).toBe('https://example.com');

      polyfillInterweaveSSR();
      try {
        const html = renderToString(withRequiredProviders(<HTMLContent content={styled} />));
        expect(html).not.toContain('inset-0');
        expect(html).not.toMatch(/\sstyle=/);
        expect(html).not.toMatch(/<a[^>]*\sclass=/);
        expect(html).toContain('href="https://example.com"');
      } finally {
        delete (global as { INTERWEAVE_SSR_POLYFILL?: unknown }).INTERWEAVE_SSR_POLYFILL;
      }
    });

    it('still renders allowed iframes and drops the others', () => {
      const { container } = render(
        withRequiredProviders(
          <HTMLContent
            content={`<iframe id="v" src="https://www.youtube-nocookie.com/embed/xxx"></iframe><iframe src="https://example.com/embed"></iframe>`}
          />,
        ),
      );
      const iframes = container.querySelectorAll('iframe');
      expect(iframes).toHaveLength(1);
      expect(iframes[0].getAttribute('src')).toBe('https://www.youtube-nocookie.com/embed/xxx');
      expect(iframes[0].hasAttribute('id')).toBe(false);
    });

    it('opens links in a new tab when openLinksInNewTab is set', () => {
      const { container } = render(
        withRequiredProviders(
          <HTMLContent content={`<a id="l" name="n" href="https://example.com">link</a>`} openLinksInNewTab />,
        ),
      );
      const link = container.querySelector('a')!;
      expect(link.getAttribute('target')).toBe('_blank');
      expect(link.getAttribute('rel')).toBe('noopener noreferrer');
      expect(link.getAttribute('name')).toBe('n');
      expect(link.hasAttribute('id')).toBe(false);
    });
  });
});

describe('isEmptyHTMLValue', () => {
  it('detects empty rich-text scaffold HTML', () => {
    expect(isEmptyHTMLValue('')).toBe(true);
    expect(isEmptyHTMLValue('<div><br></div>')).toBe(true);
    expect(isEmptyHTMLValue('<div><!--block--><br></div>')).toBe(true);
    expect(isEmptyHTMLValue('<p><br/></p>')).toBe(true);
  });

  it('detects non-empty rich-text content', () => {
    expect(isEmptyHTMLValue('<p>Hello</p>')).toBe(false);
    expect(isEmptyHTMLValue('<div><img src="x.png"></div>')).toBe(false);
  });
});

describe('normalizeRichTextContent', () => {
  it('returns empty string for scaffold HTML', () => {
    expect(normalizeRichTextContent('<div><br></div>')).toBe('');
    expect(normalizeRichTextContent('')).toBe('');
  });

  it('returns original value for real content', () => {
    const content = '<p>Item description</p>';
    expect(normalizeRichTextContent(content)).toBe(content);
  });
});
