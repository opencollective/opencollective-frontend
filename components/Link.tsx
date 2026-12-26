import React, { useMemo } from 'react';
import { BookText } from 'lucide-react';
import NextLink, { type LinkProps as NextLinkProps } from 'next/link'; // eslint-disable-line no-restricted-imports
import { Scrollchor } from 'react-scrollchor';

import { cn } from '@/lib/utils';

const constructRoutePath = (href: string | NextLinkProps['href']) => {
  if (typeof href === 'string') {
    return href;
  } else if (href) {
    return href.pathname;
  } else {
    return '';
  }
};

/** Removes the tabs and line breaks from the path: browsers ignore them */
const cleanHref = (href: NextLinkProps['href']): NextLinkProps['href'] => {
  if (typeof href === 'string') {
    return href.replace(/[\t\r\n]/g, '');
  } else {
    return href?.pathname ? { ...href, pathname: href.pathname.replace(/[\t\r\n]/g, '') } : href;
  }
};

type LinkProps = {
  children: React.ReactNode;
  tabIndex?: number;
  href?: string | NextLinkProps['href'];
  target?: string;
  animate?: React.ComponentProps<typeof Scrollchor>['animate'];
  className?: string;
  title?: string;
  onClick?: React.MouseEventHandler<HTMLAnchorElement>;
  openInNewTab?: boolean;
  'data-cy'?: string;
  innerRef?: any;
  // TODO: remove "any" when we get rid of StyledLink using styled-components "as" prop
  as?: string | NextLinkProps['as'] | any;
  $isActive?: boolean;
} & NextLinkProps;

const Link = ({ href, children, className, openInNewTab, innerRef, onClick, title, ...props }: LinkProps) => {
  const route = href ? constructRoutePath(href) : undefined;
  const isIframe = useMemo(() => typeof window !== 'undefined' && window.self !== window.top, []);

  if (route?.startsWith('#')) {
    const afterAnimate = () => {
      if (window.history) {
        history.pushState({ ...history.state, as: location.pathname + route }, '', route);
      }
    };
    return (
      <Scrollchor
        animate={props.animate}
        to={route.substring(1)}
        className={className}
        disableHistory={true}
        afterAnimate={afterAnimate}
        title={title}
      >
        {children}
      </Scrollchor>
    );
  } else {
    return (
      <NextLink
        href={cleanHref(href)}
        title={title}
        onClick={onClick}
        className={className}
        data-cy={props['data-cy']}
        {...props}
        {...(openInNewTab || isIframe ? { target: '_blank', rel: 'noopener noreferrer' } : null)}
        ref={innerRef}
      >
        {children}
      </NextLink>
    );
  }
};

export default React.forwardRef<typeof Link, LinkProps>((props, ref) => <Link innerRef={ref} {...props} />);

export const DocumentationLink = ({ href, children, className }: Omit<LinkProps, 'href'> & { href: string }) => {
  return (
    <Link
      href={href}
      openInNewTab
      className={cn(
        'inline-flex flex-wrap items-baseline gap-1 text-wrap text-primary underline hover:text-primary/80 [&>svg]:size-[0.8rem]',
        className,
      )}
    >
      <BookText /> {children}
    </Link>
  );
};
