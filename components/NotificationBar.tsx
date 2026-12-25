import React from 'react';
import { Close } from '@styled-icons/material/Close';
import { themeGet } from '@styled-system/theme-get';
import { css, styled } from 'styled-components';

import Container from './Container';
import { Flex } from './Grid';
import Link from './Link';
import StyledLinkButton from './StyledLinkButton';
import { H1 } from './Text';

export const NotificationBarLink = styled(Link)`
  color: ${props => props.theme.colors.blue[900]};
  font-weight: 700;
  text-decoration-line: underline;
  text-decoration-thickness: 2px;
  font-size: 0.85rem;
  line-height: 1.25rem;
`;

export const NotificationBarButton = styled(StyledLinkButton)`
  color: ${props => props.theme.colors.blue[900]};
  font-weight: 700;
  text-decoration-line: underline;
  text-decoration-thickness: 2px;
  font-size: 0.85rem;
  line-height: 1.25rem;
`;

const CloseIcon = styled(Close)`
  font-size: 12px;
  width: 24px;
  height: 24px;
  padding: 4px;
  background: ${props => props.theme.colors.white.full};
  color: ${props => props.theme.colors.blue[900]};
  border-radius: 99999px;
  cursor: pointer;
`;

const NotificationBarContainer = styled(Container)<{ $isSticky: boolean }>`
  background-color: ${props => getBackgroundColor(props.type)};
  color: ${props => props.theme.colors.blue[900]};
  position: relative;
  ${props =>
    props.$isSticky &&
    css`
      position: sticky;
      top: 0;
      z-index: 2999;
      border-bottom: 1px solid ${props => props.theme.colors.red[200]};
      box-shadow: 0px 4px 8px rgba(0, 0, 0, 0.25);
    `}
`;

const getBackgroundColor = (type?: string) => {
  switch (type) {
    case 'warning':
      return themeGet('colors.yellow.100');
    case 'error':
      return themeGet('colors.red.100');
    case 'success':
      return themeGet('colors.green.100');
    case 'info':
    default:
      return themeGet('colors.blue.200');
  }
};

const NotificationBar = ({
  title,
  description = undefined,
  type,
  actions = undefined,
  inline = false,
  dismiss = undefined,
  isSticky = false,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  type: 'warning' | 'error' | 'success' | 'info';
  actions?: React.ReactNode;
  inline?: boolean;
  dismiss?: () => void;
  isSticky?: boolean;
}) => {
  return (
    <NotificationBarContainer
      data-cy="notification-bar"
      type={type}
      display="flex"
      alignItems="center"
      flexDirection="row"
      padding="12px 25px"
      $isSticky={isSticky}
    >
      <Container display="flex" alignItems="center" flexDirection="column" textAlign="center" flex="1">
        <Container maxWidth={inline ? '1200px' : '672px'}>
          {title && (
            <H1
              fontSize="0.85rem"
              lineHeight="1.25rem"
              mx="4px"
              textAlign="center"
              letterSpacing="0px"
              {...(description && { mb: '6px' })}
              {...(inline && { display: 'inline' })}
            >
              {title}
            </H1>
          )}
          {description && (
            <Container
              fontSize="0.85rem"
              lineHeight="1.25rem"
              textAlign="center"
              letterSpacing="0px"
              mx="4px"
              {...(inline && { display: 'inline' })}
              {...(actions && { mb: '6px' })}
            >
              {description}
            </Container>
          )}

          {actions && (
            <Container display={inline ? 'inline-flex' : 'block'} mx="4px">
              <Flex justifyContent="center" gridGap="8px">
                {Array.isArray(actions) ? actions.map(action => action) : actions}
              </Flex>
            </Container>
          )}
        </Container>
      </Container>

      {dismiss && (
        <StyledLinkButton onClick={dismiss}>
          <CloseIcon />
        </StyledLinkButton>
      )}
    </NotificationBarContainer>
  );
};

export default NotificationBar;
