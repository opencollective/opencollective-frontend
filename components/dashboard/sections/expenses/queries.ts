import { gql } from '../../../../lib/graphql/helpers';

import { accountHoverCardFieldsFragment } from '../../../AccountHoverCard';
import {
  expenseHostFieldsFragment,
  expensesListAdminFieldsFragment,
  expensesListFieldsFragment,
} from '../../../expenses/graphql/fragments';

export const accountExpensesQuery = gql`
  query AccountExpenses(
    $account: AccountReferenceInput
    $fromAccount: AccountReferenceInput
    $fromAccounts: [AccountReferenceInput]
    $limit: Int!
    $offset: Int!
    $type: ExpenseType
    $types: [ExpenseType]
    $tags: [String]
    $status: [ExpenseStatusFilter]
    $amount: AmountRangeInput
    $payoutMethod: PayoutMethodReferenceInput
    $payoutMethodType: PayoutMethodType
    $dateFrom: DateTime
    $dateTo: DateTime
    $searchTerm: String
    $sort: ChronologicalOrderInput
    $chargeHasReceipts: Boolean
    $virtualCards: [VirtualCardReferenceInput]
    $createdByAccount: AccountReferenceInput
    $approvedByAccount: AccountReferenceInput
    $paidByAccount: AccountReferenceInput
    $rejectedByAccount: AccountReferenceInput
    $includeChildrenExpenses: Boolean
    $fetchHostForExpenses: Boolean!
    $hasAmountInCreatedByAccountCurrency: Boolean!
    $accountingCategory: [String]
    $fetchGrantHistory: Boolean!
    $hostSlug: String
    $includeFiscalHostNote: Boolean! = false
    $includeSecurityChecks: Boolean! = false
  ) {
    expenses(
      account: $account
      fromAccount: $fromAccount
      fromAccounts: $fromAccounts
      limit: $limit
      offset: $offset
      type: $type
      types: $types
      tag: $tags
      status: $status
      amount: $amount
      payoutMethod: $payoutMethod
      payoutMethodType: $payoutMethodType
      dateFrom: $dateFrom
      dateTo: $dateTo
      searchTerm: $searchTerm
      orderBy: $sort
      chargeHasReceipts: $chargeHasReceipts
      virtualCards: $virtualCards
      createdByAccount: $createdByAccount
      includeChildrenExpenses: $includeChildrenExpenses
      accountingCategory: $accountingCategory
      paidByAccount: $paidByAccount
      approvedByAccount: $approvedByAccount
      rejectedByAccount: $rejectedByAccount
    ) {
      totalCount
      offset
      limit
      nodes {
        id
        ...ExpensesListFields
        securityChecks @include(if: $includeSecurityChecks) {
          level
          message
          scope
          details
        }
        account {
          hostBlocks(host: { slug: $hostSlug }) @include(if: $includeFiscalHostNote) {
            reason
            createdAt
            createdBy {
              id
              name
            }
            isSource
          }
          fiscalHostNote(host: { slug: $hostSlug }) @include(if: $includeFiscalHostNote) {
            type
            note
            updatedAt
            updatedBy {
              id
              name
              slug
            }
          }
        }
        createdByAccount {
          hostBlocks(host: { slug: $hostSlug }) @include(if: $includeFiscalHostNote) {
            reason
            createdAt
            createdBy {
              id
              name
            }
            isSource
          }
          fiscalHostNote(host: { slug: $hostSlug }) @include(if: $includeFiscalHostNote) {
            type
            note
            updatedAt
            updatedBy {
              id
              name
              slug
            }
          }
        }
        amountInCreatedByAccountCurrency: amountV2(currencySource: CREATED_BY_ACCOUNT)
          @include(if: $hasAmountInCreatedByAccountCurrency) {
          value
          valueInCents
          currency
          exchangeRate {
            date
            value
            source
            isApproximate
            fromCurrency
            toCurrency
          }
        }
        host @include(if: $fetchHostForExpenses) {
          id
          ...ExpenseHostFields
        }

        payee {
          hostBlocks(host: { slug: $hostSlug }) @include(if: $includeFiscalHostNote) {
            reason
            createdAt
            createdBy {
              id
              name
            }
            isSource
          }
          fiscalHostNote(host: { slug: $hostSlug }) @include(if: $includeFiscalHostNote) {
            type
            note
            updatedAt
            updatedBy {
              id
              name
              slug
            }
          }
          grantHistory: expenses(status: PAID, type: GRANT, direction: SUBMITTED, limit: 1, account: $account)
            @include(if: $fetchGrantHistory) {
            totalAmount {
              amount {
                currency
                valueInCents
              }
            }
            totalCount
          }
        }
      }
    }
  }

  ${expensesListFieldsFragment}
  ${expenseHostFieldsFragment}
`;

