import React from 'react';
import { PopoverPortal } from '@radix-ui/react-popover';
import { groupBy, intersection, isEqual, last, sortBy, truncate } from 'lodash-es';
import memoizeOne from 'memoize-one';
import type { IntlShape, MessageDescriptor } from 'react-intl';
import { defineMessages, FormattedMessage } from 'react-intl';
import type { FormatOptionLabelMeta, SelectInstance } from 'react-select';
import { styled } from 'styled-components';
import { isEmail } from 'validator';

import { CollectiveType } from '../lib/constants/collectives';
import injectIntl from '@/lib/injectIntl';

import { Popover, PopoverAnchor, PopoverContent } from './ui/Popover';
import Avatar from './Avatar';
import { InviteCollectiveDropdownOption } from './CollectivePickerInviteMenu';
import CollectiveTypePicker from './CollectiveTypePicker';
import Container from './Container';
import CreateCollectiveMiniForm from './CreateCollectiveMiniForm';
import { Flex } from './Grid';
import type { StyledSelectProps } from './StyledSelect';
import StyledSelect from './StyledSelect';
import { Span } from './Text';

const CollectiveTypesI18n: Partial<Record<string, MessageDescriptor>> = defineMessages({
  [CollectiveType.COLLECTIVE]: {
    id: 'collective.types.collective',
    defaultMessage: '{n, plural, one {Collective} other {Collectives}}',
  },
  [CollectiveType.ORGANIZATION]: {
    id: 'collective.types.organization',
    defaultMessage: '{n, plural, one {Organization} other {Organizations}}',
  },
  [CollectiveType.USER]: {
    id: 'collective.types.user',
    defaultMessage: '{n, plural, one {person} other {people}}',
  },
  [CollectiveType.VENDOR]: {
    id: 'CollectiveType.Vendor',
    defaultMessage: '{count, plural, one {Vendor} other {Vendors}}',
  },
});

const Messages = defineMessages({
  createNew: {
    id: 'CollectivePicker.CreateNew',
    defaultMessage: 'Create new',
  },
  inviteNew: {
    id: 'CollectivePicker.InviteNew',
    defaultMessage: 'Invite new',
  },
});

const CollectiveLabelTextContainer = styled.div`
  display: flex;
  flex-direction: column;
  text-align: left;
  margin-left: 8px;
`;

/**
 * Default label builder used to render a collective. For sections titles and custom options,
 * this will just return the default label.
 */
export const DefaultCollectiveLabel = (
  { value: collective }: { value?: Collective | null },
  context?: FormatOptionLabelMeta<CollectiveOption>,
) => {
  const selected = (context?.selectValue ?? []).some(o => o.value?.slug === collective?.slug);
  return !collective ? (
    <Span fontSize="12px" lineHeight="18px" color="black.500">
      <FormattedMessage defaultMessage="No collective" id="159cQ8" />
    </Span>
  ) : (
    <Flex alignItems="center">
      <Avatar collective={collective} radius={16} />
      <CollectiveLabelTextContainer
        role="option"
        {...({ value: collective.slug } as React.ComponentProps<typeof CollectiveLabelTextContainer>)}
        aria-selected={selected}
      >
        <Span fontSize="12px" fontWeight="500" lineHeight="18px" color="black.700">
          {truncate(collective.name, { length: 40 })}
        </Span>
        <Span fontSize="11px" lineHeight="13px" color="black.500">
          {collective.slug && collective.type !== 'VENDOR' ? `@${collective.slug}` : collective.email || ''}
        </Span>
      </CollectiveLabelTextContainer>
    </Flex>
  );
};

// Some flags to differentiate options in the picker
export const FLAG_COLLECTIVE_PICKER_COLLECTIVE = '__collective_picker_collective__';
export const FLAG_NEW_COLLECTIVE = '__collective_picker_new__';
const FLAG_INVITE_NEW = '__collective_picker_invite_new__';

export const CUSTOM_OPTIONS_POSITION = {
  TOP: 'TOP',
  BOTTOM: 'BOTTOM',
};

const { USER, ORGANIZATION, COLLECTIVE, FUND, EVENT, PROJECT, VENDOR } = CollectiveType;

const sortedAccountTypes = [VENDOR, 'INDIVIDUAL', USER, ORGANIZATION, COLLECTIVE, FUND, EVENT, PROJECT];

const isSameCollective = (a?: Collective | null, b?: Collective | null) => {
  if (a?.id && b?.id && a.id === b.id) {
    return true;
  }
  if (a?.slug && b?.slug && a.slug === b.slug) {
    return true;
  }
  return false;
};

