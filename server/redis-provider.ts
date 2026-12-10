import logger from './logger.ts';
import { createRedisClient } from './redis.ts';

const redisProvider = async () => {
  const redisClient = await createRedisClient();
  if (!redisClient) {
    logger.warn(`redis client not available, redisProvider in compatibility mode`);
  }

  return {
    clear: async () => redisClient?.flushAll(),
    del: async (key: string) => redisClient?.del(key),
    get: async (key: string, { unserialize = JSON.parse }: { unserialize?: (value: string) => unknown } = {}) => {
      const value = await redisClient?.get(key);
      if (value) {
        try {
          // The client uses the default type mapping, so replies are strings (not buffers)
          return unserialize(value as string);
        } catch {
          logger.error(`redisProvider: Invalid JSON`);
          logger.error(value);
        }
      } else {
        return undefined;
      }
    },
    has: async (key: string) => {
      const value = await redisClient?.get(key);
      return value !== null;
    },
    set: async (
      key: string,
      value: unknown,
      expirationInSeconds?: number,
      { serialize = JSON.stringify }: { serialize?: (value: unknown) => string } = {},
    ) => {
      if (value !== undefined) {
        if (expirationInSeconds) {
          return redisClient?.set(key, serialize(value), { EX: expirationInSeconds });
        } else {
          return redisClient?.set(key, serialize(value));
        }
      }
    },
  };
};

export default redisProvider;
