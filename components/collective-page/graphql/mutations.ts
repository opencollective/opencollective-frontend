import { gql } from '../../../lib/graphql/helpers';

export const editAccountSettingMutation = gql`
  mutation EditAccountSettingByLegacyId($collectiveId: Int!, $key: AccountSettingsKey!, $value: JSON!) {
    editAccountSetting(account: { legacyId: $collectiveId }, key: $key, value: $value) {
      id
      settings
    }
  }
`;

export const editAccountLongDescriptionMutation = gql`
  mutation EditAccountLongDescription($account: AccountUpdateInput!) {
    editAccount(account: $account) {
      id
      longDescription
    }
  }
`;

export const editAccountAvatarMutation = gql`
  mutation EditAccountAvatar($account: AccountUpdateInput!) {
    editAccount(account: $account) {
      id
      imageUrl(height: 256)
    }
  }
`;

export const editAccountBackgroundMutation = gql`
  mutation EditAccountBackground($account: AccountUpdateInput!) {
    editAccount(account: $account) {
      id
      backgroundImageUrl
    }
  }
`;
