import React from 'react';
import { isNil, omitBy, truncate } from 'lodash-es';
import type { IntlShape } from 'react-intl';
import { defineMessages, FormattedMessage } from 'react-intl';
import type {
  ContainerProps,
  ControlProps,
  CSSObjectWithLabel,
  DropdownIndicatorProps,
  GroupBase,
  GroupHeadingProps,
  MultiValueProps,
  OptionProps,
  Props as ReactSelectProps,
  Theme as ReactSelectTheme,
  ValueContainerProps,
} from 'react-select';
import Select, { components as ReactSelectComponents } from 'react-select';
import type { DefaultTheme } from 'styled-components';
import { styled } from 'styled-components';
import type { BorderProps, BorderRadiusProps, LayoutProps, SpaceProps, TypographyProps } from 'styled-system';
import { layout, space, typography } from 'styled-system';

import injectIntl from '@/lib/injectIntl';

import Container from './Container';
import { Flex } from './Grid';
import SearchIcon from './SearchIcon';
import StyledHr from './StyledHr';
import type { StyledTagProps } from './StyledTag';
import StyledTag from './StyledTag';
import { P } from './Text';

const Messages = defineMessages({
  loading: {
    id: 'Select.Loading',
    defaultMessage: 'Loading...',
  },
  noOptions: {
    id: 'Select.NoOptions',
    defaultMessage: 'Nothing found',
  },
  placeholder: {
    id: 'Select.Placeholder',
    defaultMessage: 'No selection',
  },
});

/** Props of the select that are read by the custom components below, but are not part of the `react-select` types */
type CustomSelectProps = {
  'data-cy'?: string;
  'data-testid'?: string;
  truncationThreshold?: number;
  useCompactMode?: boolean;
};

const Option = ({ innerProps, ...props }: OptionProps & { 'data-cy': string }) => (
  <ReactSelectComponents.Option
    {...props}
    innerProps={
      {
        ...innerProps,
        'data-cy': 'select-option',
        title: (props.data as { title?: string })['title'],
      } as React.HTMLProps<HTMLDivElement>
    }
  />
);

const SelectContainer = ({ innerProps, ...props }: ContainerProps) => (
  <ReactSelectComponents.SelectContainer
    {...props}
    innerProps={
      {
        ...innerProps,
        'data-cy': (props.selectProps as CustomSelectProps)['data-cy'] || 'select',
        'data-testid': (props.selectProps as CustomSelectProps)['data-testid'] || 'select',
      } as React.HTMLProps<HTMLDivElement>
    }
  />
);

const MultiValue = ({ children, removeProps, ...props }: MultiValueProps) => {
  // react-select types the remove handlers for a `div`, they are spread on the tag's close button
  const closeButtonProps = removeProps as Record<string, unknown> as StyledTagProps['closeButtonProps'];
  let title: string | undefined;
  if (typeof children === 'string') {
    title = children;
    children = truncate(children, { length: 32 });
  }

  if ((props.selectProps as CustomSelectProps).useCompactMode) {
    return (
      <StyledTag m="4px" variant="rounded" maxHeight="24px" closeButtonProps={closeButtonProps}>
        <Container maxWidth={16} overflow="hidden" title={(props.data as { label?: string }).label || title}>
          {children}
        </Container>
      </StyledTag>
    );
  } else {
    return (
      <StyledTag m="4px" variant="rounded-right" maxHeight="none" closeButtonProps={closeButtonProps} title={title}>
        {children}
      </StyledTag>
    );
  }
};

const ValueContainer = ({ children, ...rest }: ValueContainerProps) => {
  const selectedCount = rest.getValue().length;
  const truncationThreshold = (rest.selectProps as CustomSelectProps).truncationThreshold || 3;
  const isTruncate = selectedCount > truncationThreshold;

  let firstChild: React.ReactNode[] = [];
  let elementNames: string | undefined;

  if (isTruncate) {
    // `react-select` passes the selected values, followed by the input, as the children of its value container
    const [values, input] = children as [React.ReactElement<{ data: { label: string } }>[], React.ReactNode];
    firstChild = [values[0], input];
    elementNames = values
      .slice(1)
      .map(child => child.props.data.label)
      .join(', ');
  }

  return (
    <ReactSelectComponents.ValueContainer {...rest}>
      {!isTruncate ? children : firstChild}
      {isTruncate && (
        <span title={elementNames}>
          <u>
            <FormattedMessage
              defaultMessage="and {selectedCount} others"
              id="vpMxUJ"
              values={{ selectedCount: selectedCount - 1 }}
            />
          </u>
        </span>
      )}
    </ReactSelectComponents.ValueContainer>
  );
};

const STYLES_DISPLAY_NONE = { display: 'none' };

/**
 * Override the default "Caret Down" indicator to use a search icon instead
 */
const DropdownSearchIndicator = (props: DropdownIndicatorProps) => {
  return props.isDisabled ? null : (
    <ReactSelectComponents.DropdownIndicator {...props}>
      <SearchIcon size={16} fill="#aaaaaa" />
    </ReactSelectComponents.DropdownIndicator>
  );
};

