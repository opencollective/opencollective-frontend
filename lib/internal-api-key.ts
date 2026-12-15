import { isPlainObject } from 'lodash-es';

const API_KEY_BODY_FIELD = 'api_key';

/**
 * Adds the internal API key (`process.env.API_KEY`) to a JSON request body for the API, as `api_key`.
 *
 * The API reads `api_key` from the request body (for client authorization and the GraphQL rate-limit exemption).
 * We send it there rather than in the URL, because URLs end up in logs, error messages and error reports.
 *
 * - JSON string: the key is added if it encodes a plain object, otherwise the string is returned unchanged.
 * - Plain object: returned as a JSON string, with the key.
 * - Anything else (undefined, FormData, arrays...): returned unchanged.
 *
 * Server-side only.
 */
export function addInternalApiKeyToBody<T>(body: T): T | string {
  const apiKey = process.env.API_KEY;
  if (typeof body === 'string') {
    if (!apiKey) {
      return body;
    }

    try {
      const parsed = JSON.parse(body);
      return isPlainObject(parsed) ? JSON.stringify({ ...parsed, [API_KEY_BODY_FIELD]: apiKey }) : body;
    } catch {
      return body;
    }
  } else if (isPlainObject(body)) {
    return JSON.stringify(apiKey ? { ...body, [API_KEY_BODY_FIELD]: apiKey } : body);
  } else {
    return body;
  }
}
