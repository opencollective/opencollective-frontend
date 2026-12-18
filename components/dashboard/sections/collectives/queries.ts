import { gql } from '../../../../lib/graphql/helpers';

import { accountHoverCardFieldsFragment } from '../../../AccountHoverCard';

export const hostApplicationFieldsFragment = gql`
  fragment HostApplicationFields on HostApplication {
    id
    publicId
    message
    customData
    status
    createdAt
    comments {
      totalCount
    }

    host {
      id
      legacyId
      name
      slug
      website
      description
      type
      imageUrl
      createdAt
      ... on AccountWithPlatformSubscription {
        platformSubscription {
          isAccountOnHold
        }
      }
      policies {
        id
        COLLECTIVE_MINIMUM_ADMINS {
          numberOfAdmins
        }
      }
    }

    account {
      id
      legacyId
      name
      slug
      website
      description
      type
      imageUrl
      createdAt
      ... on AccountWithHost {
        isActive
        approvedAt
        isApproved
        host {
          id
        }
      }
      memberInvitations(role: [ADMIN]) {
        id
        role
      }
      admins: members(role: ADMIN) {
        totalCount
        nodes {
          id
          account {
            id
            type
            slug
            name
            imageUrl
            ...AccountHoverCardFields
            emails
            hostBlocks(host: { slug: $hostSlug }) @include(if: $includeFiscalHostNote) {
              reason
              createdAt
              createdBy {
                id
                name
              }
              id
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
        }
      }
      ...AccountHoverCardFields
    }
  }

  ${accountHoverCardFieldsFragment}
`;

const processApplicationAccountFieldsFragment = gql`
  fragment ProcessHostApplicationFields on AccountWithHost {
    isActive
    approvedAt
    isApproved
    host {
      id
    }
  }
`;
export const hostApplicationsMetadataQuery = gql`
  query HostApplicationsMetadata($hostSlug: String!) {
    host(slug: $hostSlug) {
      id
      slug
      name
      type
      settings
      features {
        RECEIVE_HOST_APPLICATIONS
      }
      policies {
        id
        COLLECTIVE_MINIMUM_ADMINS {
          numberOfAdmins
        }
      }

      unreplied: hostApplications(limit: 0, offset: 0, lastCommentBy: COLLECTIVE_ADMIN) {
        totalCount
      }
      pending: hostApplications(limit: 0, offset: 0, status: PENDING) {
        totalCount
      }
      approved: hostApplications(limit: 0, offset: 0, status: APPROVED) {
        totalCount
      }
      rejected: hostApplications(limit: 0, offset: 0, status: REJECTED) {
        totalCount
      }
    }
  }
`;

export const hostApplicationsQuery = gql`
  query HostApplications(
    $hostSlug: String!
    $includeFiscalHostNote: Boolean! = false
    $limit: Int
    $offset: Int
    $orderBy: ChronologicalOrderInput
    $searchTerm: String
    $status: HostApplicationStatus
    $lastCommentBy: [LastCommentBy]
  ) {
    host(slug: $hostSlug) {
      id
      features {
        RECEIVE_HOST_APPLICATIONS
      }
      hostApplications(
        limit: $limit
        offset: $offset
        orderBy: $orderBy
        status: $status
        searchTerm: $searchTerm
        lastCommentBy: $lastCommentBy
      ) {
        offset
        limit
        totalCount
        nodes {
          ...HostApplicationFields
        }
      }
    }
  }
  ${hostApplicationFieldsFragment}
`;

export const processApplicationMutation = gql`
  mutation ProcessHostApplication(
    $hostSlug: String
    $includeFiscalHostNote: Boolean! = false
    $host: AccountReferenceInput
    $account: AccountReferenceInput
    $hostApplication: HostApplicationReferenceInput
    $action: ProcessHostApplicationAction!
    $message: String
  ) {
    processHostApplication(
      host: $host
      account: $account
      hostApplication: $hostApplication
      action: $action
      message: $message
    ) {
      account {
        id
        ... on AccountWithHost {
          ...ProcessHostApplicationFields
        }
      }
      conversation {
        id
        slug
      }
      hostApplication {
        ...HostApplicationFields
      }
    }
  }
  ${processApplicationAccountFieldsFragment}
  ${hostApplicationFieldsFragment}
`;

/**
 * Fields of the children table of a hosted account (projects, events). Not part of `HostedCollectiveFields`, whose
 * list rows only count the children (opencollective/opencollective#9086).
 */