const GroupHeading = ({ children, ...props }: GroupHeadingProps) => (
  <ReactSelectComponents.GroupHeading {...props}>
    <Flex justifyContent="space-between" alignItems="center" mr={2}>
      <P
        fontWeight="600"
        fontSize="9px"
        lineHeight="14px"
        textTransform="uppercase"
        letterSpacing="0.6px"
        whiteSpace="nowrap"
        pr={3}
      >
        {children}
      </P>
      <StyledHr flex="1" borderStyle="solid" borderColor="black.300" />
    </Flex>
  </ReactSelectComponents.GroupHeading>
);

/**
 * A map to override the default components of react-select
 */
const customComponents = { SelectContainer, Option, MultiValue, GroupHeading, ValueContainer };
const searchableCustomComponents = { ...customComponents, DropdownIndicator: DropdownSearchIndicator };

const getComponents = (components: StyledSelectProps['components'], useSearchIcon?: boolean) => {
  const baseComponents = useSearchIcon ? searchableCustomComponents : customComponents;
  if (!components) {
    return baseComponents;
  } else {
    return omitBy({ ...baseComponents, ...components }, isNil);
  }
};

/**
 * Adapts react-select's colors to the dark theme.
 */
export const getDarkSelectTheme =
  (selectTheme: StyledSelectProps['theme'], theme: DefaultTheme) => (baseTheme: ReactSelectTheme) => {
    const base = typeof selectTheme === 'function' ? selectTheme(baseTheme) : { ...baseTheme, ...selectTheme };
    const { black, white, primary, red } = theme.colors;
    return {
      ...base,
      colors: {
        ...base.colors,
        neutral0: white.full,
        neutral5: black[50],
        neutral10: black[100],
        neutral20: black[300],
        neutral30: black[400],
        neutral40: black[500],
        neutral50: black[500],
        neutral60: black[600],
        neutral70: black[700],
        neutral80: black[800],
        neutral90: black[900],
        primary: primary[500],
        primary75: primary[400],
        primary50: primary[200],
        primary25: primary[100],
        danger: red[500],
        dangerLight: red[100],
      },
    };
  };

/**
 * Binds our custom theme and wordings to a regular `react-select`'s `Select`.
 * See https://react-select.com for more documentation.
 */