export const accountExpensesMetadataQuery = gql`
  query AccountExpensesMetadata($accountSlug: String!) {
    account(slug: $accountSlug) {
      id
      slug
      name
      imageUrl
      type
      currency
      childrenAccounts {
        totalCount
        nodes {
          id
          name
          slug
          imageUrl
          currency
          type
          isActive
          isArchived
        }
      }

      ... on AccountWithHost {
        isApproved
        host {
          id
          ...ExpenseHostFields
        }
      }
      ... on Organization {
        isHost
        isActive
        host {
          id
          ...ExpenseHostFields
        }
      }
    }
    expenseTagStats(account: { slug: $accountSlug }) {
      nodes {
        id
        tag
      }
    }
  }
  ${expenseHostFieldsFragment}
`;

export const hostDashboardExpensesQuery = gql`
  query HostDashboardExpenses(
    $hostSlug: String!
    $hostContext: HostContext
    $limit: Int!
    $offset: Int!
    $type: ExpenseType
    $types: [ExpenseType]
    $tags: [String]
    $status: [ExpenseStatusFilter]
    $amount: AmountRangeInput
    $payoutMethodType: PayoutMethodType
    $dateFrom: DateTime
    $dateTo: DateTime
    $searchTerm: String
    $sort: ChronologicalOrderInput
    $chargeHasReceipts: Boolean
    $virtualCards: [VirtualCardReferenceInput]
    $account: AccountReferenceInput
    $fromAccount: AccountReferenceInput
    $fromAccounts: [AccountReferenceInput]
    $lastCommentBy: [LastCommentBy]
    $accountingCategory: [String]
    $fetchGrantHistory: Boolean!
    $kycStatus: ExpenseKYCStatusFilter
    $approvedByAccount: AccountReferenceInput
    $paidByAccount: AccountReferenceInput
    $rejectedByAccount: AccountReferenceInput
  ) {
    expenses(
      host: { slug: $hostSlug }
      hostContext: $hostContext
      account: $account
      fromAccount: $fromAccount
      fromAccounts: $fromAccounts
      limit: $limit
      offset: $offset
      type: $type
      types: $types
      tag: $tags
      status: $status
      amount: $amount
      payoutMethodType: $payoutMethodType
      dateFrom: $dateFrom
      dateTo: $dateTo
      searchTerm: $searchTerm
      orderBy: $sort
      chargeHasReceipts: $chargeHasReceipts
      virtualCards: $virtualCards
      lastCommentBy: $lastCommentBy
      accountingCategory: $accountingCategory
      kycStatus: $kycStatus
      approvedByAccount: $approvedByAccount
      paidByAccount: $paidByAccount
      rejectedByAccount: $rejectedByAccount
    ) {
      totalCount
      offset
      limit
      nodes {
        id
        ...ExpensesListFields
        ...ExpensesListAdminFields
        account {
          hostBlocks(host: { slug: $hostSlug }) {
            reason
            createdAt
            createdBy {
              id
              name
            }
            isSource
          }
          fiscalHostNote(host: { slug: $hostSlug }) {
            type
            note
            updatedAt
            updatedBy {
              id
              name
              slug
            }
          }
        }
        createdByAccount {
          hostBlocks(host: { slug: $hostSlug }) {
            reason
            createdAt
            createdBy {
              id
              name
            }
            isSource
          }
          fiscalHostNote(host: { slug: $hostSlug }) {
            type
            note
            updatedAt
            updatedBy {
              id
              name
              slug
            }
          }
        }

        payee {
          hostBlocks(host: { slug: $hostSlug }) {
            reason
            createdAt
            createdBy {
              id
              name
            }
            isSource
          }
          fiscalHostNote(host: { slug: $hostSlug }) {
            type
            note
            updatedAt
            updatedBy {
              id
              name
              slug
            }
          }
          grantHistory: expenses(status: PAID, type: GRANT, direction: SUBMITTED, limit: 1, host: { slug: $hostSlug })
            @include(if: $fetchGrantHistory) {
            totalAmount {
              amount {
                currency
                valueInCents
              }
            }
            totalCount
          }
        }
      }
    }
    host(slug: $hostSlug) {
      id
      ...ExpenseHostFields
    }
  }
  ${expensesListFieldsFragment}
  ${expensesListAdminFieldsFragment}
  ${expenseHostFieldsFragment}
`;