export const hostedCollectiveChildFieldsFragment = gql`
  fragment HostedCollectiveChildFields on Account {
    id
    publicId
    slug
    name
    type
    stats {
      id
      balance {
        valueInCents
        currency
      }
    }
    ... on AccountWithHost {
      hostFeesStructure
      hostFeePercent
      approvedAt
    }
    members(role: [ADMIN]) {
      nodes {
        id
        account {
          id
          ...AccountHoverCardFields
          emails
        }
      }
    }
  }
  ${accountHoverCardFieldsFragment}
`;

export const hostedCollectiveFieldsFragment = gql`
  fragment HostedCollectiveFields on Account {
    id
    publicId
    legacyId
    name
    slug
    website
    socialLinks {
      type
      url
    }
    type
    currency
    imageUrl(height: 96)
    isFrozen
    isHost
    isPrivate
    features {
      id
      PUBLIC_PROFILE
    }
    tags
    settings
    createdAt
    stats {
      id
      balance {
        valueInCents
        currency
      }
      consolidatedBalance: balance(includeChildren: true) {
        valueInCents
        currency
      }
      totalAmountRaised: totalAmountReceived {
        valueInCents
        currency
      }
      consolidatedTotalAmountRaised: totalAmountReceived(includeChildren: true) {
        valueInCents
        currency
      }
      consolidatedTotalNetAmountRaised: totalAmountReceived(net: true, includeChildren: true) {
        valueInCents
        currency
      }
      totalAmountSpent: totalAmountSpent {
        valueInCents
        currency
      }
      consolidatedTotalAmountSpent: totalAmountSpent(includeChildren: true) {
        valueInCents
        currency
      }
    }
    policies {
      id
      COLLECTIVE_ADMINS_CAN_SEE_PAYOUT_METHODS
    }
    ... on AccountWithHost {
      hostFeesStructure
      hostFeePercent
      approvedAt
      hostAgreements {
        totalCount
        nodes {
          id
          title
          attachment {
            id
            url
            name
            type
          }
        }
      }
      host {
        id
        legacyId
        name
        slug
        type
        currency
        imageUrl(height: 96)
        policies {
          id
          publicId
          REQUIRE_2FA_FOR_ADMINS
        }
      }
    }
    ... on AccountWithParent {
      parent {
        id
        slug
        hasPublicProfile
      }
    }
    ... on AccountWithContributions {
      totalFinancialContributors
    }
    ... on Event {
      startsAt
      endsAt
    }
    # List rows only count the children by type, see HostedCollectiveChildFields
    childrenAccounts {
      nodes {
        id
        type
      }
    }
    memberInvitations(role: [ADMIN]) {
      id
      role
      since
      memberAccount {
        id
        emails
        ...AccountHoverCardFields
        hostBlocks(host: { slug: $hostSlug }) @include(if: $includeFiscalHostNote) {
          reason
          createdAt
          createdBy {
            id
            name
          }
          id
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
    }
    members(role: [ADMIN]) {
      nodes {
        id
        since
        account {
          id
          ...AccountHoverCardFields
          emails
          hostBlocks(host: { slug: $hostSlug }) @include(if: $includeFiscalHostNote) {
            reason
            createdAt
            createdBy {
              id
              name
            }
            id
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
      }
    }
    ... on AccountWithParent {
      parent {
        id
        publicId
        slug
        name
        ...AccountHoverCardFields
      }
    }
  }
  ${accountHoverCardFieldsFragment}
`;

export const hostedCollectivesMetadataQuery = gql`
  query HostedCollectivesMetadata($hostSlug: String!, $accountTypes: [AccountType]!) {
    host(slug: $hostSlug) {
      id
      currency
      all: hostedAccounts(limit: 1, accountType: $accountTypes) {
        totalCount
        currencies
      }
      active: hostedAccounts(limit: 1, accountType: $accountTypes, isFrozen: false) {
        totalCount
      }
      frozen: hostedAccounts(limit: 1, isFrozen: true) {
        totalCount
      }
      unhosted: hostedAccounts(limit: 1, accountType: $accountTypes, isUnhosted: true) {
        totalCount
      }
    }
  }
`;

