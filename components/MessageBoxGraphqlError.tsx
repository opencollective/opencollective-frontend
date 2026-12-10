import React from 'react';
import { useIntl } from 'react-intl';

import { formatErrorMessage, getErrorFromGraphqlException } from '../lib/errors';

import MessageBox from './MessageBox';

/**
 * A `MessageBox` specialized to display GraphQL errors.
 * Accepts all props from `MessageBox`.
 */
type MessageBoxGraphqlErrorProps = { error: unknown } & Partial<
  Omit<React.ComponentProps<typeof MessageBox>, 'children'>
>;

const MessageBoxGraphqlError = ({ error, ...props }: MessageBoxGraphqlErrorProps) => {
  const intl = useIntl();
  return (
    <MessageBox type="error" withIcon {...props}>
      {formatErrorMessage(intl, getErrorFromGraphqlException(error))}
    </MessageBox>
  );
};

export default MessageBoxGraphqlError;
