/**
 * There are 3 levels of filtering to know if a section should appear or not:
 *
 * 1. Status of the collective: the `type`, `isActive`
 * 2. User's permissions: certain sections are displayed only to admins
 * 3. The data: we won't display a section if it's empty
 *
 * The logic for these checks is progressively moving to the API, relying on the "features"
 * field to know which features user has access to.
 */

import { cloneDeep, flatten, get } from 'lodash-es';
import type { IntlShape } from 'react-intl';

import { NAVBAR_CATEGORIES } from '../components/collective-navbar/constants';
import { Sections, SectionsValues } from '../components/collective-page/_constants';

import { CollectiveType } from './constants/collectives';
import type { AccountType } from './graphql/types/v2/graphql';
import i18nNavbarCategory from './i18n/navbar-categories';
import { FEATURES, isFeatureEnabled } from './allowed-features';
import { hasAccountMoneyManagement, isEmptyCollectiveLocation } from './collective';

const RichCollectiveType = {
  ...CollectiveType,
  ORGANIZATION_WITH_MONEY_MANAGEMENT: 'ORGANIZATION_WITH_MONEY_MANAGEMENT',
  ORGANIZATION_WITH_HOSTING: 'ORGANIZATION_WITH_HOSTING',
};

type CollectivePageSection = {
  name: string;
  type: 'SECTION';
  isEnabled: boolean;
  restrictedTo?: string[];
};

type CollectivePageCategory = {
  name: string;
  type: 'CATEGORY';
  sections: CollectivePageSection[];
  restrictedTo?: string[];
};

/**
 * A map of default sections by collective type.
 * Structure: { collectiveType: { sectionName: isDefaultEnabled } }
 */
const DEFAULT_SECTIONS = {
  [CollectiveType.ORGANIZATION]: {
    [Sections.CONTRIBUTIONS]: true,
    [Sections.CONNECTED_COLLECTIVES]: true,
    [Sections.TRANSACTIONS]: true,
    [Sections.ABOUT]: true,
    [Sections.OUR_TEAM]: true,
  },
  [RichCollectiveType.ORGANIZATION_WITH_HOSTING]: {
    [Sections.CONTRIBUTE]: true,
    [Sections.PROJECTS]: true,
    [Sections.EVENTS]: true,
    [Sections.CONNECTED_COLLECTIVES]: true,
    [Sections.TOP_FINANCIAL_CONTRIBUTORS]: true,
    [Sections.CONTRIBUTORS]: true,
    [Sections.CONTRIBUTIONS]: true,
    [Sections.BUDGET]: true,
    [Sections.UPDATES]: true,
    [Sections.CONVERSATIONS]: true,
    [Sections.ABOUT]: true,
    [Sections.OUR_TEAM]: true,
  },
  [RichCollectiveType.ORGANIZATION_WITH_MONEY_MANAGEMENT]: {
    [Sections.CONTRIBUTE]: true,
    [Sections.PROJECTS]: true,
    [Sections.EVENTS]: true,
    [Sections.CONNECTED_COLLECTIVES]: true,
    [Sections.TOP_FINANCIAL_CONTRIBUTORS]: true,
    [Sections.CONTRIBUTORS]: true,
    [Sections.BUDGET]: true,
    [Sections.UPDATES]: true,
    [Sections.CONVERSATIONS]: true,
    [Sections.ABOUT]: true,
    [Sections.OUR_TEAM]: true,
  },
  [CollectiveType.COLLECTIVE]: {
    [Sections.GOALS]: true, // TODO: Should be false, but we must first migrate the checkbox from `components/edit-collective/sections/CollectiveGoals.js`
    [Sections.CONTRIBUTE]: true,
    [Sections.PROJECTS]: true,
    [Sections.EVENTS]: true,
    [Sections.CONNECTED_COLLECTIVES]: true,
    [Sections.TOP_FINANCIAL_CONTRIBUTORS]: true,
    [Sections.CONTRIBUTORS]: true,
    [Sections.BUDGET]: true,
    [Sections.UPDATES]: true,
    [Sections.CONVERSATIONS]: true,
    [Sections.ABOUT]: true,
    [Sections.OUR_TEAM]: true,
  },
  [CollectiveType.USER]: {
    [Sections.CONTRIBUTIONS]: true,
    [Sections.BUDGET]: true,
    [Sections.ABOUT]: true,
  },
  [CollectiveType.VENDOR]: {
    [Sections.CONTRIBUTIONS]: true,
  },
  [CollectiveType.EVENT]: {
    [Sections.CONTRIBUTE]: true,
    [Sections.PARTICIPANTS]: true,
    [Sections.CONNECTED_COLLECTIVES]: true,
    [Sections.UPDATES]: true,
    [Sections.ABOUT]: true,
    [Sections.LOCATION]: true,
    [Sections.OUR_TEAM]: true,
    [Sections.BUDGET]: true,
  },
  [CollectiveType.FUND]: {
    [Sections.CONTRIBUTE]: true,
    [Sections.CONTRIBUTORS]: true,
    [Sections.TOP_FINANCIAL_CONTRIBUTORS]: true,
    [Sections.PROJECTS]: true,
    [Sections.CONNECTED_COLLECTIVES]: true,
    [Sections.UPDATES]: false,
    [Sections.BUDGET]: true,
    [Sections.ABOUT]: true,
    [Sections.OUR_TEAM]: true,
  },
  [CollectiveType.PROJECT]: {
    [Sections.GOALS]: false,
    [Sections.ABOUT]: true,
    [Sections.OUR_TEAM]: true,
    [Sections.CONTRIBUTE]: true,
    [Sections.CONTRIBUTORS]: true,
    [Sections.CONNECTED_COLLECTIVES]: true,
    [Sections.BUDGET]: true,
    [Sections.UPDATES]: false,
  },
};