const getCollectivesFromOptions = (options: CollectiveOption[]) => {
  const collectives: Array<Collective | null | undefined> = [];
  options.forEach(option => {
    if (option[FLAG_COLLECTIVE_PICKER_COLLECTIVE]) {
      collectives.push(option.value);
    } else if (option.options) {
      option.options.forEach((subOption: CollectiveOption) => {
        if (subOption[FLAG_COLLECTIVE_PICKER_COLLECTIVE]) {
          collectives.push(subOption.value);
        }
      });
    }
  });
  return collectives;
};

const isCollectiveInList = (collective: Collective, collectives: Array<Collective | null | undefined>) =>
  collectives.some(c => isSameCollective(collective, c));

type Collective = {
  id?: number | string;
  legacyId?: number;
  slug?: string;
  name?: string;
  type?: string;
  email?: string;
  imageUrl?: string;
  isIncognito?: boolean;
};

type CollectiveOption = {
  label?: React.ReactNode;
  value?: Collective | null;
  options?: CollectiveOption[];
  isDisabled?: boolean;
  types?: string[];
  isNew?: boolean;
  __background__?: string;
  [FLAG_COLLECTIVE_PICKER_COLLECTIVE]?: boolean;
  [FLAG_NEW_COLLECTIVE]?: boolean;
  [FLAG_INVITE_NEW]?: boolean;
};

type BuildOption = (collective: Collective | null) => CollectiveOption | null;

type CollectivePickerProps = Omit<
  StyledSelectProps,
  | 'onChange'
  | 'onInputChange'
  | 'value'
  | 'options'
  | 'defaultValue'
  | 'formatOptionLabel'
  | 'isDisabled'
  | 'menuIsOpen'
  | 'isSearchable'
> & {
  inputId?: string;
  /** @ignore from injectIntl */
  intl: IntlShape;
  collectives?: Collective[];
  creatable?: boolean | string[];
  customOptions?: CollectiveOption[];
  customOptionsPosition?: string;
  formatOptionLabel?: (
    option: CollectiveOption,
    context?: FormatOptionLabelMeta<CollectiveOption>,
    intl?: IntlShape,
  ) => React.ReactNode;
  getDefaultOptions?: (buildOption: BuildOption, allOptions: CollectiveOption[]) => unknown;
  getOptions?: (buildOption: BuildOption) => unknown;
  groupByType?: boolean;
  onChange?: (option: CollectiveOption, actionMeta?: unknown) => void;
  onInputChange?: (searchText: string) => void;
  onCreateClick?: (type: string) => void;
  onSelectNewCollectiveOption?: (args: {
    searchText: string;
    onCreatedCollective: (collective: Collective) => void;
  }) => void;
  onInvite?: (invite: boolean) => void;
  sortFunc?: (collectives: Collective[]) => Collective[];
  types?: string[];
  isDisabled?: boolean;
  menuIsOpen?: boolean;
  minWidth?: number | string;
  maxWidth?: number | string;
  width?: number | string;
  addLoggedInUserAsAdmin?: boolean;
  renderNewCollectiveOption?: (args: {
    searchText: string;
    onCreatedCollective: (collective: Collective) => void;
  }) => React.ReactNode;
  isSearchable?: boolean;
  expenseType?: string;
  useBeneficiaryForVendor?: boolean;
  loading?: boolean;
  isLoading?: boolean;
  isMulti?: boolean;
  collective?: Collective | Collective[] | null;
  excludeAdminFields?: boolean;
  createCollectiveOptionalFields?: React.ComponentProps<typeof CreateCollectiveMiniForm>['optionalFields'];
  invitable?: boolean;
  HostCollectiveId?: number;
  vendorVisibleToAccountIds?: number[];
};

type CollectivePickerState = {
  createFormCollectiveType: string | null;
  displayInviteMenu: boolean | null;
  menuIsOpen: boolean | null;
  createdCollectives: Collective[];
  searchText: string;
  showCreatedCollective?: boolean;
  createdCollective?: Collective;
};

/**
 * An overset og `StyledSelect` specialized to display, filter and pick a collective from a given list.
 * Accepts all the props from [StyledSelect](#!/StyledSelect).
 *
 * If you want the collectives to be automatically loaded from the API, check `CollectivePickerAsync`.
 */
class CollectivePicker extends React.PureComponent<CollectivePickerProps, CollectivePickerState> {
  static defaultProps = {
    groupByType: true,
    getDefaultOptions: () => undefined,
    getOptions: () => undefined,
    formatOptionLabel: DefaultCollectiveLabel,
    sortFunc: (collectives: Collective[]) => sortBy(collectives, 'name'),
  };

