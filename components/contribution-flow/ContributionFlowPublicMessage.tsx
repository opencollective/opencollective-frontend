import React from 'react';
import { useMutation } from '@apollo/client';
import { themeGet } from '@styled-system/theme-get';
import { Field, Form, Formik } from 'formik';
import { truncate } from 'lodash-es';
import { defineMessages, FormattedMessage, useIntl } from 'react-intl';
import { styled } from 'styled-components';

import { confettiFireworks } from '../../lib/confettis';
import { gql } from '../../lib/graphql/helpers';
import type {
  NewContributionFlowEditPublicMessageMutation,
  NewContributionFlowEditPublicMessageMutationVariables,
  OrderSuccessFragment,
} from '../../lib/graphql/types/v2/graphql';

import Avatar from '../../components/Avatar';
import Container from '../../components/Container';
import { Box, Flex } from '../../components/Grid';
import StyledButton from '../../components/StyledButton';
import StyledInputField from '../../components/StyledInputField';
import StyledTextarea from '../../components/StyledTextarea';
import { P } from '../../components/Text';

const PUBLIC_MESSAGE_MAX_LENGTH = 140;

// Styled components
const PublicMessageContainer = styled(Container)`
  display: flex;
  flex-direction: column;
  background: ${themeGet('colors.white.full')};
  border: 1px solid ${themeGet('colors.black.400')};
  border-radius: 10px;
`;

// GraphQL
const postContributionPublicMessageMutation = gql`
  mutation NewContributionFlowEditPublicMessage(
    $fromAccount: AccountReferenceInput!
    $toAccount: AccountReferenceInput!
    $message: String
  ) {
    editPublicMessage(fromAccount: $fromAccount, toAccount: $toAccount, message: $message) {
      id
      publicMessage
    }
  }
`;

// Messages
const messages = defineMessages({
  publicMessagePlaceholder: {
    id: 'contribute.publicMessage.placeholder',
    defaultMessage: 'Motivate others to contribute in 140 characters :) ...',
  },
});

type ContributionFlowPublicMessageProps = {
  order: Pick<OrderSuccessFragment, 'toAccount' | 'fromAccount'>;
  publicMessage?: string | null;
};

const ContributionFlowPublicMessage = ({ order, publicMessage }: ContributionFlowPublicMessageProps) => {
  const intl = useIntl();
  // A contribution always has both accounts
  const collective = order.toAccount!;
  const stepProfile = order.fromAccount!;
  const [isSubmitted, setSubmitted] = React.useState(true);

  // GraphQL & data
  const [postPublicMessage] = useMutation<
    NewContributionFlowEditPublicMessageMutation,
    NewContributionFlowEditPublicMessageMutationVariables
  >(postContributionPublicMessageMutation);

  // Formik
  const initialValues = {
    publicMessage: publicMessage || '',
  };

  const submitPublicMessage = async (values: { publicMessage: string }) => {
    const { publicMessage } = values;
    await postPublicMessage({
      variables: {
        fromAccount: { id: stepProfile.id },
        toAccount: { id: collective.id },
        message: publicMessage,
      },
    }).then(() => {
      setSubmitted(true);
      confettiFireworks(3000);
    });
  };

  return (
    <PublicMessageContainer width="100%" maxWidth="400px" height="112px" mt={2}>
      <Formik initialValues={initialValues} onSubmit={submitPublicMessage}>
        {formik => {
          const { values, isSubmitting, dirty } = formik;

          return (
            <Form>
              <StyledInputField name="publicMessage" htmlFor="publicMessage" disabled={isSubmitting}>
                {inputProps => (
                  <Field
                    as={StyledTextarea}
                    {...inputProps}
                    resize="none"
                    border="none"
                    withOutline={false}
                    maxLength={PUBLIC_MESSAGE_MAX_LENGTH}
                    minHeight={75}
                    fontSize="14px"
                    value={values.publicMessage}
                    placeholder={intl.formatMessage(messages.publicMessagePlaceholder)}
                    onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => {
                      formik.setFieldValue('publicMessage', e.target.value);
                      if (isSubmitted) {
                        setSubmitted(false);
                      }
                    }}
                  />
                )}
              </StyledInputField>

              <Flex flexGrow={1} mt={1} px={3} justifyContent="space-between">
                <Flex alignItems="center" justifyContent="flex-start" minWidth={0} mr={1}>
                  <Avatar collective={stepProfile} radius={24} />
                  <Flex flexDirection="column" ml={2}>
                    <P fontSize="10px">
                      <FormattedMessage id="contribute.publicMessage.postingAs" defaultMessage="Posting as" />
                    </P>
                    <Box minWidth={0}>
                      <P fontSize="12px" truncateOverflow title={stepProfile.name ?? undefined}>
                        {truncate(stepProfile.name as string, { length: 25 })}
                      </P>
                    </Box>
                  </Flex>
                </Flex>
                <Flex alignItems="center" justifyContent="flex-end">
                  <StyledButton buttonSize="tiny" loading={isSubmitting} type="submit" disabled={isSubmitted}>
                    {isSubmitted && dirty ? (
                      <FormattedMessage id="saved" defaultMessage="Saved" />
                    ) : (
                      <FormattedMessage id="contribute.publicMessage.post" defaultMessage="Post message" />
                    )}
                  </StyledButton>
                </Flex>
              </Flex>
            </Form>
          );
        }}
      </Formik>
    </PublicMessageContainer>
  );
};

export default ContributionFlowPublicMessage;