const getCollectiveTypeKey = (
  type: AccountType,
  hasMoneyManagement: boolean | undefined,
  hasHosting: boolean | null | undefined,
) => {
  if (type === 'INDIVIDUAL') {
    // Layer of compatibility with GQLV2
    return CollectiveType.USER;
  } else if (type === 'ORGANIZATION') {
    if (hasHosting) {
      return RichCollectiveType.ORGANIZATION_WITH_HOSTING;
    } else if (hasMoneyManagement) {
      return RichCollectiveType.ORGANIZATION_WITH_MONEY_MANAGEMENT;
    } else {
      return RichCollectiveType.ORGANIZATION;
    }
  }

  return type;
};

/**
 * Returns all the sections than can be used for this collective type
 */
const getDefaultSectionsForCollectiveType = (
  type: AccountType,
  hasMoneyManagement: boolean | undefined,
  hasHosting: boolean | null | undefined,
) => {
  const typeKey = getCollectiveTypeKey(type, hasMoneyManagement, hasHosting);
  return DEFAULT_SECTIONS[typeKey] || [];
};

const removeEmptyCategories = (sections: SectionsList) => {
  return sections.filter(e => e.type !== 'CATEGORY' || e.sections.length > 0);
};

/** The account fields read by the section helpers */
type CollectiveWithSections = NonNullable<Parameters<typeof isEmptyCollectiveLocation>[0]> & {
  type?: string | null;
  name?: string | null;
  settings?: unknown;
  hasHosting?: boolean | null;
  hasMoneyManagement?: boolean | null;
  isHost?: boolean | null;
  features?: Record<string, string | null | undefined> | null;
  id?: unknown;
  slug?: unknown;
  isActive?: unknown;
  endsAt?: unknown;
  longDescription?: unknown;
  memberOf?: ArrayLike<unknown> | null;
  coreContributors?: ArrayLike<unknown> | null;
  financialContributors?: ArrayLike<unknown> | null;
};

