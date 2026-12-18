import React from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { FormattedMessage, useIntl } from 'react-intl';

import { i18nGraphqlException } from '@/lib/errors';
import { gql } from '@/lib/graphql/helpers';
import type {
  AccountType,
  BlockAccountForHostMutation,
  HostBlockableAccountsQuery,
  HostBlockableAccountsQueryVariables,
} from '@/lib/graphql/types/v2/graphql';

import { Button } from './ui/Button';
import { Checkbox } from './ui/Checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/Dialog';
import { Textarea } from './ui/Textarea';
import { useToast } from './ui/useToast';
import { HostBlockEffects } from './HostBlockInfo';
import MessageBox from './MessageBox';
import { type BaseModalProps } from './ModalContext';

export const blockAccountForHostMutation = gql`
  mutation BlockAccountForHost(
    $host: AccountReferenceInput!
    $account: AccountReferenceInput!
    $reason: String!
    $relatedAccounts: [AccountReferenceInput!]
    $notificationMessage: String
    $pausePaypalSubscriptions: Boolean
    $freezeVirtualCards: Boolean
  ) {
    blockAccountForHost(
      host: $host
      account: $account
      reason: $reason
      relatedAccounts: $relatedAccounts
      notificationMessage: $notificationMessage
      pausePaypalSubscriptions: $pausePaypalSubscriptions
      freezeVirtualCards: $freezeVirtualCards
    ) {
      accounts {
        account {
          id
          name
          slug
        }
        pausedPaypalSubscriptionsCount
        failedPaypalSubscriptionsCount
        frozenVirtualCardsCount
        failedVirtualCardsCount
      }
    }
  }
`;

export const unblockAccountForHostMutation = gql`
  mutation UnblockAccountForHost($host: AccountReferenceInput!, $account: AccountReferenceInput!, $block: ID) {
    unblockAccountForHost(host: $host, account: $account, block: $block) {
      notResumedPaypalSubscriptionsCount
      notResumedVirtualCardsCount
    }
  }
`;

export const blockableAccountsQuery = gql`
  query HostBlockableAccounts($hostSlug: String!, $account: AccountReferenceInput!) {
    host(slug: $hostSlug) {
      id
      blockableAccounts(account: $account) {
        account {
          id
          name
          slug
        }
        activePaypalSubscriptionsCount
        activeVirtualCardsCount
      }
    }
  }
`;

type BlockOutcomes = BlockAccountForHostMutation['blockAccountForHost']['accounts'];

/** What the block did, for each blocked account */
const BlockSummary = ({ outcomes }: { outcomes: BlockOutcomes }) => (
  <div>
    <p className="font-medium">
      <FormattedMessage
        defaultMessage="{count, plural, one {# account blocked} other {# accounts blocked}}"
        id="HostBlock.BlockedCount"
        values={{ count: outcomes.length }}
      />
    </p>
    <ul className="mt-1 text-sm">
      {outcomes
        .filter(o => o.pausedPaypalSubscriptionsCount || o.frozenVirtualCardsCount)
        .map(o => (
          <li key={o.account.id}>
            <FormattedMessage
              defaultMessage="{account}: {paypal, plural, =0 {} one {# PayPal subscription paused} other {# PayPal subscriptions paused}}{separator}{cards, plural, =0 {} one {# virtual card frozen} other {# virtual cards frozen}}"
              id="HostBlock.BlockedSummary"
              values={{
                account: o.account.name ?? o.account.slug,
                paypal: o.pausedPaypalSubscriptionsCount,
                cards: o.frozenVirtualCardsCount,
                separator: o.pausedPaypalSubscriptionsCount && o.frozenVirtualCardsCount ? ', ' : '',
              }}
            />
          </li>
        ))}
    </ul>
  </div>
);

type HostBlockAccountModalProps = BaseModalProps & {
  host: { slug: string };
  account: { id: string; name?: string | null; type: AccountType | `${AccountType}`; isIncognito?: boolean | null };
  isBlocked: boolean;
  /** The block that was seen, to unblock: refused if it changed since */
  blockId?: string;
  refetchQueries?: string[];
};

