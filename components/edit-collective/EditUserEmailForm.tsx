import React from 'react';
import type { MutationFunction } from '@apollo/client';
import { type DataProps, graphql } from '@apollo/client/react/hoc';
import { isNil } from 'lodash-es';
import { FormattedMessage } from 'react-intl';
import { isEmail } from 'validator';

import { gql } from '../../lib/graphql/helpers';
import type {
  LoggedInUserEmailQuery,
  LoggedInUserEmailQueryVariables,
  RequestEmailChangeMutation,
  RequestEmailChangeMutationVariables,
} from '@/lib/graphql/types/v2/graphql';

import { Box } from '../Grid';
import LoadingPlaceholder from '../LoadingPlaceholder';
import MessageBox from '../MessageBox';
import StyledInput from '../StyledInput';
import { Span } from '../Text';
import { Button } from '../ui/Button';

import SettingsSectionTitle from './sections/SettingsSectionTitle';

type RequestEmailChangeProps = {
  requestEmailChange: MutationFunction<RequestEmailChangeMutation, RequestEmailChangeMutationVariables>;
};

type LoggedInUserEmailProps = DataProps<LoggedInUserEmailQuery, LoggedInUserEmailQueryVariables>;

type EditUserEmailFormProps = RequestEmailChangeProps & LoggedInUserEmailProps;

type EditUserEmailFormState = {
  step: string;
  newEmail: string | null | undefined;
  error: React.ReactNode;
  isSubmitting: boolean;
  isResendingConfirmation: boolean;
  isTouched: boolean;
};

class EditUserEmailForm extends React.Component<EditUserEmailFormProps, EditUserEmailFormState> {
  state: EditUserEmailFormState = {
    step: 'initial',
    newEmail: null,
    error: null,
    isSubmitting: false,
    isResendingConfirmation: false,
    isTouched: false,
  };

  componentDidMount() {
    this.loadInitialState();
  }

  componentDidUpdate(oldProps: EditUserEmailFormProps) {
    if (oldProps.data.me !== this.props.data.me) {
      this.loadInitialState();
    }
  }

  loadInitialState() {
    const { me: LoggedInUser } = this.props.data;
    if (!LoggedInUser) {
      return;
    }

    this.setState({
      step: LoggedInUser.emailWaitingForValidation ? 'success' : 'initial',
      newEmail: LoggedInUser.emailWaitingForValidation,
    });
  }

  render() {
    const { data, requestEmailChange } = this.props;
    const { loading, me: LoggedInUser = { email: '', emailWaitingForValidation: undefined } } = data;
    const { step, newEmail, error, isTouched, isSubmitting, isResendingConfirmation } = this.state;
    const isValid = newEmail && isEmail(newEmail);
    const isDone = step === 'already-sent' || step === 'success';

    return (
      <Box mb={50} data-cy="EditUserEmailForm">
        <SettingsSectionTitle>
          <FormattedMessage id="User.EmailAddress" defaultMessage="Email address" />
        </SettingsSectionTitle>
        {LoggedInUser ? (
          <div className="flex flex-col gap-2 md:flex-row">
            <StyledInput
              name="email"
              type="email"
              className="w-full md:w-1/2"
              // Users can always read their own email
              value={isNil(newEmail) ? LoggedInUser.email! : newEmail}
              disabled={!data.me || loading}
              onChange={e => {
                this.setState({ step: 'form', error: null, newEmail: e.target.value, isTouched: true });
              }}
              onBlur={() => {
                if (newEmail && !isValid) {
                  this.setState({
                    error: <FormattedMessage id="error.email.invalid" defaultMessage="Invalid email address" />,
                  });
                }
              }}
            />
            <Button
              disabled={!isTouched || !newEmail || !isValid || isDone}
              loading={isSubmitting}
              variant="outline"
              onClick={async () => {
                this.setState({ isSubmitting: true });
                try {
                  // The button is disabled without a new email. Failed mutations throw, so there's data
                  const { data } = await requestEmailChange({ variables: { email: newEmail! } });
                  this.setState({
                    step: LoggedInUser.email === newEmail ? 'initial' : 'success',
                    error: null,
                    newEmail: data!.requestEmailChange!.emailWaitingForValidation || LoggedInUser.email,
                    isSubmitting: false,
                    isTouched: false,
                  });
                } catch (e) {
                  this.setState({ error: (e as Error).message, isSubmitting: false });
                }
              }}
            >
              <FormattedMessage id="EditUserEmailForm.submit" defaultMessage="Confirm new email" />
            </Button>
            {step === 'success' && (
              <Button
                disabled={(step as string) === 'already-sent'}
                loading={isResendingConfirmation}
                onClick={async () => {
                  this.setState({ isResendingConfirmation: true });
                  try {
                    await requestEmailChange({ variables: { email: newEmail! } });
                    this.setState({ isResendingConfirmation: false, step: 'already-sent', error: null });
                  } catch (e) {
                    this.setState({ error: (e as Error).message, isResendingConfirmation: false });
                  }
                }}
              >
                <FormattedMessage id="EditUserEmailForm.reSend" defaultMessage="Re-send confirmation" />
              </Button>
            )}
          </div>
        ) : (
          <LoadingPlaceholder height={63} />
        )}
        {error && (
          <Span p={2} color="red.500" fontSize="12px">
            {error}
          </Span>
        )}
        {isDone && (
          <Box>
            <MessageBox display="inline-block" type="success" fontSize="12px" withIcon mt={2}>
              <FormattedMessage
                id="EditUserEmailForm.success"
                defaultMessage="An email with a confirmation link has been sent to {email}. Please click the link to validate your email address."
                values={{ email: <strong>{newEmail}</strong> }}
              />
            </MessageBox>
          </Box>
        )}
      </Box>
    );
  }
}

const loggedInUserEmailQuery = gql`
  query LoggedInUserEmail {
    me {
      id
      email
      emailWaitingForValidation
    }
  }
`;

const addLoggedInUserEmailData = graphql<
  RequestEmailChangeProps,
  LoggedInUserEmailQuery,
  LoggedInUserEmailQueryVariables,
  LoggedInUserEmailProps
>(loggedInUserEmailQuery, {
  options: {
    fetchPolicy: 'network-only',
  },
});

const requestEmailChangeMutation = gql`
  mutation RequestEmailChange($email: EmailAddress!) {
    requestEmailChange(email: $email) {
      id
      email
      emailWaitingForValidation
    }
  }
`;

const addRequestEmailChangeMutation = graphql<
  Record<string, unknown>,
  RequestEmailChangeMutation,
  RequestEmailChangeMutationVariables,
  RequestEmailChangeProps
>(requestEmailChangeMutation, {
  name: 'requestEmailChange',
});

export default addRequestEmailChangeMutation(addLoggedInUserEmailData(EditUserEmailForm));
