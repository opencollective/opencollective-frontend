'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { throttle } from 'lodash-es';
import type { ComponentProps } from 'react';
import { FormattedMessage } from 'react-intl';
import { Document, Page, pdfjs } from 'react-pdf';
import { styled } from 'styled-components';

// pdf.js only calls `Promise.withResolvers` when loading a document, so the polyfill can load after react-pdf
import '../lib/promise-with-resolvers-polyfill';

import Container from './Container';
import { getI18nLink } from './I18nFormatters';
import Loading from './Loading';

import 'react-pdf/dist/esm/Page/TextLayer.css';
import 'react-pdf/dist/esm/Page/AnnotationLayer.css';

// The worker is served from a fixed URL with a one-day cache: the version query makes a react-pdf upgrade fetch
// the matching worker instead of a cached one, which pdf.js would refuse.
pdfjs.GlobalWorkerOptions.workerSrc = `/static/scripts/pdf.worker.min.mjs?v=${pdfjs.version}`;

const DocumentContainer = styled.div`
  .pdf-page {
    margin-bottom: 16px;
  }
`;

const options: ComponentProps<typeof Document>['options'] = {
  cMapUrl: `/static/cmaps/`,
  cMapPacked: true,
  isEvalSupported: false,
};

interface PDFViewerProps {
  pdfUrl: string;
  contentWrapperRef: React.RefObject<HTMLDivElement>;
  loading?: React.ReactNode;
  limitToPageWidth?: boolean;
  errorTextColor?: string;
  onLoadSuccess?: (pdfDetails: { numPages: number }) => void;
  onLoadError?: (error: Error) => void;
}

const PDFViewerContent = ({
  pdfUrl,
  contentWrapperRef,
  errorTextColor = 'white.full',
  limitToPageWidth = true,
  ...props
}: PDFViewerProps) => {
  const [numPages, setNumPages] = useState<number | null>(null);
  const [wrapperWidth, setWrapperWidth] = useState(0);
  const [pageWidth, setPageWidth] = useState(0);

  const throttledSetWrapperWidth = useCallback(
    throttle(w => {
      setWrapperWidth(w);
    }, 500),
    [],
  );

  useEffect(() => {
    const resizeObserver = new ResizeObserver(entries => {
      for (const entry of entries) {
        throttledSetWrapperWidth(entry.target.clientWidth);
      }
    });

    resizeObserver.observe(contentWrapperRef.current);

    return () => {
      resizeObserver.disconnect();
    };
  }, []);

  return (
    <DocumentContainer>
      <Document
        file={pdfUrl}
        loading={<Loading />}
        options={options}
        error={
          <Container color={errorTextColor} fontSize="16px" p={4}>
            <FormattedMessage defaultMessage="Failed to load PDF file." id="PDFViewer.error" />{' '}
            <FormattedMessage
              defaultMessage="<Link>Click here</Link> to open the file in a new tab."
              id="PDFViewer.errorLink"
              values={{ Link: getI18nLink({ href: pdfUrl, openInNewTab: true }) }}
            />
          </Container>
        }
        {...props}
        onLoadSuccess={pdfDetails => {
          setNumPages(pdfDetails.numPages);
          props.onLoadSuccess?.(pdfDetails);
        }}
      >
        {Array.from(new Array(numPages ?? 1), (el, index) => (
          <Page
            className="pdf-page"
            pageNumber={index + 1}
            key={`page_${index + 1}`}
            loading={null}
            onLoadSuccess={page => {
              if (page._pageIndex === 0) {
                // Use first page's width as default page width
                // and set it to 1.5 times of original width
                // to make it more readable
                setPageWidth(page.originalWidth * 1.5);
              }
            }}
            width={limitToPageWidth ? Math.min(wrapperWidth, pageWidth) : wrapperWidth}
          />
        ))}
      </Document>
    </DocumentContainer>
  );
};

/**
 * Remount the viewer when the URL changes (e.g. when browsing attachments in `FilesViewerModal`). react-pdf@9's
 * `<Document>` can otherwise commit a previous document that it has already destroyed when switching files
 * quickly, making `<Page>` crash with "Cannot read properties of null (reading 'sendWithPromise')". It also
 * resets the page count and width computed for the previous file.
 */
const PDFViewer = (props: PDFViewerProps) => <PDFViewerContent key={props.pdfUrl} {...props} />;

export default PDFViewer;
