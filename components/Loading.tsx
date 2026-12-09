import React from 'react';

import LoadingGrid from '../components/LoadingGrid';

import { Flex } from './Grid';

const Loading = (props: React.ComponentProps<typeof Flex>) => {
  return (
    <div className="Loading" data-testid="loading-grid">
      <Flex justifyContent={['center', 'center', 'flex-start']} flexWrap="wrap" {...props}>
        <Flex py={3} width={1} justifyContent="center">
          <LoadingGrid />
        </Flex>
      </Flex>
    </div>
  );
};

export default Loading;
