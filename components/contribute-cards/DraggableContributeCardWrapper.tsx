import React, { memo } from 'react';
import type { UniqueIdentifier } from '@dnd-kit/core';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Move as MoveIcon } from '@styled-icons/feather/Move';
import styled, { css } from 'styled-components';

import StyledRoundButton from '../StyledRoundButton';

const MainContainer = styled.div<{ isDragging?: boolean; isDragOverlay?: boolean }>`
  position: relative;
  display: flex;
  height: 100%;

  ${props =>
    props.isDragging &&
    css`
      outline: 1px solid ${props => props.theme.colors.primary[300]};
      background: ${props => props.theme.colors.primary[50]};
      border-radius: 16px;
      & > * {
        opacity: 0;
      }
    `}

  ${props =>
    props.isDragOverlay &&
    css`
      box-shadow: 0px 4px 6px rgba(26, 27, 31, 0.16);
      border-radius: 16px;
    `}
`;

const DragHandle = React.forwardRef<HTMLButtonElement, React.ComponentProps<typeof StyledRoundButton>>((props, ref) => (
  <StyledRoundButton size={32} {...props} ref={ref}>
    <MoveIcon size={10} />
  </StyledRoundButton>
));

DragHandle.displayName = 'DragHandle';

const StyledDragHandle = styled(DragHandle)`
  position: absolute;
  cursor: move;
  top: 17px;
  margin-left: 270px;
  box-shadow: 0px 4px 6px rgba(26, 27, 31, 0.16);
  &:hover {
    color: ${props => props.theme.colors.primary[700]};
  }

  /** Hide on touchscreens */
  @media (hover: none) {
    display: none;
  }
`;

/** A card of a sortable list: a component and the props to render it with */
export type SortableContributeCard = {
  key: UniqueIdentifier;
  // The lists mix card components with different props, matched with `componentProps` at runtime
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Component: React.ComponentType<any>;
  componentProps: Record<string, unknown> & { tier?: Record<string, unknown> };
};

type ContributeCardWithDragHandleProps = Pick<SortableContributeCard, 'Component' | 'componentProps'> & {
  dragHandleProps?: Record<string, unknown>;
  isDragOverlay?: boolean;
};

export const ContributeCardWithDragHandle = ({
  Component,
  componentProps,
  dragHandleProps,
  isDragOverlay,
}: ContributeCardWithDragHandleProps) => {
  return (
    <MainContainer isDragOverlay={isDragOverlay}>
      <Component {...componentProps} />
      <StyledDragHandle {...dragHandleProps} />
    </MainContainer>
  );
};

// Memoized for improved performance when dragging
const MemoizedContributeCardWithDragHandle = memo(ContributeCardWithDragHandle);

/**
 * A wrapper arround contribute cards that makes them draggable
 */
export default function DraggableContributeCardWrapper(
  props: ContributeCardWithDragHandleProps & { id: UniqueIdentifier },
) {
  const { attributes, listeners, isDragging, setNodeRef, transform, transition } = useSortable({ id: props.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <MainContainer ref={setNodeRef} style={style} isDragging={isDragging}>
      <MemoizedContributeCardWithDragHandle dragHandleProps={{ ...attributes, ...listeners }} {...props} />
    </MainContainer>
  );
}
