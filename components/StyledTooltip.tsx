import React from 'react';
import type { Placement } from '@popperjs/core';
import ReactDOM from 'react-dom';
import { Manager, Popper, Reference } from 'react-popper';
import { styled } from 'styled-components';
import { lineHeight, verticalAlign } from 'styled-system';
import { v4 as uuid } from 'uuid';

import { cursor } from '../lib/styled-system-custom-properties';

const StyledTooltipContainer = styled(`div`)`
  max-width: 320px;
  z-index: 1000000;
  opacity: 0.96 !important;
  border-radius: 4px;
  box-shadow: 0px 3px 6px 1px rgba(20, 20, 20, 0.08);
  padding: 12px 16px;
  font-size: 12px;
  text-transform: initial;
  white-space: normal;
  color: white;
  background: #141414;
  box-shadow: 0px 4px 8px rgba(20, 20, 20, 0.16);

  a {
    text-decoration: underline;
  }
`;

const Arrow = styled('div')`
  position: absolute;
  font-size: 8px;
  width: 3em;
  height: 3em;
  &[data-placement*='bottom'] {
    top: 0;
    left: 0;
    margin-top: -0.9em;
    width: 3em;
    height: 1em;
    &::before {
      border-width: 0 1.5em 1em 1.5em;
      border-color: transparent transparent #141414 transparent;
      filter: drop-shadow(0px -3px 3px rgba(20, 20, 20, 0.1));
    }
  }
  &[data-placement*='top'] {
    bottom: 0;
    left: 0;
    margin-bottom: -0.9em;
    width: 3em;
    height: 1em;
    &::before {
      border-width: 1em 1.5em 0 1.5em;
      border-color: #141414 transparent transparent transparent;
      filter: drop-shadow(0px 3px 3px rgba(20, 20, 20, 0.1));
    }
  }
  &[data-placement*='right'] {
    left: 0;
    margin-left: -0.9em;
    height: 3em;
    width: 1em;
    &::before {
      border-width: 1.5em 1em 1.5em 0;
      border-color: transparent #141414 transparent transparent;
      filter: drop-shadow(-4px 3px 3px rgba(20, 20, 20, 0.1));
    }
  }
  &[data-placement*='left'] {
    right: 0;
    margin-right: -0.9em;
    height: 3em;
    width: 1em;
    &::before {
      border-width: 1.5em 0 1.5em 1em;
      border-color: transparent transparent transparent #141414;
      filter: drop-shadow(4px 3px 3px rgba(20, 20, 20, 0.1));
    }
  }
  &::before {
    content: '';
    margin: auto;
    display: block;
    width: 0;
    height: 0;
    border-style: solid;
  }
`;

type ChildrenContainerProps = {
  display?: string;
  verticalAlign?: string;
  lineHeight?: string;
  cursor?: string;
};

const ChildrenContainer = styled.div<ChildrenContainerProps>`
  display: ${props => props.display};
  ${verticalAlign}
  ${cursor}
  ${lineHeight}
  button:disabled {
    pointer-events: none;
  }
`;

const REACT_POPPER_MODIFIERS = [
  {
    name: 'flip',
    options: {
      fallbackPlacements: ['right', 'bottom', 'top'],
      padding: { right: 100 },
    },
  },
  {
    name: 'offset',
    options: {
      offset: ({ placement }: { placement: string }) => {
        switch (placement) {
          case 'top':
          case 'bottom':
            return [0, 3];
          case 'right':
            return [0, 8];
          default:
            return [];
        }
      },
    },
  },
];

type TooltipContentProps = {
  place?: Placement;
  content?: (() => React.ReactNode) | React.ReactNode;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  noArrow?: boolean;
};

const TooltipContent = ({ place, content, onMouseEnter, onMouseLeave, noArrow }: TooltipContentProps) => {
  return ReactDOM.createPortal(
    <Popper placement={place} modifiers={REACT_POPPER_MODIFIERS}>
      {({ ref, style, placement, arrowProps }) => (
        <StyledTooltipContainer
          ref={ref}
          style={style}
          onMouseEnter={onMouseEnter}
          onMouseLeave={onMouseLeave}
          data-cy="tooltip-content"
        >
          {typeof content === 'function' ? content() : content}
          {!noArrow && <Arrow ref={arrowProps.ref} data-placement={placement} style={arrowProps.style} />}
        </StyledTooltipContainer>
      )}
    </Popper>,
    document.body,
  );
};

