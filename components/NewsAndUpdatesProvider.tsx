import React, { useContext, useState } from 'react';

type NewsAndUpdatesContextValue = {
  showNewsAndUpdates?: boolean;
  setShowNewsAndUpdates: React.Dispatch<React.SetStateAction<boolean>>;
};

const NewsAndUpdatesContext = React.createContext<NewsAndUpdatesContextValue>({
  setShowNewsAndUpdates: () => {},
});

const NewsAndUpdatesProvider = ({ children }: { children: React.ReactNode }) => {
  const [showNewsAndUpdates, setShowNewsAndUpdates] = useState(false);

  const context = {
    showNewsAndUpdates,
    setShowNewsAndUpdates,
  };

  return <NewsAndUpdatesContext.Provider value={context}>{children}</NewsAndUpdatesContext.Provider>;
};

export const useNewsAndUpdates = () => {
  return useContext(NewsAndUpdatesContext);
};

export const withNewsAndUpdates = <P extends object>(
  WrappedComponent: React.ComponentType<P> & { getInitialProps?: (context: unknown) => unknown },
) => {
  const WithNewsAndUpdates = (props: Partial<P>) => (
    <NewsAndUpdatesContext.Consumer>
      {context => <WrappedComponent {...(context as P)} {...(props as P)} />}
    </NewsAndUpdatesContext.Consumer>
  );

  WithNewsAndUpdates.getInitialProps = WrappedComponent.getInitialProps;
  return WithNewsAndUpdates;
};

export default NewsAndUpdatesProvider;
