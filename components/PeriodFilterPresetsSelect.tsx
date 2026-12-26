import React from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import type { Theme } from 'react-select';

import { stripTime } from '../lib/date-utils';
import dayjs from '../lib/dayjs';

import type { StyledSelectProps } from './StyledSelect';
import { StyledSelectFilter } from './StyledSelectFilter';

const getPastDateInterval = (timeUnit: 'week' | 'month' | 'year') => {
  const from = dayjs().subtract(1, timeUnit).startOf(timeUnit);
  return { from, to: from.endOf(timeUnit) };
};

/**
 * Some presets for time filters
 */
export const PERIOD_FILTER_PRESETS = {
  allTime: {
    label: <FormattedMessage defaultMessage="All time" id="s+lPP3" />,
    getInterval: () => ({ from: null, to: null }),
  },
  today: {
    label: <FormattedMessage defaultMessage="Today" id="zWgbGg" />,
    getInterval: () => ({ from: dayjs().startOf('day'), to: dayjs().endOf('day') }),
  },
  thisMonth: {
    label: <FormattedMessage defaultMessage="This Month" id="3PZa76" />,
    getInterval: () => ({ from: dayjs().startOf('month'), to: dayjs().endOf('day') }),
  },
  thisYear: {
    label: <FormattedMessage defaultMessage="This Year" id="OGk6DC" />,
    getInterval: () => ({ from: dayjs().startOf('year'), to: dayjs().endOf('day') }),
  },
  pastWeek: {
    label: <FormattedMessage defaultMessage="Past Week" id="li7Ez6" />,
    getInterval: () => getPastDateInterval('week'),
  },
  pastMonth: {
    label: <FormattedMessage defaultMessage="Past Month" id="+n7iNv" />,
    getInterval: () => getPastDateInterval('month'),
  },
  pastYear: {
    label: <FormattedMessage defaultMessage="Past Year" id="B0DOrM" />,
    getInterval: () => getPastDateInterval('year'),
  },
};

const PERIOD_FILTER_SELECT_STYLES = {
  dropdownIndicator: { paddingTop: 0, paddingBottom: 0 },
  option: { fontSize: '12px' },
};

type PresetKey = keyof typeof PERIOD_FILTER_PRESETS;
// `PERIOD_FILTER_PRESETS` is a plain object literal: its keys are exactly the `PresetKey`s
const PRESET_KEYS = Object.keys(PERIOD_FILTER_PRESETS) as PresetKey[];

type PeriodOption = { value: string; label: React.ReactNode };

type PeriodInterval = { from?: dayjs.ConfigType; to?: dayjs.ConfigType };

const getSelectedPeriodOptionFromInterval = ({ from, to }: PeriodInterval) => {
  const isSameDay = (dayjsDate: dayjs.Dayjs | null, otherDate: dayjs.ConfigType) =>
    (!dayjsDate && !otherDate) || dayjsDate?.isSame(otherDate, 'day');
  const preset = PRESET_KEYS.find(preset => {
    const presetDetails = PERIOD_FILTER_PRESETS[preset];
    const presetInterval = presetDetails.getInterval();
    return isSameDay(presetInterval.from, from) && isSameDay(presetInterval.to, to);
  });

  if (preset) {
    return { label: PERIOD_FILTER_PRESETS[preset].label, value: preset as string };
  } else {
    return { label: 'Custom', value: 'custom' };
  }
};

const periodSelectThemeBuilder = (theme: Theme) => ({ ...theme, spacing: { ...theme.spacing, controlHeight: 28 } });

type PeriodFilterPresetsSelectProps<Interval extends PeriodInterval> = Omit<
  StyledSelectProps<PeriodOption, false>,
  'options' | 'value' | 'onChange' | 'styles'
> & {
  onChange: (interval: Interval) => void;
  interval: Partial<Interval>;
  inputId?: string;
  formatDateFn?: (date: dayjs.Dayjs | null) => dayjs.ConfigType;
  SelectComponent?: typeof StyledSelectFilter;
  styles?: Record<string, unknown>;
};

const PeriodFilterPresetsSelect = <Interval extends PeriodInterval>({
  onChange,
  interval,
  inputId = undefined,
  formatDateFn = stripTime,
  SelectComponent = StyledSelectFilter,
  styles = PERIOD_FILTER_SELECT_STYLES,
  ...selectProps
}: PeriodFilterPresetsSelectProps<Interval>) => {
  const intl = useIntl();
  const selectedOption = React.useMemo(() => getSelectedPeriodOptionFromInterval(interval), [interval]);
  const options = React.useMemo(() => {
    return PRESET_KEYS.map(presetKey => ({
      value: presetKey as string,
      label: PERIOD_FILTER_PRESETS[presetKey].label,
    }));
  }, [intl]);

  // `selectTheme` is read by `StyledSelect` but missing from its public props type; forwarded as-is
  return (
    <SelectComponent<PeriodOption>
      {...selectProps}
      inputId={inputId}
      value={selectedOption}
      options={options}
      {...{ selectTheme: periodSelectThemeBuilder }}
      styles={styles}
      onChange={option => {
        // The select is not clearable, so an option is always provided
        const { value } = option!;
        if (value === 'custom') {
          return interval;
        } else {
          const newInterval = { ...PERIOD_FILTER_PRESETS[value as PresetKey].getInterval() };
          // The caller's `formatDateFn` formats the dates for its own interval type
          onChange({
            ...interval,
            from: formatDateFn(newInterval.from),
            to: formatDateFn(newInterval.to),
          } as Interval);
        }
      }}
    />
  );
};

export default PeriodFilterPresetsSelect;
