import React, { Fragment } from 'react';

import RequestVirtualCardModal from './edit-collective/RequestVirtualCardModal';

type RequestVirtualCardModalProps = React.ComponentProps<typeof RequestVirtualCardModal>;

type RequestVirtualCardBtnProps = {
  children: (props: { onClick: () => void }) => React.ReactNode;
  collective: RequestVirtualCardModalProps['collective'];
  host?: RequestVirtualCardModalProps['host'] | null;
};

const RequestVirtualCardBtn = ({ children, collective, host }: RequestVirtualCardBtnProps) => {
  const [showModal, setShowModal] = React.useState(false);
  return (
    <Fragment>
      {children({ onClick: () => setShowModal(true) })}
      {showModal && (
        <RequestVirtualCardModal host={host ?? undefined} collective={collective} onClose={() => setShowModal(false)} />
      )}
    </Fragment>
  );
};

export default RequestVirtualCardBtn;
