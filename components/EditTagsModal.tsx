import React from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { Form, Formik } from 'formik';
import { FormattedMessage } from 'react-intl';

import { IGNORED_TAGS } from '../lib/constants/collectives';
import { gql } from '../lib/graphql/helpers';
import type {
  EditAccountFromPageMutation,
  EditAccountFromPageMutationVariables,
  TagStatsQuery,
  TagStatsQueryVariables,
} from '../lib/graphql/types/v2/graphql';

import { editAccountFromPageMutation } from './collective-page/graphql/mutations';
import { toast } from './ui/useToast';
import CollectiveTagsInput from './CollectiveTagsInput';
import { Flex } from './Grid';
import MessageBox from './MessageBox';
import StyledButton from './StyledButton';
import StyledInputFormikField from './StyledInputFormikField';
import StyledModal, { ModalBody, ModalFooter, ModalHeader } from './StyledModal';

const tagStatsQuery = gql`
  query TagStats($host: AccountReferenceInput) {
    tagStats(host: $host, limit: 5) {
      nodes {
        id
        tag
      }
    }
  }
`;

type EditTagsModalProps = {
  collective: {
    id: number | string;
    tags?: string[];
    host?: { slug?: string };
  };
  onClose: () => void;
};

export default function EditTagsModal({ collective, onClose }: EditTagsModalProps) {
  const [editTags, { loading }] = useMutation<EditAccountFromPageMutation, EditAccountFromPageMutationVariables>(
    editAccountFromPageMutation,
    {
      // The collective page uses the v1 API, so its cache is not updated by this v2 mutation
      refetchQueries: ['CollectivePage'],
      awaitRefetchQueries: true,
    },
  );

  const { data: { tagStats } = { tagStats: null } } = useQuery<TagStatsQuery, TagStatsQueryVariables>(tagStatsQuery, {
    variables: { ...(collective.host?.slug ? { host: { slug: collective.host.slug } } : {}) },
  });

  const initialValues = {
    tags: collective.tags,
  };

  const submit = async (values: typeof initialValues) => {
    const { tags } = values;
    try {
      const variables = {
        account: {
          legacyId: Number(collective.id),
          tags: tags,
        },
      };

      await editTags({ variables });
    } catch (e) {
      toast({
        variant: 'error',
        message: (
          <FormattedMessage
            defaultMessage="Error submiting form: {error}"
            id="FAV3Ng"
            values={{
              error: (e as Error).message,
            }}
          />
        ),
      });
      return;
    }
    toast({
      variant: 'success',
      message: <FormattedMessage defaultMessage="Successfully updated tags" id="8CJ2DZ" />,
    });
    handleClose();
  };

  const handleClose = () => {
    onClose?.();
  };

  return (
    <StyledModal maxWidth="500px" onClose={handleClose}>
      <Formik initialValues={initialValues} onSubmit={submit}>
        {formik => (
          <Form onSubmit={formik.handleSubmit}>
            {/* A hack to disable automatic focus from Formik on the tags input.  */}
            {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
            <div tabIndex={0} />
            <ModalHeader onClose={handleClose} hideCloseIcon={true}>
              <FormattedMessage defaultMessage="Edit tags" id="ulp3g5" />
            </ModalHeader>
            <ModalBody mb={0}>
              <StyledInputFormikField
                name="tags"
                htmlFor="tags"
                labelProps={{ fontWeight: 500, fontSize: '14px', lineHeight: '17px' }}
              >
                {({ field }) => {
                  return (
                    <CollectiveTagsInput
                      {...field}
                      defaultValue={formik.values.tags}
                      onChange={tags => {
                        formik.setFieldValue(
                          'tags',
                          tags.map(t => t.value.toLowerCase()),
                        );
                      }}
                      suggestedTags={tagStats?.nodes
                        ?.flatMap(node => (node ? [node.tag] : []))
                        .filter(tag => !(IGNORED_TAGS as readonly string[]).includes(tag))}
                    />
                  );
                }}
              </StyledInputFormikField>
              <MessageBox type="info" mt={3}>
                <FormattedMessage
                  id="collective.tags.info"
                  defaultMessage="Tags help you improve your group’s discoverability and connect with similar initiatives across the world."
                />
              </MessageBox>
            </ModalBody>
            <ModalFooter isFullWidth>
              <Flex justifyContent="flex-start" flexWrap="wrap" gap="16px">
                <StyledButton
                  minWidth={132}
                  buttonStyle="primary"
                  loading={loading}
                  disabled={!formik.dirty}
                  type="submit"
                >
                  <FormattedMessage id="save" defaultMessage="Save" />
                </StyledButton>
                <StyledButton
                  minWidth={132}
                  buttonStyle="secondary"
                  disabled={loading}
                  type="button"
                  onClick={handleClose}
                >
                  <FormattedMessage id="actions.cancel" defaultMessage="Cancel" />
                </StyledButton>
              </Flex>
            </ModalFooter>
          </Form>
        )}
      </Formik>
    </StyledModal>
  );
}
