import React from 'react';
import type { Placement } from '@popperjs/core';
import { Popper } from 'react-popper';
import { styled } from 'styled-components';

import useGlobalBlur from '../lib/hooks/useGlobalBlur';

import { Box } from './Grid';

const Popup = styled(Box)<{ zIndex?: number }>`
  position: absolute;
  padding: 8px;
  border: 1px solid ${props => props.theme.colors.black[100]};
  border-radius: 8px;
  background: ${props => props.theme.colors.white.full};
  box-shadow: 0px 4px 8px rgba(20, 20, 20, 0.16);
  z-index: ${props => props.zIndex ?? 1000};
`;

type PopupMenuButtonProps = {
  onMouseOver: () => void;
  onClick: () => void;
  onFocus: () => void;
  popupOpen: boolean;
};

type PopupMenuProps = {
  /**
   * Renders the button that toggles the menu. This is a render function rather than a component so that
   * callers can pass an inline function without remounting the button on every render.
   */
  renderButton: (props: PopupMenuButtonProps) => React.ReactNode;
  children: React.ReactNode | ((args: { setOpen: React.Dispatch<React.SetStateAction<boolean>> }) => React.ReactNode);
  placement?: Placement;
  onClose?: () => void;
  closingEvents?: Parameters<typeof useGlobalBlur>[2];
  zIndex?: number;
  popupMarginTop?: number | string;
};

const PopupMenu = ({
  renderButton,
  children,
  placement = 'bottom',
  onClose = undefined,
  closingEvents = undefined,
  zIndex = undefined,
  popupMarginTop = undefined,
}: PopupMenuProps) => {
  const [isOpen, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);
  useGlobalBlur(
    ref,
    outside => {
      if (isOpen && outside) {
        setOpen(false);
        onClose?.();
      }
    },
    closingEvents,
  );

  return (
    <Box ref={ref}>
      {renderButton({
        onMouseOver: () => setOpen(true),
        onClick: () => setOpen(!isOpen),
        onFocus: () => setOpen(true),
        popupOpen: isOpen,
      })}
      {isOpen && (
        <Popper
          placement={placement || 'bottom'}
          referenceElement={ref.current ?? undefined}
          modifiers={[
            {
              name: 'offset',
              options: {
                offset: [0, 10],
              },
            },
          ]}
        >
          {({ style, ref }) => (
            <Popup mt={popupMarginTop} zIndex={zIndex} {...{ style, ref }}>
              {typeof children === 'function' ? children({ setOpen }) : children}
            </Popup>
          )}
        </Popper>
      )}
    </Box>
  );
};

export default PopupMenu;
