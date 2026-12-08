import React from 'react';
import { clsx } from 'clsx';
import { debounce } from 'lodash-es';
import { AtSign } from 'lucide-react';
import { defineMessage, useIntl } from 'react-intl';
import { z } from 'zod';

import type { FilterComponentProps, FilterConfig } from '../../../lib/filters/filter-types';

import { Input } from '../../ui/Input';

const emailFilterSchema = z.string().min(1).email().optional().catch(undefined);

export const emailFilter: FilterConfig<z.infer<typeof emailFilterSchema>> = {
  schema: emailFilterSchema,
  filter: {
    labelMsg: defineMessage({ id: 'Email', defaultMessage: 'Email' }),
    StandaloneComponent: EmailFilter,
    static: true,
  },
};

function EmailFilter({ value, labelMsg, onChange, highlighted }: FilterComponentProps<string | undefined>) {
  const intl = useIntl();
  const [input, setInput] = React.useState(value);
  const debouncedOnChange = React.useMemo(() => debounce(onChange, 500), [onChange]);
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    // Only update text filter input from outside when it is not focused
    if (inputRef.current !== document.activeElement) {
      setInput(value || '');
    }
  }, [value]);

  return (
    <div className="relative">
      <AtSign
        size={16}
        className={clsx(
          'pointer-events-none absolute top-0 bottom-0 left-3 h-full text-muted-foreground',
          highlighted && value && 'text-primary',
        )}
      />
      <Input
        className={clsx('h-9 w-[150px] rounded-full pl-8 lg:w-[300px]')}
        ref={inputRef}
        // Set by the filter config
        placeholder={intl.formatMessage(labelMsg!)}
        value={input || ''}
        onChange={e => {
          setInput(e.target.value);
          debouncedOnChange(e.target.value);
        }}
      />
    </div>
  );
}
