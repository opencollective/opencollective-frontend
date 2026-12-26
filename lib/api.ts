import type { TwoFactorAuthContextValue } from './two-factor-authentication/TwoFactorAuthenticationContext';
import { ApiError, createError, ERROR, getErrorTypeFromHTTPCode } from './errors';
import { downloadBlob, exportFile } from './export_file';
import { getFromLocalStorage, LOCAL_STORAGE_KEYS } from './local-storage';
import { TwoFactorAuthenticationHeader } from './two-factor-authentication';
import { isRelativeHref, PDF_SERVICE_URL } from './url-helpers';
import { isValidEmail, parseToBoolean, repeatWithInterval } from './utils';

const queryString = (params: Record<string, unknown>) => {
  return (
    Object.keys(params)
      // `encodeURIComponent` converts any value to a string
      .map(k => `${k}=${encodeURIComponent(params[k] as string)}`)
      .join('&')
  );
};

/**
 * The Promise returned from fetch() won't reject on HTTP error status. We
 * need to throw an error ourselves.
 */
type ResponseError = Error & { response?: Response; json?: unknown };

function checkResponseStatus(response: Response) {
  const { status } = response;
  if (status >= 200 && status < 300) {
    return response.json();
  } else {
    return (
      response
        .json()
        // Text errors
        .catch(() => {
          const error: ResponseError = new Error(response.statusText);
          error.response = response;
          throw error;
        })
        // JSON errors
        .then(json => {
          const error: ResponseError = new ApiError(json.error);
          error.json = json;
          error.response = response;
          throw error;
        })
    );
  }
}

export function addAuthTokenToHeader(obj = {}): Record<string, string> {
  const accessToken = getFromLocalStorage(LOCAL_STORAGE_KEYS.ACCESS_TOKEN);
  if (!accessToken) {
    return obj;
  }
  return {
    Authorization: `Bearer ${accessToken}`,
    ...obj,
  };
}

const getFormDataForFile = (file: File, kind: string) => {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('Content-Type', file.type);
  formData.append('kind', kind);
  formData.append('fileName', file.name);
  return formData;
};

/**
 * Uploads the given image.
 */
export function upload(file: File, kind: string) {
  const reader = new FileReader();
  reader.readAsDataURL(file);
  const formData = getFormDataForFile(file, kind);
  return fetch('/api/images', {
    method: 'post',
    headers: addAuthTokenToHeader(),
    body: formData,
  })
    .then(checkResponseStatus)
    .then(json => {
      return json.url;
    });
}

/**
 * Triggers a fake image upload with a real delay
 * @param {string|function} mockImageGenerator - either a string or a function returning a string
 */
export const mockImageUpload = (
  mockImageGenerator: string | (() => string) = 'https://d.pr/free/i/OlQVIb+',
  {
    onProgress,
    timeToWait = 1000,
    nbStepsProgress = 10,
    success = true,
  }: {
    onProgress?: (progress: number) => void;
    timeToWait?: number;
    nbStepsProgress?: number;
    success?: boolean;
  } = {},
) => {
  return new Promise((resolve, reject) => {
    const image = typeof mockImageGenerator === 'function' ? mockImageGenerator() : mockImageGenerator;
    const interval = timeToWait / nbStepsProgress;
    setTimeout(() => (success ? resolve(image) : reject(new Error('Unknown error'))), timeToWait);
    if (onProgress) {
      repeatWithInterval(nbStepsProgress, interval, nbStepsProgressLeft => {
        onProgress(((nbStepsProgress - nbStepsProgressLeft) / nbStepsProgress) * 100);
      });
    }
  });
};

/**
 * Whether or not we should use the mock image upload rather than an actual call to the API
 * The mock service is used by default in localhost, but can be disabled by either:
 * - setting the `mockImageUpload` URL query parameter to `false`
 * - setting the `DISABLE_MOCK_UPLOADS` environment variable to `true`
 */
