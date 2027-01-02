import { get, uniqBy } from 'lodash-es';

import { CollectiveType } from './constants/collectives';
import type { ReverseCompatibleMemberRole } from './constants/roles';
import type { GraphQLV1Collective } from './custom_typings/GraphQLV1';
import {
  type Account,
  type AccountWithParent,
  type CommentFieldsFragment,
  MemberRole,
  type Update,
} from './graphql/types/v2/graphql';
import { isHiddenAccount } from './collective';
import type { PREVIEW_FEATURE_KEYS, PreviewFeature } from './preview-features';
import { previewFeatures } from './preview-features';

type CollectiveWithSlug = { slug: string } | null | undefined;

type ParentWithSlug = Pick<NonNullable<AccountWithParent['parent']>, 'slug'> | null;

/**
 * GraphQL v1 collectives have `id` (number) and `parentCollective`, v2 accounts have `id` (string) and `parent`.
 * Used to read these fields on either of them.
 */
type CollectiveV1OrV2 = { id?: number | string; parentCollective?: ParentWithSlug; parent?: ParentWithSlug };

/**
 * Represent the current logged in user. Includes methods to check permissions.
 */
class LoggedInUser {
  // Indexed by collective slug. The fields below are filled by `Object.assign` from the user query.
  private roles!: Record<string, ReverseCompatibleMemberRole[]>;
  public CollectiveId!: number;
  public collective!: GraphQLV1Collective;
  public isRoot!: boolean;
  public isLimited!: boolean;
  public requiresProfileCompletion!: boolean;
  /** Same as `CollectiveId`: the id of the user is not exposed by GraphQL v2 */
  public id!: number;
  public hasTwoFactorAuth!: boolean;
  public email!: string;
  public memberOf!: Array<{ id: string; role: ReverseCompatibleMemberRole; collective: GraphQLV1Collective }>;

  constructor(data: object) {
    Object.assign(this, data);
    if (this.memberOf) {
      // Build a map of roles like { [collectiveSlug]: [ADMIN, BACKER...] }
      this.roles = this.memberOf.reduce<Record<string, ReverseCompatibleMemberRole[]>>((roles, member) => {
        if (member.collective) {
          roles[member.collective.slug] = roles[member.collective.slug] || [];
          roles[member.collective.slug].push(member.role);
        }

        return roles;
      }, {});
    }
  }

  /**
   * hasRole if LoggedInUser has one of the roles for the given collective
   */
  hasRole(roles: ReverseCompatibleMemberRole | ReverseCompatibleMemberRole[], collective: CollectiveWithSlug) {
    if (!collective || !this.roles[collective.slug]) {
      return false;
    } else if (typeof roles === 'string') {
      return this.roles[collective.slug].includes(roles);
    } else if (Array.isArray(roles)) {
      return this.roles[collective.slug].some(role => roles.includes(role));
    }
  }

  /**
   * isAdminOfCollective if LoggedInUser is
   * - its own USER collective
   * - is admin of the collective
   * - is host of the collective
   */
  isAdminOfCollective(
    collective:
      | Pick<GraphQLV1Collective, 'id' | 'slug' | 'type' | 'parentCollective'>
      | (Pick<Account, 'slug' | 'type'> & { id?: Account['id']; parent?: ParentWithSlug })
      | null
      | undefined,
  ) {
    if (!collective) {
      return false;
    } else if (collective.type === CollectiveType.EVENT) {
      return this.canEditEvent(collective);
    } else if (collective.type === CollectiveType.PROJECT) {
      return this.canEditProject(collective);
    } else if (collective.type === CollectiveType.PLATFORM) {
      // Per-host platform-tips account: a hosted child of the host, administered by the host's admins
      // (parent admin is child admin).
      const parent = (collective as CollectiveV1OrV2).parentCollective || (collective as CollectiveV1OrV2).parent;
      return this.hasRole(MemberRole.ADMIN, parent) || this.hasRole(MemberRole.ADMIN, collective);
    } else {
      return (
        ((collective as CollectiveV1OrV2).id && (collective as CollectiveV1OrV2).id === this.CollectiveId) ||
        collective.slug === get(this, 'collective.slug') ||
        this.hasRole(MemberRole.ADMIN, collective)
      );
    }
  }

  /**
   * isAdminOfCollectiveOrHost if LoggedInUser is
   * - its own USER collective
   * - is admin of the collective
   * - is host of the collective
   */
  isAdminOfCollectiveOrHost(
    collective:
      | (NonNullable<Parameters<typeof LoggedInUser.prototype.isAdminOfCollective>[0]> &
          NonNullable<Parameters<typeof LoggedInUser.prototype.isHostAdmin>[0]>)
      | null
      | undefined,
  ) {
    if (!collective) {
      return false;
    } else if (this.isAdminOfCollective(collective)) {
      return true;
    } else {
      return this.hasRole([MemberRole.HOST, MemberRole.ADMIN], collective) || this.isHostAdmin(collective);
    }
  }

