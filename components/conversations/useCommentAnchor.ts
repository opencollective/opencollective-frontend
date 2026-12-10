import React from 'react';

const HIGHLIGHT_DURATION = 3000;

/**
 * Comments can be targeted from the URL hash, either with their legacy anchor (`#comment-<timestamp>`, used by the
 * "Copy link" action) or with their id (`#comment-<id>`, used by permalinks). When the hash matches, scroll to the
 * comment and highlight it temporarily.
 */
export const useCommentAnchor = (comment: { id?: string | null; createdAt?: string | Date | null }) => {
  const ref = React.useRef<HTMLDivElement>(null);
  const [isHighlighted, setHighlighted] = React.useState(false);
  // `createdAt` is always set on API comments, a missing value would only give an invalid date
  const anchorHash = `comment-${new Date(comment.createdAt as string | Date).getTime()}`;

  React.useEffect(() => {
    const targetHashes = comment.id ? [anchorHash, `comment-${comment.id}`] : [anchorHash];
    let timeout: ReturnType<typeof setTimeout>;
    const highlightIfTargeted = () => {
      const hash = decodeURIComponent(window.location.hash.slice(1));
      if (!hash || !targetHashes.includes(hash)) {
        return;
      }

      ref.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setHighlighted(true);
      clearTimeout(timeout);
      timeout = setTimeout(() => setHighlighted(false), HIGHLIGHT_DURATION);
    };

    highlightIfTargeted();
    window.addEventListener('hashchange', highlightIfTargeted);
    return () => {
      window.removeEventListener('hashchange', highlightIfTargeted);
      clearTimeout(timeout);
    };
  }, [anchorHash, comment.id]);

  return { ref, anchorHash, isHighlighted };
};

/** Classes to apply on the comment container, rendering a temporary highlight that fades out */
export const getCommentHighlightClassName = (isHighlighted: boolean) =>
  isHighlighted
    ? 'rounded-lg bg-blue-50 ring-4 ring-blue-50 transition-[background-color,box-shadow] duration-1000'
    : 'transition-[background-color,box-shadow] duration-1000';
