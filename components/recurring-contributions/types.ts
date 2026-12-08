import type {
  ContributionFrequency,
  Currency,
  ManagedOrderFieldsFragment,
  RecurringContributionsQuery,
} from '../../lib/graphql/types/v2/graphql';

type ToAccount = NonNullable<ManagedOrderFieldsFragment['toAccount']>;
type HostedToAccount = Extract<ToAccount, { __typename?: 'Collective' }>;
type Host = NonNullable<HostedToAccount['host']>;
/** The schema allows an amount without value or currency, but the API always sets them */
type Amount = ManagedOrderFieldsFragment['amount'] & { valueInCents: number; currency: Currency };

/** The fields of `ManagedOrderFields` that are read to manage a recurring contribution */
export type RecurringContributionOrder = Pick<
  ManagedOrderFieldsFragment,
  | 'id'
  | 'status'
  | 'nextChargeDate'
  | 'platformTipAmount'
  | 'platformTipEligible'
  | 'tier'
  | 'pendingTierChange'
  | 'paymentMethod'
  | 'fromAccount'
> & {
  /** Always set on a recurring contribution */
  frequency: ContributionFrequency;
  amount: Amount;
  totalAmount: Amount;
  toAccount: Pick<ToAccount, 'id' | 'slug' | 'type'> & {
    /** The schema allows a missing name, but accounts have one */
    name: string;
    /** An account receiving a recurring contribution has a host */
    host: Pick<Host, 'id' | 'paypalClientId'> & {
      supportedPaymentMethods: NonNullable<Host['supportedPaymentMethods']>;
    };
  };
};

type ListedOrder = NonNullable<
  NonNullable<NonNullable<RecurringContributionsQuery['account']>['orders']['nodes']>[number]
>;

/** A contribution as listed by `manageContributionsQuery` */
export type ListedRecurringContribution = RecurringContributionOrder & {
  totalDonations: ListedOrder['totalDonations'] & Amount;
};
