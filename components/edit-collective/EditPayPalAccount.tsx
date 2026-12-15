import React from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { useFormik } from 'formik';
import { trim } from 'lodash-es';
import { FormattedMessage, useIntl } from 'react-intl';

import { API_V1_CONTEXT, gql } from '../../lib/graphql/helpers';
import { editCollectivePageQuery } from '../../lib/graphql/v1/queries';
import { formatErrorMessage } from '@/lib/errors';
import type {
  ConnectedAccount,
  CreateConnectedAccountMutation,
  CreateConnectedAccountMutationVariables,
  EditAccountSettingMutation,
  EditAccountSettingMutationVariables,
  EditPayPalAccountQuery,
  EditPayPalAccountQueryVariables,
} from '@/lib/graphql/types/v2/graphql';
import { ConnectedAccountService } from '@/lib/graphql/types/v2/graphql';

import { ConnectedAccountBalanceCategoryPicker } from '../accounting/BalanceAccountingCategoryPicker';
import { ConnectedAccountsTable } from '../ConnectedAccountsTable';
import { getI18nLink, I18nSignInLink } from '../I18nFormatters';
import MessageBox from '../MessageBox';
import StyledCheckbox from '../StyledCheckbox';
import StyledInput from '../StyledInput';
import StyledInputField from '../StyledInputField';
import { P } from '../Text';
import { Button } from '../ui/Button';
import { Skeleton } from '../ui/Skeleton';

import { editAccountSettingsMutation } from './mutations';

const createConnectedAccountMutation = gql`
  mutation CreateConnectedAccount($connectedAccount: ConnectedAccountCreateInput!, $account: AccountReferenceInput!) {
    createConnectedAccount(connectedAccount: $connectedAccount, account: $account) {
      id
      settings
      service
      createdAt
      updatedAt
    }
  }
`;

const editPayPalAccountQuery = gql`
  query EditPayPalAccount($slug: String!) {
    account(slug: $slug) {
      id
      connectedAccounts(service: paypal) {
        id
        legacyId
        service
        createdAt
        settings
        hash
        balanceAccountingCategory {
          id
          code
          name
        }
        createdByAccount {
          id
          legacyId
          name
          slug
        }
        accountsMirrored {
          id
          slug
          name
        }
      }
      settings
    }
  }
`;

type EditPayPalAccountProps = {
  collective: {
    slug: string;
    /** `id` and `settings` are only used by the "SENDING" variation */
    id?: number;
    settings?: Record<string, unknown>;
  };
  connectedAccount?: object;
  variation: 'SENDING' | 'RECEIVING';
};