export const hostDashboardMetadataQuery = gql`
  query HostDashboardMetadata($hostSlug: String!, $hostContext: HostContext) {
    unreplied: expenses(
      host: { slug: $hostSlug }
      hostContext: $hostContext
      status: [APPROVED, ERROR, INCOMPLETE, ON_HOLD]
      lastCommentBy: [NON_HOST_ADMIN]
    ) {
      totalCount
    }
    ready_to_pay: expenses(host: { slug: $hostSlug }, hostContext: $hostContext, status: [READY_TO_PAY]) {
      totalCount
    }
    scheduled_for_payment: expenses(
      host: { slug: $hostSlug }
      hostContext: $hostContext
      status: [SCHEDULED_FOR_PAYMENT]
    ) {
      totalCount
    }
    on_hold: expenses(host: { slug: $hostSlug }, hostContext: $hostContext, status: [ON_HOLD]) {
      totalCount
    }
    incomplete: expenses(host: { slug: $hostSlug }, hostContext: $hostContext, status: [INCOMPLETE]) {
      totalCount
    }
    error: expenses(host: { slug: $hostSlug }, hostContext: $hostContext, status: [ERROR]) {
      totalCount
    }
  }
`;

/**
 * Query for the Payment Requests page - fetches counts for all, pending, approved, paid, and rejected expenses
 */
export const paymentRequestsMetadataQuery = gql`
  query PaymentRequestsMetadata($accountSlug: String!) {
    account(slug: $accountSlug) {
      id
      slug
      name
      imageUrl
      type
      currency
      childrenAccounts {
        totalCount
        nodes {
          id
          name
          slug
          imageUrl
          currency
          type
          isActive
          isArchived
        }
      }

      ... on AccountWithHost {
        isApproved
        host {
          id
          ...ExpenseHostFields
        }
      }
      ... on Organization {
        isHost
        isActive
        host {
          id
          ...ExpenseHostFields
        }
      }
    }
    all: expenses(account: { slug: $accountSlug }, includeChildrenExpenses: true) {
      totalCount
    }
    pending: expenses(account: { slug: $accountSlug }, includeChildrenExpenses: true, status: [PENDING]) {
      totalCount
    }
    approved: expenses(account: { slug: $accountSlug }, includeChildrenExpenses: true, status: [APPROVED]) {
      totalCount
    }
    paid: expenses(account: { slug: $accountSlug }, includeChildrenExpenses: true, status: [PAID]) {
      totalCount
    }
    rejected: expenses(account: { slug: $accountSlug }, includeChildrenExpenses: true, status: [REJECTED]) {
      totalCount
    }
  }
  ${expenseHostFieldsFragment}
`;

/**
 * Metadata query for the Paid Disbursements page - fetches counts for all, invoices, reimbursements, and grants
 */
export const paidDisbursementsMetadataQuery = gql`
  query PaidDisbursementsMetadata($hostSlug: String!, $hostContext: HostContext) {
    host(slug: $hostSlug) {
      id
      slug
      currency
    }
    ALL: expenses(host: { slug: $hostSlug }, hostContext: $hostContext, status: [PAID]) {
      totalCount
    }
    INVOICES: expenses(host: { slug: $hostSlug }, hostContext: $hostContext, status: [PAID], types: [INVOICE]) {
      totalCount
    }
    REIMBURSEMENTS: expenses(host: { slug: $hostSlug }, hostContext: $hostContext, status: [PAID], types: [RECEIPT]) {
      totalCount
    }
    GRANTS: expenses(host: { slug: $hostSlug }, hostContext: $hostContext, status: [PAID], types: [GRANT]) {
      totalCount
    }
  }
`;

/**
 * Metadata query for Host Payment Requests page - fetches counts by expense status
 */
export const hostPaymentRequestsMetadataQuery = gql`
  query HostPaymentRequestsMetadata($hostSlug: String!, $hostContext: HostContext) {
    host(slug: $hostSlug) {
      id
      slug
      currency
    }
    all: expenses(host: { slug: $hostSlug }, hostContext: $hostContext) {
      totalCount
    }
    pending: expenses(host: { slug: $hostSlug }, hostContext: $hostContext, status: [PENDING, UNVERIFIED]) {
      totalCount
    }
    approved: expenses(host: { slug: $hostSlug }, hostContext: $hostContext, status: [APPROVED]) {
      totalCount
    }
    rejected: expenses(host: { slug: $hostSlug }, hostContext: $hostContext, status: [REJECTED]) {
      totalCount
    }
    paid: expenses(host: { slug: $hostSlug }, hostContext: $hostContext, status: [PAID]) {
      totalCount
    }
  }
`;

