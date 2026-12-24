import { errorLogger } from 'express-winston';

import logger from './logger.ts';

const loggerMiddleware = {
  errorLogger: errorLogger({
    winstonInstance: logger,
    requestWhitelist: ['method', 'path'], // The default logs the whole request
  }),
};

export default loggerMiddleware;
