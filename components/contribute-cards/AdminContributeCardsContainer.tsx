import React from 'react';
import type { DragEndEvent, DragStartEvent, UniqueIdentifier } from '@dnd-kit/core';
import { closestCenter, DndContext, DragOverlay } from '@dnd-kit/core';
import { arrayMove, horizontalListSortingStrategy, SortableContext } from '@dnd-kit/sortable';
import { isEqual } from 'lodash-es';
import { FormattedMessage } from 'react-intl';

import ContributeCardsContainer from '../collective-page/ContributeCardsContainer';
import ContainerOverlay from '../ContainerOverlay';
import EditTierModal from '../edit-collective/tiers/EditTierModal';
import Spinner from '../Spinner';

import ContributeCardContainer from './ContributeCardContainer';
import CreateNew from './CreateNew';
import type { SortableContributeCard } from './DraggableContributeCardWrapper';
import DraggableContributeCardWrapper, { ContributeCardWithDragHandle } from './DraggableContributeCardWrapper';

type AdminContributeCardsContainerProps = {
  collective: { slug: string };
  cards: SortableContributeCard[];
  onReorder?: (cards: SortableContributeCard[]) => void;
  draggingId?: UniqueIdentifier | null;
  setDraggingId: (id: UniqueIdentifier | null) => void;
  onMount?: () => void;
  CardsContainer?: React.ComponentType<{ children?: React.ReactNode }>;
  enableReordering?: boolean;
  createNewType?: 'TICKET' | 'PROJECT';
  onTierUpdate?: () => void;
  /** Whether tiers can be edited from their card */
  canEdit?: boolean;
  isSaving?: boolean;
  /** Edit and create tiers in a modal rather than linking to the dashboard */
  useTierModals?: boolean;
  hideCreateNew?: boolean;
  supportedTierTypes?: string[];
};

/**
 * Display a list of contribution cards wrapped in a DragAndDrop provider
 */
const AdminContributeCardsContainer = ({
  collective,
  cards,
  onReorder,
  draggingId,
  setDraggingId,
  onMount = undefined,
  CardsContainer = ContributeCardsContainer,
  enableReordering = true,
  createNewType = undefined,
  onTierUpdate = undefined,
  canEdit = false,
  isSaving,
  useTierModals = true,
  hideCreateNew = false,
  supportedTierTypes = undefined,
}: AdminContributeCardsContainerProps) => {
  const [items, setItems] = React.useState(cards || []);

  // Reset items if the cards order have changed
  React.useEffect(() => {
    if (!isEqual(cards, items)) {
      setItems(cards);
    }
  }, [JSON.stringify(cards)]);

  // Save reorder to the backend if internal order has changed
  React.useEffect(() => {
    if (!isEqual(cards, items)) {
      onReorder?.(items);
    }
  }, [items]);

  function handleDragStart(event: DragStartEvent) {
    setDraggingId(event.active.id);
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      setItems(items => {
        const oldIndex = items.findIndex(item => item.key === active.id);
        const newIndex = items.findIndex(item => item.key === over.id);
        return arrayMove(items, oldIndex, newIndex);
      });
    }

    setDraggingId(null);
  }

  const [showTierModal, setShowTierModal] = React.useState<false | 'new' | Record<string, unknown>>(false);
  const closeTierModal = React.useCallback(() => setShowTierModal(false), [setShowTierModal]);

  const addNewMessage =
    createNewType === 'TICKET' ? (
      <FormattedMessage id="SectionTickets.CreateTicket" defaultMessage="Create Ticket" />
    ) : createNewType === 'PROJECT' ? (
      <FormattedMessage id="SectionProjects.CreateProject" defaultMessage="Create Project" />
    ) : (
      <FormattedMessage id="Contribute.CreateTier" defaultMessage="Create Contribution Tier" />
    );

  React.useEffect(() => {
    if (onMount) {
      onMount();
    }
  }, [onMount]);

  const draggingItem = items.find(i => i.key === draggingId);

  return (
    <DndContext collisionDetection={closestCenter} onDragEnd={handleDragEnd} onDragStart={handleDragStart}>
      <SortableContext items={items.map(c => c.key)} strategy={horizontalListSortingStrategy}>
        <div className="relative">
          <CardsContainer>
            {isSaving && (
              <ContainerOverlay position="absolute" top={0} alignItems="center">
                <Spinner size={64} />
                <p className="mt-3 text-sm">
                  <FormattedMessage id="Saving" defaultMessage="Saving..." />
                </p>
              </ContainerOverlay>
            )}
            {items.map(({ key, Component, componentProps }) => {
              // Add onClickEdit to the component props if we're using tier modals
              const { tier } = componentProps;
              componentProps =
                canEdit && useTierModals && tier
                  ? { ...componentProps, onClickEdit: () => setShowTierModal(tier) }
                  : componentProps;

              return (
                <ContributeCardContainer key={key}>
                  {cards.length === 1 || !enableReordering ? (
                    <Component {...componentProps} />
                  ) : (
                    <DraggableContributeCardWrapper Component={Component} componentProps={componentProps} id={key} />
                  )}
                </ContributeCardContainer>
              );
            })}
            {!hideCreateNew && (
              <ContributeCardContainer>
                {createNewType === 'PROJECT' ? (
                  <CreateNew data-cy="create-project" route={`/${collective.slug}/projects/create`}>
                    {addNewMessage}
                  </CreateNew>
                ) : useTierModals ? (
                  <CreateNew
                    as="div"
                    data-cy={createNewType === 'TICKET' ? 'create-ticket' : 'create-contribute-tier'}
                    onClick={() => setShowTierModal('new')}
                  >
                    {addNewMessage}
                  </CreateNew>
                ) : createNewType === 'TICKET' ? (
                  <CreateNew data-cy="create-ticket" route={`/dashboard/${collective.slug}/tickets`}>
                    {addNewMessage}
                  </CreateNew>
                ) : (
                  <CreateNew data-cy="create-contribute-tier" route={`/dashboard/${collective.slug}/tiers`}>
                    {addNewMessage}
                  </CreateNew>
                )}
              </ContributeCardContainer>
            )}
            {showTierModal && (
              <EditTierModal
                tier={showTierModal === 'new' ? null : showTierModal}
                collective={collective}
                onClose={closeTierModal}
                forcedType={createNewType}
                onUpdate={onTierUpdate}
                supportedTierTypes={supportedTierTypes}
              />
            )}
          </CardsContainer>
        </div>
        <DragOverlay>
          {draggingItem ? (
            <ContributeCardWithDragHandle
              Component={draggingItem.Component}
              componentProps={draggingItem.componentProps}
              isDragOverlay
            />
          ) : null}
        </DragOverlay>
      </SortableContext>
    </DndContext>
  );
};

export default AdminContributeCardsContainer;
