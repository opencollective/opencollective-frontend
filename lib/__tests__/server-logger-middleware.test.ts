import type { Request, Response } from 'express';

import logger from '../../server/logger';
import loggerMiddleware from '../../server/logger-middleware';

describe('server/logger-middleware', () => {
  it('only logs the method and the path of the request when there is an error', () => {
    const log = jest.spyOn(logger, 'log').mockReturnValue(logger);
    const req = {
      method: 'GET',
      path: '/webpack',
      url: '/webpack?page=2',
      query: { page: '2' },
      headers: { host: 'localhost' },
    };
    loggerMiddleware.errorLogger(new Error('Oops'), req as unknown as Request, {} as Response, jest.fn());

    expect(log).toHaveBeenCalledWith(
      expect.objectContaining({ meta: expect.objectContaining({ req: { method: 'GET', path: '/webpack' } }) }),
    );
  });
});
