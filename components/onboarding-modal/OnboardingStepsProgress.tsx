import React, { Fragment } from 'react';
import type { Router } from 'next/router';
import { withRouter } from 'next/router';
import { FormattedMessage } from 'react-intl';
import { styled } from 'styled-components';

import { Flex } from '../Grid';
import StepsProgress from '../StepsProgress';
import { Span } from '../Text';

const StepLabel = styled(Span).attrs({
  color: 'black.400',
  fontSize: '10px',
  mt: 1,
})`
  text-transform: uppercase;
  text-align: center;
`;

const steps = [{ name: 'Welcome' }, { name: 'Administrators' }, { name: 'Contact' }];

const params: Record<number, string | undefined> = {
  0: undefined,
  1: 'administrators',
  2: 'contact-info',
};

type OnboardingStepsProgressProps = {
  step: number;
  mode?: string;
  slug?: string;
  router: Router;
};

class OnboardingStepsProgress extends React.Component<OnboardingStepsProgressProps> {
  render() {
    const { slug, mode } = this.props;

    return (
      <Fragment>
        <StepsProgress
          steps={steps}
          focus={steps[this.props.step]}
          onStepSelect={step => {
            const newStep = steps.findIndex(element => element.name === step.name);
            this.props.router.push(`/${slug}/${mode}/${params[newStep] || ''}`);
          }}
        >
          {({ step }) => {
            let label = null;
            if (step.name === 'Welcome') {
              label = <FormattedMessage id="welcome" defaultMessage="Welcome" />;
            }
            if (step.name === 'Administrators') {
              label = <FormattedMessage id="administrators" defaultMessage="Administrators" />;
            }
            if (step.name === 'Contact') {
              label = <FormattedMessage id="Contact" defaultMessage="Contact" />;
            }
            return (
              <Flex flexDirection="column" alignItems="center">
                <StepLabel>{label}</StepLabel>
              </Flex>
            );
          }}
        </StepsProgress>
      </Fragment>
    );
  }
}

export default withRouter(OnboardingStepsProgress);
