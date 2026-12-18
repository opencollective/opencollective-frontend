import React from 'react';

import { AnalyticsEvent } from '../../lib/analytics/events';
import { track } from '../../lib/analytics/plausible';
import { AnalyticsProperty } from '../../lib/analytics/properties';
import useLoggedInUser from '../../lib/hooks/useLoggedInUser';
import { require2FAForAdmins } from '../../lib/policies';

import Container from '../Container';
import { TwoFactorAuthRequiredMessage } from '../TwoFactorAuthRequiredMessage';

import ContributingAs from './ContributingAs';
import PaymentMethodList from './PaymentMethodList';
import type {
  ContributionFlowCollective,
  ContributionFlowOnChange,
  ContributionFlowStepDetails,
  ContributionFlowStepPayment,
  ContributionFlowStepProfile,
  ContributionFlowStepSummary,
} from './types';

type StepPaymentProps = {
  stepDetails: ContributionFlowStepDetails;
  stepProfile: ContributionFlowStepProfile | null;
  stepPayment: ContributionFlowStepPayment | null;
  stepSummary: ContributionFlowStepSummary | null;
  collective: ContributionFlowCollective;
  onChange: ContributionFlowOnChange;
  isSubmitting?: boolean;
  hideCreditCardPostalCode?: boolean;
  onNewCardFormReady: React.ComponentProps<typeof PaymentMethodList>['onNewCardFormReady'];
  disabledPaymentMethodTypes?: string[];
  showPlatformTip?: boolean;
};

const StepPayment = ({
  stepDetails,
  stepProfile,
  stepPayment,
  stepSummary,
  collective,
  onChange,
  isSubmitting,
  hideCreditCardPostalCode = false,
  onNewCardFormReady,
  disabledPaymentMethodTypes,
  showPlatformTip,
}: StepPaymentProps) => {
  const { LoggedInUser } = useLoggedInUser();

  React.useEffect(() => {
    track(AnalyticsEvent.CONTRIBUTION_PAYMENT_STEP, {
      props: {
        [AnalyticsProperty.CONTRIBUTION_PLATFORM_TIP_VARIANT]: stepDetails?.isNewPlatformTip ? 'new' : 'old',
        [AnalyticsProperty.CONTRIBUTION_PLATFORM_TIP_ENABLED]: Boolean(showPlatformTip),
        [AnalyticsProperty.CONTRIBUTION_HOST_SLUG]: collective?.host?.slug,
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (
    require2FAForAdmins(stepProfile as Parameters<typeof require2FAForAdmins>[0]) &&
    !LoggedInUser?.hasTwoFactorAuth
  ) {
    return <TwoFactorAuthRequiredMessage borderWidth={0} noTitle />;
  }

  return (
    <Container width={1} border={['1px solid #DCDEE0', 'none']} borderRadius={15}>
      <ContributingAs stepProfile={stepProfile} className="mb-2 px-4 sm:px-0" />
      <PaymentMethodList
        host={collective.host}
        toAccount={collective}
        disabledPaymentMethodTypes={disabledPaymentMethodTypes}
        stepSummary={stepSummary}
        stepDetails={stepDetails}
        stepPayment={stepPayment}
        // The payment step is only reached with a completed profile step
        stepProfile={stepProfile!}
        isSubmitting={isSubmitting}
        hideCreditCardPostalCode={hideCreditCardPostalCode}
        onNewCardFormReady={onNewCardFormReady}
        onChange={onChange}
      />
    </Container>
  );
};

export default StepPayment;
