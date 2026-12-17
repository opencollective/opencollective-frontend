import React, { useRef } from 'react';
import { Markup } from 'interweave';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { getLuminance } from 'polished';
import { FormattedMessage } from 'react-intl';
import styled, { css } from 'styled-components';
import { space, typography } from 'styled-system';

import { useIsomorphicLayoutEffect } from '../lib/hooks/useIsomorphicLayoutEffect';
import { defaultShouldForwardProp } from '../lib/styled_components_utils';

import { Button } from './ui/Button';

/**
 * React-Quill usually saves something like `<p><br/></p` when saving with an empty
 * editor. This function tries to detect this and returns true if there's no real
 * text, image or iframe contents.
 */
export const isEmptyHTMLValue = (value: string | null | undefined) => {
  if (!value) {
    return true;
  } else if (value.length > 50) {
    // Running the regex on long strings can be costly, and there's very few chances
    // to have a blank content with tons of empty markup.
    return false;
  } else if (/(<img)|(<iframe)|(<video)/.test(value)) {
    // If the content has no text but has an image or an iframe (video) then it's not blank
    return false;
  } else {
    // Strip all tags and check if there's something left
    const cleanStr = value.replace(/(<([^>]+)>)/gi, '');
    return cleanStr.length === 0;
  }
};

/** Returns '' for empty rich-text scaffold HTML (e.g. Trix/React-Quill), otherwise the original value. */
export const normalizeRichTextContent = <T extends string | null | undefined>(value: T) =>
  isEmptyHTMLValue(value) ? '' : value;

/**
 * Removes an attribute from a node passed to interweave's `transform`. On the server, nodes come from
 * the `interweave-ssr` polyfill, where `attributes` is a plain array that `removeAttribute` does not update
 * (and that `setAttribute` stops updating after a `removeAttribute`), so we remove the entry in place.
 */
const removeNodeAttribute = (node: HTMLElement, attribute: string) => {
  const attributes: unknown = node.attributes;
  if (Array.isArray(attributes)) {
    const index = attributes.findIndex(attr => attr.name === attribute);
    if (index !== -1) {
      attributes.splice(index, 1);
    }
  } else if (node.hasAttribute(attribute)) {
    node.removeAttribute(attribute);
  }
};

type DisplayBoxProps = {
  maxHeight?: number;
  maxCollapsedHeight?: number;
};

const InlineDisplayBox = styled.div.withConfig({
  shouldForwardProp: (prop, target) => defaultShouldForwardProp(prop, target),
})<DisplayBoxProps>`
  overflow-y: hidden;
  p {
    margin: 1em 0;
  }
  ${props => props.maxHeight && `max-height: ${props.maxHeight + 20}px;`}
`;

const CollapsedDisplayBox = styled.div.withConfig({
  shouldForwardProp: (prop, target) => defaultShouldForwardProp(prop, target),
})<DisplayBoxProps>`
  overflow-y: hidden;
  ${props => props.maxCollapsedHeight && `max-height: ${props.maxCollapsedHeight + 20}px;`}
  -webkit-mask-image: linear-gradient(to bottom, black 50%, transparent 100%);
  mask-image: linear-gradient(to bottom, black 50%, transparent 100%);
`;

/**
 * `RichTextEditor`'s associate, this component will display raw HTML with some CSS
 * resets to ensure we don't mess with the styles. Content can be omitted if you're
 * just willing to take the styles, for example to match the content displayed in the
 * editor with how it's rendered on the page.
 *
 * ⚠️ Be careful! Though this component uses Markup from interweave as a double-safety mechanism to sanitize the input,
 * always ensure `content` is properly sanitized in the API (using `api/server/lib/sanitize-html.ts`)
 */