  constructor(props: CollectivePickerProps) {
    super(props);
    this.containerRef = React.createRef();
    this.selectRef = React.createRef();
  }

  state: CollectivePickerState = {
    createFormCollectiveType: null,
    displayInviteMenu: null,
    menuIsOpen: null,
    createdCollectives: [],
    searchText: '',
  };

  containerRef: React.RefObject<HTMLDivElement | null>;

  selectRef: React.RefObject<SelectInstance<unknown, boolean> | null>;

  /**
   * Function to generate a single select option
   */
  buildCollectiveOption(collective: Collective): CollectiveOption;
  buildCollectiveOption(collective: null): null;
  buildCollectiveOption(collective: Collective | null): CollectiveOption | null;
  buildCollectiveOption(collective: Collective | null): CollectiveOption | null {
    if (collective === null) {
      return null;
    } else {
      return { value: collective, label: collective.name, [FLAG_COLLECTIVE_PICKER_COLLECTIVE]: true };
    }
  }

  /**
   * From a collectives list, returns a list of options that can be provided to a `StyledSelect`.
   *
   * @param {Array|null} collectives
   * @param {Boolean} groupByType
   * @param {function} sortFunc
   * @param {object} intl
   */
  getOptionsFromCollectives = memoizeOne(
    (
      collectives: Collective[] | undefined,
      groupByType: boolean | undefined,
      sortFunc: NonNullable<CollectivePickerProps['sortFunc']>,
      intl: IntlShape,
    ) => {
      if (!collectives || collectives.length === 0) {
        return [];
      }

      // If not grouped, just sort the collectives by names and return their options
      if (!groupByType) {
        return sortFunc(collectives).map(collective => this.buildCollectiveOption(collective));
      }

      // Group collectives under categories, sort the categories labels and the collectives inside them
      const collectivesByTypes = groupBy(collectives, 'type');
      const sortedActiveTypes = intersection(sortedAccountTypes, Object.keys(collectivesByTypes));

      return sortedActiveTypes.map(type => {
        const sectionI18n = CollectiveTypesI18n[type];
        const sortedCollectives = sortFunc(collectivesByTypes[type]);
        const i18nParams = { count: sortedCollectives.length, n: sortedCollectives.length };
        const sectionLabel = sectionI18n ? intl.formatMessage(sectionI18n, i18nParams) : type;
        return {
          label: sectionLabel || '',
          options: sortedCollectives.map(collective => this.buildCollectiveOption(collective)),
        };
      });
    },
  );

  getAllOptions = memoizeOne(
    (
      collectivesOptions: CollectiveOption[],
      customOptions: CollectiveOption[] | undefined,
      createdCollectives: Collective[],
      searchText: string,
      loading: boolean | undefined,
      isLoading: boolean | undefined,
    ) => {
      const {
        creatable,
        invitable,
        intl,
        customOptionsPosition,
        renderNewCollectiveOption,
        onSelectNewCollectiveOption,
      } = this.props;
      const isSelectableNewCollectiveOption = Boolean(renderNewCollectiveOption && onSelectNewCollectiveOption);
      const isNewCollectiveOptionDisabled =
        !isSelectableNewCollectiveOption || !searchText.trim() || Boolean(loading || isLoading);
      let options = collectivesOptions;

      if (createdCollectives.length > 0) {
        const existingCollectives = getCollectivesFromOptions(collectivesOptions);
        const newCreatedCollectives = createdCollectives.filter(c => !isCollectiveInList(c, existingCollectives));
        if (newCreatedCollectives.length > 0) {
          options = [...newCreatedCollectives.map(collective => this.buildCollectiveOption(collective)), ...options];
        }
      }

      if (customOptions && customOptions.length > 0) {
        options =
          customOptionsPosition === CUSTOM_OPTIONS_POSITION.TOP
            ? [...customOptions, ...options]
            : [...options, ...customOptions];
      }

      if (invitable) {
        options = [
          ...options,
          {
            label: intl.formatMessage(Messages.inviteNew).toUpperCase(),
            options: [
              {
                label: null,
                value: null,
                isDisabled: true,
                [FLAG_INVITE_NEW]: true,
                __background__: 'white',
              },
            ],
          },
        ];
      }
      if (creatable) {
        const isOnlyForUser = isEqual(this.props.types, [CollectiveType.USER]);
        options = [
          ...options,
          {
            label: isOnlyForUser
              ? intl.formatMessage(Messages.inviteNew).toUpperCase()
              : intl.formatMessage(Messages.createNew).toUpperCase(),
            options: [
              {
                label: null,
                value: null,
                isDisabled: isNewCollectiveOptionDisabled,
                [FLAG_NEW_COLLECTIVE]: true,
                ...(isSelectableNewCollectiveOption
                  ? isNewCollectiveOptionDisabled
                    ? { __background__: 'white' }
                    : {}
                  : { __background__: 'white' }),
              },
            ],
          },
        ];
      }

      return options;
    },
  );

