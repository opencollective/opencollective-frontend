import React from 'react';
import { CheckCircle } from '@styled-icons/fa-solid/CheckCircle';
import { ExclamationCircle } from '@styled-icons/fa-solid/ExclamationCircle';
import { ExclamationTriangle } from '@styled-icons/fa-solid/ExclamationTriangle';
import { InfoCircle } from '@styled-icons/fa-solid/InfoCircle';
import { themeGet } from '@styled-system/theme-get';
import { styled } from 'styled-components';
import type {
  BordersProps,
  ColorProps,
  DisplayProps,
  FlexboxProps,
  LayoutProps,
  ShadowProps,
  SpaceProps,
  TypographyProps,
} from 'styled-system';
import { borders, color, compose, display, flexbox, layout, shadow, space, typography } from 'styled-system';

import { shouldForwardPropExcept } from '../lib/styled_components_utils';
import type { WhiteSpaceProps } from '../lib/styled-system-custom-properties';
import { whiteSpace } from '../lib/styled-system-custom-properties';
import type { MessageType } from '../lib/theme/variants/message';
import { messageType } from '../lib/theme/variants/message';

import { Box, Flex } from './Grid';
import Spinner from './Spinner';

type MessageProps = BordersProps &
  ShadowProps &
  DisplayProps &
  LayoutProps &
  SpaceProps &
  TypographyProps &
  ColorProps &
  FlexboxProps &
  WhiteSpaceProps & {
    type: MessageType;
    color?: any; // ColorProps has a type inconsistency
  };

type MessageBoxProps = MessageProps & {
  isLoading?: boolean;
  withIcon?: boolean;
  className?: string;
  children: React.ReactNode;
  icon?: React.ReactNode;
  alignIcon?: 'start' | 'center';
  css?: any;
};

// Style props should not be forwarded to the DOM, nor to components passed with `as`
const FILTERED_PROPS = new Set([
  // `compose` always sets `propNames`
  ...compose(borders, shadow, display, layout, space, typography, color, flexbox, whiteSpace).propNames!,
  'type',
]);

const Message = styled.div.withConfig({
  shouldForwardProp: shouldForwardPropExcept(FILTERED_PROPS),
})<MessageProps>`
  border: 0.6px solid;
  border-radius: 12px;
  padding: ${themeGet('space.3')}px 24px;
  font-size: 13px;
  line-height: 20px;

  box-shadow: 0px 1px 4px 1px rgba(49, 50, 51, 0.05);

  ${borders}
  ${shadow}
  ${display}
  ${layout}
  ${space}
  ${typography}
  ${color}
  ${flexbox}
  ${whiteSpace}

  ${messageType}

  a {
    text-decoration: underline !important;
    color: ${themeGet('colors.black.800')};
  }
  h1,
  h2,
  h3,
  h4 {
    font-size: 13px;
    margin: 0 0 8px 0;
    font-weight: 700;
  }
  svg[data-type='message-icon'] {
    vertical-align: text-bottom;
  }
`;

const iconColors: Partial<Record<MessageType, string>> = {
  white: 'black.600',
  info: 'blue.500',
  success: 'green.500',
  warning: 'yellow.600',
  error: 'red.500',
};

const icons: Partial<Record<MessageType, React.ReactNode>> = {
  info: <InfoCircle data-type="message-icon" size="1.1em" color="inherit" />,
  success: <CheckCircle data-type="message-icon" size="1.1em" />,
  warning: <ExclamationTriangle data-type="message-icon" size="1.1em" />,
  error: <ExclamationCircle data-type="message-icon" size="1.1em" />,
};

/**
 * Display messages in a box contextualized for message type (error, success...etc)
 */
const MessageBox = ({
  type = 'white',
  withIcon = false,
  icon = null,
  isLoading,
  children,
  alignIcon = 'start',
  ...props
}: MessageBoxProps) => {
  const finalIcon = icon || (withIcon ? icons[type] : null);
  return (
    <Message type={type} {...props}>
      <Flex gap="16px">
        {(finalIcon || isLoading) && (
          <Box flexShrink={0} alignSelf={alignIcon} color={icon ? undefined : iconColors[type]}>
            {isLoading ? <Spinner size="1.2em" /> : finalIcon}
          </Box>
        )}

        <Box flex={1} maxWidth="100%">
          {children}
        </Box>
      </Flex>
    </Message>
  );
};

export default MessageBox;