export function HostBlockAccountModal({
  host,
  account,
  isBlocked,
  blockId,
  refetchQueries,
  open,
  setOpen,
}: HostBlockAccountModalProps) {
  const intl = useIntl();
  const { toast } = useToast();
  const [reason, setReason] = React.useState('');
  const [shouldNotify, setShouldNotify] = React.useState(false);
  const [notificationMessage, setNotificationMessage] = React.useState('');
  const [shouldPausePaypal, setShouldPausePaypal] = React.useState(true);
  const [shouldFreezeCards, setShouldFreezeCards] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [uncheckedIds, setUncheckedIds] = React.useState<string[]>([]);
  // Set once blocked, when something the host asked to pause is still active
  const [leftActive, setLeftActive] = React.useState<{ id: string; name: string; paypal: number; cards: number }[]>([]);
  // Set once unblocked, when something paused by the block is still paused
  const [leftPaused, setLeftPaused] = React.useState<{ paypal: number; cards: number } | null>(null);
  const variables = { host, account: { id: account.id } };

  const {
    data: previewData,
    error: previewError,
    loading: isLoadingPreview,
  } = useQuery<HostBlockableAccountsQuery, HostBlockableAccountsQueryVariables>(blockableAccountsQuery, {
    variables: { hostSlug: host.slug, account: variables.account },
    skip: isBlocked,
    // What gets paused must be what is shown: never from the cache
    fetchPolicy: 'network-only',
  });
  const [block, { loading: isBlocking }] = useMutation(blockAccountForHostMutation, { refetchQueries });
  const [unblock, { loading: isUnblocking }] = useMutation(unblockAccountForHostMutation, { refetchQueries });

  // The result has to be seen: it says what could not be paused or resumed
  const isBusy = isBlocking || isUnblocking;
  const handleOpenChange = (isOpen: boolean) => {
    if (!isBusy) {
      setOpen(isOpen);
    }
  };

  const affected: {
    id: string;
    name?: string | null;
    slug: string;
    activePaypalSubscriptionsCount?: number | null;
    activeVirtualCardsCount?: number | null;
  }[] = (previewData?.host?.blockableAccounts ?? []).map(blockable => ({
    ...blockable.account,
    activePaypalSubscriptionsCount: blockable.activePaypalSubscriptionsCount,
    activeVirtualCardsCount: blockable.activeVirtualCardsCount,
  }));

  // For an incognito profile, the API blocks the person behind it and returns them first
  const person = account.isIncognito ? affected[0] : undefined;
  const accountName = person?.name ?? account.name;

  // The picked account is always blocked: only the related ones are listed
  const related = affected.filter(a => a.id !== (person?.id ?? account.id));
  const targets = affected.filter(a => !uncheckedIds.includes(a.id));
  const hasPaypalSubscriptions = targets.some(a => a.activePaypalSubscriptionsCount! > 0);
  const hasVirtualCards = targets.some(a => a.activeVirtualCardsCount! > 0);

  const handleConfirm = async () => {
    setError(null);
    try {
      let failures: typeof leftActive = [];
      let hasLeftPaused = false;
      let blockSummary: BlockAccountForHostMutation['blockAccountForHost']['accounts'] = [];
      if (isBlocked) {
        const result = await unblock({ variables: { ...variables, ...(blockId && { block: blockId }) } });
        const counts = result.data?.unblockAccountForHost;
        const paypal = counts?.notResumedPaypalSubscriptionsCount ?? 0;
        const cards = counts?.notResumedVirtualCardsCount ?? 0;
        if (paypal || cards) {
          hasLeftPaused = true;
          setLeftPaused({ paypal, cards });
        }
      } else {
        const relatedAccounts = related.filter(a => !uncheckedIds.includes(a.id)).map(a => ({ id: a.id }));
        const pausePaypal = hasPaypalSubscriptions && shouldPausePaypal;
        const freezeCards = hasVirtualCards && shouldFreezeCards;
        const result = await block({
          variables: {
            ...variables,
            reason: reason.trim(),
            relatedAccounts,
            ...(shouldNotify && { notificationMessage: notificationMessage.trim() }),
            ...(pausePaypal && { pausePaypalSubscriptions: true }),
            ...(freezeCards && { freezeVirtualCards: true }),
          },
        });
        const outcomes: BlockAccountForHostMutation['blockAccountForHost']['accounts'] =
          result.data?.blockAccountForHost?.accounts ?? [];
        failures = outcomes
          .map(a => ({
            id: a.account.id,
            name: a.account.name ?? a.account.slug,
            paypal: a.failedPaypalSubscriptionsCount,
            cards: a.failedVirtualCardsCount,
          }))
          .filter(a => a.paypal || a.cards);
        blockSummary = outcomes;
      }
      toast({
        variant: 'success',
        message: isBlocked ? (
          <FormattedMessage defaultMessage="Account unblocked" id="HostBlock.Unblocked" />
        ) : (
          <BlockSummary outcomes={blockSummary} />
        ),
      });
      if (failures.length) {
        setLeftActive(failures);
      } else if (!hasLeftPaused) {
        setOpen(false);
      }
    } catch (e) {
      setError(i18nGraphqlException(intl, e));
    }
  };

  const handleRetry = async () => {
    setError(null);
    try {
      // Unblocking again resumes what is left. With the block that was seen: it must not lift a block set since.
      const result = await unblock({ variables: { ...variables, ...(blockId && { block: blockId }) } });
      const counts = result.data?.unblockAccountForHost;
      const paypal = counts?.notResumedPaypalSubscriptionsCount ?? 0;
      const cards = counts?.notResumedVirtualCardsCount ?? 0;
      if (paypal || cards) {
        setLeftPaused({ paypal, cards });
      } else {
        toast({
          variant: 'success',
          message: <FormattedMessage defaultMessage="Everything was resumed" id="HostBlock.Resumed" />,
        });
        setOpen(false);
      }
    } catch (e) {
      setError(i18nGraphqlException(intl, e));
    }
  };

  const errorMessage = error || (previewError && i18nGraphqlException(intl, previewError));

  if (leftActive.length || leftPaused) {
    return (
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {leftPaused ? (
                <FormattedMessage
                  defaultMessage="{account} is unblocked"
                  id="HostBlock.UnblockedTitle"
                  values={{ account: accountName }}
                />
              ) : (
                <FormattedMessage
                  defaultMessage="{account} is blocked"
                  id="HostBlock.BlockedTitle"
                  values={{ account: accountName }}
                />
              )}
            </DialogTitle>
          </DialogHeader>
          <MessageBox type="warning" withIcon data-cy="host-block-failures">
            {leftPaused ? (
              <React.Fragment>
                <ul className="font-medium">
                  {leftPaused.paypal > 0 && (
                    <li>
                      <FormattedMessage
                        defaultMessage="{count, plural, one {# PayPal subscription} other {# PayPal subscriptions}} could not be resumed"
                        id="HostBlock.PaypalNotResumed"
                        values={{ count: leftPaused.paypal }}
                      />
                    </li>
                  )}
                  {leftPaused.cards > 0 && (
                    <li>
                      <FormattedMessage
                        defaultMessage="{count, plural, one {# virtual card} other {# virtual cards}} could not be resumed"
                        id="HostBlock.CardsNotResumed"
                        values={{ count: leftPaused.cards }}
                      />
                    </li>
                  )}
                </ul>
                <p className="mt-2">
                  <FormattedMessage
                    defaultMessage="They are still paused. You can resume subscriptions from your PayPal account, and cards from the Virtual Cards page."
                    id="HostBlock.ResumeManually"
                  />
                </p>
              </React.Fragment>
            ) : (
              <React.Fragment>
                <ul className="font-medium">
                  {leftActive.map(a => (
                    <React.Fragment key={a.id}>
                      {a.paypal > 0 && (
                        <li>
                          <FormattedMessage
                            defaultMessage="{account}: {count, plural, one {# PayPal subscription} other {# PayPal subscriptions}} could not be paused"
                            id="HostBlock.PaypalNotPaused"
                            values={{ account: a.name, count: a.paypal }}
                          />
                        </li>
                      )}
                      {a.cards > 0 && (
                        <li>
                          <FormattedMessage
                            defaultMessage="{account}: {count, plural, one {# virtual card} other {# virtual cards}} could not be frozen"
                            id="HostBlock.CardsNotFrozen"
                            values={{ account: a.name, count: a.cards }}
                          />
                        </li>
                      )}
                    </React.Fragment>
                  ))}
                </ul>
                <p className="mt-2">
                  <FormattedMessage
                    defaultMessage="They are still active. You can pause subscriptions from your PayPal account, and cards from the Virtual Cards page."
                    id="HostBlock.PauseManually"
                  />
                </p>
              </React.Fragment>
            )}
          </MessageBox>
          {errorMessage && <p className="text-sm text-red-600">{errorMessage}</p>}
          <DialogFooter>
            {leftPaused && (
              <Button type="button" variant="outline" loading={isUnblocking} onClick={handleRetry}>
                <FormattedMessage
                  defaultMessage="Try again"
                  id="updatePaymentMethod.form.updatePaymentMethodError.btn"
                />
              </Button>
            )}
            <Button type="button" onClick={() => setOpen(false)}>
              <FormattedMessage defaultMessage="Got it" id="HostBlock.GotIt" />
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {isBlocked ? (
              <FormattedMessage
                defaultMessage="Unblock {account}"
                id="HostBlock.UnblockTitle"
                values={{ account: accountName }}
              />
            ) : (
              <FormattedMessage
                defaultMessage="Block {account}"
                id="HostBlock.BlockTitle"
                values={{ account: accountName }}
              />
            )}
          </DialogTitle>
          <DialogDescription>
            {isBlocked ? (
              <FormattedMessage
                defaultMessage="This lifts the block on this account and on the accounts blocked with it. PayPal subscriptions and virtual cards paused by the block are resumed."
                id="HostBlock.UnblockDescription"
              />
            ) : (
              <HostBlockEffects />
            )}
          </DialogDescription>
        </DialogHeader>

        {!isBlocked && (
          <div className="flex flex-col gap-4 text-sm">
            {person && (
              <p>
                <FormattedMessage
                  defaultMessage="{name} (@{slug}), the person behind this incognito profile, will be blocked."
                  id="HostBlock.IncognitoPerson"
                  values={{ name: person.name, slug: person.slug }}
                />
              </p>
            )}
            {related.length > 0 && (
              <div data-cy="host-block-related">
                <p className="font-medium">
                  <FormattedMessage defaultMessage="Also block related accounts:" id="HostBlock.RelatedAccounts" />
                </p>
                <ul className="mt-2 flex flex-col gap-2">
                  {related.map(a => (
                    <li key={a.id}>
                      <label className="flex items-start gap-2">
                        <Checkbox
                          className="mt-0.5"
                          checked={!uncheckedIds.includes(a.id)}
                          onCheckedChange={checked =>
                            setUncheckedIds(ids => (checked ? ids.filter(id => id !== a.id) : [...ids, a.id]))
                          }
                        />
                        <span>
                          {a.name} (@{a.slug})
                          <span className="block text-xs text-muted-foreground">
                            {account.type === 'ORGANIZATION' ? (
                              <FormattedMessage
                                defaultMessage="Admin of {account}"
                                id="HostBlock.RelatedAdmin"
                                values={{ account: accountName }}
                              />
                            ) : (
                              <FormattedMessage
                                defaultMessage="Organization administered by {account}"
                                id="HostBlock.RelatedOrganization"
                                values={{ account: accountName }}
                              />
                            )}
                          </span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-muted-foreground">
                  <FormattedMessage
                    defaultMessage="Unticked accounts are not blocked, but blocked users still can't act on their behalf."
                    id="HostBlock.UntickedNotice"
                  />
                </p>
              </div>
            )}
            {hasPaypalSubscriptions && (
              <div className="flex flex-col gap-1">
                <label className="flex items-center gap-2 font-medium">
                  <Checkbox
                    aria-describedby="host-block-paypal-hint"
                    checked={shouldPausePaypal}
                    onCheckedChange={checked => setShouldPausePaypal(checked === true)}
                  />
                  <FormattedMessage defaultMessage="Pause their PayPal subscriptions" id="HostBlock.PausePaypal" />
                </label>
                <p id="host-block-paypal-hint" className="text-xs text-muted-foreground">
                  <FormattedMessage
                    defaultMessage="Otherwise PayPal keeps charging them. If paused, PayPal will email them and their contributions show as paused, until you unblock them."
                    id="HostBlock.PausePaypalHint"
                  />
                </p>
              </div>
            )}
            {hasVirtualCards && (
              <div className="flex flex-col gap-1">
                <label className="flex items-center gap-2 font-medium">
                  <Checkbox
                    aria-describedby="host-block-cards-hint"
                    checked={shouldFreezeCards}
                    onCheckedChange={checked => setShouldFreezeCards(checked === true)}
                  />
                  <FormattedMessage defaultMessage="Freeze their virtual cards" id="HostBlock.FreezeCards" />
                </label>
                <p id="host-block-cards-hint" className="text-xs text-muted-foreground">
                  <FormattedMessage
                    defaultMessage="Otherwise they can keep spending with them. The collective admins are emailed about frozen cards. Unblocking resumes them."
                    id="HostBlock.FreezeCardsHint"
                  />
                </p>
              </div>
            )}
            <div className="flex flex-col gap-2">
              <label htmlFor="host-block-reason" className="font-medium">
                <FormattedMessage
                  defaultMessage="Reason (only visible to your fiscal host admins)"
                  id="HostBlock.Reason"
                />
              </label>
              <Textarea
                id="host-block-reason"
                maxLength={1000}
                value={reason}
                onChange={e => setReason(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <label className="flex items-center gap-2 font-medium">
                <Checkbox checked={shouldNotify} onCheckedChange={checked => setShouldNotify(checked === true)} />
                {account.type === 'ORGANIZATION' ? (
                  <FormattedMessage
                    defaultMessage="Notify the admins of {account} by email"
                    id="HostBlock.NotifyAdmins"
                    values={{ account: accountName }}
                  />
                ) : (
                  <FormattedMessage
                    defaultMessage="Notify {account} by email"
                    id="HostBlock.Notify"
                    values={{ account: accountName }}
                  />
                )}
              </label>
              {shouldNotify && (
                <React.Fragment>
                  <label htmlFor="host-block-message">
                    <FormattedMessage
                      defaultMessage="Message to include in the email"
                      id="HostBlock.NotificationMessage"
                    />
                  </label>
                  <Textarea
                    id="host-block-message"
                    aria-describedby="host-block-message-hint"
                    maxLength={1000}
                    value={notificationMessage}
                    onChange={e => setNotificationMessage(e.target.value)}
                  />
                  <p id="host-block-message-hint" className="text-xs text-muted-foreground">
                    <FormattedMessage
                      defaultMessage="The email says that your fiscal host blocked them and what that means. The reason above is not shared. They will be emailed again if you unblock them."
                      id="HostBlock.NotificationHint"
                    />
                  </p>
                </React.Fragment>
              )}
            </div>
          </div>
        )}

        {errorMessage && <p className="text-sm text-red-600">{errorMessage}</p>}

        <DialogFooter>
          <Button type="button" variant="outline" disabled={isBusy} onClick={() => setOpen(false)}>
            <FormattedMessage defaultMessage="Cancel" id="actions.cancel" />
          </Button>
          <Button
            type="button"
            variant={isBlocked ? 'default' : 'destructive'}
            loading={isBusy}
            disabled={
              !isBlocked &&
              (isLoadingPreview || !reason.trim() || !affected.length || (shouldNotify && !notificationMessage.trim()))
            }
            onClick={handleConfirm}
            data-cy="confirm-host-block"
          >
            {isBlocked ? (
              <FormattedMessage defaultMessage="Unblock" id="HostBlock.Unblock" />
            ) : (
              <FormattedMessage defaultMessage="Block" id="HostBlock.Block" />
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
