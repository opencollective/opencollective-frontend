import React, { Fragment, useCallback, useEffect, useState } from 'react';
import { useLazyQuery } from '@apollo/client';
import type { DragOverEvent, DragStartEvent } from '@dnd-kit/core';
import { DndContext, DragOverlay } from '@dnd-kit/core';
import { arrayMove, SortableContext, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { debounce } from 'lodash-es';
import type { MouseEventHandler } from 'react';
import AnimateHeight from 'react-animate-height';
import { FormattedMessage, useIntl } from 'react-intl';
import type { ContainerProps, InputProps, MultiValueProps, OptionProps } from 'react-select';
import { components as ReactSelectComponents } from 'react-select';
import CreatableSelect from 'react-select/creatable';
import { useTheme } from 'styled-components';

import { IGNORED_TAGS } from '../lib/constants/collectives';
import { gql } from '../lib/graphql/helpers';
import type { SearchTagsQuery, SearchTagsQueryVariables } from '../lib/graphql/types/v2/graphql';

import { Flex } from './Grid';
import { getDarkSelectTheme } from './StyledSelect';
import StyledTag from './StyledTag';
import { Span } from './Text';

const searchTagsQuery = gql`
  query SearchTags($term: String) {
    tagStats(tagSearchTerm: $term) {
      nodes {
        id
        tag
      }
    }
  }
`;

type TagOption = {
  label: string;
  value: string;
};

const MultiValue = (props: MultiValueProps<TagOption>) => {
  // This prevents the menu from being opened/closed when the user clicks
  // on a value to begin dragging it
  const onMouseDown: MouseEventHandler<HTMLDivElement> = e => {
    e.preventDefault();
    e.stopPropagation();
  };

  const { attributes, isDragging, listeners, setNodeRef, transform, transition } = useSortable({
    id: props.data.value,
  });

  const style = {
    transform: CSS.Translate.toString(transform),
    transition,
    opacity: isDragging ? '0.4' : undefined,
  };

  return (
    <div style={style} {...attributes} {...listeners} ref={setNodeRef}>
      <StyledTag
        m="4px"
        variant="rounded-right"
        maxHeight="none"
        style={{ cursor: 'grab' }}
        onMouseDown={onMouseDown}
        // @ts-expect-error closeButtonProps not correctly typed
        closeButtonProps={{ ...props.removeProps, isFocused: props.isFocused, onPointerDown: e => e.stopPropagation() }}
      >
        {props.children}
      </StyledTag>
    </div>
  );
};

const Input = (props: InputProps<TagOption, true>) => {
  return <ReactSelectComponents.Input {...props} data-cy={'tags-select-input'} />;
};

const Option = ({ innerProps, ...props }: OptionProps<TagOption, true>) => {
  return (
    <ReactSelectComponents.Option
      {...props}
      innerProps={
        {
          ...innerProps,
          'data-cy': `tags-select-option-${props.data['value']}`,
        } as React.HTMLProps<HTMLDivElement>
      }
    />
  );
};

const SelectContainer = ({ innerProps, ...props }: ContainerProps<TagOption, true>) => (
  <ReactSelectComponents.SelectContainer
    {...props}
    innerProps={{ ...innerProps, 'data-cy': 'tags-select' } as React.HTMLProps<HTMLDivElement>}
  />
);

const debouncedSearch = debounce((searchFunc, variables) => {
  return searchFunc({ variables });
}, 500);

function CollectiveTagsInput({
  defaultValue = [],
  onChange,
  suggestedTags = [],
}: {
  defaultValue?: string[];
  onChange: (tags: TagOption[]) => void;
  suggestedTags?: string[];
}) {
  const intl = useIntl();
  const theme = useTheme();
  const { colors } = theme;
  const [searchTags, { loading: fetching, data }] = useLazyQuery<SearchTagsQuery, SearchTagsQueryVariables>(
    searchTagsQuery,
  );
  const [debouncing, setDebouncing] = useState<boolean>(false);
  const loading = fetching || debouncing;
  const [input, setInput] = useState<string>('');
  const [options, setOptions] = useState<TagOption[]>([]);
  const [selected, setSelected] = useState<TagOption[]>(defaultValue?.map(tag => ({ label: tag, value: tag })) || []);
  const [draggingTag, setDraggingTag] = useState<string | null>(null);

  useEffect(() => {
    onChange(selected);
  }, [selected]);

  useEffect(() => {
    if (input?.length) {
      setDebouncing(true);
      debouncedSearch(searchTags, {
        term: input,
      });
    } else {
      // Skip debouncing when input is empty (on initial load for instance)
      searchTags();
    }
  }, [input]);

  useEffect(() => {
    if (!fetching) {
      setOptions(
        data?.tagStats?.nodes
          ?.filter(
            (node): node is NonNullable<typeof node> =>
              !!node && !(IGNORED_TAGS as readonly string[]).includes(node.tag),
          )
          .map(({ tag }) => ({
            label: tag,
            value: tag,
          })) || [],
      );
      setDebouncing(false);
    }
  }, [fetching, data]);

  function handleDragOver(event: DragOverEvent) {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      setSelected(selected => {
        const oldIndex = selected.findIndex(item => item.value === active.id);
        const newIndex = selected.findIndex(item => item.value === over.id);
        return arrayMove(selected, oldIndex, newIndex);
      });
    }
  }

  // Fix to avoid infinite loop caused by dragging over two items with variable sizes: https://github.com/clauderic/dnd-kit/issues/44#issuecomment-1018686592
  const debouncedDragOver = useCallback(
    debounce(handleDragOver, 40, {
      trailing: false,
      leading: true,
    }),
    [],
  );

  function handleDragStart(event: DragStartEvent) {
    // Sortable items are the tag values, which are strings
    setDraggingTag(event.active.id as string);
  }

  function handleDragEnd() {
    setDraggingTag(null);
  }

  return (
    <Fragment>
      <DndContext
        onDragStart={handleDragStart}
        onDragOver={debouncedDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragEnd}
      >
        <SortableContext items={selected.map(o => o.value)}>
          <CreatableSelect
            openMenuOnFocus
            placeholder={intl.formatMessage({ id: 'collective.tags.input.placeholder', defaultMessage: '+ Add tags' })}
            isMulti
            value={selected}
            menuPortalTarget={typeof document === 'undefined' ? null : document.body}
            components={{
              MultiValue,
              SelectContainer,
              Input,
              Option,
            }}
            onBlur={(event: React.FocusEvent<HTMLInputElement>) => {
              // Needed for React-select to work with Radix UI dialogs
              // https://github.com/JedWatson/react-select/issues/5732#issuecomment-1742107647
              const element = event.relatedTarget;
              if (element && (element.tagName === 'A' || element.tagName === 'BUTTON' || element.tagName === 'INPUT')) {
                (element as HTMLElement).focus();
              }
            }}
            onKeyDown={e => {
              // Stop enter key from closing the menu and submitting the form when it's loading and there are no options
              if (e.key === 'Enter' && loading && options.length === 0) {
                e.preventDefault();
              }
            }}
            onInputChange={value => setInput(value)}
            options={options}
            isLoading={loading}
            // react-select passes a new (mutable) array, typed as readonly
            onChange={selectedOptions => setSelected(selectedOptions as TagOption[])}
            theme={theme.isDark ? getDarkSelectTheme(undefined, theme) : undefined}
            styles={{
              menuPortal: styles => ({ ...styles, zIndex: 9999, pointerEvents: 'auto' }),
              menu: styles => ({ ...styles, fontSize: '14px' }),
              control: (styles, state) => ({
                ...styles,
                fontSize: '14px',
                boxShadow: `inset 0px 2px 2px ${colors.primary[50]}`,
                borderColor: state.isFocused ? colors.primary[500] : colors.black[300],
                '&:hover': {
                  borderColor: state.isFocused ? colors.primary[500] : colors.primary[300],
                },
              }),
            }}
          />
        </SortableContext>
        <DragOverlay>
          {draggingTag ? (
            <StyledTag
              m="4px"
              variant="rounded-right"
              color="black.900"
              style={{ cursor: 'grabbing' }}
              maxHeight="none"
              backgroundColor="black.200"
              closeButtonProps={true}
            >
              {draggingTag}
            </StyledTag>
          ) : null}
        </DragOverlay>
      </DndContext>
      <AnimateHeight height={suggestedTags?.length > 0 ? 'auto' : 0}>
        <Flex mt={2} gap={'6px'} flexWrap="wrap" alignItems={'center'}>
          {suggestedTags && (
            <Span color="black.600" mr={1} fontSize="12px">
              <FormattedMessage defaultMessage="Popular tags:" id="W4zXqr" />
            </Span>
          )}

          {suggestedTags?.map(tag => {
            const isSelected = selected.some(({ value }) => value === tag);
            return (
              <StyledTag
                variant="rounded-right"
                htmlType="button"
                tabIndex={-1}
                key={tag}
                style={{ opacity: isSelected ? 0.5 : 1, cursor: 'pointer' }}
                onClick={() =>
                  isSelected
                    ? setSelected(selected.filter(({ value }) => value !== tag))
                    : setSelected([...selected, { value: tag, label: tag }])
                }
              >
                {tag}
              </StyledTag>
            );
          })}
        </Flex>
      </AnimateHeight>
    </Fragment>
  );
}

export default CollectiveTagsInput;
