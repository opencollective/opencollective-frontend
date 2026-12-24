import { structureQueryValues } from '../filter-utils';

describe('structureQueryValues', () => {
  it('nests the values', () => {
    const values = { 'date[gte]': '2020-01-01', 'date[lte]': '2023-12-31', status: 'ACTIVE' };
    expect(structureQueryValues(values)).toEqual({ date: { gte: '2020-01-01', lte: '2023-12-31' }, status: 'ACTIVE' });
  });

  it('keeps reserved names flat', () => {
    expect(structureQueryValues({ 'constructor[a]': 'x' })).toEqual({ 'constructor[a]': 'x' });
  });
});