// TODO: This query is using `legacyId` for host and member.account to interface with the
// legacy `AddFundsForm`. Once the new add funds form will be implemented, we can remove these fields.
export const hostedCollectivesQuery = gql`
  query HostedCollectives(
    $hostSlug: String!
    $includeFiscalHostNote: Boolean! = false
    $limit: Int!
    $offset: Int!
    $sort: OrderByInput
    $hostFeesStructure: HostFeeStructure
    $searchTerm: String
    $type: [AccountType]
    $isApproved: Boolean
    $isFrozen: Boolean
    $isUnhosted: Boolean
    $balance: AmountRangeInput
    $consolidatedBalance: AmountRangeInput
    $currencies: [String]
    $startsAtFrom: DateTime
    $startsAtTo: DateTime
    $joinedBetween: MetricsDateRangeInput
    $unhostedBetween: MetricsDateRangeInput
    $hadActivityBetween: MetricsDateRangeInput
    $noActivityBetween: MetricsDateRangeInput
  ) {
    host(slug: $hostSlug) {
      id
      legacyId
      slug
      name
      currency
      isHost
      isPrivate
      type
      settings
      hostFeePercent
      ... on AccountWithPlatformSubscription {
        platformSubscription {
          isAccountOnHold
        }
      }
      plan {
        id
        hostFees
        hostFeeSharePercent
      }
      hostedAccounts(
        limit: $limit
        offset: $offset
        searchTerm: $searchTerm
        hostFeesStructure: $hostFeesStructure
        accountType: $type
        orderBy: $sort
        isApproved: $isApproved
        isFrozen: $isFrozen
        isUnhosted: $isUnhosted
        balance: $balance
        consolidatedBalance: $consolidatedBalance
        currencies: $currencies
        startsAtFrom: $startsAtFrom
        startsAtTo: $startsAtTo
        joinedBetween: $joinedBetween
        unhostedBetween: $unhostedBetween
        hadActivityBetween: $hadActivityBetween
        noActivityBetween: $noActivityBetween
      ) {
        offset
        limit
        totalCount
        nodes {
          id
          unhostedAt(host: { slug: $hostSlug })
          hostBlocks(host: { slug: $hostSlug }) @include(if: $includeFiscalHostNote) {
            reason
            createdAt
            createdBy {
              id
              name
            }
            id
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
          ...HostedCollectiveFields
        }
      }
    }
  }

  ${hostedCollectiveFieldsFragment}
`;

export const hostedCollectiveDetailQuery = gql`
  query HostedCollectiveDetail($id: String!, $hostSlug: String, $includeFiscalHostNote: Boolean! = false) {
    account(id: $id) {
      id
      hostBlocks(host: { slug: $hostSlug }) @include(if: $includeFiscalHostNote) {
        reason
        createdAt
        createdBy {
          id
          name
        }
        id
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
      ...HostedCollectiveFields
      childrenAccounts {
        nodes {
          id
          ...HostedCollectiveChildFields
        }
      }
      transactions(limit: 10, offset: 0, kind: [ADDED_FUNDS, CONTRIBUTION, EXPENSE]) {
        nodes {
          id
          clearedAt
          createdAt
          type
          kind
          description
          isRefund
          isRefunded
          isInReview
          isDisputed
          isOrderRejected
          amount {
            valueInCents
            currency
          }
          netAmount {
            valueInCents
            currency
          }
          oppositeAccount {
            id
            slug
            name
            imageUrl
          }
        }
      }
    }
    activities(account: { id: $id }, limit: 5, offset: 0, type: [COLLECTIVE]) {
      nodes {
        id
        type
        createdAt
        data
        isSystem
        account {
          id
          slug
          name
          imageUrl
        }
        fromAccount {
          id
          slug
          name
          imageUrl
        }
        individual {
          id
          slug
          name
          imageUrl
        }
        host {
          id
          name
          slug
          type
        }
      }
    }
  }

  ${hostedCollectiveFieldsFragment}
  ${hostedCollectiveChildFieldsFragment}
`;

export const allCollectivesQuery = gql`
  query AllCollectives(
    $hostSlug: String
    $includeFiscalHostNote: Boolean! = false
    $limit: Int!
    $offset: Int!
    $sort: OrderByInput
    $searchTerm: String
    $type: [AccountType]
    $isHost: Boolean
    $host: [AccountReferenceInput]
    $isActive: Boolean
    $consolidatedBalance: AmountRangeInput
  ) {
    accounts(
      limit: $limit
      offset: $offset
      searchTerm: $searchTerm
      type: $type
      orderBy: $sort
      isHost: $isHost
      isActive: $isActive
      host: $host
      consolidatedBalance: $consolidatedBalance
      skipGuests: false
    ) {
      offset
      limit
      totalCount
      nodes {
        id
        ...HostedCollectiveFields
      }
    }
  }

  ${hostedCollectiveFieldsFragment}
`;
