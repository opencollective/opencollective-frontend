import React from 'react';
import { debounce, get, maxBy, sortBy, truncate } from 'lodash-es';
import type { IntlShape } from 'react-intl';
import { defineMessages, FormattedMessage } from 'react-intl';
import type { DefaultTheme } from 'styled-components';
import styled, { css } from 'styled-components';
import { v4 as uuid } from 'uuid';

import { formatCurrency } from '../lib/currency-utils';
import type { Currency } from '../lib/graphql/types/v2/graphql';
import injectIntl from '@/lib/injectIntl';

import Container from './Container';
import { fadeIn } from './StyledKeyframes';

const getProgressColor = (theme: DefaultTheme) => theme.colors.primary[600];
const getEmptyProgressColor = (theme: DefaultTheme) => (theme.isDark ? theme.colors.black[300] : '#e2e2e2');
/** Background of the goals area, also used behind labels to hide the lines below them */
export const getGoalsCoverBackground = (theme: DefaultTheme) =>
  theme.isDark ? theme.colors.black[50] : 'rgb(245, 247, 250)';
const MAX_TITLE_LENGTH = 32;

type Goal = {
  slug: string;
  type?: string;
  key?: string;
  title?: string;
  description?: string;
  amount?: number;
  precision?: number;
  position?: string;
  level?: number;
  isReached?: boolean;
  hidden?: boolean;
  animateProgress?: boolean;
  isOverlapping?: boolean;
  progress?: number;
};

const GoalContainer = styled.div<{ goal: Goal; index: number }>`
  position: absolute;
  top: 0;
  left: 0;
  text-align: right;
  transition: width 3s;
  height: 25px;
  color: ${props => props.theme.colors.black[700]};
  border-right: 1px solid
    ${props => (props.goal.isReached ? getProgressColor(props.theme) : getEmptyProgressColor(props.theme))};
  width: ${props => `${props.goal.progress! * 100}%`};
  z-index: ${props => (['balance', 'yearlyBudget'].includes(props.goal.slug) ? 310 : (20 - props.index) * 10)};
  transition: ${props =>
    !props.goal.animateProgress
      ? 'opacity 0.3s, height 1s, padding-top 1s'
      : 'opacity 2s, height 1s, padding-top 1s, width 2s ease-in-out;'};

  .caption {
    display: inline-block;
    padding: 0.65rem 0.3rem 0.65rem 0.3rem;
    font-size: 13px;
    line-height: 15px;
  }

  .label {
    background: ${props => getGoalsCoverBackground(props.theme)};
    padding: 0;
    line-height: 1.5;
    font-size: 13px;
    text-align: right;
    color: inherit;
    white-space: nowrap;
  }

  .amount {
    font-weight: 500;
  }

  .interval {
    color: ${props => (props.theme.isDark ? props.theme.colors.black[500] : '#aaaeb3')};
    font-size: 10px;
    font-weight: normal;
  }

  ${props =>
    props.goal.isReached &&
    css`
      color: ${props.theme.colors.black[800]};
    `}

  ${props =>
    props.goal.isReached &&
    props.goal.position === 'below' &&
    css`
      border-top: 4px solid ${getProgressColor(props.theme)};
    `}

  ${props =>
    props.goal.position === 'above' &&
    css`
      border-bottom: 4px solid ${getEmptyProgressColor(props.theme)};
      top: auto;
      bottom: 76px;

      .caption {
        margin-top: -3.45rem;
      }
    `}

  ${props => {
    if (props.goal.level === 1) {
      if (props.goal.position === 'below') {
        return css`
          height: 50px;
          padding-top: 2.5rem;
          border-right-style: dotted;
          border-right-color: ${props.theme.colors.primary[300]};
        `;
      } else {
        return css`
          height: 70px;
        `;
      }
    }
  }}

  ${props => {
    if (props.goal.isOverlapping) {
      return css`
        opacity: 0.2;
      `;
    } else {
      return css`
        animation: ${fadeIn} 0.3s;
      `;
    }
  }}

  ${props =>
    props.goal.hidden &&
    css`
      opacity: 0;
    `}
`;

const BarContainer = styled.div`
  position: relative;
  width: 100%;
  margin: 3.75rem auto 0.65rem;
  min-height: 80px;

  .withGoals {
    margin-top: 6.25rem;
  }

  .max-level-above-1 {
    margin-top: 9.4rem;
  }

  @media (max-width: 1400px) {
    width: 90%;
  }

  @media (max-width: 420px) {
    width: 95%;
  }
`;

type GoalsCoverProps = {
  collective: {
    id?: number | string;
    slug?: string;
    name?: string;
    currency?: Currency;
    stats?: { balance?: number; yearlyBudget?: number; backers?: { all?: number } };
    settings?: {
      goals?: Array<Partial<Goal> & { key?: string }>;
      goalsInterpolation?: string;
    };
  };
  interpolation?: 'linear' | 'logarithm' | 'auto';
  intl: IntlShape;
};

