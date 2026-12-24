import { exportRSVPs } from '../export_file';

describe('exportRSVPs', () => {
  it('adds a leading quote to the cells that start with a special character', async () => {
    const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const names = [
      '=SUM(1,2)',
      '+1 guest',
      '-5',
      '@alice',
      '\t=1',
      'alice@example.com',
      'Ana-Eva = 1+1',
      'Bob "B" Lee',
    ];
    await exportRSVPs({
      slug: 'my-event',
      parentCollective: { slug: 'my-collective' },
      orders: names.map(name => ({ createdAt: '2026-01-15T12:00:00Z', fromCollective: { name } })),
    });

    const link = click.mock.contexts[0] as HTMLAnchorElement;
    const [header, ...rows] = decodeURIComponent(link.href.replace(/^[^,]*,/, '')).split('\n');
    const nameColumn = header.split(',').indexOf('"name"');
    expect(rows.map(row => row.split('","')[nameColumn])).toEqual([
      "'=SUM(1,2)",
      "'+1 guest",
      "'-5",
      "'@alice",
      "'\t=1",
      'alice@example.com',
      'Ana-Eva = 1+1',
      'Bob ""B"" Lee',
    ]);
  });
});
