import React from 'react';

import Link from './Link';

type UserCompanyProps = { company?: string | null } & Omit<React.ComponentProps<typeof Link>, 'href' | 'children'>;

const UserCompany = ({ company, ...props }: UserCompanyProps) => {
  if (!company || company[0] !== '@') {
    return company;
  }

  // This could be used to generate malicious URLs.
  // By splitting on `/` we limit that risk.
  const companySlug = company.split('/')[0].slice(1);
  return (
    <Link href={`/${companySlug}`} {...props}>
      @{companySlug}
    </Link>
  );
};

export default UserCompany;
