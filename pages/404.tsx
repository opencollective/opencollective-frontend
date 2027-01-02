import React from 'react';
import { useRouter } from 'next/router';

import NotFound from '../components/NotFound';
import Page from '../components/Page';

// next.js export
// ts-unused-exports:disable-next-line
export default function Custom404() {
  const router = useRouter();

  return (
    <Page data-cy="error-page">
      <div className="py-12 md:py-16">
        <NotFound searchTerm={[router.query?.slug].flat()[0]} />
      </div>
    </Page>
  );
}
