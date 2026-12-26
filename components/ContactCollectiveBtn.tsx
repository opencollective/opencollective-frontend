import React, { Fragment } from 'react';
import { useRouter } from 'next/router';
import { FormattedMessage } from 'react-intl';

import ContactCollectiveModal from './ContactCollectiveModal';
import StyledButton from './StyledButton';

const DefaultContactCollectiveButton = (props: React.ComponentProps<typeof StyledButton>) => (
  <StyledButton {...props}>
    <FormattedMessage id="Contact" defaultMessage="Contact" />
  </StyledButton>
);

const ContactCollectiveBtn = ({
  children = DefaultContactCollectiveButton,
  collective,
  LoggedInUser,
}: {
  children?: (props: { onClick: () => void }) => React.ReactNode;
  collective: React.ComponentProps<typeof ContactCollectiveModal>['collective'];
  LoggedInUser?: object | null;
}) => {
  const [showModal, setShowModal] = React.useState(false);
  const router = useRouter();
  const isOpenCollective = collective.slug === 'opencollective';
  return (
    <Fragment>
      {children({
        onClick: () =>
          isOpenCollective
            ? router.push('/help')
            : LoggedInUser
              ? setShowModal(true)
              : router.push(`/${collective.slug}/contact`),
      })}
      {showModal && <ContactCollectiveModal collective={collective} onClose={() => setShowModal(false)} />}
    </Fragment>
  );
};

export default ContactCollectiveBtn;