const HTMLContent = styled(
  ({
    content,
    collapsable = false,
    maxHeight = undefined,
    maxCollapsedHeight = 20,
    collapsePadding = 1,
    hideViewMoreLink = false,
    openLinksInNewTab = false,
    readMoreMessage,
    ...props
  }) => {
    const [isOpen, setOpen] = React.useState(false);
    const [isCollapsed, setIsCollapsed] = React.useState(false);
    const contentRef = useRef<HTMLDivElement>(null);

    const DisplayBox = !isCollapsed || isOpen ? InlineDisplayBox : CollapsedDisplayBox;

    useIsomorphicLayoutEffect(() => {
      if (collapsable && contentRef.current && contentRef.current.scrollHeight > maxCollapsedHeight + collapsePadding) {
        setIsCollapsed(true);
      }
    }, [content]);

    if (!content) {
      return <div {...props} />;
    }

    return (
      <div>
        <DisplayBox maxHeight={maxHeight} maxCollapsedHeight={maxCollapsedHeight} {...props} ref={contentRef}>
          {/* See api/server/lib/sanitize-html.ts */}
          <Markup
            noWrap
            content={content}
            allowAttributes
            transform={node => {
              // Rich text content does not keep `id`, `class` or `style` attributes, nor `name` attributes outside
              // of links (`a[name]` is kept for in-page anchors, see api/server/lib/sanitize-html.ts)
              removeNodeAttribute(node, 'id');
              removeNodeAttribute(node, 'class');
              removeNodeAttribute(node, 'style');
              if (node.tagName.toLowerCase() !== 'a') {
                removeNodeAttribute(node, 'name');
              }

              // Allow some iframes
              if (node.tagName.toLowerCase() === 'iframe') {
                const src = node.getAttribute('src');
                let hostname: string;
                try {
                  hostname = new URL(src ?? '').hostname;
                } catch {
                  return null; // Invalid or missing URL (e.g. relative path), drop the iframe
                }
                if (['youtube-nocookie.com', 'www.youtube-nocookie.com', 'anchor.fm'].includes(hostname)) {
                  const isYouTube = hostname.includes('youtube');
                  return (
                    <iframe
                      allowFullScreen
                      referrerPolicy={isYouTube ? 'strict-origin-when-cross-origin' : undefined}
                      width={node.getAttribute('width') ?? undefined}
                      height={node.getAttribute('height') ?? undefined}
                      title={node.getAttribute('title') || 'Embed content'}
                      src={src ?? undefined}
                    />
                  );
                }
              } else if (node.tagName.toLowerCase() === 'a') {
                // Open links in new tab
                if (openLinksInNewTab) {
                  node.setAttribute('target', '_blank');
                  node.setAttribute('rel', 'noopener noreferrer');
                }
              }
            }}
          />
        </DisplayBox>
        {!isOpen && isCollapsed && !hideViewMoreLink && (
          <Button
            variant="outline"
            className="mt-4"
            size="xs"
            onClick={() => setOpen(true)}
            tabIndex={0}
            onKeyDown={event => {
              if (event.key === 'Enter') {
                event.preventDefault();
                setOpen(true);
              }
            }}
          >
            {readMoreMessage || <FormattedMessage id="ExpandDescription" defaultMessage="Read full description" />}
            <ChevronDown size={10} />
          </Button>
        )}
        {isOpen && isCollapsed && (
          <Button
            variant="outline"
            className="mt-4"
            size="xs"
            onClick={() => setOpen(false)}
            tabIndex={0}
            onKeyDown={event => {
              if (event.key === 'Enter') {
                event.preventDefault();
                setOpen(false);
              }
            }}
          >
            <FormattedMessage defaultMessage="Collapse" id="W/V6+Y" />
            <ChevronUp size={10} />
          </Button>
        )}
      </div>
    );
  },
).attrs(props => ({
  fontSize: props.fontSize ?? '14px',
}))`
  /** Override global styles to match what we have in the editor */
  width: 100%;
  line-height: 1.75em;
  overflow-wrap: break-word;

  h1,
  h2,
  h3 {
    margin: 0;
    font-weight: normal;
    text-align: left;
  }

  h3 {
    font-size: 1.25em;
    margin-bottom: 0.25em;
  }

  figure {
    margin: 0;
    &[data-trix-content-type='--embed-iframe-video'] {
      position: relative;
      padding-bottom: 56.25%; /* proportion value to aspect ratio 16:9 (9 / 16 = 0.5625 or 56.25%) */
      height: 0;
      overflow: hidden;
      iframe {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
      }
    }
    &[data-trix-content-type='--embed-iframe-anchorFm'] {
      iframe {
        min-height: 300px;
      }
    }
  }

  img {
    max-width: 100%;
  }

  /** Legacy styles for react-quill */

  .ql-align-center {
    text-align: center;
  }

  .ql-align-right {
    text-align: right;
  }

  .ql-align-left {
    text-align: left;
  }

  blockquote {
    font-size: 1em;
    border-left: 5px solid #e9e9e9;
    background: white;
    color: #757677;
    margin: 0;
    padding: 16px;
  }

  pre {
    font-size: 0.85em;
    background: #f6f8fa;
    color: #333;
    border: none;
    padding: 16px;
    font-family: monospace;
    overflow-x: auto;
    max-width: 100%;
    white-space: nowrap;
    border-radius: 4px;
  }

  /* Dark mode (dashboard only) */
  :root.dark & blockquote {
    border-left-color: var(--color-slate-200);
    background: transparent;
    color: var(--color-slate-600);
  }

  :root.dark & pre {
    background: var(--color-slate-50);
    color: var(--color-slate-800);
  }

  ul {
    list-style-type: disc;
  }

  ol {
    list-style-type: decimal;
  }

  ul li,
  ol li {
    margin-left: 1.5em;
  }

  ${typography}
  ${space}

  // Apply custom theme if the color is safe to apply

  ${props => {
    let primaryColor = props.theme.colors.primary[500];
    let secondaryColor = props.theme.colors.primary[400];
    const luminance = getLuminance(primaryColor);

    if (luminance < 0 || luminance > 0.9) {
      return null;
    } else if (luminance < 0.06) {
      primaryColor = props.theme.colors.primary[400];
      secondaryColor = props.theme.colors.primary[200];
    } else if (luminance > 0.6) {
      primaryColor = props.theme.colors.primary[900];
      secondaryColor = props.theme.colors.primary[700];
    }

    return css`
      a {
        color: ${primaryColor};
        &:hover {
          color: ${secondaryColor};
        }
      }
    `;
  }}
`;

export default HTMLContent;
