import React, { Fragment } from 'react';
import { FormattedMessage } from 'react-intl';

import AddFundsModal from './dashboard/sections/collectives/AddFundsModal';
import StyledButton from './StyledButton';

const DefaultAddFundsButton = (props: React.ComponentProps<typeof StyledButton>) => (
  <StyledButton {...props}>
    <FormattedMessage id="menu.addFunds" defaultMessage="Add Funds" />
  </StyledButton>
);

const AddFundsBtn = ({
  children = DefaultAddFundsButton,
  collective,
}: {
  children?: (btnProps: { onClick: () => void }) => React.ReactNode;
  collective: { slug: string; host?: unknown };
}) => {
  const [showModal, setShowModal] = React.useState(false);
  return (
    <Fragment>
      {children({ onClick: () => setShowModal(true) })}
      {showModal && (
        <AddFundsModal
          // Callers pass the navbar collective, which has the name and host fields selected
          collective={collective as React.ComponentProps<typeof AddFundsModal>['collective']}
          host={collective.host as React.ComponentProps<typeof AddFundsModal>['host']}
          onClose={() => setShowModal(false)}
        />
      )}
    </Fragment>
  );
};

export default AddFundsBtn;