type SectionsList = Array<CollectivePageSection | CollectivePageCategory>;

const filterSectionsByData = (
  sections: SectionsList,
  collective: CollectiveWithSections | null | undefined,
  isAdmin?: boolean,
  isHostAdmin?: boolean,
) => {
  const toRemove = getSectionsToRemoveForUser(collective, isAdmin);
  const checkSectionActive = (section: CollectivePageSection) => {
    if (toRemove.has(section.name) || !section.isEnabled) {
      return false;
    } else if (section.restrictedTo?.includes('ADMIN')) {
      return isAdmin || isHostAdmin;
    } else {
      return true;
    }
  };

  sections = sections.filter(e => e.type !== 'SECTION' || checkSectionActive(e));
  sections.forEach(e => {
    if (e.type === 'CATEGORY') {
      e.sections = e.sections.filter(checkSectionActive);
    }
  });

  // Filter empty categories
  return removeEmptyCategories(sections);
};

/**
 * Allow admins to see/edit tiers, even if not active/past event
 */
const showContributeSection = (collective: CollectiveWithSections, isAdmin?: boolean) => {
  const status = collective?.features?.[FEATURES.RECEIVE_FINANCIAL_CONTRIBUTIONS];
  return (['ACTIVE', 'AVAILABLE'] as Array<string | null | undefined>).includes(status) || isAdmin;
};

const getSectionsToRemoveForUser = (collective: CollectiveWithSections | null | undefined, isAdmin?: boolean) => {
  const toRemove = new Set();
  collective = collective || {};
  const features = collective.features || {};

  const hasAccessToFeature = (feature: string) => {
    const status = features[feature];
    return status === 'ACTIVE' || (status === 'AVAILABLE' && isAdmin);
  };

  if (!showContributeSection(collective, isAdmin)) {
    toRemove.add(Sections.CONTRIBUTE);
    toRemove.add(Sections.TOP_FINANCIAL_CONTRIBUTORS);
  }
  if (features[FEATURES.RECEIVE_FINANCIAL_CONTRIBUTIONS] !== 'ACTIVE') {
    toRemove.add(Sections.PARTICIPANTS);
  }
  if (!hasAccessToFeature(FEATURES.PROJECTS)) {
    toRemove.add(Sections.PROJECTS);
  }
  if (!hasAccessToFeature(FEATURES.COLLECTIVE_GOALS)) {
    toRemove.add(Sections.GOALS);
  }
  if (features[FEATURES.TRANSACTIONS] !== 'ACTIVE') {
    toRemove.add(Sections.TRANSACTIONS);
  }
  if (!hasAccessToFeature(FEATURES.EVENTS)) {
    toRemove.add(Sections.EVENTS);
  }
  if (!hasAccessToFeature(FEATURES.UPDATES)) {
    toRemove.add(Sections.UPDATES);
  }
  if (!hasAccessToFeature(FEATURES.CONVERSATIONS)) {
    toRemove.add(Sections.CONVERSATIONS);
  }
  if (features[FEATURES.CONNECTED_ACCOUNTS] !== 'ACTIVE') {
    // If there's no connected accounts, there's no benefit in enabling the section as it will return null anyway
    toRemove.add(Sections.CONNECTED_COLLECTIVES);
  }
  if (!hasAccessToFeature(FEATURES.ABOUT)) {
    toRemove.add(Sections.ABOUT);
  }
  if (!collective.memberOf?.length) {
    toRemove.add(Sections.CONTRIBUTIONS);
  }
  if (isEmptyCollectiveLocation(collective)) {
    toRemove.add(Sections.LOCATION);
  }
  if (collective.coreContributors?.length === 0 && collective.financialContributors?.length === 0) {
    toRemove.add(Sections.CONTRIBUTORS);
  }

  if (
    features[FEATURES.TRANSACTIONS] !== 'ACTIVE' &&
    features[FEATURES.RECEIVE_EXPENSES] !== 'ACTIVE' &&
    features[FEATURES.RECEIVE_GRANTS] !== 'ACTIVE'
  ) {
    toRemove.add(Sections.BUDGET);
  }

  return toRemove;
};

