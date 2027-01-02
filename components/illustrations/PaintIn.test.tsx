import React from 'react';
import { act, render } from '@testing-library/react';
import { mockAllIsIntersecting } from 'react-intersection-observer/test-utils';

import { canPlayDecorativeAnimations } from '@/lib/animations';

import { PaintIn } from './PaintIn';

jest.mock('@/lib/animations', () => ({ canPlayDecorativeAnimations: jest.fn() }));

const animation = { playState: 'running', pause: jest.fn(), play: jest.fn(), cancel: jest.fn() };
const animate = jest.fn(() => animation);

const renderAt = (top: number) => {
  jest.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ top } as DOMRect);
  return render(
    <PaintIn>
      <img src="/brush-stroke.png" alt="" />
    </PaintIn>,
  );
};

describe('PaintIn', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    animation.pause.mockImplementation(() => (animation.playState = 'paused'));
    animation.cancel.mockImplementation(() => (animation.playState = 'idle'));
    jest.mocked(canPlayDecorativeAnimations).mockReturnValue(true);
    Object.assign(Element.prototype, { animate });
    Object.assign(HTMLImageElement.prototype, { decode: () => Promise.resolve() });
  });

  afterEach(() => jest.restoreAllMocks());

  it('waits below the fold, then paints when scrolled into view', async () => {
    renderAt(window.innerHeight + 1);
    expect(animation.pause).toHaveBeenCalledTimes(1);
    expect(animation.play).not.toHaveBeenCalled();
    mockAllIsIntersecting(true);
    await act(async () => {});
    expect(animation.play).toHaveBeenCalledTimes(1);
  });

  it('leaves what is already on screen alone', () => {
    renderAt(window.innerHeight - 1);
    expect(animate).not.toHaveBeenCalled();
  });

  it('never plays when decorative animations are not welcome', () => {
    jest.mocked(canPlayDecorativeAnimations).mockReturnValue(false);
    renderAt(window.innerHeight + 1);
    expect(animate).not.toHaveBeenCalled();
  });

  it('does not play if unmounted before the picture is loaded', async () => {
    const { unmount } = renderAt(window.innerHeight + 1);
    mockAllIsIntersecting(true);
    unmount();
    await act(async () => {});
    expect(animation.cancel).toHaveBeenCalledTimes(1);
    expect(animation.play).not.toHaveBeenCalled();
  });
});