  /**
   * Has access to admin panel if admin or accountant
   */
  canSeeDashboard(collective: Parameters<typeof LoggedInUser.prototype.hasRole>[1]) {
    return this.hasRole([MemberRole.ADMIN, MemberRole.ACCOUNTANT], collective);
  }

  /**
   * CanEditComment if LoggedInUser is
   * - creator of the comment
   * - is admin or host of the collective
   */
  canEditComment(comment: CommentFieldsFragment | null | undefined) {
    if (!comment) {
      return false;
    }

    return (
      this.hasRole([MemberRole.HOST, MemberRole.ADMIN, MemberRole.COMMUNITY_MANAGER], comment.account) ||
      this.isHostAdmin(comment.account) ||
      this.isSelf(comment.fromAccount) ||
      this.canEditEvent(comment.account)
    );
  }

  /**
   * Returns true if passed collective is the user collective
   */
  isSelf(collective: Pick<GraphQLV1Collective, 'id' | 'slug'> | Pick<Account, 'slug'> | null | undefined) {
    if (!collective) {
      return false;
    } else if (typeof (collective as CollectiveV1OrV2).id === 'number') {
      return (collective as CollectiveV1OrV2).id === this.CollectiveId;
    } else {
      return collective.slug === this.collective.slug;
    }
  }

  /**
   * CanEditEvent if LoggedInUser is
   * - admin of the event
   * - admin of the parent collective
   */
  canEditEvent(
    event:
      | Pick<GraphQLV1Collective, 'slug' | 'type' | 'parentCollective'>
      | (Pick<Account, 'slug' | 'type'> & { parent?: ParentWithSlug })
      | null
      | undefined,
  ) {
    if (!event) {
      return false;
    } else if (event.type !== CollectiveType.EVENT) {
      return false;
    }

    const parent = (event as CollectiveV1OrV2).parentCollective || (event as CollectiveV1OrV2).parent;
    return this.hasRole(MemberRole.ADMIN, parent) || this.hasRole(MemberRole.ADMIN, event);
  }

  /**
   * CanEditProject if LoggedInUser is
   * - admin of the project
   * - admin of the parent collective
   */
  canEditProject(
    project:
      | Pick<GraphQLV1Collective, 'slug' | 'type' | 'parentCollective'>
      | (Pick<Account, 'slug' | 'type'> & { parent?: ParentWithSlug })
      | null
      | undefined,
  ) {
    if (!project) {
      return false;
    } else if (project.type !== CollectiveType.PROJECT) {
      return false;
    }

    const parent = (project as CollectiveV1OrV2).parentCollective || (project as CollectiveV1OrV2).parent;
    return this.hasRole(MemberRole.ADMIN, parent) || this.hasRole(MemberRole.ADMIN, project);
  }

  /**
   * Returns true if user can edit this update
   */
  canEditUpdate(update: Update | null | undefined) {
    if (!update) {
      return false;
    } else if (this.isAdminOfCollectiveOrHost(update.fromAccount)) {
      return true; // if admin of collective author
    } else if (this.isAdminOfCollectiveOrHost(update.account)) {
      return true;
    } else if (this.hasRole([MemberRole.COMMUNITY_MANAGER], update.account)) {
      return true; // if community manager of the collective
    }
  }

  /**
   * List all the hosts this user belongs to and is admin of
   */
  hostsUserIsAdminOf(): GraphQLV1Collective[] {
    const collectives = this.memberOf
      .filter(m => m.collective.isHost)
      .filter(m => this.hasRole(MemberRole.ADMIN, m.collective))
      .map(m => m.collective);

    return uniqBy(collectives, 'id');
  }

  isHostAdmin(collective: (NonNullable<CollectiveWithSlug> & { host?: CollectiveWithSlug }) | null | undefined) {
    if (!collective || !collective.host) {
      return false;
    } else {
      return this.hasRole(MemberRole.ADMIN, collective.host) || this.hasRole(MemberRole.HOST, collective);
    }
  }

  /**
   * Returns true if the logged in user is an accountant of the collective, and nothing else
   */
  isAccountantOnly(collective: Parameters<typeof LoggedInUser.prototype.isAdminOfCollective>[0]) {
    // The parent is only partially loaded (usually just its slug), `isAdminOfCollective` copes with that
    const parent = ((collective as CollectiveV1OrV2)?.parentCollective ||
      (collective as CollectiveV1OrV2)?.parent) as Parameters<typeof LoggedInUser.prototype.isAdminOfCollective>[0];
    if (
      parent &&
      !this.isAdminOfCollective(parent) &&
      !this.isAdminOfCollective(collective) &&
      this.hasRole(MemberRole.ACCOUNTANT, parent)
    ) {
      return true;
    }
    return !this.isAdminOfCollective(collective) && this.hasRole(MemberRole.ACCOUNTANT, collective);
  }