const isValidSection = (section: CollectivePageSection | CollectivePageCategory) => {
  if (section.type === 'CATEGORY') {
    return section.name in NAVBAR_CATEGORIES;
  } else {
    return (SectionsValues as string[]).includes(section.name);
  }
};

const removeUnknownSections = (sections: SectionsList) => {
  const filterRoot = sections.filter(section => isValidSection(section));
  for (const section of filterRoot) {
    if (section.type === 'CATEGORY') {
      section.sections = section.sections.filter(isValidSection);
    }
  }
  return filterRoot;
};

/**
 * Loads collective's sections from settings, adding the default sections to them
 */
export const getCollectiveSections = (collective: CollectiveWithSections | null | undefined) => {
  const sections = cloneDeep(get(collective, 'settings.collectivePage.sections') || []);
  const filteredSections = removeUnknownSections(sections || []);
  const withDefaults = addDefaultSections(collective, filteredSections);
  return removeEmptyCategories(withDefaults);
};

/**
 * Combine all the previous steps to directly get the sections that should be
 * displayed for the user.
 */
export const getFilteredSectionsForCollective = (
  collective: CollectiveWithSections | null | undefined,
  isAdmin?: boolean,
  isHostAdmin?: boolean,
) => {
  const sections = getCollectiveSections(collective);
  return filterSectionsByData(sections, collective, isAdmin, isHostAdmin);
};

/**
 * Map sections to their categories. Any section that's not in this object will be considered
 * as a "Widget" (aka. a section without navbar category).
 */
const SECTIONS_CATEGORIES: Record<string, keyof typeof NAVBAR_CATEGORIES> = {
  // About
  [Sections.OUR_TEAM]: NAVBAR_CATEGORIES.ABOUT,
  [Sections.ABOUT]: NAVBAR_CATEGORIES.ABOUT,
  [Sections.LOCATION]: NAVBAR_CATEGORIES.ABOUT,
  // Connect
  [Sections.CONVERSATIONS]: NAVBAR_CATEGORIES.CONNECT,
  [Sections.UPDATES]: NAVBAR_CATEGORIES.CONNECT,
  // Contribute
  [Sections.TICKETS]: NAVBAR_CATEGORIES.CONTRIBUTE,
  [Sections.CONTRIBUTE]: NAVBAR_CATEGORIES.CONTRIBUTE,
  [Sections.CONTRIBUTORS]: NAVBAR_CATEGORIES.CONTRIBUTE,
  [Sections.TOP_FINANCIAL_CONTRIBUTORS]: NAVBAR_CATEGORIES.CONTRIBUTE,
  [Sections.PARTICIPANTS]: NAVBAR_CATEGORIES.CONTRIBUTE,
  [Sections.EVENTS]: NAVBAR_CATEGORIES.CONTRIBUTE,
  [Sections.PROJECTS]: NAVBAR_CATEGORIES.CONTRIBUTE,
  [Sections.CONNECTED_COLLECTIVES]: NAVBAR_CATEGORIES.CONTRIBUTE,
  // Contributions
  [Sections.CONTRIBUTIONS]: NAVBAR_CATEGORIES.CONTRIBUTIONS,
  // Budget
  [Sections.BUDGET]: NAVBAR_CATEGORIES.BUDGET,
  [Sections.TRANSACTIONS]: NAVBAR_CATEGORIES.BUDGET,
};

const getSectionCategory = (sectionName: string) => {
  return SECTIONS_CATEGORIES[sectionName];
};

/**
 * Return all section names as an array of string
 */