  onChange = (option: CollectiveOption, actionMeta?: unknown) => {
    if (option?.[FLAG_NEW_COLLECTIVE] && this.props.onSelectNewCollectiveOption && this.state.searchText.trim()) {
      if (this.props.loading || this.props.isLoading) {
        return;
      }

      this.props.onSelectNewCollectiveOption({
        searchText: this.state.searchText,
        onCreatedCollective: this.onNewCollectiveOptionCreated,
      });
      return;
    }

    this.props.onChange?.(option, actionMeta);
    if (this.state.showCreatedCollective) {
      this.setState({ showCreatedCollective: false });
    }
  };

  onInputChange = (newTerm: string) => {
    this.props.onInputChange?.(newTerm);
    this.setState({ searchText: newTerm });
  };

  setCreateFormCollectiveType = (type: string) => {
    if (typeof this.props.onCreateClick === 'function') {
      this.props.onChange?.({ label: null, value: null });
      this.setState({ menuIsOpen: false });
      this.props.onCreateClick(type);
    } else {
      this.setState({ createFormCollectiveType: type || null });
    }
  };

  getMenuIsOpen(menuIsOpenFromProps?: boolean) {
    if (this.state.createFormCollectiveType || this.props.isDisabled) {
      return false;
    } else if (typeof menuIsOpenFromProps !== 'undefined') {
      return menuIsOpenFromProps;
    } else {
      return this.state.menuIsOpen;
    }
  }

  openMenu = () => this.setState({ menuIsOpen: true });

  closeMenu = () => this.setState({ menuIsOpen: false });

  getDefaultOption = (
    getDefaultOptionsFromProps: CollectivePickerProps['getDefaultOptions'],
    allOptions: CollectiveOption[],
  ) => {
    if (this.state.createdCollective) {
      return this.buildCollectiveOption(this.state.createdCollective);
    } else if (getDefaultOptionsFromProps) {
      return getDefaultOptionsFromProps(this.buildCollectiveOption, allOptions);
    }
  };

  getValue = () => {
    if (this.props.collective !== undefined) {
      return this.props.isMulti && Array.isArray(this.props.collective)
        ? this.props.collective.map(collective => this.buildCollectiveOption(collective))
        : // `isMulti` is not a discriminated prop: the single-collective branch is asserted here
          this.buildCollectiveOption(this.props.collective as Collective);
    } else if (this.state.showCreatedCollective) {
      // `showCreatedCollective` is only set once a collective has been created
      return this.buildCollectiveOption(last(this.state.createdCollectives)!);
    } else {
      // Defaulted by `defaultProps`
      return this.props.getOptions!(this.buildCollectiveOption);
    }
  };

  onNewCollectiveOptionCreated = (collective: Collective) => {
    this.onInputChange('');
    this.selectRef.current?.blur();
    const { onChange } = this.props;
    if (onChange) {
      onChange({ label: collective.name, value: collective, isNew: true });
    }
    this.setState(state => ({
      menuIsOpen: false,
      createFormCollectiveType: null,
      createdCollectives: isCollectiveInList(collective, state.createdCollectives)
        ? state.createdCollectives
        : [...state.createdCollectives, collective],
      showCreatedCollective: true,
    }));
  };

