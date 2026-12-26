import React, { createRef } from 'react';
import { render, screen } from '@testing-library/react';

import { withRequiredProviders } from '../test/providers';

import RichTextEditor from './RichTextEditor';

jest.mock('trix', () => ({
  default: {
    config: {
      blockAttributes: {},
      attachments: { preview: { caption: {} } },
      dompurify: { ADD_TAGS: [], ADD_ATTR: [] },
    },
    HTMLSanitizer: Object.assign(
      jest.fn(() => ({ forbiddenElements: ['script', 'iframe', 'form', 'noscript', 'style'] })),
      { setHTML: jest.fn() },
    ),
    Attachment: jest.fn(data => data),
  },
}));

type TestEditor = ReturnType<RichTextEditor['getEditor']>;

/** A Trix editor stub that only implements what the test needs */
const asEditor = (stub: Partial<TestEditor>) => stub as TestEditor;

describe('RichTextEditor', () => {
  const defaultProps = {
    id: 'rich-text-editor-test',
    version: 'default' as const,
    kind: 'UPDATE',
  };

  const renderEditor = (props: Record<string, unknown> = {}) => {
    const ref = createRef<RichTextEditor>();
    const view = render(withRequiredProviders(<RichTextEditor ref={ref} {...defaultProps} {...props} />));
    return { ref, ...view };
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('rendering', () => {
    it('renders the trix editor and hidden input', () => {
      renderEditor();

      expect(document.querySelector('trix-editor')).toBeInTheDocument();
      expect(screen.getByDisplayValue('')).toBeInTheDocument();
    });
  });

  describe('parseServiceLink', () => {
    it('parses youtube watch URLs', () => {
      const { ref } = renderEditor();

      expect(ref.current!.parseServiceLink('https://www.youtube.com/watch?v=G2IWYXxO324')).toEqual({
        service: 'youtube',
        id: 'G2IWYXxO324',
      });
    });

    it('parses youtu.be URLs', () => {
      const { ref } = renderEditor();

      expect(ref.current!.parseServiceLink('https://youtu.be/G2IWYXxO324')).toEqual({
        service: 'youtube',
        id: 'G2IWYXxO324',
      });
    });

    it('returns empty object for unsupported URLs', () => {
      const { ref } = renderEditor();

      expect(ref.current!.parseServiceLink('https://example.com/video')).toEqual({});
    });
  });

  describe('constructVideoEmbedURL', () => {
    it('builds a privacy-enhanced youtube embed URL', () => {
      const { ref } = renderEditor();

      expect(ref.current!.constructVideoEmbedURL('youtube', 'G2IWYXxO324')).toBe(
        'https://www.youtube-nocookie.com/embed/G2IWYXxO324',
      );
    });

    it('returns null for unsupported services', () => {
      const { ref } = renderEditor();

      expect(ref.current!.constructVideoEmbedURL('vimeo', '123456')).toBeNull();
    });
  });

  describe('embedIframe', () => {
    it('inserts a youtube iframe with referrer policy for YouTube error 153', () => {
      const { ref } = renderEditor();
      const insertAttachment = jest.fn();
      jest.spyOn(ref.current!, 'getEditor').mockReturnValue(asEditor({ insertAttachment }));

      ref.current!.embedIframe('https://www.youtube.com/watch?v=G2IWYXxO324');

      expect(insertAttachment).toHaveBeenCalledWith(
        expect.objectContaining({
          contentType: '--embed-iframe-video',
          content: expect.stringContaining('referrerpolicy="strict-origin-when-cross-origin"'),
        }),
      );
      expect(insertAttachment).toHaveBeenCalledWith(
        expect.objectContaining({
          content: expect.stringContaining('https://www.youtube-nocookie.com/embed/G2IWYXxO324?showinfo=0'),
        }),
      );
    });

    it('does not add referrer policy for anchor.fm embeds', () => {
      const { ref } = renderEditor();
      const insertAttachment = jest.fn();
      jest.spyOn(ref.current!, 'getEditor').mockReturnValue(asEditor({ insertAttachment }));

      ref.current!.embedIframe('https://anchor.fm/my-podcast/embed/episodes/my-episode-e123abc');

      expect(insertAttachment).toHaveBeenCalledWith(
        expect.objectContaining({
          contentType: '--embed-iframe-anchorFm',
          content:
            '<iframe src="https://anchor.fm/my-podcast/embed/episodes/my-episode-e123abc" width="100%" frameborder="0"/>',
        }),
      );
      expect(insertAttachment.mock.calls[0][0].content).not.toContain('referrerpolicy');
    });
  });

  describe('autolink', () => {
    // Minimal Trix-like editor: like the real one, applying an attribute synchronously dispatches `trix-change`
    const mockEditor = (text: string, onChange: () => void) => {
      const hrefs: { range: number[]; href: string }[] = [];
      let selectedRange = [0, 0];
      return {
        hrefs,
        getDocument: () => ({
          toString: () => text,
          getCommonAttributesAtRange: (range: any) => ({
            href: hrefs.find(h => h.range[0] === range[0] && h.range[1] === range[1])?.href,
          }),
        }),
        getSelectedRange: () => selectedRange,
        setSelectedRange: (range: any) => {
          selectedRange = range;
        },
        canActivateAttribute: () => true,
        activateAttribute: jest.fn((attribute: string, value: string) => {
          hrefs.push({ range: selectedRange, href: value });
          onChange();
        }),
      };
    };

    it('links every URL without nesting a call per URL (OC-FRONTEND-JCZ)', () => {
      const { ref } = renderEditor();
      const urls = Array.from({ length: 200 }, (_, i) => `https://example.com/pull/${i}`);
      const text = `${urls.join(' \n')}.\n`;
      let depth = 0;
      let maxDepth = 0;
      const editor = mockEditor(text, () => {
        depth++;
        maxDepth = Math.max(maxDepth, depth);
        ref.current!.handleChange({ target: { innerText: text } });
        depth--;
      });
      jest.spyOn(ref.current!, 'getEditor').mockReturnValue(asEditor(editor));

      ref.current!.handleChange({ target: { innerText: text } });

      expect(maxDepth).toBe(1);
      expect(editor.activateAttribute).toHaveBeenCalledTimes(urls.length);
      expect(editor.hrefs.map(h => h.href)).toEqual(urls);
    });
  });

  describe('prepareHTML', () => {
    it('preserves referrerpolicy when rebuilding trix attachments for video figures', () => {
      const html = `
        <figure data-trix-content-type="--embed-iframe-video">
          <iframe src="https://www.youtube-nocookie.com/embed/G2IWYXxO324?showinfo=0" width="100%" height="394" frameborder="0" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>
        </figure>
      `;

      renderEditor({ defaultValue: html });

      const hiddenInput = document.querySelector('input[type="hidden"][name="content"]') as HTMLInputElement;
      const attachment = JSON.parse(
        new DOMParser()
          .parseFromString(hiddenInput.value, 'text/html')
          .querySelector('figure')!
          .getAttribute('data-trix-attachment')!,
      );

      expect(attachment.contentType).toBe('--embed-iframe-video');
      expect(attachment.content).toContain('referrerpolicy="strict-origin-when-cross-origin"');
      expect(attachment.content).toContain('youtube-nocookie.com/embed/G2IWYXxO324');
    });
  });

  describe('trixBeforeInitialize', () => {
    it('allows referrerpolicy through Trix sanitization', () => {
      renderEditor();

      document.dispatchEvent(new Event('trix-before-initialize'));

      const Trix = require('trix').default; // eslint-disable-line @typescript-eslint/no-require-imports
      expect(Trix.config.dompurify.ADD_ATTR).toContain('referrerpolicy');
    });

    it('patches the sanitizer once, whatever the number of editors', () => {
      const { ref } = renderEditor();
      const Trix = require('trix').default; // eslint-disable-line @typescript-eslint/no-require-imports
      ref.current!.trixBeforeInitialize();
      const { setHTML } = Trix.HTMLSanitizer;

      ref.current!.trixBeforeInitialize();

      expect(Trix.HTMLSanitizer.setHTML).toBe(setHTML);
    });

    it('passes iframe attributes through Trix allowedAttributes whitelist', () => {
      const { ref } = renderEditor();
      const originalSetHTML = jest.fn();
      const Trix = require('trix').default; // eslint-disable-line @typescript-eslint/no-require-imports
      Trix.HTMLSanitizer.setHTML = originalSetHTML;

      ref.current!.trixBeforeInitialize();

      Trix.HTMLSanitizer.setHTML(
        document.createElement('div'),
        '<iframe referrerpolicy="strict-origin-when-cross-origin"/>',
      );

      expect(originalSetHTML).toHaveBeenCalledWith(
        expect.any(HTMLDivElement),
        '<iframe referrerpolicy="strict-origin-when-cross-origin"/>',
        expect.objectContaining({
          allowedAttributes: expect.arrayContaining(['referrerpolicy', 'allowfullscreen', 'frameborder']),
          forbiddenElements: ['script', 'form', 'noscript', 'style'],
        }),
      );
    });
  });

  describe('attachments', () => {
    const youtube = '<iframe src="https://www.youtube-nocookie.com/embed/G2IWYXxO324?showinfo=0"></iframe>';
    const podcast = '<iframe src="https://anchor.fm/my-podcast/embed/episodes/my-episode-e123abc"></iframe>';
    const style = '<style>p { color: red }</style>';
    const unsupportedContents = [
      `${youtube}${style}`,
      `<svg>${style}</svg>`,
      `${youtube}<iframe src="https://example.com/embed/"></iframe>`,
      '<iframe src="/embed/"></iframe>',
      '<iframe src="https://www.youtube-nocookie.com.example.com/embed/"></iframe>',
    ];

    it('renders embeds, without styles or iframes of other websites', () => {
      const { ref } = renderEditor();
      const Trix = jest.requireActual('trix');
      Object.assign(ref.current!, { Trix });
      ref.current!.trixBeforeInitialize();

      const render = (html: string) => {
        const element = document.createElement('figure');
        Trix.HTMLSanitizer.setHTML(element, html);
        return element;
      };

      expect(render(youtube).innerHTML).toBe(youtube);
      expect(render(podcast).innerHTML).toBe(podcast);
      for (const content of unsupportedContents) {
        const element = render(content);
        expect(element.querySelector('style')).toBeNull();
        expect(element.querySelector('iframe:not([src^="https://www.youtube-nocookie.com/embed/"])')).toBeNull();
      }
    });

    it('only keeps embeds and our own images', () => {
      const { ref } = renderEditor();
      const isKept = (values: Record<string, unknown>) => {
        const remove = jest.fn();
        const attachment = { attachment: { attributes: { values } }, remove };
        ref.current!.handleAttachmentAdd(Object.assign(new Event('trix-attachment-add'), { attachment }));
        return !remove.mock.calls.length;
      };

      const url = 'https://opencollective-production.s3.us-west-1.amazonaws.com/test.png';
      expect(isKept({ content: youtube })).toBe(true);
      expect(isKept({ content: podcast })).toBe(true);
      expect(isKept({ url })).toBe(true);
      expect(isKept({ url: 'https://example.com/test.png' })).toBe(false);
      for (const content of [...unsupportedContents, [youtube, style]]) {
        expect(isKept({ content })).toBe(false);
        expect(isKept({ content, url })).toBe(false);
      }
    });
  });
});