export const canUseMockImageUpload = () => {
  if (window.location.hostname !== 'localhost' || parseToBoolean(process.env.DISABLE_MOCK_UPLOADS)) {
    return false;
  } else if (typeof window !== 'undefined') {
    const urlParams = new URLSearchParams(window.location.search);
    const optOutParam = urlParams.get('mockImageUpload');
    return optOutParam ? parseToBoolean(optOutParam) : true;
  } else {
    return true;
  }
};

type ImageUploadOptions = {
  /** function called with upload progress as a number [0-100] */
  onProgress?: (progress: number) => void;
  onSuccess?: (url: string) => void;
  onFailure?: (error: unknown) => void;
  /** A mock image URL (or `true` for the default one) to return in test environments */
  mockImage?: boolean | string;
};

/**
 * Similar to `upload` but uses XHR, which gives us the ability
 * to watch for upload progress (not yet supported by fetch).
 */
export function uploadImageWithXHR(
  file: File,
  kind: string,
  { onProgress, onSuccess, onFailure, mockImage = false }: ImageUploadOptions,
) {
  // Mock for development
  if (mockImage && canUseMockImageUpload()) {
    const mockImageUrl = mockImage === true ? 'https://d.pr/free/i/OlQVIb+' : mockImage;
    return mockImageUpload(mockImageUrl, { onProgress });
  }

  // Production path
  return new Promise((resolve, reject) => {
    // Get file content into FileData
    const formData = getFormDataForFile(file, kind);

    // Build request
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/images', true);
    xhr.setRequestHeader('Authorization', addAuthTokenToHeader().Authorization);

    if (onProgress) {
      const minProgress = 5;
      onProgress(minProgress);
      xhr.upload.onprogress = event => {
        if (event.lengthComputable) {
          const progress = (event.loaded / event.total) * 100;
          onProgress(Math.max(progress, minProgress));
        }
      };
    }

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        if (onProgress) {
          onProgress(100);
        }
        if (onSuccess) {
          onSuccess(JSON.parse(xhr.responseText).url);
        }

        resolve(JSON.parse(xhr.responseText).url);
      } else {
        let error;
        try {
          error = JSON.parse(xhr.responseText).error;
        } catch {
          error = xhr.statusText;
        }
        reject(error);
        if (onFailure) {
          onFailure(error);
        }
      }
    };

    xhr.send(formData);
  });
}

export function connectAccount(CollectiveId: number | string, service: string, options: { redirect?: string } = {}) {
  const params = {
    redirect: options.redirect || window.location.href.replace(/\?.*/, ''),
    CollectiveId,
    ...options,
  };

  return fetch(`/api/connected-accounts/${service}/oauthUrl?${queryString(params)}`, {
    method: 'get',
    headers: addAuthTokenToHeader(),
  }).then(checkResponseStatus);
}

export function connectAccountCallback(
  CollectiveId: number | string,
  service: string,
  options: { redirect?: string } = {},
) {
  const params = {
    redirect: options.redirect || window.location.href.replace(/\?.*/, ''),
    CollectiveId,
    ...options,
  };

  return fetch(`/api/connected-accounts/${service}/callback?${queryString(params)}`, {
    method: 'get',
    headers: addAuthTokenToHeader(),
  }).then(response => response.status === 200 || response.status === 302);
}

export function checkUserExistence(email: string) {
  if (!isValidEmail(email)) {
    return Promise.resolve(false);
  }
  return fetch(`/api/users/exists?email=${encodeURIComponent(email)}`)
    .then(checkResponseStatus)
    .then(json => Boolean(json.exists));
}

