import React, { Fragment } from 'react';
import { get } from 'lodash-es';
import memoizeOne from 'memoize-one';
import { withRouter } from 'next/router';
import type { IntlShape } from 'react-intl';
import { FormattedMessage } from 'react-intl';
import { styled } from 'styled-components';

import { formatCurrency } from '../../../lib/currency-utils';
import type { GraphQLV1Collective } from '../../../lib/custom_typings/GraphQLV1';
import injectIntl from '@/lib/injectIntl';

import { Separator } from '@/components/ui/Separator';

import Container from '../../Container';
import { Box, Flex } from '../../Grid';
import { getI18nLink } from '../../I18nFormatters';
import Link from '../../Link';
import MessageBox from '../../MessageBox';
import StyledInput from '../../StyledInput';
import StyledLink from '../../StyledLink';
import { H4 } from '../../Text';
import { Button } from '../../ui/Button';
import SelectOwnFiscalHost from '../SelectOwnFiscalHost';

import { ActiveFiscalHost } from './fiscal-host/ActiveFiscalHost';
import AppliedToFiscalHost from './fiscal-host/AppliedToFiscalHost';

const OptionLabel = styled.label`
  display: block;
  font-weight: bold;
  cursor: pointer;
`;

const EditCollectiveHostSection = styled.div`
  h2 label {
    cursor: pointer;
    width: auto;
  }

  select {
    cursor: pointer;
  }
`;

type HostCollective = {
  id: number;
  slug: string;
  name: string;
  legalName: string;
  imageUrl: string;
  policies: Record<string, unknown>;
  type?: string;
  currency?: string;
  isActive?: boolean;
  host?: { id?: number; slug?: string; legalName?: string };
  stats?: { balance?: number };
  [key: string]: unknown;
};

type HostProps = {
  collective: HostCollective;
  LoggedInUser: object;
  /** Used to pick one of the user's own fiscal hosts */
  editCollectiveMutation: (collective: { id: number; HostCollectiveId: number }) => Promise<void>;
  /** Removes the current host, or withdraws the pending application (GraphQL v2 `removeHost`) */
  removeHost: (accountLegacyId: number) => Promise<void>;
  router: { push: (options: unknown) => void };
  intl: IntlShape;
};

type HostState = {
  collective: HostCollective;
  isSubmitting: boolean;
};

class Host extends React.Component<HostProps, HostState> {
  constructor(props: HostProps) {
    super(props);
    this.changeHost = this.changeHost.bind(this);
    this.withdrawApplication = this.withdrawApplication.bind(this);
    this.updateSelectedOption = this.updateSelectedOption.bind(this);
    this.state = {
      collective: props.collective,
      isSubmitting: false,
    };
  }

  updateSelectedOption(option: string) {
    this.props.router.push({
      pathname: `/dashboard/${this.props.collective.slug}/host`,
      query: {
        selectedOption: option,
      },
    });
  }

  async changeHost(newHost: { id: number | null } = { id: null }) {
    const { collective } = this.props;

    if (newHost.id === get(collective, 'host.id')) {
      return;
    }

    this.setState({ isSubmitting: true });
    try {
      if (newHost.id) {
        await this.props.editCollectiveMutation({ id: collective.id, HostCollectiveId: newHost.id });
      } else {
        await this.props.removeHost(collective.id);
        this.updateSelectedOption('noHost');
      }
    } catch {
      // The error is shown by `removeHost`
    } finally {
      this.setState({ isSubmitting: false });
    }
  }

  /** Rejects if it fails, so the confirmation modal stays open */
  async withdrawApplication() {
    await this.props.removeHost(this.props.collective.id);
    this.updateSelectedOption('noHost'); // Also closes the application drawer
  }

  renderLegalNameSetInfoMessage(collective: HostCollective) {
    return (
      <MessageBox type="info" fontSize="13px" withIcon>
        <FormattedMessage
          id="collective.edit.host.legalName.info"
          defaultMessage="Please set the legal name {isSelfHosted, select, false {of the host} other {}} in the Info section of <SettingsLink>the settings</SettingsLink>. This is required if the legal name is different than the display name for tax and accounting purposes."
          values={{
            SettingsLink: getI18nLink({ as: Link, href: `/dashboard/${collective.host?.slug}` }),
            isSelfHosted: collective.id === collective.host?.id,
          }}
        />
      </MessageBox>
    );
  }