/**
 * Metadata query for Issued Payment Requests page - fetches counts for All, Issued, and Paid views
 */
export const issuedPaymentRequestsMetadataQuery = gql`
  query IssuedPaymentRequestsMetadata(
    $fromHost: AccountReferenceInput
    $hostContext: HostContext
    $fromAccount: AccountReferenceInput
    $includeChildrenExpenses: Boolean
    $unrepliedStatuses: [ExpenseStatusFilter]
  ) {
    all: expenses(
      hostContext: $hostContext
      fromAccount: $fromAccount
      includeChildrenExpenses: $includeChildrenExpenses
      fromHost: $fromHost
    ) {
      totalCount
    }
    issued: expenses(
      hostContext: $hostContext
      fromAccount: $fromAccount
      includeChildrenExpenses: $includeChildrenExpenses
      fromHost: $fromHost
      status: [PENDING, APPROVED]
    ) {
      totalCount
    }
    paid: expenses(
      hostContext: $hostContext
      fromAccount: $fromAccount
      includeChildrenExpenses: $includeChildrenExpenses
      fromHost: $fromHost
      status: [PAID]
    ) {
      totalCount
    }
    unreplied: expenses(
      hostContext: $hostContext
      fromAccount: $fromAccount
      includeChildrenExpenses: $includeChildrenExpenses
      fromHost: $fromHost
      status: $unrepliedStatuses
      lastCommentBy: [NON_FROM_ACCOUNT_ADMIN]
    ) {
      totalCount
    }
  }
`;

export const paidDisbursementsQuery = gql`
  query PaidDisbursements(
    $hostSlug: String!
    $hostContext: HostContext
    $limit: Int!
    $offset: Int!
    $types: [ExpenseType]
    $tags: [String]
    $status: [ExpenseStatusFilter]
    $amount: AmountRangeInput
    $payoutMethodType: PayoutMethodType
    $dateFrom: DateTime
    $dateTo: DateTime
    $searchTerm: String
    $sort: ChronologicalOrderInput
    $account: AccountReferenceInput
    $accountingCategory: [String]
    $fromAccounts: [AccountReferenceInput]
    $approvedByAccount: AccountReferenceInput
    $paidByAccount: AccountReferenceInput
    $rejectedByAccount: AccountReferenceInput
  ) {
    expenses(
      host: { slug: $hostSlug }
      hostContext: $hostContext
      account: $account
      limit: $limit
      offset: $offset
      types: $types
      tag: $tags
      status: $status
      amount: $amount
      payoutMethodType: $payoutMethodType
      dateFrom: $dateFrom
      dateTo: $dateTo
      searchTerm: $searchTerm
      orderBy: $sort
      accountingCategory: $accountingCategory
      fromAccounts: $fromAccounts
      approvedByAccount: $approvedByAccount
      paidByAccount: $paidByAccount
      rejectedByAccount: $rejectedByAccount
    ) {
      totalCount
      offset
      limit
      nodes {
        id
        ...ExpensesListFields
        ...ExpensesListAdminFields
        paidAt
        account {
          hostBlocks(host: { slug: $hostSlug }) {
            reason
            createdAt
            createdBy {
              id
              name
            }
            isSource
          }
          fiscalHostNote(host: { slug: $hostSlug }) {
            type
            note
            updatedAt
            updatedBy {
              id
              name
              slug
            }
          }
        }
        payee {
          hostBlocks(host: { slug: $hostSlug }) {
            reason
            createdAt
            createdBy {
              id
              name
            }
            isSource
          }
          fiscalHostNote(host: { slug: $hostSlug }) {
            type
            note
            updatedAt
            updatedBy {
              id
              name
              slug
            }
          }
        }
        createdByAccount {
          hostBlocks(host: { slug: $hostSlug }) {
            reason
            createdAt
            createdBy {
              id
              name
            }
            isSource
          }
          fiscalHostNote(host: { slug: $hostSlug }) {
            type
            note
            updatedAt
            updatedBy {
              id
              name
              slug
            }
          }
        }

        paidBy {
          hostBlocks(host: { slug: $hostSlug }) {
            reason
            createdAt
            createdBy {
              id
              name
            }
            isSource
          }
          fiscalHostNote(host: { slug: $hostSlug }) {
            type
            note
            updatedAt
            updatedBy {
              id
              name
              slug
            }
          }
          id
          slug
          name
          type
          imageUrl
          ...AccountHoverCardFields
        }
      }
    }
    host(slug: $hostSlug) {
      id
      ...ExpenseHostFields
    }
  }
  ${expensesListFieldsFragment}
  ${expensesListAdminFieldsFragment}
  ${accountHoverCardFieldsFragment}
  ${expenseHostFieldsFragment}
`;

