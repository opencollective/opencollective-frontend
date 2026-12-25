import React, { Fragment } from 'react';
import { ChevronDown } from '@styled-icons/feather/ChevronDown';
import { ChevronUp } from '@styled-icons/feather/ChevronUp';
import { MessageSquare } from '@styled-icons/feather/MessageSquare';
import { truncate } from 'lodash-es';
import { FormattedMessage, useIntl } from 'react-intl';
import { styled } from 'styled-components';

import { ORDER_STATUS } from '../../lib/constants/order-status';
import { TransactionKind, TransactionTypes } from '../../lib/constants/transactions';
import { formatCurrency } from '../../lib/currency-utils';
import type { TransactionsQueryCollectionFragment } from '../../lib/graphql/types/v2/graphql';
import { ExpenseStatus } from '../../lib/graphql/types/v2/graphql';
import useLoggedInUser from '../../lib/hooks/useLoggedInUser';
import { i18nTransactionKind, i18nTransactionType } from '../../lib/i18n/transaction';
import { getCollectivePageRoute } from '../../lib/url-helpers';

import Avatar from '../Avatar';
import { CreditItem, DebitItem } from '../budget/DebitCreditList';
import Container from '../Container';
import DateTime from '../DateTime';
import DefinedTerm, { Terms } from '../DefinedTerm';
import ExpenseStatusTag from '../expenses/ExpenseStatusTag';
import { Box, Flex } from '../Grid';
import PrivateInfoIcon from '../icons/PrivateInfoIcon';
import Link from '../Link';
import LinkCollective from '../LinkCollective';
import StyledButton from '../StyledButton';
import StyledLink from '../StyledLink';
import StyledTag from '../StyledTag';
import StyledTooltip from '../StyledTooltip';
import Tags from '../Tags';
import { P, Span } from '../Text';
import TransactionSign from '../TransactionSign';
import TransactionStatusTag from '../TransactionStatusTag';

import TransactionDetails from './TransactionDetails';

const { CONTRIBUTION, ADDED_FUNDS, PLATFORM_TIP } = TransactionKind;

/** To separate individual information below description */
const INFO_SEPARATOR = ' • ';

export type TransactionItemData = NonNullable<NonNullable<TransactionsQueryCollectionFragment['nodes']>[number]>;

export type TransactionItemCollective = { id?: string | number | null; legacyId?: number | null; slug?: string | null };

export const getDisplayedAmount = (
  transaction: Pick<TransactionItemData, 'type' | 'kind' | 'amount' | 'netAmount' | 'isRefunded' | 'isRefund'> & {
    order?: { id?: string; status?: string | null } | null;
    fromAccount?: { slug?: string | null } | null;
  },
  collective: Pick<TransactionItemCollective, 'slug'>,
) => {
  const isCredit = transaction.type === TransactionTypes.CREDIT;
  const hasOrder = transaction.order !== null;
  const isExpense = transaction.kind === TransactionKind.EXPENSE;

  const isSelf = transaction.fromAccount?.slug === collective.slug;
  const isProcessingOrPending =
    hasOrder &&
    ([ORDER_STATUS.PROCESSING, ORDER_STATUS.PENDING] as Array<string | null | undefined>).includes(
      transaction.order?.status,
    );

  if (isExpense) {
    return transaction.netAmount;
  } else if (isProcessingOrPending) {
    return transaction.amount;
  } else if (isCredit && hasOrder) {
    // Credit from donations should display the full amount donated by the user
    return transaction.amount;
  } else if (transaction.isRefunded) {
    if ((isSelf && !transaction.isRefund) || (transaction.isRefund && isCredit)) {
      return transaction.netAmount;
    } else {
      return transaction.amount;
    }
  } else {
    return transaction.netAmount;
  }
};

const ItemTitleWrapper = ({
  expense,
  order,
  children,
}: {
  expense: TransactionItemData['expense'];
  order: TransactionItemData['order'];
  children: React.ReactNode;
}) => {
  if (expense) {
    return (
      <StyledTooltip
        content={<FormattedMessage id="Expense.GoToPage" defaultMessage="Go to expense page" />}
        delayHide={0}
      >
        <StyledLink
          as={Link}
          $underlineOnHover
          href={`${getCollectivePageRoute(expense.account)}/expenses/${expense.legacyId}`}
        >
          {children}
        </StyledLink>
      </StyledTooltip>
    );
  } else if (order) {
    return (
      <StyledTooltip
        content={<FormattedMessage id="Contribution.GoToPage" defaultMessage="Go to contribution page" />}
        delayHide={0}
      >
        <StyledLink
          as={Link}
          $underlineOnHover
          href={`${getCollectivePageRoute(order.toAccount)}/contributions/${order.legacyId}`}
        >
          {children}
        </StyledLink>
      </StyledTooltip>
    );
  } else {
    return <React.Fragment>{children}</React.Fragment>;
  }
};

