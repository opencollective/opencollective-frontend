import type {
  TransactionDetailsQuery,
  TransactionsTableQueryCollectionFragment,
} from '../../../../lib/graphql/types/v2/graphql';

export type TransactionsTableQueryNode = NonNullable<
  NonNullable<TransactionsTableQueryCollectionFragment['nodes']>[number]
>;
export type TransactionDetailsQueryNode = TransactionDetailsQuery['transaction'];
