import React from 'react';
import { gql, useMutation, useQuery } from '@apollo/client';
import { DialogClose } from '@radix-ui/react-dialog';
import { FormattedMessage, useIntl } from 'react-intl';

import { i18nGraphqlException } from '../../../../lib/errors';
import { getDashboardRoute } from '../../../../lib/url-helpers';
import type {
  PausedContributionsDataQuery,
  PausedContributionsDataQueryVariables,
  StartResumeContributionsProcessMutation,
  StartResumeContributionsProcessMutationVariables,
} from '@/lib/graphql/types/v2/graphql';

import { getI18nLink } from '../../../I18nFormatters';
import Image from '../../../Image';
import Link from '../../../Link';
import MessageBox from '../../../MessageBox';
import RichTextEditor from '../../../RichTextEditor';
import StyledInputField from '../../../StyledInputField';
import { Button } from '../../../ui/Button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '../../../ui/Dialog';
import { useToast } from '../../../ui/useToast';

const pausedContributionsQuery = gql`
  query PausedContributionsData($slug: String!) {
    account(slug: $slug) {
      id
      slug
      name
      ... on AccountWithContributions {
        canStartResumeContributionsProcess
        hasResumeContributionsProcessStarted
      }
      ... on AccountWithParent {
        parent {
          id
          slug
          type
        }
      }
      pausedIncoming: orders(
        filter: INCOMING
        status: [PAUSED]
        includeIncognito: true
        includeChildrenAccounts: true
      ) {
        totalCount
      }
      pausedResumable: orders(
        filter: INCOMING
        status: [PAUSED]
        includeIncognito: true
        includeChildrenAccounts: true
        pausedBy: [COLLECTIVE, HOST, PLATFORM]
      ) {
        totalCount
      }
    }
  }
`;

const startResumeContributionsProcessMutation = gql`
  mutation StartResumeContributionsProcess($account: AccountReferenceInput!, $message: String) {
    startResumeOrdersProcess(account: $account, message: $message) {
      id
      ... on AccountWithContributions {
        canStartResumeContributionsProcess
        hasResumeContributionsProcessStarted
      }
    }
  }
`;

interface PausedIncomingContributionsMessageProps {
  accountSlug: string;
}

/**
 * Self-contained component that fetches and displays paused contributions message.
 * Returns null if there are no paused contributions that can be resumed.
 */
