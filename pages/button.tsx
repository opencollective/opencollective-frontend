import React from 'react';
import type { NextPageContext } from 'next';
import styled, { createGlobalStyle } from 'styled-components';

/**
 * This circumvents an issue introduced with Tailwind where the body overflow-y is always set to
 * 'scroll', which we want to avoid for this button page.
 */
const GlobalStyle = createGlobalStyle`
  body {
    overflow-y: hidden;
  }
`;

const CollectButton = styled.div<{ color?: string; verb?: string }>`
  background-color: transparent;
  background-image: ${({ color, verb }) => `url(/static/images/buttons/${verb}-button-${color}.svg)`};
  background-repeat: no-repeat;
  cursor: pointer;
  display: block;
  float: left;
  height: 50px;
  margin: 0;
  overflow: hidden;
  padding: 0;
  width: ${({ verb }) => (verb === 'contribute' ? '338px' : '300px')};

  &:hover {
    background-position: 0 -50px;
  }

  &:active {
    background-position: 0 -100px;
  }

  &:focus {
    outline: 0;
  }
`;

type ButtonPageProps = { color?: string; collectiveSlug?: string; verb?: string };

const BUTTON_VERBS = ['donate', 'contribute'];

class ButtonPage extends React.Component<ButtonPageProps> {
  static getInitialProps({ query: { color, collectiveSlug, verb }, res }: NextPageContext) {
    // Allow to be embedded as Iframe everywhere
    if (res) {
      res.removeHeader('X-Frame-Options');
    }
    // Only known colors and verbs are used for the button image
    return {
      color: color === 'blue' ? 'blue' : 'white',
      collectiveSlug,
      verb: typeof verb === 'string' && BUTTON_VERBS.includes(verb) ? verb : 'donate',
    };
  }

  render() {
    const { color = 'white', collectiveSlug, verb = 'donate' } = this.props;

    return (
      <React.Fragment>
        <GlobalStyle />
        <a target="_blank" rel="noopener noreferrer" href={`https://opencollective.com/${collectiveSlug}/${verb}`}>
          <CollectButton color={color} verb={verb} />
        </a>
      </React.Fragment>
    );
  }
}

// next.js export
// ts-unused-exports:disable-next-line
export default ButtonPage;