export const getSectionsNames = (
  sections: Array<string | CollectivePageSection | CollectivePageCategory>,
): string[] => {
  return flatten<string>(
    sections
      .map((e): string | string[] | undefined => {
        if (typeof e === 'string') {
          return e;
        } else if (e.type === 'SECTION') {
          return e.name;
        } else if (e.type === 'CATEGORY' && e.sections) {
          return getSectionsNames(e.sections);
        }
        return undefined;
      })
      .filter(Boolean) as Array<string | string[]>, // `filter(Boolean)` removes the `undefined` entries
  );
};

/**
 * Return the path of the section in `sections`. Works with both legacy & new format.
 * @returns {string|null}
 */
export const getSectionPath = (sections: SectionsList | null | undefined, sectionName: string) => {
  if (!sections?.length) {
    return null;
  } else {
    // New format
    const categoryName = SECTIONS_CATEGORIES[sectionName];
    if (categoryName) {
      const categoryIdx = sections.findIndex(s => s.type === 'CATEGORY' && s.name === categoryName);
      if (categoryIdx !== -1) {
        // The index was found with `type === 'CATEGORY'`
        const category = sections[categoryIdx] as CollectivePageCategory;
        const sectionIdx = category.sections.findIndex(s => s.name === sectionName);
        if (sectionIdx !== -1) {
          return `${categoryIdx}.sections.${sectionIdx}`;
        }
      }
    } else {
      const idx = sections.findIndex(s => s.name === sectionName);
      if (idx !== -1) {
        return idx.toString();
      }
    }
  }

  return null;
};

export const hasSection = (sections: SectionsList | null | undefined, sectionName: string) => {
  const path = getSectionPath(sections, sectionName);
  if (path) {
    return get(sections, path).isEnabled;
  } else {
    return false;
  }
};

export const isSectionEnabled = (
  sections: SectionsList | null | undefined,
  sectionName: string,
  isAdmin?: boolean | null,
) => {
  const path = getSectionPath(sections, sectionName);
  if (path) {
    const section = get(sections, path);
    return section.isEnabled || (isAdmin && section.restrictedTo?.includes('ADMIN'));
  } else {
    return false;
  }
};

export const isSectionForAdminsOnly = (collective: CollectiveWithSections | null | undefined, sectionName: string) => {
  const sections = getCollectiveSections(collective);
  const path = getSectionPath(sections, sectionName);
  if (path) {
    return Boolean(get(sections, path).restrictedTo?.includes('ADMIN'));
  } else {
    return false;
  }
};

/**
 * Adds the default sections that are not yet defined in `sections`, with `isEnabled` to false.
 * Useful to make sure newly added sections/categories are added on legacy collectives.
 */
export const addDefaultSections = (
  collective: CollectiveWithSections | null | undefined,
  sections: SectionsList | null | undefined,
): SectionsList => {
  if (!collective) {
    return [];
  }

  const newSections = cloneDeep(sections || []);
  const hasMoneyManagement = hasAccountMoneyManagement(collective);
  const hasHosting = collective.hasHosting;
  // `type` is selected by every query whose result is passed here
  const defaultSections = getDefaultSectionsForCollectiveType(
    collective.type as AccountType,
    hasMoneyManagement,
    hasHosting,
  );

  Object.entries(defaultSections).forEach(([section, defaultIsEnabled]) => {
    const sectionPath = getSectionPath(sections, section);
    if (!sectionPath) {
      const categoryName = getSectionCategory(section);
      if (categoryName) {
        let category = newSections.find(
          (e): e is CollectivePageCategory => e.type === 'CATEGORY' && e.name === categoryName,
        );
        if (!category) {
          category = { type: 'CATEGORY', name: categoryName, sections: [] };
          newSections.push(category);
        }
        category.sections.push({ type: 'SECTION', name: section, isEnabled: defaultIsEnabled });
      } else {
        newSections.push({ type: 'SECTION', name: section, isEnabled: defaultIsEnabled });
      }
    }
  });

  return newSections;
};

