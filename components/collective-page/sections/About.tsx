import React from 'react';
import dynamic from 'next/dynamic';
import type { IntlShape } from 'react-intl';
import { defineMessages, FormattedMessage } from 'react-intl';

import { CollectiveType } from '@/lib/constants/collectives';
import injectIntl from '@/lib/injectIntl';

import Container from '../../Container';
import { Flex } from '../../Grid';
import HTMLContent, { isEmptyHTMLValue } from '../../HTMLContent';
import InlineEditField from '../../InlineEditField';
import LoadingPlaceholder from '../../LoadingPlaceholder';
import MessageBox from '../../MessageBox';
import type RichTextEditorComponent from '../../RichTextEditor';
import StyledButton from '../../StyledButton';
import { Span } from '../../Text';
import ContainerSectionContent from '../ContainerSectionContent';
import { editAccountLongDescriptionMutation } from '../graphql/mutations';

// Dynamically load RichTextEditor to download it only if user can edit the page
const RichTextEditorLoadingPlaceholder = () => <LoadingPlaceholder height={400} />;
// Typed with the props JSX accepts, where `defaultProps` make their keys optional
const RichTextEditor = dynamic<
  React.JSX.LibraryManagedAttributes<
    typeof RichTextEditorComponent,
    React.ComponentProps<typeof RichTextEditorComponent>
  >
>(() => import('../../RichTextEditor'), {
  loading: RichTextEditorLoadingPlaceholder,
  ssr: false, // No need for SSR as user needs to be logged in
});

const messages = defineMessages({
  placeholder: {
    id: 'CollectivePage.AddLongDescription',
    defaultMessage: 'Add description',
  },
});

// The collective page reads from the v1 cache, so refetch it after the v2 mutation
const editLongDescriptionMutationOptions = { refetchQueries: ['CollectivePage'], awaitRefetchQueries: true };

/**
 * About section category with editable description
 */
type SectionAboutProps = {
  collective: { id: number; type: string; name: string; longDescription?: string | null; isArchived?: boolean };
  canEdit?: boolean;
  /** Injected by `injectIntl` */
  intl: IntlShape;
};

const SectionAbout = ({ collective, canEdit, intl }: SectionAboutProps) => {
  const isEmptyDescription = isEmptyHTMLValue(collective.longDescription);
  const isCollective = collective.type === CollectiveType.COLLECTIVE;
  const isFund = collective.type === CollectiveType.FUND;
  canEdit = collective.isArchived ? false : canEdit;

  return (
    <ContainerSectionContent px={2} pb={5}>
      <Container width="100%" maxWidth={700} margin="0 auto" mt={4}>
        <InlineEditField
          mutation={editAccountLongDescriptionMutation}
          mutationOptions={editLongDescriptionMutationOptions}
          values={collective}
          field="longDescription"
          canEdit={canEdit}
          topEdit={-20}
          showEditIcon={!isEmptyDescription}
          formatBeforeSubmit={(v: string) => (isEmptyHTMLValue(v) ? null : v)}
          prepareVariables={(collective: { id: number }, longDescription: string) => ({
            account: {
              legacyId: collective.id,
              longDescription: isEmptyHTMLValue(longDescription) ? null : longDescription,
            },
          })}
        >
          {({
            isEditing,
            value,
            setValue,
            enableEditor,
            setUploading,
          }: {
            isEditing: boolean;
            value?: string;
            setValue: (draft: string) => void;
            enableEditor: () => void;
            setUploading?: (uploading: boolean) => void;
          }) => {
            if (isEditing) {
              return (
                <RichTextEditor
                  kind="ACCOUNT_LONG_DESCRIPTION"
                  defaultValue={collective.longDescription ?? undefined}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setValue(e.target.value)}
                  placeholder={intl.formatMessage(messages.placeholder)}
                  toolbarTop={[56, 64]}
                  toolbarBackgroundColor="#F7F8FA"
                  withStickyToolbar
                  videoEmbedEnabled
                  autoFocus
                  setUploading={setUploading}
                />
              );
            } else if (isEmptyDescription) {
              return (
                <Flex justifyContent="center">
                  {canEdit ? (
                    <Flex flexDirection="column" alignItems="center">
                      {isCollective && !isFund && (
                        <MessageBox type="info" withIcon fontStyle="italic" fontSize="14px" mb={4}>
                          <FormattedMessage
                            id="SectionAbout.Why"
                            defaultMessage="Tell your story and explain your purpose."
                          />
                        </MessageBox>
                      )}
                      <StyledButton buttonSize="large" onClick={enableEditor}>
                        <FormattedMessage id="CollectivePage.AddLongDescription" defaultMessage="Add description" />
                      </StyledButton>
                    </Flex>
                  ) : (
                    <Span color="black.500" fontStyle="italic">
                      <FormattedMessage
                        id="SectionAbout.MissingDescription"
                        defaultMessage="{collectiveName} hasn't provided this information yet."
                        values={{ collectiveName: collective.name }}
                      />
                    </Span>
                  )}
                </Flex>
              );
            } else {
              return <HTMLContent content={value} data-cy="longDescription" />;
            }
          }}
        </InlineEditField>
      </Container>
    </ContainerSectionContent>
  );
};

export default React.memo(injectIntl(SectionAbout));
