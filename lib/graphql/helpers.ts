export { gql, gql as gqlV1 } from '@apollo/client';

/** To pass as a context to your query/mutation to use API v1 */
export const API_V1_CONTEXT = { apiVersion: '1' };
