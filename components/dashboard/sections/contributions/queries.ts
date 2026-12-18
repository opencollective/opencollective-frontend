import { gql } from '@apollo/client/core';

import { managedOrderFieldsFragment } from '../../../recurring-contributions/graphql/queries';

export const hostCancelContributionModalQuery = gql`
  query HostCancelContributionModal($order: OrderReferenceInput!) {
    order(order: $order) {
      id
      status
      frequency
      description
      permissions {
        id
        canRemoveAsContributor
      }
      amount {
        valueInCents
        currency
      }
      totalAmount {
        valueInCents
        currency
      }
      fromAccount {
        id
        slug
        name
        imageUrl
        type
      }
      toAccount {
        id
        slug
        name
        imageUrl
        type
        ... on AccountWithHost {
          host {
            id
            slug
            name
          }
        }
        ... on Organization {
          host {
            id
            slug
            name
          }
        }
      }
    }
  }
`;

export const hostCancelOrderMutation = gql`
  mutation HostCancelOrder(
    $order: OrderReferenceInput!
    $removeAsContributor: Boolean
    $messageForContributor: String
  ) {
    cancelOrder(
      order: $order
      removeAsContributor: $removeAsContributor
      messageForContributor: $messageForContributor
    ) {
      id
      status
      ...ManagedOrderFields
    }
  }
  ${managedOrderFieldsFragment}
`;

export const dashboardOrdersQuery = gql`
  query DashboardOrders(
    $slug: String!
    $searchTerm: String
    $offset: Int
    $limit: Int
    $filter: AccountOrdersFilter!
    $frequency: [ContributionFrequency]
    $status: [OrderStatus!]
    $includeIncognito: Boolean
    $amount: AmountRangeInput
    $paymentMethod: [PaymentMethodReferenceInput]
    $paymentMethodService: [PaymentMethodService]
    $paymentMethodType: [PaymentMethodType]
    $manualPaymentProvider: [ManualPaymentProviderReferenceInput!]
    $accountingCategory: [String]
    $hostContext: HostContext
    $includeChildrenAccounts: Boolean
    $dateFrom: DateTime
    $dateTo: DateTime
    $expectedDateFrom: DateTime
    $expectedDateTo: DateTime
    $chargedDateFrom: DateTime
    $chargedDateTo: DateTime
    $expectedFundsFilter: ExpectedFundsFilter
    $orderBy: ChronologicalOrderInput
    $tier: [TierReferenceInput!]
    $hostedAccounts: [AccountReferenceInput!]
    $createdBy: [AccountReferenceInput]
    $oppositeAccountScope: OppositeAccountScope
    $maxTotalCount: Int
  ) {
    account(slug: $slug) {
      id
      orders(
        dateFrom: $dateFrom
        dateTo: $dateTo
        expectedDateFrom: $expectedDateFrom
        expectedDateTo: $expectedDateTo
        filter: $filter
        frequency: $frequency
        status: $status
        includeIncognito: $includeIncognito
        amount: $amount
        searchTerm: $searchTerm
        offset: $offset
        limit: $limit
        paymentMethod: $paymentMethod
        paymentMethodService: $paymentMethodService
        paymentMethodType: $paymentMethodType
        manualPaymentProvider: $manualPaymentProvider
        accountingCategory: $accountingCategory
        hostContext: $hostContext
        includeChildrenAccounts: $includeChildrenAccounts
        expectedFundsFilter: $expectedFundsFilter
        orderBy: $orderBy
        chargedDateFrom: $chargedDateFrom
        chargedDateTo: $chargedDateTo
        tier: $tier
        hostedAccounts: $hostedAccounts
        createdBy: $createdBy
        oppositeAccountScope: $oppositeAccountScope
        maxTotalCount: $maxTotalCount
      ) {
        totalCount
        totalCountIsCapped
        nodes {
          id
          ...ManagedOrderFields
          fromAccount {
            hostBlocks(host: { slug: $slug }) {
              reason
              createdAt
              createdBy {
                id
                name
              }
              id
              isSource
            }
            fiscalHostNote(host: { slug: $slug }) {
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
          toAccount {
            hostBlocks(host: { slug: $slug }) {
              reason
              createdAt
              createdBy {
                id
                name
              }
              id
              isSource
            }
            fiscalHostNote(host: { slug: $slug }) {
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
            hostBlocks(host: { slug: $slug }) {
              reason
              createdAt
              createdBy {
                id
                name
              }
              id
              isSource
            }
            fiscalHostNote(host: { slug: $slug }) {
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
        }
      }
    }
  }
  ${managedOrderFieldsFragment}
`;
