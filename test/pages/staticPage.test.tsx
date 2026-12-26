import StaticPage from '../../pages/staticPage';

jest.mock('../../components/static-pages', () => ({
  __esModule: true,
  default: { about: '<h1 id="about">About</h1><p>Content</p>' },
}));

describe('pages/staticPage', () => {
  describe('getInitialProps', () => {
    it('returns the page content and title', async () => {
      const props = await StaticPage.getInitialProps({ query: { pageSlug: 'about' } });
      expect(props.notFound).toBeUndefined();
      expect(props.content).toContain('<h1');
      expect(props.title).toContain('About');
    });

    it('returns a 404 when requested without a page slug', async () => {
      const res = { statusCode: 200 };
      const props = await StaticPage.getInitialProps({ query: {}, res });
      expect(props.notFound).toBe(true);
      expect(res.statusCode).toBe(404);
    });

    it('returns a 404 for an unknown page slug', async () => {
      const props = await StaticPage.getInitialProps({ query: { pageSlug: 'does-not-exist' } });
      expect(props.notFound).toBe(true);
    });

    it('returns a 404 for slugs matching inherited object properties', async () => {
      for (const pageSlug of ['constructor', 'toString', '__proto__']) {
        const props = await StaticPage.getInitialProps({ query: { pageSlug } });
        expect(props.notFound).toBe(true);
      }
    });
  });
});
