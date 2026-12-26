import React from 'react';
import type { DocumentNode } from 'graphql';
import { FormattedMessage } from 'react-intl';

import { NAVBAR_HEIGHT } from '../collective-navbar';
import HTMLContent, { isEmptyHTMLValue } from '../HTMLContent';
import type { InlineEditFieldRenderProps } from '../InlineEditField';
import InlineEditField from '../InlineEditField';
import RichTextEditor from '../RichTextEditor';
import StyledButton from '../StyledButton';

/**
 * Displays the tier long description on the page, with an optional form to edit it
 * if user is allowed to do so.
 */
type TierLongDescriptionProps = {
  tier: { longDescription?: string | null };
  editMutation: DocumentNode;
  canEdit?: boolean | null;
} & Omit<React.ComponentProps<typeof InlineEditField>, 'values' | 'mutation' | 'canEdit' | 'children'>;

const TierLongDescription = ({ tier, editMutation, canEdit, ...inlineEditFieldProps }: TierLongDescriptionProps) => {
  return (
    <InlineEditField mutation={editMutation} values={tier} canEdit={canEdit} {...inlineEditFieldProps}>
      {({ isEditing, value, setValue, enableEditor, setUploading }: InlineEditFieldRenderProps) => {
        if (isEditing) {
          return (
            <RichTextEditor
              defaultValue={value as string | undefined} // The edited field is a string (see `InlineEditField`)
              onChange={e => setValue(e.target.value)}
              withStickyToolbar
              toolbarTop={NAVBAR_HEIGHT}
              toolbarOffsetY={-30}
              setUploading={setUploading}
              kind="TIER_LONG_DESCRIPTION"
            />
          );
        } else if (isEmptyHTMLValue(tier.longDescription)) {
          return !canEdit ? null : (
            <StyledButton buttonSize="large" onClick={enableEditor} data-cy="Btn-Add-longDescription">
              <FormattedMessage id="TierPage.AddLongDescription" defaultMessage="Add a rich description" />
            </StyledButton>
          );
        } else {
          return <HTMLContent content={tier.longDescription} data-cy="longDescription" />;
        }
      }}
    </InlineEditField>
  );
};

export default TierLongDescription;