  render() {
    const {
      inputId,
      intl,
      collectives,
      creatable,
      customOptions,
      formatOptionLabel,
      getDefaultOptions,
      groupByType,
      onChange,
      onInvite,
      sortFunc,
      types,
      isDisabled,
      menuIsOpen,
      minWidth,
      maxWidth,
      width,
      addLoggedInUserAsAdmin,
      renderNewCollectiveOption,
      isSearchable,
      expenseType,
      useBeneficiaryForVendor,
      ...props
    } = this.props;
    const { createFormCollectiveType, createdCollectives, displayInviteMenu, searchText } = this.state;
    // `sortFunc` is defaulted by `defaultProps`
    const collectiveOptions = this.getOptionsFromCollectives(collectives, groupByType, sortFunc!, intl);
    const allOptions = this.getAllOptions(
      collectiveOptions,
      customOptions,
      createdCollectives,
      searchText,
      this.props.loading,
      this.props.isLoading,
    );
    const prefillValue = isEmail(searchText) ? { email: searchText } : { name: searchText };

    return (
      <Popover open={Boolean(createFormCollectiveType)}>
        <PopoverAnchor asChild>
          <Container position="relative" minWidth={minWidth} maxWidth={maxWidth} width={width} ref={this.containerRef}>
            <StyledSelect
              ref={this.selectRef}
              inputId={inputId}
              options={allOptions}
              defaultValue={getDefaultOptions && getDefaultOptions(this.buildCollectiveOption, allOptions)}
              // `null` (menu not opened yet) is passed on purpose: react-select then treats the menu as controlled and closed
              menuIsOpen={this.getMenuIsOpen(menuIsOpen) as boolean | undefined}
              isDisabled={Boolean(createFormCollectiveType) || displayInviteMenu || isDisabled}
              onMenuOpen={this.openMenu}
              onMenuClose={this.closeMenu}
              value={this.getValue()}
              // react-select hands over the selected option (an array in multi mode), typed as `CollectiveOption` by this component's props
              onChange={this.onChange as React.ComponentProps<typeof StyledSelect>['onChange']}
              noOptionsMessage={searchText ? undefined : () => null}
              isSearchable={isSearchable ?? true}
              formatOptionLabel={(selectOption: unknown, context) => {
                // The select's options are `CollectiveOption`s
                const option = selectOption as CollectiveOption;
                if (option[FLAG_COLLECTIVE_PICKER_COLLECTIVE]) {
                  // Defaulted by `defaultProps`
                  return formatOptionLabel!(option, context as FormatOptionLabelMeta<CollectiveOption>, intl);
                } else if (option[FLAG_NEW_COLLECTIVE]) {
                  return renderNewCollectiveOption ? (
                    renderNewCollectiveOption({
                      searchText: this.state.searchText,
                      onCreatedCollective: this.onNewCollectiveOptionCreated,
                    })
                  ) : (
                    <CollectiveTypePicker
                      onChange={this.setCreateFormCollectiveType}
                      types={
                        (option.types || (typeof creatable === 'object' ? creatable : types)) as React.ComponentProps<
                          typeof CollectiveTypePicker
                        >['types']
                      }
                      useBeneficiaryForVendor={useBeneficiaryForVendor}
                    />
                  );
                } else if (option[FLAG_INVITE_NEW]) {
                  return (
                    <InviteCollectiveDropdownOption
                      isSearching={!!searchText && !collectives!.length}
                      expenseType={expenseType}
                      onClick={() => {
                        onInvite?.(true);
                        onChange?.({ label: null, value: null });
                        this.setState({ menuIsOpen: false });
                      }}
                    />
                  );
                } else {
                  return option.label;
                }
              }}
              {...props}
              onInputChange={this.onInputChange}
            />
          </Container>
        </PopoverAnchor>
        <PopoverPortal
          container={
            props.menuPortalTarget === null
              ? this.containerRef?.current
              : typeof document !== 'undefined'
                ? document.body
                : undefined
          }
        >
          <PopoverContent className="w-(--radix-popper-anchor-width)">
            {createFormCollectiveType && (
              <CreateCollectiveMiniForm
                // Only set from the collective type picker options, which are collective types
                type={createFormCollectiveType as React.ComponentProps<typeof CreateCollectiveMiniForm>['type']}
                onCancel={this.setCreateFormCollectiveType}
                addLoggedInUserAsAdmin={addLoggedInUserAsAdmin}
                optionalFields={this.props.createCollectiveOptionalFields}
                onSuccess={(collective: Collective) => {
                  if (onChange) {
                    onChange({ label: collective.name, value: collective, isNew: true });
                  }
                  this.setState(state => ({
                    menuIsOpen: false,
                    createFormCollectiveType: null,
                    createdCollectives: isCollectiveInList(collective, state.createdCollectives)
                      ? state.createdCollectives
                      : [...state.createdCollectives, collective],
                    showCreatedCollective: true,
                  }));
                }}
                otherInitialValues={
                  createFormCollectiveType === CollectiveType.VENDOR
                    ? { ParentCollectiveId: this.props.HostCollectiveId }
                    : {}
                }
                vendorVisibleToAccountIds={
                  createFormCollectiveType === CollectiveType.VENDOR ? this.props.vendorVisibleToAccountIds : undefined
                }
                {...prefillValue}
              />
            )}
          </PopoverContent>
        </PopoverPortal>
      </Popover>
    );
  }
}

export default injectIntl(CollectivePicker);
