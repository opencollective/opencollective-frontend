import React from 'react';
import { useMutation } from '@apollo/client';
import type { Accept, FileRejection } from 'react-dropzone';
import { useIntl } from 'react-intl';
import { v4 as uuid } from 'uuid';

import { useToast } from '../../components/ui/useToast';

import { canUseMockImageUpload, mockImageUpload } from '../api';
import { i18nGraphqlException } from '../errors';
import { gql } from '../graphql/helpers';
import type {
  UploadedFileKind,
  UploadFileInput as GraphQLUploadFileInput,
  UploadFileMutation,
  UploadFileMutationVariables,
  UploadFileResult,
} from '../graphql/types/v2/graphql';

import { getMessageForRejectedDropzoneFiles } from './useImageUploader';

const uploadFileMutation = gql`
  mutation UploadFile($files: [UploadFileInput!]!) {
    uploadFile(files: $files) {
      file {
        id
        url
        name
        type
        size
      }
      parsingResult {
        success
        message
        expense {
          confidence
          description
          date
          amount {
            valueInCents
            currency
            exchangeRate {
              value
              fromCurrency
              toCurrency
              date
              source
              isApproximate
            }
          }
          items {
            description
            incurredAt
            url
            amount {
              valueInCents
              currency
            }
          }
        }
      }
    }
  }
`;

type useGraphQLFileUploaderProps = {
  onSuccess?: (result: UploadFileResult[]) => void;
  onReject?: (message: string | string[]) => void;
  mockImageGenerator?: () => string;
  isMulti?: boolean;
  accept?: Accept;
  minSize?: number;
  maxSize?: number;
};

export const useGraphQLFileUploader = ({
  onSuccess = undefined,
  onReject = undefined,
  mockImageGenerator = undefined,
  isMulti = true,
  accept = undefined,
  minSize = undefined,
  maxSize = undefined,
}: useGraphQLFileUploaderProps) => {
  const [isUploading, setIsUploading] = React.useState(false);
  const [callUploadFile] = useMutation<UploadFileMutation, UploadFileMutationVariables>(uploadFileMutation);
  const { toast } = useToast();
  const intl = useIntl();

  // A helper to make sure we always show the error somewhere
  const reportErrorMessage = React.useCallback(
    (errorMsg: string) => {
      if (onReject) {
        onReject(isMulti ? [errorMsg] : errorMsg);
      } else {
        toast({ variant: 'error', message: errorMsg });
      }
    },
    [onReject],
  );

  return {
    isUploading,
    uploadFile: React.useCallback(
      async (input: UploadFileInput | UploadFileInput[], rejections: FileRejection[] = []) => {
        if (rejections?.length > 0) {
          // Callers that pass rejections also set `accept`
          reportErrorMessage(getMessageForRejectedDropzoneFiles(intl, rejections, accept!, { minSize, maxSize }));
          return;
        }

        const allInputs = Array.isArray(input) ? input : [input];
        if (allInputs.length === 0) {
          return;
        }

        setIsUploading(true);
        try {
          let result: Awaited<ReturnType<typeof callUploadFile>>;
          if (mockImageGenerator && canUseMockImageUpload()) {
            result = {
              data: {
                uploadFile: await Promise.all(
                  allInputs.map(async () => {
                    const imageUrl = await mockImageUpload(mockImageGenerator);
                    return { file: { id: uuid(), url: imageUrl, type: 'image/png' }, parsingResult: null };
                  }),
                ),
              },
            };
          } else {
            // The string `kind` values are the ones of the `UploadedFileKind` enum
            result = await callUploadFile({ variables: { files: allInputs as UploadFileMutationVariables['files'] } });
          }

          if (result.errors) {
            throw result.errors;
          }

          // The mutation selects the fields read by the callbacks, not all those of `UploadFileResult` (e.g. no `publicId`)
          onSuccess?.(result.data!.uploadFile as UploadFileResult[]);
        } catch (e) {
          reportErrorMessage(i18nGraphqlException(intl, e)!); // Only `null` without an error
        } finally {
          setIsUploading(false);
        }
      },
      [onSuccess, onReject, mockImageGenerator, isMulti],
    ),
  };
};

type UploadFileInput = Pick<GraphQLUploadFileInput, 'parseDocument'> & {
  file: File; // The `Upload` scalar is not typed
  kind: UploadedFileKind | `${UploadedFileKind}`;
};