const KindTag = styled(StyledTag).attrs({
  variant: 'rounded-left',
  type: 'grey',
  mb: '4px',
  mr: '10px',
  textTransform: 'uppercase',
  fontSize: '10px',
  fontWeight: '600',
})``;

const getExpenseStatusTag = (
  expense: TransactionItemData['expense'],
  isRefund: TransactionItemData['isRefund'],
  isRefunded: TransactionItemData['isRefunded'],
) => {
  let expenseStatusLabel;
  if (isRefunded) {
    expenseStatusLabel = 'REFUNDED';
  } else if (isRefund) {
    expenseStatusLabel = 'COMPLETED';
  } else {
    expenseStatusLabel = expense?.status || ExpenseStatus.PAID;
  }
  return (
    <ExpenseStatusTag
      status={expenseStatusLabel}
      fontSize="12px"
      fontWeight="bold"
      lineHeight="16px"
      letterSpacing="0.06em"
      px="6px"
      py="2px"
    />
  );
};

const TransactionItem = ({
  displayActions = false,
  collective,
  transaction,
}: {
  displayActions?: boolean;
  collective: TransactionItemCollective;
  transaction: TransactionItemData;
}) => {
  const {
    toAccount,
    fromAccount,
    giftCardEmitterAccount,
    order,
    expense,
    type,
    kind,
    description,
    createdAt,
    isRefunded,
    isRefund,
  } = transaction;

  const { LoggedInUser } = useLoggedInUser();
  const [isExpanded, setExpanded] = React.useState(false);
  const intl = useIntl();

  const hasOrder = order !== null;
  const isExpense = kind === TransactionKind.EXPENSE;
  const isCredit = type === TransactionTypes.CREDIT;
  const Item = isCredit ? CreditItem : DebitItem;
  const legacyCollectiveId = collective.legacyId || collective.id;
  const isOwnUserProfile = LoggedInUser && LoggedInUser.CollectiveId === legacyCollectiveId;
  const avatarCollective = isCredit ? fromAccount : toAccount;
  const isPending = hasOrder && ([ORDER_STATUS.PENDING] as Array<string | null | undefined>).includes(order?.status);

  const displayedAmount = getDisplayedAmount(transaction, collective);

  const transactionDetailsLink = () => {
    return (
      <StyledButton
        data-cy="transaction-details"
        buttonSize="tiny"
        buttonStyle="secondary"
        isBorderless
        onClick={() => setExpanded(!isExpanded)}
      >
        <Span whiteSpace="nowrap">
          {isExpanded ? (
            <React.Fragment>
              <FormattedMessage id="closeDetails" defaultMessage="Close Details" />
              &nbsp;
              <ChevronUp size="1em" />
            </React.Fragment>
          ) : (
            <React.Fragment>
              <Span whiteSpace="nowrap">
                <FormattedMessage id="viewDetails" defaultMessage="View Details" />
                &nbsp;
                <ChevronDown size="1em" />
              </Span>
            </React.Fragment>
          )}
        </Span>
      </StyledButton>
    );
  };

  return (
    <Item data-cy="transaction-item">
      <Box px={[16, 27]} py={16}>
        <Flex flexWrap="wrap" justifyContent="space-between">
          <Flex flex="1" minWidth="60%" mr={3}>
            <Box mr={3}>
              <LinkCollective collective={avatarCollective} withHoverCard>
                <Avatar collective={avatarCollective} radius={40} />
              </LinkCollective>
            </Box>
            <Box>
              <Container
                data-cy="transaction-description"
                fontWeight="500"
                fontSize={['14px', null, null, '16px']}
                lineHeight={['20px', null, null, '24px']}
              >
                <ItemTitleWrapper expense={expense} order={order}>
                  <Span
                    fontSize={['14px', null, null, '16px']}
                    title={description ?? undefined}
                    color={description ? 'black.900' : 'black.600'}
                  >
                    {description ? (
                      truncate(description, { length: 60 })
                    ) : (
                      <FormattedMessage id="NoDescription" defaultMessage="No description provided" />
                    )}
                  </Span>
                </ItemTitleWrapper>
                {isOwnUserProfile && transaction.fromAccount?.isIncognito && (
                  <PrivateInfoIcon className="ml-1 align-bottom text-muted-foreground">
                    <FormattedMessage
                      id="PrivateTransaction"
                      defaultMessage="This incognito transaction is only visible to you"
                    />
                  </PrivateInfoIcon>
                )}
              </Container>
              <P mt="4px" fontSize="12px" lineHeight="20px" color="black.700" data-cy="transaction-details">
                {i18nTransactionType(intl, transaction.type)}
                &nbsp;
                {
                  <Fragment>
                    <FormattedMessage
                      id="Transaction.from"
                      defaultMessage="from {name}"
                      values={{
                        name: <StyledLink key="name" as={LinkCollective} withHoverCard collective={fromAccount} />,
                      }}
                    />
                    &nbsp;
                  </Fragment>
                }
                {
                  <FormattedMessage
                    id="Transaction.to"
                    defaultMessage="to {name}"
                    values={{
                      name: <StyledLink key="name" as={LinkCollective} withHoverCard collective={toAccount} />,
                    }}
                  />
                }
                {giftCardEmitterAccount && (
                  <React.Fragment>
                    &nbsp;
                    <FormattedMessage
                      id="transaction.usingGiftCardFrom"
                      defaultMessage="using a {giftCard} from {collective}"
                      values={{
                        giftCard: <DefinedTerm key="gift-card" term={Terms.GIFT_CARD} textTransform="lowercase" />,
                        collective: (
                          <StyledLink
                            key="collective"
                            as={LinkCollective}
                            withHoverCard
                            collective={giftCardEmitterAccount}
                          />
                        ),
                      }}
                    />
                  </React.Fragment>
                )}
                {INFO_SEPARATOR}
                <DateTime value={createdAt} data-cy="transaction-date" />
                {isExpense && (expense?.comments?.totalCount ?? 0) > 0 && (
                  <React.Fragment>
                    {INFO_SEPARATOR}
                    <span>
                      <MessageSquare size="16px" />
                      &nbsp;
                      {expense?.comments?.totalCount}
                    </span>
                  </React.Fragment>
                )}
              </P>
            </Box>
          </Flex>
          <Flex flexDirection={['row', 'column']} mt={[3, 0]} flexWrap="wrap" alignItems={['center', 'flex-end']}>
            <Container
              display="flex"
              my={2}
              mr={[3, 0]}
              minWidth={100}
              justifyContent="flex-end"
              data-cy="transaction-amount"
              fontSize="16px"
              ml="auto"
            >
              <TransactionSign isCredit={isCredit} />
              <Span fontWeight="bold" color="black.900" mr={1} fontSize="16px">
                {formatCurrency(Math.abs(displayedAmount.valueInCents!), displayedAmount.currency!, {
                  locale: intl.locale,
                })}
              </Span>
              <Span color="black.700" textTransform="uppercase" fontSize="16px">
                {displayedAmount.currency}
              </Span>
            </Container>
            {hasOrder && (
              <TransactionStatusTag
                transaction={transaction}
                fontSize="12px"
                fontWeight="bold"
                lineHeight="16px"
                letterSpacing="0.06em"
                px="6px"
                py="2px"
              />
            )}{' '}
            {isExpense && getExpenseStatusTag(expense, isRefund, isRefunded)}
          </Flex>
        </Flex>
        {hasOrder &&
          ([CONTRIBUTION, ADDED_FUNDS, PLATFORM_TIP] as Array<string | null | undefined>).includes(
            transaction.kind,
          ) && (
            <Container borderTop={['1px solid', 'none']} borderColor="black.200" mt={3} pt={[2, 0]}>
              <KindTag>
                {i18nTransactionKind(intl, transaction.kind!)}
                {Boolean(order?.legacyId) && ` #${order!.legacyId}`}
              </KindTag>
              {(!isPending || transaction.paymentMethod) && transactionDetailsLink()}
            </Container>
          )}
        {isExpense && (
          <Container display="flex" mt={3} pt={[2, 0]}>
            <Tags expense={expense} />
            {transactionDetailsLink()}
          </Container>
        )}
        {!isExpense &&
          (!hasOrder ||
            !([CONTRIBUTION, ADDED_FUNDS, PLATFORM_TIP] as Array<string | null | undefined>).includes(
              transaction.kind,
            )) && (
            <Container mt={3} pt={[2, 0]}>
              <KindTag>{i18nTransactionKind(intl, transaction.kind!)}</KindTag>
            </Container>
          )}
      </Box>
      {isExpanded && (hasOrder || isExpense) && (
        <TransactionDetails displayActions={displayActions} transaction={transaction} />
      )}
    </Item>
  );
};

export default TransactionItem;