  getAdministratedHosts = memoizeOne(
    (LoggedInUser: {
      memberOf?: Array<{ role: string; collective: { hasHosting?: boolean; [key: string]: unknown } }>;
    }) => {
      return (
        LoggedInUser?.memberOf
          ?.filter(membership => membership.role === 'ADMIN' && membership.collective.hasHosting)
          .map(membership => membership.collective)
          .filter(Boolean) || []
      );
    },
  );

  render() {
    const { LoggedInUser: rawLoggedInUser, collective, router, intl } = this.props;
    const LoggedInUser = rawLoggedInUser as {
      isHostAdmin: (collective: unknown) => boolean;
      memberOf?: Array<{ role: string; collective: { hasHosting?: boolean; [key: string]: unknown } }>;
    };
    const { locale } = intl;

    const selectedOption = get(router, 'query.selectedOption', 'noHost') as string;

    const showLegalNameInfoBox = LoggedInUser?.isHostAdmin(collective) && !collective.host?.legalName;
    const administratedHosts = this.getAdministratedHosts(LoggedInUser);

    if (get(collective, 'host.id') === collective.id) {
      return (
        <div className="flex flex-col space-y-4">
          <p>
            <FormattedMessage
              id="editCollective.selfHost.label"
              defaultMessage="{type, select, COLLECTIVE {Your Collective} FUND {Your Fund} other {Your Account}} hold its own funds; it doesn't use a Fiscal Host."
              values={{
                type: collective.type,
              }}
            />
          </p>
          {collective.stats!.balance! > 0 && (
            <Fragment>
              <p>
                <FormattedMessage
                  id="editCollective.selfHost.balance"
                  defaultMessage="Current balance: {balance}."
                  values={{
                    balance: formatCurrency(
                      collective.stats!.balance!,
                      collective.currency as Parameters<typeof formatCurrency>[1],
                      { locale },
                    ),
                    type: collective.type,
                  }}
                />{' '}
                <FormattedMessage
                  id="editCollective.selfHost.change.balanceNotEmpty"
                  defaultMessage="To change your Fiscal Host, you first need to empty {type, select, COLLECTIVE {your Collective's balance} FUND {your Fund's balance} other {your balance}} by submitting and paying expenses."
                  values={{
                    type: collective.type,
                  }}
                />
              </p>
            </Fragment>
          )}
          {showLegalNameInfoBox && <Container>{this.renderLegalNameSetInfoMessage(collective)}</Container>}
          {collective.stats!.balance === 0 && (
            <Fragment>
              <p>
                <Button onClick={() => this.changeHost()} loading={this.state.isSubmitting}>
                  <FormattedMessage id="editCollective.selfHost.removeBtn" defaultMessage="Reset Fiscal Host" />
                </Button>
              </p>
            </Fragment>
          )}
        </div>
      );
    }

    if (get(collective, 'host.id')) {
      return (
        <Fragment>
          {!collective.isActive ? (
            <AppliedToFiscalHost collectiveSlug={collective.slug} onWithdraw={this.withdrawApplication} />
          ) : (
            <ActiveFiscalHost collectiveSlug={collective.slug} showLegalNameInfoBox={showLegalNameInfoBox} />
          )}
        </Fragment>
      );
    }

    return (
      <EditCollectiveHostSection>
        <H4 fontSize="15px" mb={3}>
          <FormattedMessage
            id="acceptContributions.picker.subtitle"
            defaultMessage="Who will hold money on behalf of this Collective?"
          />
        </H4>
        <div id="noHost">
          <Flex>
            <Box flex="0 0 35px" mr={2} pl={2}>
              <StyledInput
                type="radio"
                name="host-radio"
                id="host-radio-noHost"
                checked={selectedOption === 'noHost'}
                onChange={() => this.updateSelectedOption('noHost')}
                className="hostRadio"
              />
            </Box>
            <Box mb={4}>
              <OptionLabel htmlFor="host-radio-noHost">
                <FormattedMessage defaultMessage="No one" id="tcxpLX" />
              </OptionLabel>
              <FormattedMessage
                id="collective.edit.host.noHost.description"
                defaultMessage="You can't receive financial contributions or use the budget features. You can still edit your profile page, submit expenses to be paid later, and post updates."
              />
            </Box>
          </Flex>
        </div>

        <div id="findHost">
          <Flex>
            <Box flex="0 0 35px" mr={2} pl={2}>
              <StyledInput
                type="radio"
                name="host-radio"
                id="host-radio-findHost"
                checked={selectedOption === 'findHost'}
                onChange={() => this.updateSelectedOption('findHost')}
                className="hostRadio"
              />
            </Box>
            <Box mb={4}>
              <OptionLabel htmlFor="host-radio-findHost">
                <FormattedMessage id="collective.edit.host.findHost.title" defaultMessage="Apply to a Fiscal Host" />
              </OptionLabel>
              <FormattedMessage
                id="collective.edit.host.findHost.description"
                defaultMessage="Join an existing Fiscal Host who will hold funds on your behalf and take care of accounting, taxes, banking, admin, payments, and liability. Most Hosts charge a fee for this service (you can review the details before choosing a Host)."
              />
              {selectedOption === 'findHost' && (
                <div>
                  <Container display="flex" alignItems="baseline" mt={2}>
                    <StyledLink
                      buttonStyle="primary"
                      buttonSize="medium"
                      as={Link}
                      fontSize="13px"
                      href={`${collective.slug}/accept-financial-contributions/host`}
                    >
                      <FormattedMessage defaultMessage="Choose a Fiscal Host" id="j4X/+l" />
                    </StyledLink>
                  </Container>
                </div>
              )}
            </Box>
          </Flex>
        </div>

        {administratedHosts.length > 0 && (
          <div id="ownHost">
            <Flex>
              <Box flex="0 0 35px" mr={2} pl={2}>
                <StyledInput
                  type="radio"
                  id="host-radio-ownHost"
                  name="host-radio"
                  checked={selectedOption === 'ownHost'}
                  onChange={() => this.updateSelectedOption('ownHost')}
                  className="hostRadio"
                />
              </Box>
              <Box mb={4}>
                <OptionLabel htmlFor="host-radio-ownHost">
                  <FormattedMessage
                    id="acceptContributions.organization.subtitle"
                    defaultMessage="Our Own Fiscal Host"
                  />
                </OptionLabel>
                <FormattedMessage
                  id="collective.edit.host.useOwn.description"
                  defaultMessage="Select your own Fiscal Host, which you manage to hold funds for multiple Collectives, to hold funds and do associated admin for this Collective."
                />
                &nbsp;
                <StyledLink
                  href="https://documentation.opencollective.com/fiscal-hosts/why-become-a-fiscal-host"
                  openInNewTab
                >
                  <FormattedMessage id="moreInfo" defaultMessage="More info" />
                </StyledLink>
                {selectedOption === 'ownHost' && (
                  <SelectOwnFiscalHost
                    administratedHosts={administratedHosts as GraphQLV1Collective[]}
                    onSubmit={hostCollective => this.changeHost(hostCollective)}
                  />
                )}
              </Box>
            </Flex>
          </div>
        )}

        <Separator className="mt-4 mb-6" />

        <div>
          <p className="text-black-900 mb-2 font-bold">
            <FormattedMessage defaultMessage="Already have a legal entity?" id="/9OXGy" />
          </p>
          <p className="text-black-700 mb-3 text-sm">
            <FormattedMessage
              id="collective.edit.host.convertToOrg.description"
              defaultMessage="<Link>Convert this account to an Organization</Link> to enable money management."
              values={{
                Link: getI18nLink({
                  as: Link,
                  href: `/dashboard/${collective.slug}/advanced?convertToOrg=true`,
                }),
              }}
            />
          </p>
        </div>
      </EditCollectiveHostSection>
    );
  }
}

export default withRouter(injectIntl(Host));