export const PausedIncomingContributionsMessage = ({ accountSlug }: PausedIncomingContributionsMessageProps) => {
  const intl = useIntl();
  const { toast } = useToast();
  const [message, setMessage] = React.useState('');

  const { data, loading: queryLoading } = useQuery<PausedContributionsDataQuery, PausedContributionsDataQueryVariables>(
    pausedContributionsQuery,
    {
      variables: { slug: accountSlug },

      fetchPolicy: typeof window !== 'undefined' ? 'cache-and-network' : 'cache-first',
    },
  );

  const [resumeContributionsProcess, { loading: mutationLoading }] = useMutation<
    StartResumeContributionsProcessMutation,
    StartResumeContributionsProcessMutationVariables
  >(startResumeContributionsProcessMutation);
  const account = data?.account;
  const pausedCount = account?.pausedIncoming?.totalCount ?? 0;
  const pausedResumableCount = account?.pausedResumable?.totalCount ?? 0;
  const canStartProcess =
    account && 'canStartResumeContributionsProcess' in account ? account.canStartResumeContributionsProcess : undefined;
  const hasStartedProcess =
    account && 'hasResumeContributionsProcessStarted' in account
      ? account.hasResumeContributionsProcessStarted
      : undefined;
  const parent = account && 'parent' in account ? account.parent : undefined;

  // Don't show if loading, no account, or no resumable paused contributions
  const shouldShow = !queryLoading && canStartProcess && pausedResumableCount > 0 && !parent;

  if (!shouldShow) {
    return null;
  }

  const msgType = hasStartedProcess ? 'info' : 'warning';

  return (
    <MessageBox
      type={msgType}
      alignIcon="center"
      icon={
        <Image
          alt=""
          width={32}
          height={32}
          className="dark:hue-rotate-180 dark:invert"
          src={
            msgType === 'warning'
              ? '/static/images/illustrations/eye-warning.png'
              : '/static/images/illustrations/eye.png'
          }
        />
      }
    >
      <strong>
        <FormattedMessage
          defaultMessage="{collective} holds {count, plural, one {an incoming recurring contribution that is currently paused} other {# incoming recurring contributions that are currently paused}}."
          id="gpuYXj"
          values={{ count: pausedCount, collective: account!.name }}
        />
      </strong>
      {hasStartedProcess ? (
        <p>
          <FormattedMessage
            defaultMessage="You have started the process to resume these contributions, contributors will receive a few reminders to resume them. If they don't, these contributions will automatically expire after a few months."
            id="dhOuoE"
          />
        </p>
      ) : !canStartProcess ? (
        <p>
          <FormattedMessage
            defaultMessage="These contributions can't be resumed yet. You need to either find a Fiscal Host or become an Organization. <LearnMoreLink>Learn more</LearnMoreLink>"
            id="XI1j5d"
            values={{ LearnMoreLink: getI18nLink({ as: Link, href: getDashboardRoute(account!, 'host') }) }}
          />
        </p>
      ) : parent ? (
        <p>
          <FormattedMessage
            defaultMessage="The process to resume contributions can only be started from the <Link>Parent Collective</Link>."
            id="Ss0Ux6"
            values={{
              Link: getI18nLink({ as: Link, href: getDashboardRoute(parent, 'incoming-contributions') }),
            }}
          />
        </p>
      ) : (
        <Dialog>
          <p>
            <FormattedMessage
              defaultMessage="These contributions are ready to be resumed. <ResumeLink>Click here</ResumeLink> to start this process."
              id="wFubhx"
              values={{ ResumeLink: msg => <DialogTrigger className="underline">{msg}</DialogTrigger> }}
            />
          </p>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="mb-4">
                <FormattedMessage defaultMessage="Ask your Contributors to resume their contributions" id="f01/33" />
              </DialogTitle>
              <DialogDescription>
                <FormattedMessage
                  defaultMessage="Your contributors will be notified with a link to easily resume their contributions. We will also send a few periodic reminders, in case they miss the first email."
                  id="+5zXCv"
                />
              </DialogDescription>
            </DialogHeader>
            <form
              onSubmit={e => {
                e.preventDefault();
                resumeContributionsProcess({ variables: { account: { id: account!.id }, message } })
                  .then(() => {
                    toast({
                      variant: 'success',
                      message: intl.formatMessage({
                        defaultMessage: 'Resume contributions process started.',
                        id: 'CNjqsl',
                      }),
                    });
                  })
                  .catch(e => {
                    toast({
                      variant: 'error',
                      message: i18nGraphqlException(intl, e),
                    });
                  });
              }}
            >
              <div className="mt-4">
                <StyledInputField
                  name="messageForContributors"
                  labelProps={{ fontWeight: 'bold' }}
                  label={intl.formatMessage({ defaultMessage: 'Additional message for contributors', id: 'bjXbg/' })}
                  required={false}
                >
                  {field => (
                    <RichTextEditor
                      id={field.id}
                      inputName={field.name}
                      showCount
                      defaultValue={message}
                      version="simplified"
                      onChange={e => setMessage(e.target.value)}
                      editorMaxHeight={300}
                      withBorders
                      editorMinHeight={150}
                      maxLength={2000}
                      placeholder={intl.formatMessage({
                        defaultMessage: 'Hey Folks, we are back and ready to receive your contributions again!',
                        id: 'n5Dv18',
                      })}
                    />
                  )}
                </StyledInputField>
              </div>
              <DialogFooter className="mt-4">
                <DialogClose>
                  <Button type="button" variant="outline">
                    <FormattedMessage id="actions.cancel" defaultMessage="Cancel" />
                  </Button>
                </DialogClose>
                <Button type="submit" loading={mutationLoading}>
                  <FormattedMessage defaultMessage="Start the Resuming Process" id="SJJHSI" />
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </MessageBox>
  );
};
