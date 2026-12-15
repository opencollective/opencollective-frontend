import { get, orderBy, partition } from 'lodash-es';

/**
 * Returns true if the event is passed
 */
type EventDates = {
  id?: string | number;
  slug?: string | null;
  startsAt?: string | Date | null;
  endsAt?: string | Date | null;
};

export const isPastEvent = (event: EventDates): boolean => {
  if (!event.endsAt) {
    return false;
  } else {
    const oneDay = 24 * 60 * 60 * 1000;
    const isOverSince = new Date().getTime() - new Date(event.endsAt).getTime();
    return isOverSince > oneDay;
  }
};

/**
 * Can only withraw the money from event if it's over.
 */
export const moneyCanMoveFromEvent = (event: EventDates): boolean => {
  if ((get(event, 'stats.balance', 0) as number) <= 0) {
    return false;
  }

  return new Date().getTime() >= new Date(event.endsAt!).getTime(); // A missing date gives `NaN`, i.e. `false`
};

// The events come from different queries and callers use the result as their own type. A missing list gives no events
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const sortEvents = (events: any[] | null | undefined): any[] => {
  const getDate = (column: 'startsAt' | 'endsAt') => (event: EventDates) =>
    !event[column] ? null : new Date(event[column]!);
  // Wrapped so that `partition` doesn't narrow the items to `isPastEvent`'s parameter type
  const [pastEvents, presentEvents] = partition(events, event => isPastEvent(event));
  const iteratees = [getDate('startsAt'), getDate('endsAt'), 'id'];
  return [
    ...orderBy(presentEvents, iteratees, ['asc', 'asc', 'asc']),
    ...orderBy(pastEvents, iteratees, ['desc', 'desc', 'desc']),
  ];
};
