import React, { createContext, useContext, useReducer } from 'react';

import type { ConfirmationModalProps } from './NewConfirmationModal';
import ConfirmationModal from './NewConfirmationModal';

export interface BaseModalProps {
  open: boolean;
  setOpen: (open: boolean) => void;
  onCloseFocusRef?: React.MutableRefObject<any>;
}

// `undefined` for the default context, when there is no provider
type ShowModalReturnType =
  | {
      id: string;
      closeModal: () => void;
    }
  | undefined;

interface ModalContextValues {
  showModal: <P extends BaseModalProps>(
    component: React.ComponentType<P>,
    modalProps?: Omit<P, 'open' | 'setOpen'>,
    id?: string,
  ) => ShowModalReturnType;
  showConfirmationModal: (
    modalProps: Omit<ConfirmationModalProps, 'open' | 'setOpen'>,
    id?: string,
  ) => ShowModalReturnType;
  hideModal: (id: string) => void;
  modals: BaseModal[];
}

type BaseModal = {
  id: string;
  type: ModalType;
  open: boolean;
  component?: React.ComponentType<any>;
  modalProps?: any;
};

let count = 0;

function genId() {
  count = (count + 1) % Number.MAX_VALUE;
  return count.toString();
}

const ModalContext = createContext<ModalContextValues>({
  modals: [],
  showModal: () => undefined,
  showConfirmationModal: () => undefined,
  hideModal: () => undefined,
});

const { Provider } = ModalContext;

type BaseModalAction = {
  type: 'openModal' | 'hideModal';
  payload: {
    id: string;
  };
};

enum ModalType {
  COMPONENT = 'COMPONENT',
  CONFIRMATION = 'CONFIRMATION',
}

type OpenModalAction = BaseModalAction & {
  type: 'openModal';
  payload: {
    id: string;
    type: ModalType;
    component?: React.ComponentType<any>;
    modalProps?: unknown;
  };
};

type HideModalAction = BaseModalAction & {
  type: 'hideModal';
  payload: {
    id: string;
  };
};

type ModalAction = OpenModalAction | HideModalAction;

const findModalIndex = (modals: BaseModal[], id: string) => modals.findIndex(m => m.id === id);

const reducer = (state: ModalContextValues, action: ModalAction) => {
  const index = findModalIndex(state.modals, action.payload.id);
  switch (action.type) {
    case 'openModal':
      if (index > -1) {
        const updatedModals = [...state.modals];
        updatedModals[index] = {
          ...updatedModals[index],
          ...action.payload,
          open: true,
        };

        return { ...state, modals: updatedModals };
      } else {
        return {
          ...state,
          modals: [...state.modals, { open: true, ...action.payload }],
        };
      }

    case 'hideModal':
      return {
        ...state,
        modals: state.modals.map(m => ({
          ...m,
          open: m.id === action.payload.id ? false : m.open,
        })),
      };
    default:
      throw new Error('Unspecified reducer action');
  }
};

const ModalRoot = () => {
  const { modals, hideModal } = useModal();
  return modals.map(({ component: Component, modalProps, type, id, open }) => {
    if (type === ModalType.CONFIRMATION) {
      return (
        <ConfirmationModal
          key={id}
          {...modalProps}
          open={open}
          setOpen={(open: boolean) => (!open ? hideModal(id) : null)}
        />
      );
    }
    if (!Component) {
      return null;
    }
    return (
      <Component
        key={id}
        {...modalProps}
        open={open}
        setOpen={(open: boolean) => {
          if (!open) {
            hideModal(id);
            modalProps.onClose?.();
          }
        }}
      />
    );
  });
};

export const ModalProvider = ({ children }: { children: React.ReactNode }) => {
  const initialState: ModalContextValues = {
    modals: [],
    // The default props are empty: the component is in charge of rendering without them
    showModal: <P extends BaseModalProps>(
      component: React.ComponentType<P>,
      modalProps = {} as Omit<P, 'open' | 'setOpen'>,
      modalId?: string,
    ) => {
      const id = modalId || genId();
      dispatch({ type: 'openModal', payload: { id, component, type: ModalType.COMPONENT, modalProps } });
      return { id, closeModal: () => dispatch({ type: 'hideModal', payload: { id } }) };
    },
    showConfirmationModal: (modalProps = {} as Omit<ConfirmationModalProps, 'open' | 'setOpen'>, modalId) => {
      const id = modalId || genId();
      dispatch({ type: 'openModal', payload: { id, type: ModalType.CONFIRMATION, modalProps } });
      return { id, closeModal: () => dispatch({ type: 'hideModal', payload: { id } }) };
    },
    hideModal: id => {
      dispatch({ type: 'hideModal', payload: { id } });
    },
  };

  const [state, dispatch] = useReducer(reducer, initialState);

  return (
    <Provider value={state}>
      <ModalRoot />
      {children}
    </Provider>
  );
};

export const useModal = () => useContext(ModalContext);