  /**
   * Returns true if the logged in user is a community manager of the collective, and nothing else
   */
  isCommunityManagerOnly(collective: Parameters<typeof LoggedInUser.prototype.isAdminOfCollective>[0]) {
    return !this.isAdminOfCollective(collective) && this.hasRole(MemberRole.COMMUNITY_MANAGER, collective);
  }

  hasPreviewFeatureEnabled(featureKey: PREVIEW_FEATURE_KEYS | `${PREVIEW_FEATURE_KEYS}`) {
    // The user query always selects the settings of the user's collective
    const { earlyAccess = {} } = this.collective.settings as { earlyAccess?: Record<string, boolean> };
    const feature = previewFeatures.find(f => f.key === featureKey);
    if (!feature) {
      // eslint-disable-next-line no-console
      console.warn(`Preview feature ${featureKey} not found`);
      return false;
    }

    if ('isEnabled' in feature && typeof feature.isEnabled === 'function') {
      return feature.isEnabled();
    }

    const enabledByDefault = Boolean(
      feature.enabledByDefaultFor?.some(
        slug => slug === '*' || this.hasRole([MemberRole.ADMIN, MemberRole.MEMBER], { slug }),
      ),
    );
    const isTurnedOn = earlyAccess[featureKey] === true;
    const isTurnedOff = earlyAccess[featureKey] === false;
    const isEnabledInEnv = !feature.env || (feature.env as Array<string | undefined>).includes(process.env.OC_ENV);
    const isEnabledByDevEnv =
      feature.alwaysEnableInDev &&
      (['development', 'staging'].includes(process.env.NODE_ENV) ||
        (['e2e'] as Array<string | undefined>).includes(process.env.OC_ENV));

    return (
      (isEnabledByDevEnv && !isTurnedOff) ||
      Boolean(isEnabledInEnv && (isTurnedOn || (enabledByDefault && !isTurnedOff)))
    );
  }

  getAvailablePreviewFeatures(): PreviewFeature[] {
    // The user query always selects the settings of the user's collective
    const { earlyAccess = {} } = this.collective.settings as { earlyAccess?: Record<string, boolean> };

    /**
     * Include preview features when
     * - they are in public beta
     * - the user have a saved setting for it
     * - the user is admin/member of an account that have closed beta access or feature enabled by default
     */
    const availablePreviewFeatures = previewFeatures.filter(feature => {
      const userHaveSetting = typeof earlyAccess[feature.key] !== 'undefined';
      const hasClosedBetaAccess = feature.closedBetaAccessFor?.some(
        slug => slug === this.collective.slug || this.hasRole([MemberRole.ADMIN, MemberRole.MEMBER], { slug }),
      );
      const enabledByDefault = feature.enabledByDefaultFor?.some(
        slug => slug === '*' || this.hasRole([MemberRole.ADMIN, MemberRole.MEMBER], { slug }),
      );
      const isEnabledInEnv = !feature.env || (feature.env as Array<string | undefined>).includes(process.env.OC_ENV);
      const isEnabledByDevEnv =
        feature.alwaysEnableInDev &&
        (['development', 'staging'].includes(process.env.NODE_ENV) ||
          (['e2e'] as Array<string | undefined>).includes(process.env.OC_ENV));
      const hasAccess = feature.hasAccess?.(this);
      return (
        feature.hide?.(this) !== true &&
        (feature.isEnabled?.() || // Always show enabled custom features
          (isEnabledInEnv &&
            (isEnabledByDevEnv ||
              feature.publicBeta ||
              userHaveSetting ||
              hasClosedBetaAccess ||
              enabledByDefault ||
              hasAccess)))
      );
    });

    return availablePreviewFeatures;
  }

  shouldDisplaySetupGuide(account: { legacyId: number } | { id: number }) {
    if (!account || !this.collective) {
      return false;
    }

    const settings = this.collective.settings as { showSetupGuide?: Record<string, boolean> } | undefined;
    return settings?.showSetupGuide?.[`id${'legacyId' in account ? account.legacyId : account.id}`];
  }

  /**
   * Returns true unless the user's account is hidden (see `isHiddenAccount`), e.g. because
   * they've explicitly disabled their public profile (`settings.features.publicProfile === false`).
   */
  hasPublicProfile(): boolean {
    return !isHiddenAccount(this.collective);
  }
}

export default LoggedInUser;