type GoalsCoverState = {
  goals?: Goal[];
  maxAmount?: number;
  maxLevelAbove?: number;
  hasCustomGoals?: boolean;
  // The resize listener passes the event object here (see `updateGoals`)
  firstMount?: boolean | Event;
};

class GoalsCover extends React.Component<GoalsCoverProps, GoalsCoverState> {
  constructor(props: GoalsCoverProps) {
    super(props);
    this.renderGoal = this.renderGoal.bind(this);
    this.updateGoals = debounce(this.updateGoals.bind(this), 100, { maxWait: 200 });
    this.labelsRefs = {};
    this.messages = defineMessages({
      'bar.balance': {
        id: 'cover.bar.balance',
        defaultMessage: "Today's Balance",
      },
      'bar.yearlyBudget': {
        id: 'cover.bar.yearlyBudget',
        defaultMessage: 'Estimated Annual Budget',
      },
      'bar.monthlyBudget': {
        id: 'cover.bar.monthlyBudget',
        defaultMessage: 'Estimated Monthly Budget',
      },
    });

    this.state = { ...this.populateGoals(true, true) };
  }

  componentDidMount() {
    this.setState({ ...this.populateGoals(false, true), firstMount: true });
    window.addEventListener('resize', this.updateGoals);
  }

  componentDidUpdate(oldProps: GoalsCoverProps) {
    if (this.state.firstMount || this.props.collective !== oldProps.collective) {
      this.updateGoals();
    }
  }

  componentWillUnmount() {
    window.removeEventListener('resize', this.updateGoals);
  }

  labelsRefs: Record<string, React.RefObject<HTMLDivElement>>;

  messages: Record<string, { id: string; defaultMessage: string }>;

  // Registered as a resize listener, which passes the event as `firstMount` (truthy); preserved as-is
  updateGoals(firstMount: boolean | Event = false) {
    this.setState({ ...this.populateGoals(), firstMount });
  }

  getCurrentProgress = () => {
    const maxGoal = maxBy(get(this.props.collective, 'settings.goals', []), g => (g.title ? g.amount : 0));
    return maxGoal ? this.getMaxCurrentAchievement() / maxGoal.amount! : 1.0;
  };

  getInterpolation = () => {
    return this.props.interpolation || get(this.props.collective, 'settings.goalsInterpolation') || 'auto';
  };

  /** Returns a percentage (0.0-1.0) that represent X position */
  getTranslatedPercentage(x: number) {
    const interpolation = this.getInterpolation();
    if (interpolation === 'logarithm' || (interpolation === 'auto' && this.getCurrentProgress() <= 0.3)) {
      // See https://www.desmos.com/calculator/30pua5xx7q
      return -1 * Math.pow(x - 1, 2) + 1;
    }

    return x;
  }

  /** Create goal object with correct defaults and store a ref for React */
  createGoal(slug: string, params: Partial<Goal>): Goal {
    this.labelsRefs[slug] = this.labelsRefs[slug] || React.createRef();
    return {
      precision: 0,
      isReached: false,
      level: 0,
      position: 'above',
      ...params,
      slug,
    };
  }

  /** Returns the main goals current progress, either max balance or annual budget */
  getMaxCurrentAchievement() {
    const { collective } = this.props;
    return Math.max(get(collective, 'stats.balance')!, get(collective, 'stats.yearlyBudget', 0));
  }

  /**
   * Returns the base goals (balance, yearly budget...) without custom goals.
   * All goals returned here have a slug prefilled.
   */
  getInitialGoals() {
    const { intl, collective } = this.props;
    const settingGoals = get(this.props.collective, 'settings.goals', []);
    const hasMonthlyGoal = settingGoals.some(goal => goal.type === 'monthlyBudget');

    // Always show current balance
    const goals = [
      this.createGoal('balance', {
        animateProgress: true,
        title: intl.formatMessage(this.messages['bar.balance']),
        amount: get(collective, 'stats.balance'),
        precision: 2,
        position: 'below',
        isReached: true,
      }),
    ];

    // Add yearly and monthly budgets
    if (
      (get(collective, 'stats.yearlyBudget') ?? 0) > 0 &&
      get(collective, 'stats.yearlyBudget') !== get(collective, 'stats.balance')
    ) {
      if (hasMonthlyGoal) {
        goals.push(
          this.createGoal('monthlyBudget', {
            animateProgress: true,
            title: intl.formatMessage(this.messages['bar.monthlyBudget']),
            amount: get(collective, 'stats.yearlyBudget')! / 12,
            precision: 0,
            position: 'below',
            isReached: true,
          }),
        );
      } else {
        goals.push(
          this.createGoal('yearlyBudget', {
            animateProgress: true,
            title: intl.formatMessage(this.messages['bar.yearlyBudget']),
            amount: get(collective, 'stats.yearlyBudget'),
            precision: 0,
            position: 'below',
            isReached: true,
          }),
        );
      }
    }

    // Animate only the most advanced one
    if (goals.length === 2) {
      if (goals[0].amount! <= goals[1].amount!) {
        goals[0].animateProgress = false;
      } else {
        goals[1].animateProgress = false;
      }
    }

    return goals;
  }

