import { gql } from '../../../lib/graphql/helpers';

export const editAccountSettingMutation = gql`
  mutation EditAccountSettingByLegacyId($collectiveId: Int!, $key: AccountSettingsKey!, $value: JSON!) {
    editAccountSetting(account: { legacyId: $collectiveId }, key: $key, value: $value) {
      id
      settings
    }
  }
`;

/** Updates the account from its page: about, avatar, background, tags */
export const editAccountFromPageMutation = gql`
  mutation EditAccountFromPage($account: AccountUpdateInput!) {
    editAccount(account: $account) {
      id
      longDescription
      imageUrl(height: 256)
      backgroundImageUrl
      tags
    }
  }
`;