/** @deprecated This should not be here, and not sure if we need an helper at all */
export const isType = (c: { type?: string | null }, collectiveType: string) => c.type === collectiveType;

/** @deprecated This should not be here, and not sure if we need an helper at all */
export const isOneOfTypes = (c: { type?: string | null }, collectiveTypes: Array<string | null | undefined>) =>
  collectiveTypes.includes(c.type);

export const SECTIONS_CATEGORY_ICON = {
  ABOUT: '/static/images/collective-navigation/CollectiveNavbarIconAbout.png',
  BUDGET: '/static/images/collective-navigation/CollectiveNavbarIconBudget.png',
  CONNECT: '/static/images/collective-navigation/CollectiveNavbarIconConnect.png',
  CONTRIBUTE: '/static/images/collective-navigation/CollectiveNavbarIconContribute.png',
  CONTRIBUTIONS: '/static/images/collective-navigation/CollectiveNavbarIconContribute.png',
  EVENTS: '/static/images/collective-navigation/CollectiveNavbarIconEvents.png',
};

type SectionCategoryDetails = {
  img: string;
  title: string;
  subtitle?: string;
  info?: string;
};

export const getSectionsCategoryDetails = (
  intl: IntlShape,
  collective: CollectiveWithSections,
  category: keyof typeof NAVBAR_CATEGORIES,
): SectionCategoryDetails | null => {
  // Default category details
  const details: SectionCategoryDetails = {
    img: SECTIONS_CATEGORY_ICON[category],
    title: i18nNavbarCategory(intl, category),
  };
  if (!details.title) {
    return null;
  }

  // Special customization on some sections
  if (category === NAVBAR_CATEGORIES.CONTRIBUTE) {
    const canReceiveContributions = isFeatureEnabled(collective, FEATURES.RECEIVE_FINANCIAL_CONTRIBUTIONS);
    if (!canReceiveContributions) {
      details.title = intl.formatMessage({ id: 'Contributors', defaultMessage: 'Contributors' });
    } else if (collective.type === CollectiveType.EVENT) {
      details.title = intl.formatMessage({ defaultMessage: 'Get Involved', id: 'iUxV8v' });
      details.subtitle = intl.formatMessage({ defaultMessage: 'Support the event or buy tickets.', id: '9MpOZn' });
      details.info = intl.formatMessage({
        defaultMessage: 'Support the event or buy tickets to attend.',
        id: 'ZvWD3X',
      });
    } else {
      details.subtitle = intl.formatMessage({
        id: 'CollectivePage.SectionContribute.Subtitle',
        defaultMessage: 'Become a financial contributor.',
      });
      details.info = intl.formatMessage(
        {
          id: 'CollectivePage.SectionContribute.info',
          defaultMessage: 'Support {collectiveName} by contributing to them once, monthly, or yearly.',
        },
        { collectiveName: collective.name },
      );
    }
  } else if (category === NAVBAR_CATEGORIES.BUDGET) {
    details.subtitle = intl.formatMessage({
      id: 'CollectivePage.SectionBudget.Subtitle',
      defaultMessage: 'Transparent and open finances.',
    });
    details.info = intl.formatMessage(
      {
        id: 'CollectivePage.SectionBudget.Description',
        defaultMessage:
          'See how funds circulate through {collectiveName}. Contributions and expenses are transparent. Learn where the money comes from and where it goes.',
      },
      { collectiveName: collective.name },
    );
  } else if (category === NAVBAR_CATEGORIES.CONNECT) {
    details.subtitle = intl.formatMessage({
      id: 'section.connect.subtitle',
      defaultMessage: 'Let’s get the ball rolling!',
    });
    details.info = intl.formatMessage({
      id: 'section.connect.info',
      defaultMessage: 'Start conversations with your community or share updates on how things are going.',
    });
  }

  return details;
};
