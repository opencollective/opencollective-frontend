import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockAllIsIntersecting } from 'react-intersection-observer/test-utils';

import { canPlayDecorativeAnimations } from '@/lib/animations';

import { AnimatedIllustration, Cutout, Move } from './AnimatedIllustration';

jest.mock('@/lib/animations', () => ({ canPlayDecorativeAnimations: jest.fn() }));

const hop = [{ transform: 'none' }, { transform: 'translateY(-5%)', easing: 'ease-in' }, { transform: 'none' }];
const timing = { duration: 300 };

/** Web animations and image decoding are not implemented by jsdom */
let animations: { finish: () => void; finished: Promise<void>; cancel: jest.Mock }[] = [];
const animate = jest.fn(() => {
  let finish!: () => void;
  const finished = new Promise<void>(resolve => (finish = resolve));
  const animation = { finish, finished, cancel: jest.fn() };
  animations.push(animation);
  return animation;
});
const decode = jest.fn();

const renderBird = (props: Partial<React.ComponentProps<typeof AnimatedIllustration>> = {}) =>
  render(
    <AnimatedIllustration src="/bird.png" width={100} height={80} alt="A bird" {...props}>
      <Cutout without={['1 2, 3 4, 5.5 6']} />
      <Move joint="50 60" keyframes={hop} timing={timing}>
        <Cutout outline="1 2, 3 4, 5.5 6" />
      </Move>
    </AnimatedIllustration>,
  );

const getPictures = (container: HTMLElement) => Array.from(container.querySelectorAll('img'));

const finishAnimations = () => act(async () => animations.forEach(animation => animation.finish()));

describe('AnimatedIllustration', () => {
  beforeEach(() => {
    animations = [];
    animate.mockClear();
    decode.mockReset().mockResolvedValue(undefined);
    jest.mocked(canPlayDecorativeAnimations).mockReturnValue(true);
    Object.assign(Element.prototype, { animate, getAnimations: () => animations });
    Object.assign(HTMLImageElement.prototype, { decode });
  });

  it('only renders the picture until it is visible', () => {
    const { container } = renderBird();
    expect(getPictures(container)).toEqual([screen.getByRole('img', { name: 'A bird' })]);
    expect(animate).not.toHaveBeenCalled();
  });

  it('plays once when scrolled into view, then leaves the picture as it was', async () => {
    const { container } = renderBird();
    const initialHtml = container.innerHTML;
    mockAllIsIntersecting(true);
    await waitFor(() => expect(animate).toHaveBeenCalledTimes(1));
    expect(animate).toHaveBeenCalledWith(
      [
        { transform: 'none', easing: 'ease-in-out' },
        { transform: 'translateY(-5%)', easing: 'ease-in' },
        { transform: 'none', easing: 'ease-in-out' },
      ],
      timing,
    );
    expect(getPictures(container)).toHaveLength(3);
    expect(screen.getAllByRole('img')).toEqual([screen.getByAltText('A bird')]); // Pieces are hidden from assistive technologies

    await finishAnimations();
    expect(container.innerHTML).toBe(initialHtml);

    mockAllIsIntersecting(false);
    mockAllIsIntersecting(true);
    await act(async () => {});
    expect(animate).toHaveBeenCalledTimes(1);
  });

  it('plays again when hovered, but does not restart while playing', async () => {
    const { container } = renderBird();
    mockAllIsIntersecting(true);
    await waitFor(() => expect(animate).toHaveBeenCalledTimes(1));
    await userEvent.hover(container.firstElementChild!);
    expect(animate).toHaveBeenCalledTimes(1);

    await finishAnimations();
    await userEvent.unhover(container.firstElementChild!);
    await userEvent.hover(container.firstElementChild!);
    await waitFor(() => expect(animate).toHaveBeenCalledTimes(2));
  });

  it('plays again when tapped, but not when scrolling with a finger', async () => {
    const { container } = renderBird();
    const user = userEvent.setup();
    const target = container.firstElementChild!;
    await user.pointer({ keys: '[TouchA>]', target });
    expect(getPictures(container)).toHaveLength(1);
    await user.pointer({ keys: '[/TouchA]', target });
    await waitFor(() => expect(animate).toHaveBeenCalledTimes(1));
  });

  it('waits to be hovered when autoPlay is disabled', async () => {
    const { container } = renderBird({ autoPlay: false });
    mockAllIsIntersecting(true);
    await act(async () => {});
    expect(animate).not.toHaveBeenCalled();
    await userEvent.hover(container.firstElementChild!);
    await waitFor(() => expect(animate).toHaveBeenCalledTimes(1));
  });

  it('never plays when decorative animations are not welcome', async () => {
    jest.mocked(canPlayDecorativeAnimations).mockReturnValue(false);
    const { container } = renderBird();
    mockAllIsIntersecting(true);
    await userEvent.hover(container.firstElementChild!);
    expect(getPictures(container)).toHaveLength(1);
    expect(animate).not.toHaveBeenCalled();
  });

  it('keeps the picture if one of the pieces fails to load', async () => {
    decode.mockRejectedValueOnce(new Error('EncodingError'));
    const { container } = renderBird();
    mockAllIsIntersecting(true);
    await waitFor(() => expect(decode).toHaveBeenCalled());
    await waitFor(() => expect(getPictures(container)).toHaveLength(1));
    expect(animate).not.toHaveBeenCalled();
  });

  it('cancels the animations when unmounted', async () => {
    const { unmount } = renderBird();
    mockAllIsIntersecting(true);
    await waitFor(() => expect(animate).toHaveBeenCalledTimes(1));
    unmount();
    expect(animations[0].cancel).toHaveBeenCalled();
  });

  it('cuts pieces and holes with matching outlines', async () => {
    const { container } = renderBird();
    mockAllIsIntersecting(true);
    await waitFor(() => expect(animate).toHaveBeenCalledTimes(1));
    const [, background, piece] = getPictures(container);
    expect(piece.getAttribute('style')).toContain('clip-path: polygon(evenodd, 1% 2%, 3% 4%, 5.5% 6%, 1% 2%)');
    expect(background.getAttribute('style')).toContain(
      'clip-path: polygon(evenodd, 0% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 0%, 1% 2%, 3% 4%, 5.5% 6%, 1% 2%, 0% 0%)',
    );
  });
});