export function signin(parameters: object) {
  return fetch('/api/users/signin', {
    method: 'POST',
    headers: {
      ...addAuthTokenToHeader(),
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(parameters),
  }).then(checkResponseStatus);
}

/* Exchange signin token against session token */
export async function exchangeLoginToken(currentToken: string) {
  const response = await fetch('/api/users/exchange-login-token', {
    method: 'POST',
    headers: { Authorization: `Bearer ${currentToken}` },
  });
  try {
    return await response.json();
  } catch {
    return { error: response.statusText };
  }
}

/* Exchange session token against newer session token */
export async function refreshToken(currentToken: string) {
  const response = await fetch('/api/users/refresh-token', {
    method: 'POST',
    headers: { Authorization: `Bearer ${currentToken}` },
  });
  try {
    return await response.json();
  } catch {
    return { error: response.statusText };
  }
}

/**
 * Posts to one of the REST sign-up endpoints. Never rejects: a network failure or a non-JSON answer
 * comes back as `{ error }`, like the errors the API returns, so callers can always reset their state.
 */
async function postSignupRequest(url: string, body: Record<string, unknown>) {
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch (e) {
    return { error: { type: 'NETWORK', message: (e as Error)?.message as string } };
  }
  try {
    return await response.json();
  } catch {
    return { error: response.statusText };
  }
}

export async function signup(body: {
  email?: string;
  password?: string;
  captcha?: { token?: string; provider?: string };
}): Promise<{ success?: true; sessionId?: string; error?: any }> {
  return postSignupRequest('/api/users/signup', body);
}

export async function resendOTP(body: { email: string; sessionId: string }) {
  return postSignupRequest('/api/users/resend-otp', body);
}

export async function verifyEmail(body: { email: string; otp: string; sessionId: string }) {
  return postSignupRequest('/api/users/verify-email', body);
}

export async function refreshTokenWithTwoFactorCode(
  currentToken: string,
  {
    twoFactorAuthenticatorCode,
    twoFactorAuthenticationType,
  }: { twoFactorAuthenticatorCode: string; twoFactorAuthenticationType: string },
) {
  return fetch('/api/users/two-factor-auth', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${currentToken}`,
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ twoFactorAuthenticatorCode, twoFactorAuthenticationType }),
  })
    .then(checkResponseStatus)
    .then(result => result.token);
}

/**
 * Fetch the given file from `path`. Must be a local path, otherwise
 * `options.allowExternal` must be explicitely set. You should be **extremely**
 * careful when using this as an attacker abusing from this option could
 * be able to fetch arbitrary files to our servers.
 *
 * @param options {Object}
 *  - format {string} Format of the file to get (currently supports csv and blob)
 *  - allowExtenal {string} An external URL from which get is allowed to fetch
 */
export function get(path: string, options: { format?: string; allowExternal?: string } = {}) {
  const { allowExternal, format } = options;
  if (!isRelativeHref(path) && (!allowExternal || !path.startsWith(allowExternal))) {
    throw new Error('Can only get resources with a relative path');
  }

  return fetch(path, {
    method: 'get',
    headers: addAuthTokenToHeader(),
  }).then(response => {
    if (format === 'csv') {
      return response.text();
    }
    if (format === 'blob') {
      return response.blob();
    }
    return checkResponseStatus(response);
  });
}
/**
 * Fetch a file from PDF service.
 */
export async function fetchFromPDFService(url: string) {
  let parsedUrl: URL;
  let pdfServiceOrigin: string;
  try {
    parsedUrl = new URL(url);
    // If `PDF_SERVICE_URL` is not set, `new URL` throws and the error below is raised
    pdfServiceOrigin = new URL(PDF_SERVICE_URL as string).origin;
  } catch {
    throw new Error('Invalid URL provided');
  }

  if (parsedUrl.origin !== pdfServiceOrigin) {
    throw new Error('PDF service URL is not properly set');
  }

  return fetch(url, { method: 'get', headers: addAuthTokenToHeader() }).then(response => {
    const { status } = response;
    if (status >= 200 && status < 300) {
      return response.blob();
    } else {
      return response.json().then(json => {
        const error = new Error();
        throw Object.assign(error, json);
      });
    }
  });
}

export async function downloadLegalDocument(
  legalDocument: { id: string; type: string; year: number },
  account: { name?: string | null },
  prompt2fa: TwoFactorAuthContextValue['prompt'],
) {
  const accessToken = getFromLocalStorage(LOCAL_STORAGE_KEYS.ACCESS_TOKEN);
  const headers: Record<string, string> = { Authorization: `Bearer ${accessToken}` };
  const legalDocumentUrl = `/api/legal-documents/${legalDocument.id}/download`;

  // A helper to fetch the legal document
  const fetchLegalDocument = async () => {
    try {
      return await fetch(legalDocumentUrl, { headers });
    } catch {
      throw createError(ERROR.NETWORK);
    }
  };

  // A helper to handle responses, that either throw an error or return the response blob
  const handleResponse = async (response: Response, retryWith2FA: boolean): Promise<Blob> => {
    if (response.ok) {
      return response.blob();
    }

    // Parse error
    let responseBody;
    try {
      responseBody = await response.json();
      if (!responseBody.message) {
        throw new Error('Invalid error response');
      }
    } catch {
      throw createError(ERROR.UNKNOWN);
    }

    if (retryWith2FA && response.status === 401 && responseBody.message === 'Two-factor authentication required') {
      const { supportedMethods, authenticationOptions } = responseBody;
      // `open` only returns nothing when the prompt is already open
      const { code, type } = (await prompt2fa.open({ supportedMethods, authenticationOptions }))!;
      headers[TwoFactorAuthenticationHeader] = `${type} ${code}`;
      response = await fetchLegalDocument();
      return handleResponse(response, false);
    } else {
      throw createError(getErrorTypeFromHTTPCode(response.status), { message: responseBody.message });
    }
  };

  // First fetch, without 2FA
  const response = await fetchLegalDocument();
  const blob = await handleResponse(response, true);
  const filename = `${legalDocument.type}_${account.name}_${legalDocument.year}.pdf`;
  downloadBlob(blob, filename);
}

/**
 * Fetch a file from the REST service. Resolves with the response, so the body can be streamed.
 */
export async function fetchFromRESTService(
  url: string,
  { isAuthenticated = true, signal = undefined }: { isAuthenticated?: boolean; signal?: AbortSignal } = {},
): Promise<Response> {
  const fetchParams: RequestInit = { method: 'GET', signal };
  const accessToken = isAuthenticated && getFromLocalStorage(LOCAL_STORAGE_KEYS.ACCESS_TOKEN);
  if (accessToken) {
    fetchParams.headers = { Authorization: `Bearer ${accessToken}` };
  }

  let response;
  try {
    response = await fetch(url, fetchParams);
  } catch (e) {
    if (signal?.aborted) {
      throw e;
    }
    throw createError(ERROR.NETWORK);
  }

  if (!response?.ok) {
    const content = response && (await response.text());
    throw createError(ERROR.UNKNOWN, { message: content });
  }

  return response;
}

/**
 * Fetch a CSV file, usually from the REST service
 */
export async function fetchCSVFileFromRESTService(url: string, filename: string, { isAuthenticated = true } = {}) {
  const response = await fetchFromRESTService(url, { isAuthenticated });
  const content = await response.text();
  return exportFile('text/csv;charset=utf-8', `${filename}.csv`, content);
}

export function getGithubRepos(accessToken: string | string[]) {
  return fetch('/api/github-repositories', {
    headers: { Authorization: `Bearer ${accessToken}` },
  }).then(checkResponseStatus);
}

export function sendContactMessage(body: object) {
  return fetch('/api/contact/send-message', {
    method: 'POST',
    headers: {
      ...addAuthTokenToHeader(),
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  }).then(checkResponseStatus);
}

export function searchDocs(query: string) {
  return fetch(`/api/docs/search?query=${query}`).then(checkResponseStatus);
}
