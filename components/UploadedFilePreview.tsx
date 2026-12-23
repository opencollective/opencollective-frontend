import React from 'react';
import { Download } from '@styled-icons/feather/Download';
import { FileText } from '@styled-icons/feather/FileText';
import { max } from 'lodash-es';
import { FormattedMessage } from 'react-intl';
import { styled } from 'styled-components';

import { imagePreview } from '../lib/image-utils';
import { getFileExtensionFromUrl } from '../lib/url-helpers';
import { formatFileSize } from '@/lib/file-utils';

import PrivateInfoIcon from './icons/PrivateInfoIcon';
import Container from './Container';
import Image from './Image';
import Link from './Link';
import LoadingPlaceholder from './LoadingPlaceholder';
import Spinner from './Spinner';
import { fadeInDown } from './StyledKeyframes';
import StyledLink from './StyledLink';
import { P } from './Text';
const FileTextIcon = styled(FileText)`
  opacity: 1;
`;

const DownloadIcon = styled(Download)`
  position: absolute;
  opacity: 0;
`;

const CardContainer = styled(Container)<{ size?: number | number[] }>`
  position: relative;
  border-radius: 8px;
  padding: 4px;
  display: flex;
  justify-content: center;
  align-items: center;
  font-size: 12px;
  max-width: 100%;
  background: ${props => props.theme.colors.white.full};

  svg {
    transition: opacity 0.3s;
  }

  img {
    width: 100%;
    max-height: 100%;
    max-width: 100%;
    border-radius: 8px;
    @media (max-width: 40em) {
      object-fit: cover;
    }
  }
`;

const MainContainer = styled(Container)`
  text-align: center;
  cursor: pointer;
  &:hover ${CardContainer} {
    ${FileTextIcon} {
      opacity: 0.25;
    }
    ${DownloadIcon} {
      opacity: 1;
      animation: ${fadeInDown} 0.3s;
    }
  }
`;

const FileName = styled(P)`
  overflow: hidden;
  text-overflow: ellipsis;
`;

/**
 * To display the preview of a file uploaded on Open Collective.
 * Supports images and PDFs.
 */
type UploadedFilePreviewProps = Omit<React.ComponentProps<typeof CardContainer>, 'size'> & {
  isPrivate?: boolean;
  isLoading?: boolean;
  isDownloading?: boolean;
  url?: string | null;
  size?: number | number[];
  maxHeight?: number | string;
  alt?: string;
  fileName?: string | null;
  fileSize?: number | null;
  fileType?: string;
  showFileName?: boolean;
  border?: string;
  openFileViewer?: (url: string) => void;
};

const UploadedFilePreview = ({
  isPrivate = false,
  isLoading = false,
  isDownloading = false,
  url,
  size = 88,
  maxHeight = undefined,
  alt = 'Uploaded file preview',
  fileName = undefined,
  fileSize = undefined,
  fileType = undefined,
  showFileName = undefined,
  border,
  openFileViewer = undefined,
  ...props
}: UploadedFilePreviewProps) => {
  let content;
  const fileExtension = getFileExtensionFromUrl(url);
  const isText =
    ['csv', 'txt'].includes(fileExtension as string) || fileType === 'text/csv' || fileType === 'text/plain';
  const isPdf = fileExtension === 'pdf' || fileType === 'application/pdf';

  if (isLoading) {
    content = <LoadingPlaceholder borderRadius={8} />;
  } else if (isDownloading) {
    content = <Spinner size="50%" />;
  } else if (isPrivate) {
    content = (
      <PrivateInfoIcon size="60%" className="mx-auto text-slate-200">
        <FormattedMessage id="Attachment.Private" defaultMessage="This attachment is private" />
      </PrivateInfoIcon>
    );
  } else if (!url && props.onClick) {
    content = (
      <React.Fragment>
        <FileTextIcon className="text-neutral-300" size="60%" />
        <DownloadIcon className="text-neutral-400" size="30%" />
      </React.Fragment>
    );
  } else if (!url) {
    content = <FileText className="text-neutral-300" size="60%" />;
  } else if (isText) {
    content = <FileTextIcon className="text-neutral-300" size="60%" />;
  } else if (isPdf) {
    content = <Image src="/static/images/mime-pdf.png" width={244} height={289} alt={alt || fileName || 'PDF file'} />;
  } else {
    const resizeWidth = Array.isArray(size) ? max(size) : size;
    content = (
      <img src={imagePreview(url, null, { width: resizeWidth }) ?? undefined} alt={(alt || fileName) ?? undefined} />
    );
  }

  const getContainerAttributes = () => {
    if (isPrivate || !url) {
      return { as: 'div' };
    } else if (!openFileViewer) {
      return { href: url, target: '_blank', rel: 'noopener noreferrer', as: url.startsWith('/') ? Link : StyledLink };
    } else {
      return {
        as: 'div',
        role: 'button',
        tabIndex: 0,
        onClick: (e: React.SyntheticEvent) => {
          e.stopPropagation();
          openFileViewer(url);
        },
        onKeyDown: (e: React.KeyboardEvent) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            openFileViewer(url);
          }
        },
      };
    }
  };

  return (
    <MainContainer color="black.700" {...props} maxWidth={size} {...getContainerAttributes()}>
      <CardContainer
        size={size}
        maxHeight={maxHeight}
        title={fileName ?? undefined}
        border={border ?? '1px solid'}
        borderColor={border ? undefined : 'black.300'}
      >
        {content}
      </CardContainer>
      {showFileName && (
        <Container mt="4px" maxWidth={size || 100} textAlign="left" px={1}>
          {isLoading ? (
            <LoadingPlaceholder height={12} />
          ) : fileName ? (
            <FileName fontSize="13px" fontWeight="700">
              {fileName}
            </FileName>
          ) : (
            <P fontStyle="italic" fontSize="13px">
              <FormattedMessage id="File.NoFilename" defaultMessage="No filename" />
            </P>
          )}
          {fileSize && (
            <P mt="2px" fontSize="11px" lineHeight="16px" color="black.600" fontWeight="400">
              {formatFileSize(fileSize)}
            </P>
          )}
        </Container>
      )}
    </MainContainer>
  );
};

export default UploadedFilePreview;
