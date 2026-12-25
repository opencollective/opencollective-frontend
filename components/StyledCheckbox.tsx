import React from 'react';
import { themeGet } from '@styled-system/theme-get';
import { omit } from 'lodash-es';
import styled, { css } from 'styled-components';
import { size, typography } from 'styled-system';

import Spinner from './Spinner';

const IconCheckmark = () => {
  return (
    <svg width="8" height="8" viewBox="0 0 8 8" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        id="checkmark-tiny"
        d="M3.30913 8C3.0158 8 2.73358 7.88442 2.52358 7.67438L0.32583 5.47599C-0.10861 5.04257 -0.10861 4.34021 0.32583 3.90569C0.760269 3.47116 1.46248 3.47116 1.89692 3.90569L3.16913 5.17835L5.98574 0.462633C6.34352 -0.0341285 7.03573 -0.149706 7.53683 0.20814C8.03572 0.565985 8.14905 1.26056 7.79128 1.75843L4.21134 7.53769C4.01245 7.81663 3.68357 8 3.30913 8Z"
      />
    </svg>
  );
};

const CustomCheckbox = styled.span`
  display: flex;
  justify-content: center;
  align-items: center;
  position: absolute;
  cursor: pointer;
  border: 1px solid ${themeGet('colors.black.300')};
  border-radius: 4px;
  background-color: ${themeGet('colors.white.full')};
  transition: background-color 0.2s;

  svg {
    opacity: 0;
    height: 0.572em;
    width: 0.572em;
    fill: white;
  }

  svg[data-spinner='true'] {
    opacity: 1;
    fill: #999999;
  }
`;

type CheckboxContainerProps = {
  alignItems?: string;
  width?: string;
  error?: boolean;
  $checked?: boolean;
  fontSize?: number | string;
  size?: number | string;
};

const CheckboxContainer = styled.div<CheckboxContainerProps>`
  position: relative;
  display: flex;
  align-items: ${props => props.alignItems};
  line-height: 1.4em;
  cursor: pointer;
  ${typography}
  width: ${props => props.width};

  /* Hide the default checkbox */
  input {
    position: absolute;
    opacity: 0;
    height: 0;
    width: 0;
  }

  label {
    cursor: pointer;
    margin: 0;
    margin-left: 1.4rem;
    z-index: 9;
    font-weight: normal;
    width: auto;
  }

  /* Show our custom checkbox */
  ${CustomCheckbox} {
    ${size}
    ${props =>
      props.error &&
      css`
        border-color: ${themeGet('colors.red.500')};
      `}
  }

  /* Disabled */
  input:disabled {
    & ~ ${CustomCheckbox} {
      background: ${themeGet('colors.black.50')};
      border: 1px solid ${themeGet('colors.black.200')};
      cursor: not-allowed;
      svg {
        fill: ${themeGet('colors.primary.200')};
      }
    }
    & ~ label {
      cursor: not-allowed;
    }
  }

  ${props =>
    props.$checked
      ? css`
          /* Checked */
          ${CustomCheckbox} {
            background: ${themeGet('colors.primary.500')};
            border-color: ${themeGet('colors.primary.500')};
            svg {
              opacity: 1;
            }
            svg[data-spinner='true'] {
              fill: #eeeeee;
            }
          }
        `
      : css`
          /* Hover label / checkbox - only for pointer devices (ignored on touch devices) */
          @media (hover: hover) {
            &:hover ${CustomCheckbox} {
              background: ${themeGet('colors.primary.100')};
              border-color: ${themeGet('colors.primary.100')};
              svg {
                opacity: 1;
              }
            }
          }
        `}
`;

type Props = {
  name?: string;
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: (event: {
    name?: string;
    checked: boolean;
    type: 'checkbox';
    target: { name?: string; value: boolean; checked: boolean };
  }) => void;
  disabled?: boolean;
  isLoading?: boolean;
  loading?: boolean;
  required?: boolean;
  label?: React.ReactNode;
  size?: number | string;
  inputId?: string;
  width?: string;
  alignItems?: string;
  fontSize?: number | string;
  error?: boolean;
};

type State = {
  checked?: boolean;
};

class StyledCheckbox extends React.Component<Props, State> {
  static defaultProps = {
    size: '14px',
    defaultChecked: false,
    width: 'auto',
    alignItems: 'center',
  };

  constructor(props: Props) {
    super(props);
    this.state = { checked: props.defaultChecked };
  }

  onChange(newValue: boolean) {
    const { name, checked, onChange, disabled, isLoading } = this.props;

    if (disabled || isLoading) {
      return false;
    }

    if (checked === undefined) {
      this.setState({ checked: newValue });
    }

    if (onChange) {
      onChange({ name, checked: newValue, type: 'checkbox', target: { name, value: newValue, checked: newValue } });
    }
  }

  render() {
    const {
      name,
      checked,
      label,
      disabled,
      size,
      inputId,
      width,
      alignItems,
      isLoading,
      fontSize,
      required,
      ...props
    } = this.props;
    const realChecked = checked === undefined ? this.state.checked : checked;
    return (
      <CheckboxContainer
        role="button"
        tabIndex={0}
        $checked={realChecked}
        onClick={e => {
          e.preventDefault();
          e.stopPropagation();
          this.onChange(!realChecked);
        }}
        onKeyDown={event => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            this.onChange(!realChecked);
          }
        }}
        fontSize={fontSize || size}
        size={size}
        width={width}
        alignItems={alignItems}
        data-cy={`checkbox-${name}`}
        {...omit(props, ['defaultChecked', 'onChange'])}
      >
        <input
          id={inputId}
          name={name}
          type="checkbox"
          checked={realChecked}
          disabled={disabled}
          required={required}
          readOnly
          tabIndex={-1} // Prevents the checkbox from being focused, since we're using the container as the focusable element
        />
        <CustomCheckbox data-cy="custom-checkbox">
          {isLoading ? <Spinner size={size} /> : <IconCheckmark />}
        </CustomCheckbox>
        {label && <label htmlFor={inputId}>{label}</label>}
      </CheckboxContainer>
    );
  }
}

/**
 * @deprecated Use `ui/Checkbox` instead
 */
export default StyledCheckbox;
