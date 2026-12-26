import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { clsx } from 'clsx';
import { X } from 'lucide-react';
import { createPortal } from 'react-dom';

import { Button } from './ui/Button';
import { Sheet, SheetContent } from './ui/Sheet';
import StyledRoundButton from './StyledRoundButton';

const DrawerActionsContext = createContext<HTMLDivElement | null>(null);

export const useDrawerActionsContainer = () => useContext(DrawerActionsContext);

export function Drawer({
  open,
  onClose,
  children,
  className,
  showActionsContainer,
  showCloseButton = false,
  'data-cy': dataCy,
}: {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
  showActionsContainer?: boolean;
  showCloseButton?: boolean;
  'data-cy'?: string;
  className?: string;
}) {
  const [drawerActionsContainer, setDrawerActionsContainer] = useState<HTMLDivElement | null>(null);

  const drawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!drawerRef.current) {
      return;
    }

    const observer = new ResizeObserver(entries => {
      const width = entries[0].contentRect.width;
      document.documentElement.style.setProperty('--drawer-width', `${width}px`);
    });
    observer.observe(drawerRef.current);
    return () => {
      if (drawerRef.current) {
        observer.unobserve(drawerRef.current);
      }
    };
  }, [drawerRef.current]);

  return (
    <DrawerActionsContext.Provider value={drawerActionsContainer}>
      <Sheet
        open={open}
        onOpenChange={open => {
          if (!open) {
            onClose();
          }
        }}
      >
        <SheetContent className={clsx('flex flex-col gap-0 p-0', className)} ref={drawerRef} data-cy={dataCy}>
          <div className="relative flex flex-1 flex-col overflow-y-scroll px-4 py-6 sm:px-6">
            {showCloseButton && (
              <Button
                size="icon-sm"
                variant="ghost"
                onClick={onClose}
                aria-label="Close setup guide"
                data-cy="close-drawer"
                className="absolute top-5 right-5"
              >
                <X size={20} />
              </Button>
            )}

            {children}
          </div>
          {showActionsContainer && (
            <div
              className="flex shrink-0 flex-wrap justify-between gap-2 border-t p-4"
              ref={ref => setDrawerActionsContainer(ref)}
            />
          )}
        </SheetContent>
      </Sheet>
    </DrawerActionsContext.Provider>
  );
}

export function DrawerActions(props: React.PropsWithChildren) {
  const drawerActionsContainer = useDrawerActionsContainer();

  if (!drawerActionsContainer) {
    return null;
  }

  return createPortal(props.children, drawerActionsContainer);
}

export function DrawerHeader({
  title,
  statusTag,
  onClose,
  ...props
}: {
  title: React.ReactNode;
  statusTag?: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <div className="mb-4 flex items-start justify-between gap-4" {...props}>
      <h3 className="mt-1 text-lg font-medium text-slate-900">{title}</h3>
      <div className="flex flex-col-reverse items-end gap-1 sm:flex-row sm:items-center sm:gap-4">
        {statusTag}
        <StyledRoundButton size={36} type="button" isBorderless onClick={onClose} data-cy="close-drawer">
          <X size={20} aria-hidden="true" />
        </StyledRoundButton>
      </div>
    </div>
  );
}