  /**
   * Get at most `maxCustomGoalsToShow` custom goals. If goals are filtered,
   * we make sure to always return the last one to have a complete progress bar.
   *
   * Also adds a unique slug to goals.
   */
  getCustomGoals(maxCustomGoalsToShow: number): Goal[] {
    const settingsGoals = get(this.props.collective, 'settings.goals', []);
    const sortedGoals = sortBy(settingsGoals, 'amount');
    const goals = sortedGoals.map((goal, idx) => this.createGoal(`goal-${idx}-${goal.key || uuid()}`, goal));

    // No need to remove goals
    if (goals.length <= maxCustomGoalsToShow) {
      return goals;
    }

    // Filter goals, ensure we keep the last one
    const lastGoal = goals[goals.length - 1];
    if (!maxCustomGoalsToShow) {
      return [lastGoal];
    }

    return [...goals.slice(0, maxCustomGoalsToShow - 1), lastGoal];
  }

  /**
   * If a ref exists for this goal, get its real with. Otherwise estimate
   * it based on its title (for initial rendering and server-side rendering)
   */
  getGoalLabelWidthInPx(goal: Goal) {
    const ref = this.labelsRefs[goal.slug];
    if (ref && ref.current) {
      return ref.current.offsetWidth + 15; // Add a bigger hit box
    } else if (goal.title) {
      return Math.min(MAX_TITLE_LENGTH, goal.title.length) * 8;
    } else {
      // When there's no title we just show a single word - "Goal".
      // 12 characters should be enough for most languages.
      return 12 * 8;
    }
  }

  /** Given a percent size, returns its value in pixels */
  percentageToPx(availWidth: number, percentage: number) {
    const progressBarPercentageWidth = availWidth > 420 ? 0.8 : 0.95;
    const progressBarWidthInPx = availWidth * progressBarPercentageWidth;
    return percentage * progressBarWidthInPx;
  }

  /** Given a pixels size, returns its value as a percentage of availWidth */
  pxToPercentage(availWidth: number, widthInPx: number) {
    return widthInPx / availWidth;
  }

  /** Returns the overlap size if any, 0 otherwise */
  goalsOverlapInPx(availWidth: number, maxAmount: number, prevGoal: Goal, goal: Goal) {
    if (!prevGoal) {
      return 0;
    }

    // No overlap is possible if not at the same position or level
    if (goal.position !== prevGoal.position || goal.level !== prevGoal.level) {
      return 0;
    }

    // Get position and distance between the markers
    const prevX = this.percentageToPx(availWidth, this.getTranslatedPercentage(prevGoal.amount! / maxAmount));
    const curX = this.percentageToPx(availWidth, this.getTranslatedPercentage(goal.amount! / maxAmount));
    const prevWidth = this.getGoalLabelWidthInPx(prevGoal);
    // If goal is at the far left of the graphic, label will be moved to the right
    const xLabelOffset = prevX - prevWidth;
    const distance = xLabelOffset < 0 ? curX - prevX + xLabelOffset : curX - prevX;

    // Calculate overlap size
    const curWidth = this.getGoalLabelWidthInPx(goal);
    const offset = distance - curWidth;
    return offset < 0 ? -offset : 0;
  }

  /**
   * Test goals position against the first previous goal on the same position / level
   *
   * @returns {goal, overlap}
   */
  overlapWithPrev(availWidth: number, maxAmount: number, prevGoals: Goal[], goal: Goal) {
    for (let i = prevGoals.length - 1; i >= 0; i--) {
      const prevGoal = prevGoals[i];
      if (goal.position === prevGoal.position && goal.level === prevGoal.level) {
        return {
          prevGoal,
          overlap: this.goalsOverlapInPx(availWidth, maxAmount, prevGoal, goal),
        };
      }
    }
    return { prevGoal: null, overlap: 0 };
  }