export const dashboardExpensesQuery = gql`
  query DashboardExpenses(
    $account: AccountReferenceInput
    $fromAccount: AccountReferenceInput
    $host: AccountReferenceInput
    $fromHost: AccountReferenceInput
    $hostContext: HostContext
    $fromAccounts: [AccountReferenceInput]
    $includeChildrenExpenses: Boolean
    $limit: Int!
    $offset: Int!
    $type: ExpenseType
    $types: [ExpenseType]
    $tags: [String]
    $status: [ExpenseStatusFilter]
    $amount: AmountRangeInput
    $payoutMethodType: PayoutMethodType
    $dateFrom: DateTime
    $dateTo: DateTime
    $searchTerm: String
    $sort: ChronologicalOrderInput
    $chargeHasReceipts: Boolean
    $virtualCards: [VirtualCardReferenceInput]
    $lastCommentBy: [LastCommentBy]
    $accountingCategory: [String] # $isHost: Boolean! # $hostSlug: String # should we just use slug instead?
    $fetchGrantHistory: Boolean! #
    $approvedByAccount: AccountReferenceInput
    $paidByAccount: AccountReferenceInput
    $rejectedByAccount: AccountReferenceInput
    $hostSlug: String
    $includeFiscalHostNote: Boolean! = false
  ) {
    expenses(
      hostContext: $hostContext
      fromHost: $fromHost
      host: $host
      account: $account
      fromAccount: $fromAccount
      fromAccounts: $fromAccounts
      includeChildrenExpenses: $includeChildrenExpenses
      limit: $limit
      offset: $offset
      type: $type
      types: $types
      tag: $tags
      status: $status
      amount: $amount
      payoutMethodType: $payoutMethodType
      dateFrom: $dateFrom
      dateTo: $dateTo
      searchTerm: $searchTerm
      orderBy: $sort
      chargeHasReceipts: $chargeHasReceipts
      virtualCards: $virtualCards
      lastCommentBy: $lastCommentBy
      accountingCategory: $accountingCategory
      approvedByAccount: $approvedByAccount
      paidByAccount: $paidByAccount
      rejectedByAccount: $rejectedByAccount
    ) {
      totalCount
      offset
      limit
      nodes {
        id
        ...ExpensesListFields
        ...ExpensesListAdminFields
        account {
          hostBlocks(host: { slug: $hostSlug }) @include(if: $includeFiscalHostNote) {
            reason
            createdAt
            createdBy {
              id
              name
            }
            isSource
          }
          fiscalHostNote(host: { slug: $hostSlug }) @include(if: $includeFiscalHostNote) {
            type
            note
            updatedAt
            updatedBy {
              id
              name
              slug
            }
          }
        }
        createdByAccount {
          hostBlocks(host: { slug: $hostSlug }) @include(if: $includeFiscalHostNote) {
            reason
            createdAt
            createdBy {
              id
              name
            }
            isSource
          }
          fiscalHostNote(host: { slug: $hostSlug }) @include(if: $includeFiscalHostNote) {
            type
            note
            updatedAt
            updatedBy {
              id
              name
              slug
            }
          }
        }

        payee {
          hostBlocks(host: { slug: $hostSlug }) @include(if: $includeFiscalHostNote) {
            reason
            createdAt
            createdBy {
              id
              name
            }
            isSource
          }
          fiscalHostNote(host: { slug: $hostSlug }) @include(if: $includeFiscalHostNote) {
            type
            note
            updatedAt
            updatedBy {
              id
              name
              slug
            }
          }
          grantHistory: expenses(
            status: PAID
            type: GRANT
            direction: SUBMITTED
            limit: 1
            host: $fromHost
            account: $fromHost
          ) @include(if: $fetchGrantHistory) {
            totalAmount {
              amount {
                currency
                valueInCents
              }
            }
            totalCount
          }
        }
      }
    }
  }
  ${expensesListFieldsFragment}
  ${expensesListAdminFieldsFragment}
`;

export const expenseHostQuery = gql`
  query ExpenseHost($slug: String!) {
    host(slug: $slug) {
      id
      ...ExpenseHostFields
    }
  }
  ${expenseHostFieldsFragment}
`;
