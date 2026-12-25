import React from 'react';
import { Search, X } from 'lucide-react';
import type { Router } from 'next/router';
import { withRouter } from 'next/router';
import type { IntlShape } from 'react-intl';
import { styled } from 'styled-components';
import { borderColor, borderRadius, height, typography } from 'styled-system';

import { compose } from '../lib/utils';
import injectIntl from '@/lib/injectIntl';

import { Box, Flex } from './Grid';
import Spinner from './Spinner';
import StyledInput from './StyledInput';
import StyledRoundButton from './StyledRoundButton';
import { Span } from './Text';

type SearchInputContainerProps = {
  borderRadius?: string;
  borderColor?: string;
  height?: string;
};

const SearchInputContainer = styled(Flex)<SearchInputContainerProps>`
  border: 1px solid;
  ${borderColor};
  ${borderRadius};
  ${height};
  background-color: ${props => props.theme.colors.white.full};

  input[type='search']::-webkit-search-cancel-button,
  input[type='search']::-webkit-search-clear-button {
    -webkit-appearance: none;
    appearance: none;
    display: none;
  }
`;

const SearchInput = styled(Box)`
  && {
    appearance: none;
    background-color: transparent;
    border: none;
    margin-right: 1.5rem;
    ${typography}
    &::placeholder {
      color: ${props => props.theme.colors.black[500]};
    }
  }
`;

const SearchButton = styled(Flex)`
  && {
    appearance: none;
    background-color: transparent;
    border: none;
  }
`;

const ClearFilterButton = styled.button`
  appearance: none;
  background-color: transparent;
  border: none;
  margin-right: 8px;
  padding: 4px;
`;

type SearchFormProps = {
  onSubmit?: React.FormEventHandler<HTMLFormElement>;
  placeholder?: string;
  width?: number | string;
  autoFocus?: boolean;
  defaultValue?: string;
  value?: string;
  onChange?: (value: string) => void;
  borderRadius?: string;
  borderColor?: string;
  height?: string;
  disabled?: boolean;
  onFocus?: () => void;
  autoComplete?: string;
  fontStyle?: string;
  letterSpacing?: string;
  fontSize?: string;
  lineHeight?: string;
  fontWeight?: string;
  className?: string;
  onClearFilter?: () => void;
  /** @ignore from injectIntl */
  intl: IntlShape;
  /** Padding on the wrapper, defaults to 1 */
  py?: number;
  showSearchButton?: boolean;
  searchButtonStyles?: React.CSSProperties;
  closeSearchModal?: () => void;
  router: Router;
};

type SearchFormState = {
  isLoading: boolean;
};

class SearchForm extends React.Component<SearchFormProps, SearchFormState> {
  constructor(props: SearchFormProps) {
    super(props);
    this.state = { isLoading: false };
  }

  handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // The submitted form has an input named "q"
    const searchInput = event.currentTarget.elements.namedItem('q') as HTMLInputElement;
    this.setState({ isLoading: true });
    this.props.router.push({ pathname: '/search', query: { q: searchInput.value } });
    this.props.closeSearchModal?.();
  };

  render() {
    const {
      onSubmit = this.handleSubmit,
      placeholder = 'Search...',
      width = 1,
      autoFocus,
      defaultValue,
      value,
      onChange,
      borderRadius = '20px',
      borderColor = 'black.300',
      height = '48px',
      disabled,
      onFocus,
      autoComplete = 'on',
      fontStyle = '',
      letterSpacing = '0',
      fontSize = '0.75rem',
      lineHeight,
      fontWeight,
      className,
      onClearFilter,
      intl,
    } = this.props;
    return (
      <form action="/search" method="GET" onSubmit={onSubmit} className={className}>
        <SearchInputContainer
          borderRadius={borderRadius}
          borderColor={borderColor}
          height={height}
          alignItems="center"
          justifyContent="space-between"
          p={this.props.py || 1}
        >
          <SearchButton as="button" ml={2} p={1}>
            <Search size={18} className="text-slate-500">
              <title>Search</title>
            </Search>
          </SearchButton>
          <SearchInput
            as={StyledInput}
            flex={1}
            type="search"
            name="q"
            autoFocus={autoFocus}
            placeholder={placeholder}
            py={1}
            px={2}
            width={width}
            fontSize={fontSize}
            fontStyle={fontStyle}
            letterSpacing={letterSpacing}
            lineHeight={lineHeight}
            fontWeight={fontWeight}
            aria-label="Open Collective search input"
            defaultValue={defaultValue}
            value={value}
            // `as={StyledInput}` is not reflected in the inferred event target type
            onChange={onChange && (e => onChange((e.target as HTMLInputElement).value))}
            disabled={disabled}
            onFocus={onFocus}
            autoComplete={autoComplete}
          />
          {this.props.value && (
            <ClearFilterButton
              onClick={onClearFilter}
              aria-label={intl.formatMessage({ id: 'search.clear', defaultMessage: 'Clear search' })}
            >
              <X size={13} className="text-slate-500" />
            </ClearFilterButton>
          )}
          {this.props.showSearchButton && (
            <StyledRoundButton
              style={{
                backgroundColor: 'var(--color-gray-50)',
                color: 'var(--color-gray-800)',
                ...this.props.searchButtonStyles,
              }}
              isBorderless
              mr="6px"
            >
              {this.state.isLoading ? <Spinner size="20px" /> : <Span>→</Span>}
            </StyledRoundButton>
          )}
        </SearchInputContainer>
      </form>
    );
  }
}

const composedFunction = compose(withRouter, injectIntl);

export default composedFunction(SearchForm);
