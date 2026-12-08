export { gql, gql as gqlV1 } from '@apollo/client';

/** To pass as a context to your query/mutation to use API v1 */
export const API_V1_CONTEXT = { apiVersion: '1' };

/** To pass as a context to use API v2 where the caller picks the version (v2 is the default of the client) */
export const API_V2_CONTEXT = { apiVersion: '2' };
