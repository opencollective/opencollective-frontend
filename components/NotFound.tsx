import React from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import Router from 'next/router';
import { FormattedMessage } from 'react-intl';

import { Button } from './ui/Button';
import { ErrorFallbackLinks } from './ErrorFallbackLinks';
import { NotFoundIllustration } from './ErrorIllustrations';
import Link from './Link';

type NotFoundProps = {
  searchTerm?: string | null;
  showAltLinks?: boolean;
};

const NotFound = ({ searchTerm, showAltLinks = true }: NotFoundProps) => {
  return (
    <div
      data-cy="not-found"
      className="flex w-full flex-col items-center gap-6 overflow-x-clip px-4 py-2 text-center sm:gap-8"
    >
      <NotFoundIllustration />
      <div className="space-y-3">
        <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
          <FormattedMessage defaultMessage="Oops! Page not found" id="N7DKaT" />
        </h1>
        <p className="text-balance text-muted-foreground sm:text-lg">
          <FormattedMessage defaultMessage="We can't seem to find the page you are looking for" id="BbiuM/" />
        </p>
      </div>

      {searchTerm ? (
        <div className="flex max-w-full flex-wrap justify-center gap-3">
          <Button variant="outline" onClick={() => Router.back()}>
            <ArrowLeft className="h-4 w-4 shrink-0" />
            <FormattedMessage id="error.goBack" defaultMessage="Go back to the previous page" />
          </Button>
          <Button asChild className="max-w-full">
            <Link href={{ pathname: '/search', query: { q: searchTerm } }}>
              <Search className="h-4 w-4 shrink-0" />
              <span className="truncate">
                <FormattedMessage
                  id="notFound.search"
                  defaultMessage="Search for {term}"
                  values={{ term: <strong key="term">{searchTerm}</strong> }}
                />
              </span>
            </Link>
          </Button>
        </div>
      ) : showAltLinks ? (
        <div className="space-y-3">
          <p className="text-muted-foreground">
            <FormattedMessage defaultMessage="Here are some helpful links instead:" id="UTSapC" />
          </p>
          <ErrorFallbackLinks />
        </div>
      ) : null}
    </div>
  );
};

export default NotFound;
