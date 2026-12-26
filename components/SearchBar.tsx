import React from 'react';
import { defineMessages, useIntl } from 'react-intl';

import SearchForm from './SearchForm';

const messages = defineMessages({
  searchPlaceholder: {
    id: 'search.placeholder',
    defaultMessage: 'Search...',
  },
});

type SearchBarProps = {
  onSubmit(...args: unknown[]): unknown;
  defaultValue?: string;
  maxWidth?: string;
  placeholder?: string;
} & React.ComponentProps<typeof SearchForm>;

/**
 * A wrapper around `SearchForm` that holds state and interacts with parent
 * through `onSubmit`, rather than `onChange`.
 */
const SearchBar = ({ onSubmit, defaultValue, placeholder, ...props }: SearchBarProps) => {
  const [value, setValue] = React.useState(defaultValue || '');
  const intl = useIntl();

  const handleClearFilter = () => {
    setValue('');
    onSubmit(null);
  };

  // Reset value when `defaultValue` change, to handle reset filters
  React.useEffect(() => {
    setValue(defaultValue || '');
  }, [defaultValue]);

  return (
    <SearchForm
      placeholder={placeholder || intl.formatMessage(messages.searchPlaceholder)}
      value={value}
      onChange={setValue}
      onSubmit={(event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        // The submitted form has an input named "q"
        const searchInput = event.currentTarget.elements.namedItem('q') as HTMLInputElement;
        onSubmit(searchInput.value || null);
      }}
      onClearFilter={handleClearFilter}
      {...props}
    />
  );
};

export default SearchBar;
