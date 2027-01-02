import React from 'react';
import { diffArrays, diffChars, diffJson } from 'diff';
import { has, isEmpty, pickBy, startCase } from 'lodash-es';
import { FormattedMessage } from 'react-intl';
import { styled } from 'styled-components';

import type { Activity } from '../../../../lib/graphql/types/v2/graphql';

import { Flex } from '../../../Grid';
import StyledTag from '../../../StyledTag';

type ValueDiffPart = { added?: boolean; removed?: boolean; value?: React.ReactNode };
type ValueDiff = { type: string; diff: ValueDiffPart[] };

type FieldDiff = {
  action: 'remove' | 'add' | 'update';
  key: string;
  newValue?: React.ReactNode;
  prevValue?: React.ReactNode;
  changes?: ValueDiff;
};

// The values are untyped JSON: the casts follow the `typeof` checks on either side
const diffValues = (prevValue: unknown, newValue: unknown): ValueDiff => {
  if (typeof prevValue === 'string' || typeof newValue === 'string') {
    return {
      type: 'string',
      diff: diffChars((prevValue ?? '') as string, (newValue ?? '') as string) as ValueDiffPart[],
    };
  } else if (Array.isArray(prevValue) || Array.isArray(newValue)) {
    return {
      type: 'array',
      diff: diffArrays((prevValue ?? []) as unknown[], (newValue ?? []) as unknown[]) as ValueDiffPart[],
    };
  } else if (typeof prevValue === 'object' || typeof newValue === 'object') {
    return {
      type: 'object',
      diff: diffJson((prevValue ?? {}) as object, (newValue ?? {}) as object) as ValueDiffPart[],
    };
  } else {
    return {
      type: 'default',
      diff: [
        { removed: true, value: JSON.stringify(prevValue) },
        { added: true, value: JSON.stringify(newValue) },
      ],
    };
  }
};

const deepCompare = (prev: Record<string, unknown>, next: Record<string, unknown>): FieldDiff[] => {
  const removedKeys = Object.keys(prev).filter(key => !has(next, key));
  const addedKeys = Object.keys(next).filter(key => !has(prev, key));
  const changedValues = pickBy(next, (value, key) => !addedKeys.includes(key) && prev[key] !== value);
  return [
    ...removedKeys.map(key => ({ action: 'remove' as const, key, prevValue: JSON.stringify(prev[key]) })),
    ...addedKeys.map(key => ({ action: 'add' as const, key, newValue: JSON.stringify(next[key]) })),
    ...Object.keys(changedValues).map(key => ({
      action: 'update' as const,
      key,
      // Only rendered through `JSON.stringify`
      newValue: next[key] as React.ReactNode,
      prevValue: prev[key] as React.ReactNode,
      changes: diffValues(prev[key], next[key]),
    })),
  ];
};

const DiffLine = styled.div`
  display: flex;
  margin: 12px 0;
`;

const InlineDiffContainer = styled.div`
  background: ${props => props.theme.colors.black[100]};
  padding: 12px;
  border-radius: 8px;
`;

const InlineRemovedValue = styled.span`
  background-color: ${props => props.theme.colors.red[600]};
  color: white;
  text-decoration: line-through;
`;

const InlineAddedValue = styled.span`
  background: ${props => props.theme.colors.green[600]};
  color: white;
`;

const RemovedValue = styled.div`
  background-color: ${props => props.theme.colors.red[600]};
  color: white;
  text-decoration: line-through;
  display: block;
  padding: 12px;
  border-radius: 8px;
`;

const AddedValue = styled.div`
  background: ${props => props.theme.colors.green[600]};
  color: white;
  display: block;
  padding: 12px;
  border-radius: 8px;
`;

const DiffedKey = styled.span`
  font-weight: bold;
  border-right: 1px solid ${props => props.theme.colors.black[300]};
  padding-right: 8px;
  margin-right: 8px;
  padding-top: 9px;
`;

const ValueContainer = styled.div`
  overflow-wrap: anywhere;
`;

const shouldUseInlineDiff = (changes: ValueDiff | undefined) => {
  const diffLength = changes?.diff?.length ?? 0;
  if (diffLength === 1 && (changes!.diff[0].added || changes!.diff[0].removed)) {
    return false; // When we only add or remove a value, it's clearer to just display old value / new value
  } else if (diffLength === 2 && changes!.diff[0].removed && changes!.diff[1].added) {
    return false; // When we completely replace the value, it's clearer to just display old value / new value
  } else if (diffLength > 15) {
    return false; // When there are too many changes, it's clearer to just display old value / new value
  } else {
    return true;
  }
};

export const CollectiveEditedDetails = ({ activity }: { activity: { data?: Activity['data'] } }) => {
  const { newData, previousData } = activity.data ?? {};
  const fullDiff = React.useMemo(() => deepCompare(previousData, newData), [newData, previousData]);

  if (!fullDiff.length || (isEmpty(newData) && isEmpty(previousData))) {
    return (
      <i>
        <FormattedMessage defaultMessage="No details to show" id="mr2kVW" />
      </i>
    );
  }

  return fullDiff.map(({ action, key, changes, newValue, prevValue }, index) => {
    const useInlineDiff = shouldUseInlineDiff(changes);
    return (
      // eslint-disable-next-line react/no-array-index-key
      <DiffLine key={index}>
        <DiffedKey>
          <StyledTag fontSize="10px">{startCase(key)}</StyledTag>
        </DiffedKey>
        <ValueContainer>
          {action === 'remove' ? (
            <InlineRemovedValue>{prevValue}</InlineRemovedValue>
          ) : action === 'add' ? (
            <InlineAddedValue>{newValue}</InlineAddedValue>
          ) : action === 'update' ? (
            <div>
              {useInlineDiff ? (
                <InlineDiffContainer>
                  {changes!.diff.map((part, index) => (
                    // eslint-disable-next-line react/no-array-index-key
                    <React.Fragment key={index}>
                      {part.added ? (
                        <InlineAddedValue>{part.value}</InlineAddedValue>
                      ) : part.removed ? (
                        <InlineRemovedValue>{part.value}</InlineRemovedValue>
                      ) : (
                        <span>{part.value}</span>
                      )}
                      {/* Separate array values (e.g. for tags) with commas */}
                      {changes!.type === 'array' && index < changes!.diff.length - 1 && ', '}
                      {/* For numbers & unknown types, show as "Previous value → New value" */}
                      {changes!.type === 'default' && index < changes!.diff.length - 1 && ' → '}
                    </React.Fragment>
                  ))}
                </InlineDiffContainer>
              ) : (
                <Flex flexDirection="column" gridGap="8px">
                  {!isEmpty(prevValue) && (
                    <RemovedValue {...({ p: 1 } as Record<string, unknown>)}>
                      {JSON.stringify(prevValue, null, 2)}
                    </RemovedValue>
                  )}
                  {!isEmpty(newValue) && (
                    <AddedValue {...({ p: 1 } as Record<string, unknown>)}>
                      {JSON.stringify(newValue, null, 2)}
                    </AddedValue>
                  )}
                </Flex>
              )}
            </div>
          ) : null}
        </ValueContainer>
      </DiffLine>
    );
  });
};
