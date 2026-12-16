module.exports = {
  projects: {
    default: {
      schema: 'lib/graphql/schemaV2.graphql',
      // Every gql document, so that unique-operation-name and unique-fragment-name can compare them
      documents: ['{components,lib,pages,test}/**/*.{js,jsx,ts,tsx}', '!lib/graphql/types/**'],
      extensions: {
        endpoints: {
          dev: 'http://localhost:3060/graphql/v2',
          prod: 'https://api.opencollective.com/graphql/v2',
        },
        pluckConfig: {
          globalGqlIdentifierName: 'gql',
          gqlMagicComment: 'GraphQLV2',
        },
      },
    },
  },
};