const EditPayPalAccount = (props: EditPayPalAccountProps) => {
  const intl = useIntl();
  const { data, loading, refetch } = useQuery<EditPayPalAccountQuery, EditPayPalAccountQueryVariables>(
    editPayPalAccountQuery,
    {
      variables: { slug: props.collective.slug },
    },
  );
  const mutationOptions = {
    refetchQueries: [
      { query: editCollectivePageQuery, variables: { slug: props.collective.slug }, context: API_V1_CONTEXT },
    ],
    awaitRefetchQueries: true,
  };
  const connectedAccount = data?.account?.connectedAccounts?.[0];
  const [createConnectedAccount, { loading: isCreating, error: createError }] = useMutation<
    CreateConnectedAccountMutation,
    CreateConnectedAccountMutationVariables
  >(createConnectedAccountMutation, mutationOptions);
  const [setSettings, { loading: mutating, error: settingUpdateError }] = useMutation<
    EditAccountSettingMutation,
    EditAccountSettingMutationVariables
  >(editAccountSettingsMutation, mutationOptions);

  const formik = useFormik({
    initialValues: {
      token: '',
      clientId: '',
    },
    async onSubmit(values) {
      await createConnectedAccount({
        variables: {
          connectedAccount: {
            token: trim(values.token),
            clientId: trim(values.clientId),
            service: ConnectedAccountService.paypal,
          },
          account: { slug: props.collective.slug },
        },
      });
      await refetch();
    },
    validate(values: Record<string, string>) {
      const errors: Record<string, string> = {};
      if (!values.token) {
        errors.token = 'Required';
      }
      if (!values.clientId) {
        errors.clientId = 'Required';
      }
      return errors;
    },
  });

  const togglePayPalPayout = async () => {
    await setSettings({
      variables: {
        account: { legacyId: props.collective.id },
        key: 'disablePaypalPayouts',
        value: !props.collective.settings?.disablePaypalPayouts,
      },
    });
  };

  const isReceiving = props.variation === 'RECEIVING';
  if (loading) {
    return <Skeleton className="mb-3 h-10 w-full" />;
  } else if (!connectedAccount) {
    return (
      <form onSubmit={formik.handleSubmit}>
        <P fontSize="12px" color="black.700" fontWeight="normal" mb={3}>
          {isReceiving ? null : (
            <FormattedMessage
              id="collective.create.connectedAccounts.paypal.description"
              defaultMessage="Connect a PayPal account to pay expenses with one click. (<a>Instructions</a>)."
              values={{
                a: getI18nLink({
                  href: 'https://documentation.opencollective.com/fiscal-hosts/expense-payment/paying-expenses-with-paypal',
                  openInNewTab: true,
                }),
              }}
            />
          )}
          {settingUpdateError && (
            <MessageBox withIcon type="error" mb={3}>
              {formatErrorMessage(intl, settingUpdateError)}
            </MessageBox>
          )}
        </P>
        <StyledInputField
          name="clientId"
          label="Client ID"
          error={(formik.touched.clientId && formik.errors.clientId) || createError?.message}
          disabled={isCreating}
        >
          {inputProps => (
            <StyledInput
              type="text"
              {...inputProps}
              onChange={formik.handleChange}
              value={formik.values.clientId}
              autoComplete="off"
            />
          )}
        </StyledInputField>
        <StyledInputField
          mt={2}
          name="token"
          label="Secret"
          error={(formik.touched.token && formik.errors.token) || createError?.message}
          disabled={isCreating}
        >
          {inputProps => (
            <StyledInput
              type="text"
              {...inputProps}
              onChange={formik.handleChange}
              value={formik.values.token}
              autoComplete="off"
            />
          )}
        </StyledInputField>

        <Button size="sm" variant="outline" type="submit" className="mt-2" loading={isCreating}>
          <FormattedMessage defaultMessage="Connect {service}" id="C9HmCs" values={{ service: 'PayPal' }} />
        </Button>
      </form>
    );
  } else {
    return (
      <div className="flex flex-col gap-4">
        {/* The table is typed with the accounts of the schema, which have more fields than the query returns */}
        <ConnectedAccountsTable connectedAccounts={[connectedAccount as Partial<ConnectedAccount>]} />
        <div className="text-sm">
          <FormattedMessage
            defaultMessage="Please contact <SupportLink>support</SupportLink> to disconnect PayPal."
            id="ivhAav"
            values={{ SupportLink: I18nSignInLink }}
          />
        </div>
        {!isReceiving && (
          <ConnectedAccountBalanceCategoryPicker hostSlug={props.collective.slug} connectedAccount={connectedAccount} />
        )}
        {!isReceiving && (
          <div className="flex flex-col gap-2">
            <h1 className="text-base font-bold">
              <FormattedMessage id="header.options" defaultMessage="Options" />
            </h1>
            <StyledCheckbox
              name="paypalPayoutsEnabled"
              label={
                <FormattedMessage
                  id="collective.sendMoney.PayPalPayouts.description"
                  defaultMessage="Enable PayPal Payouts so users are able to request Expenses to be paid with PayPal."
                />
              }
              checked={!props.collective.settings?.disablePaypalPayouts}
              onChange={togglePayPalPayout}
              loading={mutating}
            />
            <p className="text-xs text-gray-500">
              <FormattedMessage
                id="collective.sendMoney.PayPalPayouts.details"
                defaultMessage="The PayPal Payouts is an opt-in feature and needs to be manually requested on and approved by PayPal before being enabled."
              />
            </p>
          </div>
        )}
      </div>
    );
  }
};

export default EditPayPalAccount;
