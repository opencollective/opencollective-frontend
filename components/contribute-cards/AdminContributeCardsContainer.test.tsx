import '@testing-library/jest-dom';

import React from 'react';
import type { DragEndEvent } from '@dnd-kit/core';
import { act, render, screen } from '@testing-library/react';

import { withRequiredProviders } from '../../test/providers';

import AdminContributeCardsContainer from './AdminContributeCardsContainer';

let mockOnDragEnd: (event: DragEndEvent) => void;

// Drag and drop can't be simulated in jsdom, so we capture the handler to call it directly
jest.mock('@dnd-kit/core', () => ({
  ...jest.requireActual('@dnd-kit/core'),
  DndContext: ({ children, onDragEnd }: { children: React.ReactNode; onDragEnd: (event: unknown) => void }) => {
    mockOnDragEnd = onDragEnd;
    return children;
  },
  DragOverlay: () => null,
}));

jest.mock('../edit-collective/tiers/EditTierModal', () => () => null);

const Card = ({ name }: { name: string }) => <span>{name}</span>;
const cards = ['first', 'second'].map(name => ({ key: name, Component: Card, componentProps: { name } }));

describe('AdminContributeCardsContainer', () => {
  it('keeps the order when a card is dropped outside of a target', () => {
    const onReorder = jest.fn();
    const setDraggingId = jest.fn();
    render(
      withRequiredProviders(
        <AdminContributeCardsContainer
          collective={{ slug: 'test' }}
          cards={cards}
          onReorder={onReorder}
          setDraggingId={setDraggingId}
          hideCreateNew
        />,
      ),
    );

    act(() => mockOnDragEnd({ active: { id: 'first' }, over: null } as DragEndEvent));

    expect(onReorder).not.toHaveBeenCalled();
    expect(setDraggingId).toHaveBeenCalledWith(null);
    expect(screen.getAllByText(/first|second/).map(node => node.textContent)).toEqual(['first', 'second']);
  });
});
