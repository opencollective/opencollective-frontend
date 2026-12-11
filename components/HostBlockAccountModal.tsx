import React from 'react';
import { useMutation } from '@apollo/client';
import { FormattedMessage, useIntl } from 'react-intl';

import { i18nGraphqlException } from '@/lib/errors';
import { gql } from '@/lib/graphql/helpers';
import type { AccountReferenceInput, AccountType } from '@/lib/graphql/types/v2/graphql';

import { Button } from './ui/Button';
import { Checkbox } from './ui/Checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/Dialog';
import { Textarea } from './ui/Textarea';
import { useToast } from './ui/useToast';
import { HostBlockEffects } from './HostBlockInfo';
import { type BaseModalProps } from './ModalContext';

export const blockAccountForHostMutation = gql`
  mutation BlockAccountForHost(
    $host: AccountReferenceInput!
    $account: AccountReferenceInput!
    $reason: String!
    $dryRun: Boolean
    $relatedAccounts: [AccountReferenceInput!]
    $notificationMessage: String
    $pausePaypalSubscriptions: Boolean
    $freezeVirtualCards: Boolean
  ) {
    blockAccountForHost(
      host: $host
      account: $account
      reason: $reason
      dryRun: $dryRun
      relatedAccounts: $relatedAccounts
      notificationMessage: $notificationMessage
      pausePaypalSubscriptions: $pausePaypalSubscriptions
      freezeVirtualCards: $freezeVirtualCards
    ) {
      id
      name
      slug
    }
  }
`;

export const unblockAccountForHostMutation = gql`
  mutation UnblockAccountForHost($host: AccountReferenceInput!, $account: AccountReferenceInput!) {
    unblockAccountForHost(host: $host, account: $account)
  }
`;

// A dry run: nothing is changed
export const previewHostBlockQuery = gql`
  mutation PreviewHostBlock($host: AccountReferenceInput!, $account: AccountReferenceInput!) {
    blockAccountForHost(host: $host, account: $account, reason: "", dryRun: true) {
      id
      name
      slug
      activePaypalSubscriptionsCount(host: $host)
      activeVirtualCardsCount(host: $host)
    }
  }
`;

type HostBlockAccountModalProps = BaseModalProps & {
  host: AccountReferenceInput;
  account: { id: string; name?: string | null; type: AccountType | `${AccountType}`; isIncognito?: boolean | null };
  isBlocked: boolean;
  refetchQueries?: string[];
};

export function HostBlockAccountModal({
  host,
  account,
  isBlocked,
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
  const variables = { host, account: { id: account.id } };

  const [preview, { data: previewData, error: previewError }] = useMutation(previewHostBlockQuery);
  const [block, { loading: isBlocking }] = useMutation(blockAccountForHostMutation, { refetchQueries });
  const [unblock, { loading: isUnblocking }] = useMutation(unblockAccountForHostMutation, { refetchQueries });

  React.useEffect(() => {
    if (!isBlocked) {
      preview({ variables }).catch(() => {}); // Reported through `previewError`
    }
  }, []);

  const affected: {
    id: string;
    name?: string;
    slug: string;
    activePaypalSubscriptionsCount?: number | null;
    activeVirtualCardsCount?: number | null;
  }[] = previewData?.blockAccountForHost ?? [];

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
      if (isBlocked) {
        await unblock({ variables });
      } else {
        const relatedAccounts = related.filter(a => !uncheckedIds.includes(a.id)).map(a => ({ id: a.id }));
        await block({
          variables: {
            ...variables,
            reason: reason.trim(),
            relatedAccounts,
            ...(shouldNotify && { notificationMessage: notificationMessage.trim() }),
            ...(hasPaypalSubscriptions && shouldPausePaypal && { pausePaypalSubscriptions: true }),
            ...(hasVirtualCards && shouldFreezeCards && { freezeVirtualCards: true }),
          },
        });
      }
      toast({
        variant: 'success',
        message: isBlocked ? (
          <FormattedMessage defaultMessage="Account unblocked" id="HostBlock.Unblocked" />
        ) : (
          <FormattedMessage defaultMessage="Account blocked" id="HostBlock.Blocked" />
        ),
      });
      setOpen(false);
    } catch (e) {
      setError(i18nGraphqlException(intl, e));
    }
  };

  const errorMessage = error || (previewError && i18nGraphqlException(intl, previewError));

  return (
    <Dialog open={open} onOpenChange={setOpen}>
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
                defaultMessage="This lifts the block on this account and on the accounts blocked with it. PayPal subscriptions paused by the block are resumed. Frozen virtual cards stay frozen until you resume them."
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
                    defaultMessage="Otherwise they can keep spending with them. The collective admins are emailed about frozen cards. Cards stay frozen if you unblock, until you resume them."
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
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>
            <FormattedMessage defaultMessage="Cancel" id="actions.cancel" />
          </Button>
          <Button
            type="button"
            variant={isBlocked ? 'default' : 'destructive'}
            loading={isBlocking || isUnblocking}
            disabled={
              !isBlocked && (!reason.trim() || !affected.length || (shouldNotify && !notificationMessage.trim()))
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