// Any `react-select` component: this factory is only used by `StyledSelect` and `StyledSelectCreatable`, whose public types are explicit.
// Typing it precisely is not worth it for a component that is deprecated in favor of `ui/Select`.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const makeStyledSelect = (
  SelectComponent: React.ComponentType<any>,
  { alwaysSearchable = false } = {},
) => styled(SelectComponent).attrs(
  ({
    theme,
    intl,
    placeholder,
    disabled,
    inputId,
    instanceId,
    isDisabled,
    useSearchIcon,
    hideDropdownIndicator,
    hideMenu,
    error,
    styles = {},
    components,
    isSearchable,
    menuPortalTarget,
    selectTheme,
    noOptionsMessage = () => intl.formatMessage(Messages.noOptions),
    options,
    fontSize = '14px',
    onBlur,
  }) => {
    isSearchable = alwaysSearchable || (isSearchable ?? options?.length > 8);
    return {
      isSearchable,
      menuPortalTarget:
        menuPortalTarget || (menuPortalTarget === null || typeof document === 'undefined' ? undefined : document.body),
      isDisabled: disabled || isDisabled,
      placeholder: placeholder || intl.formatMessage(Messages.placeholder),
      loadingMessage: () => intl.formatMessage(Messages.loading),
      noOptionsMessage,
      components: getComponents(components, useSearchIcon),
      instanceId: instanceId ? instanceId : inputId,
      theme: theme?.isDark ? getDarkSelectTheme(selectTheme, theme) : selectTheme,
      onBlur: (event: React.FocusEvent<HTMLInputElement>) => {
        // Needed for Reect-select to work with Radix UI dialogs
        // https://github.com/JedWatson/react-select/issues/5732#issuecomment-1742107647
        const element = event.relatedTarget;
        if (element && (element.tagName === 'A' || element.tagName === 'BUTTON' || element.tagName === 'INPUT')) {
          (element as HTMLElement).focus();
        }

        onBlur?.(event);
      },
      styles: {
        valueContainer: (baseStyles: CSSObjectWithLabel) => {
          if (styles?.valueContainer) {
            return { ...baseStyles, ...styles.valueContainer };
          } else {
            return baseStyles;
          }
        },
        control: (baseStyles: CSSObjectWithLabel, state: ControlProps) => {
          const customStyles: Record<string, unknown> = { borderColor: theme.colors.black[300] };

          if (error) {
            customStyles.borderColor = theme.colors.red[500];
            customStyles['&:hover'] = { borderColor: theme.colors.red[300] };
          } else if (!state.isFocused) {
            customStyles['&:hover'] = { borderColor: theme.colors.primary[300] };
          } else if (state.isDisabled) {
            customStyles.boxShadow = 'none';
          } else {
            customStyles.borderColor = theme.colors.primary[500];
            customStyles.boxShadow = `inset 0px 2px 2px ${theme.colors.primary[50]}`;
          }

          if (isSearchable !== false) {
            customStyles.cursor = 'text';
          } else {
            customStyles.cursor = 'pointer';
          }

          if (fontSize) {
            customStyles.fontSize = fontSize;
          }

          if (typeof styles?.control === 'function') {
            return styles.control({ ...baseStyles, ...customStyles }, state);
          } else {
            return { ...baseStyles, ...customStyles, ...styles?.control };
          }
        },
        option: (baseStyles: CSSObjectWithLabel, state: OptionProps) => {
          const optionData = state.data as { __background__?: string };
          const customStyles: Record<string, unknown> = { cursor: state.isDisabled ? 'default' : 'pointer' };

          if (optionData.__background__) {
            // Ability to force background by setting a special option prop
            // `white` is mapped to the theme surface so that it adapts to dark mode
            customStyles.background =
              optionData.__background__ === 'white' ? theme.colors.white.full : optionData.__background__;
            // Interactive content (e.g. create buttons) uses isDisabled to prevent selection
            // but should not inherit react-select's greyed-out disabled styling
            if (state.isDisabled) {
              customStyles.opacity = 1;
              customStyles.color = 'inherit';
            }
          } else if (!state.isDisabled && state.isSelected) {
            customStyles.backgroundColor = theme.colors.primary[200];
            customStyles.color = undefined;
          } else if (!state.isDisabled && state.isFocused) {
            customStyles.backgroundColor = theme.colors.primary[100];
          } else if (!state.isDisabled) {
            customStyles['&:hover'] = { backgroundColor: theme.colors.primary[100] };
          }

          if (fontSize) {
            customStyles.fontSize = fontSize;
          }

          return { ...baseStyles, ...customStyles, ...styles?.option };
        },
        singleValue: (baseStyles: CSSObjectWithLabel) => ({
          ...baseStyles,
          width: '100%',
        }),
        menu: (baseStyles: CSSObjectWithLabel) => {
          return hideMenu
            ? STYLES_DISPLAY_NONE
            : {
                ...baseStyles,
                ...styles?.menu,
                overflow: 'hidden', // for children border-radius to apply
                zIndex: 10,
              };
        },
        menuList: (baseStyles: CSSObjectWithLabel) => ({
          ...baseStyles,
          ...styles?.menuList,
          paddingTop: 0,
          paddingBottom: 0,
        }),
        indicatorSeparator: () => ({
          display: 'none',
        }),
        clearIndicator: (baseStyles: CSSObjectWithLabel) => ({
          ...baseStyles,
          cursor: 'pointer',
        }),
        dropdownIndicator: (baseStyles: CSSObjectWithLabel) => {
          if (hideDropdownIndicator) {
            return STYLES_DISPLAY_NONE;
          } else if (styles?.dropdownIndicator) {
            return { ...baseStyles, ...styles.dropdownIndicator };
          } else {
            return baseStyles;
          }
        },
        menuPortal: (baseStyles: CSSObjectWithLabel) => ({
          ...baseStyles,
          zIndex: 99999,
          pointerEvents: 'auto',
        }),
        input: (baseStyles: CSSObjectWithLabel) => {
          if (styles?.input) {
            return { ...baseStyles, ...styles.input };
          } else {
            return baseStyles;
          }
        },
      },
    };
  },
)`
  ${typography}
  ${layout}
  ${space}
`;

export type StyledSelectProps<
  Option = unknown,
  IsMulti extends boolean = boolean,
  Group extends GroupBase<Option> = GroupBase<Option>,
> = LayoutProps &
  TypographyProps &
  BorderProps &
  BorderRadiusProps &
  SpaceProps &
  Omit<ReactSelectProps<Option, IsMulti, Group>, 'styles' | 'components'> & {
    styles?: Record<string, unknown>;
    components?: Record<string, React.ReactNode | React.Component | React.FunctionComponent>;
    intl?: IntlShape;
    disabled?: boolean;
    error?: boolean;
    inputId?: string;
    useSearchIcon?: boolean;
    /** Maximum number of selected values displayed before truncating */
    truncationThreshold?: number;
  };

export type StyledSelectCustomComponent = Select &
  (<Option = unknown, IsMulti extends boolean = false, Group extends GroupBase<Option> = GroupBase<Option>>(
    props: StyledSelectProps<Option, IsMulti, Group> & React.RefAttributes<unknown>,
  ) => React.ReactElement);

// @ts-expect-error theme is not properly typed. No time to spend on this as StyledSelect & styled-components are being deprecated.
const StyledSelect: StyledSelectCustomComponent = makeStyledSelect(Select);

/**
 * @deprecated Use `ui/Select` instead
 */
export default injectIntl(StyledSelect, { forwardRef: true }) as StyledSelectCustomComponent;
