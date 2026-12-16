import { ActivityClasses } from '../constants/activities';
import { ActivityAndClassesType } from '../graphql/types/v2/graphql';
import { ActivityClassesI18N } from '../i18n/activities-classes';

describe('ActivityClasses', () => {
  it('only has classes the API accepts, since the notification switches send their name', () => {
    Object.keys(ActivityClasses).forEach(name => {
      expect(Object.values(ActivityAndClassesType)).toContain(name);
    });
  });

  it('has a title and a description for each class', () => {
    Object.values(ActivityClasses).forEach(value => {
      expect(ActivityClassesI18N).toHaveProperty([`${value}.title`]);
      expect(ActivityClassesI18N).toHaveProperty([`${value}.description`]);
    });
  });
});