  /** @returns {Object} {goals, hasCustomGoals, maxAmount, maxLevelAbove} */
  populateGoals(isServerSide?: boolean, isInitialRender?: boolean) {
    // Show only one custom goal on mobile
    let maxLevelAbove = 0;
    let availWidth = 700;
    let maxCustomGoalsToShow = 10;
    if (isServerSide) {
      maxCustomGoalsToShow = 0;
    } else {
      availWidth = get(window, 'screen.availWidth') || 560;
      if (availWidth <= 560) {
        maxCustomGoalsToShow = 0;
      } else if (availWidth < 728) {
        maxCustomGoalsToShow = 1;
      } else if (availWidth < 896) {
        maxCustomGoalsToShow = 2;
      } else if (availWidth < 1120) {
        maxCustomGoalsToShow = 3;
      }
    }

    // Get all goals sorted by amount
    const initialGoals = this.getInitialGoals();
    const customGoals = this.getCustomGoals(maxCustomGoalsToShow);
    const goals = sortBy([...initialGoals, ...customGoals], 'amount');
    const maxAmount = maxBy(goals, g => g.amount)!.amount!;
    const maxAchievedYet = this.getMaxCurrentAchievement();

    // Set goals positions
    for (let i = 0; i < goals.length; i++) {
      const isLastGoal = i === goals.length - 1;
      const goal = goals[i];
      goal.progress = this.getTranslatedPercentage(goal.amount! / maxAmount);
      goal.isReached = goal.isReached || maxAchievedYet > goal.amount!;
      goal.hidden = false;

      const prevGoals = goals.slice(0, i);
      const overlapWithPrev = (goal: Goal) => this.overlapWithPrev(availWidth, maxAmount, prevGoals, goal);
      const { prevGoal, overlap } = overlapWithPrev(goal);

      // -- Overlap 😱 --
      if (overlap > 0) {
        // 1st strategy: we change the level by 1
        const newLevel = Number(!prevGoal!.level);
        if (overlapWithPrev({ ...goal, level: newLevel }).overlap === 0) {
          goal.level = newLevel;
          if (goal.position === 'above') {
            maxLevelAbove = Math.max(maxLevelAbove, newLevel);
          }
        } else {
          // 2nd strategy: we shift by given offset, and we change opacity
          // - of the prev goal if this is last goal, of the current otherwise
          // Will not shift at less than 0% or more than 100%
          if (!isLastGoal) {
            goal.isOverlapping = true;
            const newProgress = goal.progress! + this.pxToPercentage(availWidth, overlap);
            goal.progress = newProgress <= 1 ? newProgress : 1;
          } else {
            // An overlap is only found with a previous goal
            prevGoal!.isOverlapping = true;
            const newProgress = prevGoal!.progress! - this.pxToPercentage(availWidth, overlap);
            prevGoal!.progress = newProgress >= 0 ? newProgress : 0;
          }
        }
      }

      // Change progress to animate goal. Never animate the last goal as it would
      // result in a partial progress bar for first rendering. Hide when rendered
      // on server side to avoid getting the marker stuck while waiting for
      // re-hydrating
      if (goal.animateProgress && !isLastGoal) {
        if (isServerSide) {
          goal.hidden = true;
        }
        if (isInitialRender) {
          goal.progress = 0;
        }
      }
    }

    return { goals, maxAmount, maxLevelAbove, hasCustomGoals: customGoals.length > 0 };
  }

  getDivTitle(title?: string, description?: string) {
    if (title && description) {
      return `${title}\n\n${description}`;
    } else {
      return title || description || '';
    }
  }

  renderGoal(goal: Goal, index: number) {
    const { collective, intl } = this.props;
    const slug = goal.slug;
    const amount = formatCurrency(goal.amount || 0, collective.currency, {
      precision: goal.precision || 0,
      locale: intl.locale,
    });

    return (
      <GoalContainer className={`goal ${goal.slug}`} key={slug} goal={goal} index={index}>
        <div className="caption" title={this.getDivTitle(goal.title, goal.description)}>
          <div className="label" ref={this.labelsRefs[goal.slug]}>
            {goal.title ? (
              truncate(goal.title, { length: MAX_TITLE_LENGTH })
            ) : (
              <FormattedMessage id="ContributionType.Goal" defaultMessage="Goal" />
            )}
          </div>
          <div className="amount">
            {amount}
            {(goal.type === 'yearlyBudget' || goal.type === 'monthlyBudget') && (
              <div className="interval">
                <FormattedMessage
                  id="tier.interval"
                  defaultMessage="per {interval, select, month {month} year {year} other {}}"
                  values={{ interval: goal.type === 'yearlyBudget' ? 'year' : 'month' }}
                />
              </div>
            )}
          </div>
        </div>
      </GoalContainer>
    );
  }

  render() {
    const { collective } = this.props;

    if (!collective) {
      return <div />;
    }

    return (
      <BarContainer>
        <Container
          className={`max-level-above-${this.state.maxLevelAbove} ${this.state.hasCustomGoals ? 'withGoals' : ''}`}
        >
          <Container>
            {this.state.goals &&
              this.state.goals.map((goal, index) => {
                return this.renderGoal(goal, index);
              })}
          </Container>
        </Container>
      </BarContainer>
    );
  }
}

export default injectIntl(GoalsCover);
