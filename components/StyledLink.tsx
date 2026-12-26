import { themeGet } from '@styled-system/theme-get';
import type React from 'react';
import { css, styled } from 'styled-components';
import type { BorderProps, ColorProps, LayoutProps, SpaceProps, TypographyProps } from 'styled-system';
import { background, border, color, compose, layout, space, system, typography } from 'styled-system';

import { shouldForwardPropExcept } from '../lib/styled_components_utils';
import { textDecoration, whiteSpace } from '../lib/styled-system-custom-properties';
import type { ButtonSize, ButtonStyle } from '../lib/theme/variants/button';
import { buttonSize, buttonStyle } from '../lib/theme/variants/button';

type StyledLinkProps = BorderProps &
  LayoutProps &
  SpaceProps &
  TypographyProps &
  ColorProps &
  React.HTMLProps<HTMLAnchorElement> & {
    buttonStyle?: ButtonStyle;
    buttonSize?: ButtonSize;
    openInNewTab?: boolean;
    openInNewTabNoFollow?: boolean;
    openInNewTabNoFollowRelMe?: boolean;
    truncateOverflow?: boolean;
    $underlineOnHover?: boolean;
    $hoverColor?: string;
  };

// Style props should not be forwarded to the DOM, nor to components passed with `as`
const FILTERED_PROPS = new Set([
  ...(compose(border, color, layout, space, typography, textDecoration, whiteSpace, background).propNames ?? []),
  'buttonStyle',
  'buttonSize',
  'openInNewTab',
  'openInNewTabNoFollow',
  'openInNewTabNoFollowRelMe',
  'truncateOverflow',
]);

/**
 * styled-component anchor tag using styled-system
 *
 * @see See [styled-system docs](https://github.com/jxnblk/styled-system/blob/master/docs/api.md) for usage of those props
 */
const StyledLink = styled.a
  .withConfig({
    shouldForwardProp: shouldForwardPropExcept(FILTERED_PROPS),
  })
  .attrs<StyledLinkProps>(props => {
    const base = {
      color: props.color ?? 'primary.500',
      $hoverColor: props.$hoverColor ?? 'primary.400',
    };

    if (props.openInNewTab) {
      return {
        ...base,
        target: '_blank',
        rel: 'noopener noreferrer',
      };
    } else if (props.openInNewTabNoFollow) {
      return {
        ...base,
        target: '_blank',
        rel: 'noopener noreferrer nofollow',
      };
    } else if (props.openInNewTabNoFollowRelMe) {
      return {
        ...base,
        target: '_blank',
        rel: 'noopener noreferrer nofollow me',
      };
    } else {
      return base;
    }
  })<StyledLinkProps>`
  cursor: pointer;
  text-decoration: none;

  /* Disable button styles */
  ${props =>
    props.as === 'button' &&
    css`
      background: none;
      color: inherit;
      border: none;
      padding: 0;
      font: inherit;
      cursor: pointer;
      outline: inherit;
    `}

  ${border}
  ${color}
  ${layout}
  ${space}
  ${typography}
  ${textDecoration}
  ${whiteSpace}

  ${props =>
    props.buttonStyle &&
    css`
      outline: 0;
      border: 1px solid;
      border-style: solid;
      border-width: 1px;
      border-radius: 100px;
      text-align: center;

      &:disabled {
        cursor: not-allowed;
      }
    `}

  ${buttonStyle}
  ${buttonSize}
  ${background}

  &[disabled] {
    pointer-events: none;
    cursor: default;
    text-decoration: none;
    color: ${themeGet('colors.black.300')};
  }

  ${props =>
    props.truncateOverflow &&
    css`
      text-overflow: ellipsis;
      white-space: nowrap;
      overflow: hidden;
    `}

  &:hover {
    ${system({ $hoverColor: { property: 'color', scale: 'colors' } })}

    ${props =>
      props.$underlineOnHover &&
      css`
        text-decoration: underline;
      `}
  }
`;

export default StyledLink;
