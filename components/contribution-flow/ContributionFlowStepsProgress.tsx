import React from 'react';
import { get } from 'lodash-es';
import { FormattedMessage } from 'react-intl';
import { styled } from 'styled-components';

import { getPaymentMethodName } from '../../lib/payment_method_label';

import Container from '../Container';
import FormattedMoneyAmount from '../FormattedMoneyAmount';
import { Flex } from '../Grid';
import StepsProgress from '../StepsProgress';
import { P, Span } from '../Text';

import { STEPS } from './constants';
import type {
  ContributionFlowStepDetails,
  ContributionFlowStepPayment,
  ContributionFlowStepProfile,
  ContributionFlowStepSummary,
} from './types';
import { getTotalAmount, NEW_CREDIT_CARD_KEY } from './utils';

// Styles for the steps label rendered in StepsProgress
const StepLabel = styled(Span)`
  text-transform: uppercase;
  text-align: center;
  font-weight: 500;
  font-size: 14px;
  line-height: 16px;
  letter-spacing: 0.06em;
  margin-top: 8px;
  margin-bottom: 4px;
`;

type StepInfoData = {
  stepProfile: ContributionFlowStepProfile | null;
  stepDetails: ContributionFlowStepDetails;
  stepPayment: ContributionFlowStepPayment | null;
  stepSummary: ContributionFlowStepSummary | null;
  currency: string;
  isFreeTier?: boolean;
};

type ProgressStep = { name: string; label?: React.ReactNode; index: number; isVisited?: boolean };

const PrettyAmountFromStepDetails = ({
  stepDetails,
  currency,
  isFreeTier,
}: Pick<StepInfoData, 'stepDetails' | 'currency' | 'isFreeTier'>) => {
  if (stepDetails.amount) {
    const totalAmount = get(stepDetails, 'amount', 0) + (get(stepDetails, 'platformTip', 0) ?? 0);
    return (
      <FormattedMoneyAmount
        interval={stepDetails.interval as React.ComponentProps<typeof FormattedMoneyAmount>['interval']}
        currency={currency}
        amount={totalAmount}
        abbreviateInterval
      />
    );
  } else if (stepDetails.amount === 0 && isFreeTier) {
    return <FormattedMessage id="Amount.Free" defaultMessage="Free" />;
  } else {
    return null;
  }
};

const StepInfo = ({
  step,
  stepProfile,
  stepDetails,
  stepPayment,
  stepSummary,
  isFreeTier,
  currency,
}: StepInfoData & { step: { name: string } }) => {
  if (step.name === STEPS.PROFILE) {
    if (stepProfile) {
      const mainInfo = (stepProfile.id && stepProfile.name) || (stepProfile.email ?? stepProfile.name);
      const fullDescription = [stepProfile.name, stepProfile.email].filter(Boolean).join(' · ');
      return (
        <P title={fullDescription} fontSize="inherit" lineHeight="inherit" truncateOverflow css={{ maxWidth: 150 }}>
          {mainInfo}
        </P>
      );
    }
  } else if (step.name === STEPS.DETAILS) {
    if (stepDetails) {
      return (
        <React.Fragment>
          <PrettyAmountFromStepDetails stepDetails={stepDetails} currency={currency} isFreeTier={isFreeTier} />
          {!isNaN(stepDetails.quantity) && stepDetails.quantity > 1 && ` x ${stepDetails.quantity}`}
        </React.Fragment>
      );
    }
  } else if (step.name === STEPS.PAYMENT) {
    if (isFreeTier && getTotalAmount(stepDetails, stepSummary) === 0) {
      return <FormattedMessage id="noPaymentRequired" defaultMessage="No payment required" />;
    } else if (stepPayment?.key === NEW_CREDIT_CARD_KEY) {
      return <FormattedMessage id="contribute.newcreditcard" defaultMessage="New credit/debit card" />;
    } else {
      return (
        (stepPayment?.paymentMethod &&
          getPaymentMethodName(stepPayment.paymentMethod as Parameters<typeof getPaymentMethodName>[0])) ||
        null
      );
    }
  } else if (step.name === STEPS.SUMMARY) {
    return stepSummary?.countryISO || null;
  }

  return null;
};

const ContributionFlowStepsProgress = ({
  stepProfile,
  stepDetails,
  stepPayment,
  stepSummary,
  isSubmitted,
  loading,
  steps,
  currentStep,
  lastVisitedStep,
  goToStep,
  currency,
  isFreeTier,
}: StepInfoData & {
  isSubmitted?: boolean;
  loading?: boolean;
  steps: ProgressStep[];
  currentStep: ProgressStep;
  lastVisitedStep: ProgressStep;
  goToStep: React.ComponentProps<typeof StepsProgress>['onStepSelect'];
}) => {
  return (
    <StepsProgress
      steps={steps}
      focus={currentStep}
      allCompleted={isSubmitted}
      onStepSelect={!loading && !isSubmitted ? goToStep : undefined}
      loadingStep={loading ? currentStep : undefined}
      disabledStepNames={steps.slice(lastVisitedStep.index + 1, steps.length).map(s => s.name)}
    >
      {({ step }) => (
        <Flex flexDirection="column" alignItems="center">
          <StepLabel color={currentStep.name === step.name ? 'primary.600' : 'black.700'}>
            {step.label || step.name}
          </StepLabel>
          <Container fontSize="13px" lineHeight="20px" textAlign="center" wordBreak="break-word">
            {(step as ProgressStep).isVisited && (
              <StepInfo
                step={step}
                stepProfile={stepProfile}
                stepDetails={stepDetails}
                stepPayment={stepPayment}
                stepSummary={stepSummary}
                isFreeTier={isFreeTier}
                currency={currency}
              />
            )}
          </Container>
        </Flex>
      )}
    </StepsProgress>
  );
};

export default ContributionFlowStepsProgress;
