const getProductionScriptSources = (): string[] => {
  const originalEnv = process.env.OC_ENV;
  process.env.OC_ENV = 'production';
  try {
    let header: { key: string; value: string } | undefined;
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { getCSPHeader } = require('../../server/content-security-policy');
      header = getCSPHeader();
    });

    expect(header?.key).toBe('Content-Security-Policy');
    const scriptSrcDirective = header!.value
      .split(';')
      .map((directive: string) => directive.trim())
      .find((directive: string) => directive.startsWith('script-src '));

    return scriptSrcDirective!.split(' ').slice(1);
  } finally {
    process.env.OC_ENV = originalEnv;
  }
};

describe('server/content-security-policy', () => {
  describe('production script-src', () => {
    it('only allows the reCAPTCHA scripts from www.google.com', () => {
      const scriptSources = getProductionScriptSources();
      expect(scriptSources).toContain('https://www.google.com/recaptcha/');
      expect(scriptSources).not.toContain('https://www.google.com');
      expect(scriptSources).not.toContain('https://www.google.com/');
      expect(scriptSources).not.toContain('www.google.com');
    });
  });
});