/**
 * A tooltip to show overlays on hover.
 *
 * Relies on [react-tooltip](https://react-tooltip.netlify.com/) and accepts any
 * of its properties.
 *
 * @deprecated Use `ui/Tooltip` instead
 */
type StyledTooltipProps = {
  /** Tooltip place */
  place?: Placement;
  /** The popup content */
  content?: (() => React.ReactNode) | React.ReactNode;
  /** If using a node children, this defines the parent display type */
  display?: string;
  /** Vertical alignment of the container */
  containerVerticalAlign?: string;
  containerLineHeight?: string;
  containerCursor?: string;
  delayHide?: number;
  /** If true, children will be rendered directly, without any tooltip. Useful to build conditional tooltips */
  noTooltip?: boolean;
  /** If true, the arrow will be hidden */
  noArrow?: boolean;
  /** The component that will be used as a container for the children */
  childrenContainer?: React.ElementType;
  /** The trigger. Either:
   *  - A render func, that gets passed props to set on the trigger
   *  - A React node, rendered inside an div
   */
  children?:
    ((args: { ref: unknown; onMouseEnter: () => void; onMouseLeave: () => void }) => React.ReactNode) | React.ReactNode;
};

type StyledTooltipState = {
  id: string | null;
  isHovered: boolean;
  showPopup: boolean;
};

class StyledTooltip extends React.Component<StyledTooltipProps, StyledTooltipState> {
  static defaultProps = {
    type: 'dark',
    place: 'top',
    delayHide: 500,
    display: 'inline-block',
    containerCursor: 'help',
  };

  state = { id: null, isHovered: false, showPopup: false }; // We only set `id` on the client to avoid mismatches with SSR

  componentDidMount() {
    this.setState({ id: `tooltip-${uuid()}` });
  }

  componentDidUpdate(_prevProps: StyledTooltipProps, oldState: StyledTooltipState) {
    if (!oldState.isHovered && this.state.isHovered) {
      if (this.closeTimeout) {
        clearTimeout(this.closeTimeout);
        this.closeTimeout = null;
      }

      this.setState({ showPopup: true });
    } else if (oldState.isHovered && !this.state.isHovered) {
      this.closeTimeout = setTimeout(() => this.setState({ showPopup: false }), this.props.delayHide);
    }
  }

  closeTimeout!: ReturnType<typeof setTimeout> | null;

  onMouseEnter = () => {
    this.setState({ isHovered: true });
  };

  onMouseLeave = () => {
    this.setState({ isHovered: false });
  };

  renderChildren(ref?: unknown) {
    return typeof this.props.children === 'function' ? (
      this.props.children({
        ref: ref,
        onMouseEnter: this.onMouseEnter,
        onMouseLeave: this.onMouseLeave,
      })
    ) : (
      <ChildrenContainer
        ref={ref as React.Ref<HTMLDivElement>}
        as={this.props.childrenContainer}
        display={this.props.display}
        onMouseEnter={this.onMouseEnter}
        onMouseLeave={this.onMouseLeave}
        verticalAlign={this.props.containerVerticalAlign}
        lineHeight={this.props.containerLineHeight}
        cursor={this.props.noTooltip ? undefined : this.props.containerCursor}
        data-cy="tooltip-trigger"
      >
        {this.props.children}
      </ChildrenContainer>
    );
  }

  render() {
    if (this.props.noTooltip) {
      return this.renderChildren();
    }

    const isMounted = Boolean(this.state.id);
    return (
      <React.Fragment>
        <Manager>
          <Reference>{({ ref }) => this.renderChildren(ref)}</Reference>

          {isMounted && this.state.showPopup && (
            <TooltipContent
              place={this.props.place}
              content={this.props.content}
              onMouseEnter={this.onMouseEnter}
              onMouseLeave={this.onMouseLeave}
              noArrow={this.props.noArrow}
            />
          )}
        </Manager>
      </React.Fragment>
    );
  }
}

export default StyledTooltip;
