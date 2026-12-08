import React from 'react';
import { useQuery } from '@apollo/client';
import { max } from 'lodash-es';
import { FilePenLine } from 'lucide-react';
import { FormattedMessage } from 'react-intl';

import type { AccountTaxInformationQuery, AccountTaxInformationQueryVariables } from '@/lib/graphql/types/v2/graphql';
import { LegalDocumentRequestStatus } from '@/lib/graphql/types/v2/graphql';

import { getI18nLink, I18nSupportLink } from '../../../I18nFormatters';
import Image from '../../../Image';
import Link from '../../../Link';
import Loading from '../../../Loading';
import MessageBox from '../../../MessageBox';
import MessageBoxGraphqlError from '../../../MessageBoxGraphqlError';
import { Button } from '../../../ui/Button';

import type { AccountFromTaxInformationQuery } from './queries';
import { accountTaxInformationQuery } from './queries';
import { TaxInformationFormDialog } from './TaxInformationFormDialog';

type TaxForm = NonNullable<NonNullable<AccountFromTaxInformationQuery['usTaxForms']>[number]>;

/**
 * UI for the pending state of the tax form submission, with a button to fill the form.
 */
const PendingTaxFormView = ({
  account,
  expiredForms,
  refetch,
}: {
  account: AccountFromTaxInformationQuery;
  expiredForms: TaxForm[];
  refetch: () => void;
}) => {
  const [hasTaxInformationForm, setHasTaxInformationForm] = React.useState(false);
  return (
    <div>
      <MessageBox type="warning" withIcon>
        <strong>
          <FormattedMessage defaultMessage="We need your tax information before we can pay you." id="a6tGTW" />
        </strong>
        {expiredForms.length > 0 && (
          <p className="my-2">
            <FormattedMessage
              values={{ maxExpiredYear: max(expiredForms.map(form => form.year)) }}
              defaultMessage="The tax information requested for{maxExpiredYear} has expired. Please fill out the form again."
              id="aicNDf"
            />
          </p>
        )}
        <p className="my-2">
          <FormattedMessage
            defaultMessage="United States regulations require US entities to collect certain information from payees for tax reporting purposes, even if the payee is outside the US."
            id="H/ROIG"
          />
        </p>
        <p>
          <FormattedMessage
            defaultMessage="If you experience any issues, please contact <SupportLink>our support</SupportLink>. Questions? See <HelpDocsLink>help docs</HelpDocsLink> about taxes."
            id="A5CKz8"
            values={{
              SupportLink: I18nSupportLink,
              HelpDocsLink: getI18nLink({
                href: 'https://documentation.opencollective.com/expenses-and-getting-paid/understanding-tax-requirements',
                openInNewTab: true,
              }),
            }}
          />
        </p>
      </MessageBox>
      <hr className="my-8" />
      <Button onClick={() => setHasTaxInformationForm(true)}>
        <FilePenLine className="mr-1" size={16} />
        <FormattedMessage defaultMessage="Fill Tax Information" id="TxJpk1" />
      </Button>
      <TaxInformationFormDialog
        account={account}
        open={hasTaxInformationForm}
        onOpenChange={setHasTaxInformationForm}
        onSuccess={refetch}
      />
    </div>
  );
};

/**
 * UI for the success state of the tax form submission, with buttons to download the PDF and request to edit the info.
 */
const TaxFormSuccessView = () => {
  return (
    <div>
      <MessageBox type="info">
        <p className="mb-2 font-bold">
          <FormattedMessage defaultMessage="Your tax information has been submitted successfully." id="By+kN6" />
        </p>
        <p>
          <FormattedMessage
            defaultMessage="We also sent you a copy of the signed document by email. If you experience any issues, <SupportLink>contact support</SupportLink>. Questions? See <DocsLink>help docs</DocsLink> about taxes."
            id="MR3j9g"
            values={{
              SupportLink: I18nSupportLink,
              DocsLink: getI18nLink({
                href: 'https://documentation.opencollective.com/expenses-and-getting-paid/understanding-tax-requirements',
                openInNewTab: true,
              }),
            }}
          />
        </p>
      </MessageBox>
      <hr className="my-5" />
      <div className="flex gap-4">
        <Link href={`/contact?topic=${encodeURIComponent('Update tax information')}`}>
          <Button variant="outline">
            <FormattedMessage defaultMessage="Request to edit info" id="sTxTcl" />
          </Button>
        </Link>
      </div>
    </div>
  );
};

/**
 * A page for users to fill their info for W9/W8 tax forms.
 */
export const TaxInformationSettingsSection = ({ account }: { account: { id: string } }) => {
  const queryParams = { variables: { id: account.id } };
  const { data, error, loading, refetch } = useQuery<AccountTaxInformationQuery, AccountTaxInformationQueryVariables>(
    accountTaxInformationQuery,
    queryParams,
  );
  // The list of legal documents has no null entries
  const taxForms = (data?.account?.usTaxForms || []) as TaxForm[];
  const validTaxForm = taxForms.find(form => [LegalDocumentRequestStatus.RECEIVED].includes(form.status));
  const activeRequests = taxForms.filter(form =>
    [LegalDocumentRequestStatus.REQUESTED, LegalDocumentRequestStatus.EXPIRED].includes(form.status),
  );

  return (
    <div>
      <h2 className="mb-8 text-3xl font-bold">
        <FormattedMessage defaultMessage="Tax Information" id="r/dTTe" />
      </h2>

      {loading ? (
        <Loading />
      ) : error ? (
        <MessageBoxGraphqlError error={error} />
      ) : validTaxForm ? (
        <TaxFormSuccessView />
      ) : activeRequests.length > 0 ? (
        <PendingTaxFormView
          account={data!.account!}
          expiredForms={taxForms.filter(form => form.status === LegalDocumentRequestStatus.EXPIRED)}
          refetch={refetch}
        />
      ) : (
        <div className="flex items-center justify-between gap-5 text-xl">
          <Image
            src="/static/images/illustrations/plant.png"
            alt=""
            width={164}
            height={164}
            className="dark:hue-rotate-180 dark:invert"
          />
          <FormattedMessage
            defaultMessage="You currently do not need to fill out any tax related information. Should this become necessary, you will be alerted and guided through the process."
            id="Mdn+cL"
          />
        </div>
      )}
    </div>
  );
};
