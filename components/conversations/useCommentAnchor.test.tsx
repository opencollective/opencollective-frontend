import '@testing-library/jest-dom';

import React from 'react';
import { act, render } from '@testing-library/react';

import { useCommentAnchor } from './useCommentAnchor';

const CREATED_AT = '2026-12-01T10:00:00.000Z';
const TIMESTAMP_HASH = `comment-${new Date(CREATED_AT).getTime()}`;

const TestComment = ({ id }: { id: string }) => {
  const { ref, anchorHash, isHighlighted } = useCommentAnchor({ id, createdAt: CREATED_AT });
  return <div ref={ref} id={anchorHash} data-testid={id} data-highlighted={String(isHighlighted)} />;
};

describe('useCommentAnchor', () => {
  let scrollIntoView: jest.Mock;

  beforeEach(() => {
    jest.useFakeTimers();
    scrollIntoView = jest.fn();
    window.HTMLElement.prototype.scrollIntoView = scrollIntoView;
  });

  afterEach(() => {
    jest.useRealTimers();
    window.location.hash = '';
  });

  it('scrolls to and temporarily highlights the comment targeted by its id', () => {
    window.location.hash = '#comment-cmt_target';
    const { getByTestId } = render(
      <React.Fragment>
        <TestComment id="cmt_other" />
        <TestComment id="cmt_target" />
      </React.Fragment>,
    );

    expect(getByTestId('cmt_target')).toHaveAttribute('data-highlighted', 'true');
    expect(getByTestId('cmt_other')).toHaveAttribute('data-highlighted', 'false');
    expect(scrollIntoView).toHaveBeenCalledTimes(1);

    act(() => {
      jest.advanceTimersByTime(3000);
    });
    expect(getByTestId('cmt_target')).toHaveAttribute('data-highlighted', 'false');
  });

  it('supports the legacy timestamp anchor', () => {
    window.location.hash = `#${TIMESTAMP_HASH}`;
    const { getByTestId } = render(<TestComment id="cmt_target" />);
    expect(getByTestId('cmt_target')).toHaveAttribute('data-highlighted', 'true');
  });

  it('highlights the comment when the hash changes', () => {
    const { getByTestId } = render(<TestComment id="cmt_target" />);
    expect(getByTestId('cmt_target')).toHaveAttribute('data-highlighted', 'false');

    act(() => {
      window.location.hash = '#comment-cmt_target';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(getByTestId('cmt_target')).toHaveAttribute('data-highlighted', 'true');
  });
});
