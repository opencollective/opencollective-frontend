import React from 'react';
import { truncate } from 'lodash-es';

import { ContributionTypes } from '../../lib/constants/contribution-types';
import { getCollectivePageRoute } from '../../lib/url-helpers';

import Link from '../Link';
import StyledLink from '../StyledLink';

import type { CardContributors, ContributeCardOverrides } from './Contribute';
import Contribute from './Contribute';

type ContributeProjectProps = ContributeCardOverrides & {
  collective: NonNullable<Parameters<typeof getCollectivePageRoute>[0]>;
  project: {
    slug: string;
    name: string;
    description?: string;
    isArchived?: boolean;
    backgroundImageUrl?: string;
    contributors?: CardContributors;
    stats?: { backers?: { all?: number } };
  };
};

/**
 * A contribute card specialized to display a Project.
 */
const ContributeProject = ({ collective, project, ...props }: ContributeProjectProps) => {
  const description = truncate(project.description, { length: 100 });
  return (
    <Contribute
      route={`${getCollectivePageRoute(collective)}/projects/${project.slug}`}
      type={project.isArchived ? ContributionTypes.ARCHIVED_PROJECT : ContributionTypes.PROJECT}
      contributors={project.contributors}
      stats={project.stats?.backers}
      image={project.backgroundImageUrl}
      title={
        <StyledLink as={Link} color="black.800" href={`/${collective.slug}/projects/${project.slug}`}>
          {project.name}
        </StyledLink>
      }
      {...props}
    >
      {description}
    </Contribute>
  );
};

export default ContributeProject;
