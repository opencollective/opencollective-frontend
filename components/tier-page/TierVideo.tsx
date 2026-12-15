import React from 'react';
import type { DocumentNode } from 'graphql';
import dynamic from 'next/dynamic';

import type { InlineEditFieldRenderProps } from '../InlineEditField';
import InlineEditField from '../InlineEditField';
import VideoPlayer from '../VideoPlayer';

// Dynamically load heavy inputs only if user can edit the page
const VideoLinkerBox = dynamic(() => import(/* webpackChunkName: 'VideoLinkerBox' */ '../VideoLinkerBox'));

/**
 * Displays the video on the page, with an optional form to edit it
 * if user is allowed to do so.
 */
type TierVideoProps = {
  tier: { videoUrl?: string | null };
  editMutation: DocumentNode;
  canEdit?: boolean | null;
} & Omit<React.ComponentProps<typeof InlineEditField>, 'values' | 'mutation' | 'canEdit' | 'children'>;

const TierVideo = ({ tier, editMutation, canEdit, ...inlineEditFieldProps }: TierVideoProps) => {
  return (
    <InlineEditField
      values={tier}
      mutation={editMutation}
      canEdit={canEdit}
      showEditIcon={Boolean(tier.videoUrl)}
      buttonsMinWidth={150}
      {...inlineEditFieldProps}
    >
      {({ isEditing, value, setValue, enableEditor, disableEditor }: InlineEditFieldRenderProps) => {
        if (isEditing || (!value && canEdit)) {
          return (
            <VideoLinkerBox
              url={value as string | undefined} // The edited field is a string (see `InlineEditField`)
              // `VideoLinkerBox` clears the video with `null`, which `setValue` (typed as taking a string) receives as-is
              onChange={setValue as (url: string | null) => void}
              isEditing={isEditing}
              setEditing={isEditing ? disableEditor : enableEditor}
            />
          );
        } else {
          return value ? <VideoPlayer url={value as string} /> : null;
        }
      }}
    </InlineEditField>
  );
};

export default TierVideo;
