import React from 'react';
import { get, has } from 'lodash-es';
import type { StaticImageData } from 'next/image';
import styled, { css } from 'styled-components';

import HeroBackgroundMask from '../../../public/static/images/collective-page/HeroBackgroundMask.svg';

export const BASE_HERO_WIDTH = 1368;
export const BASE_HERO_HEIGHT = 325;

type HeroBackgroundCollective = {
  settings?: Record<string, unknown>;
  backgroundImageUrl?: string;
};

const generateBackground = (theme: { colors: { primary: Record<string, string> } }) => {
  const color = theme.colors.primary[300];
  const gradient = `linear-gradient(10deg, ${theme.colors.primary[800]}, ${theme.colors.primary[300]})`;
  return `${gradient}, ${color}`;
};

const BackgroundImage = styled.img.attrs({ alt: '' })``;

export const StyledHeroBackground = styled.div<{
  isEditing?: boolean;
  isAlignedRight?: boolean;
  backgroundImage?: string;
}>`
  position: absolute;
  right: 0;
  top: 0;
  height: 100%;
  width: 100%;
  max-width: ${BASE_HERO_WIDTH}px; // Should match SVG's viewbox
  z-index: ${props => (props.isEditing ? 0 : -1)};
  overflow: hidden;

  img {
    margin: 0;
    user-select: none;
  }

  .reactEasyCrop_Image,
  ${BackgroundImage} {
    max-height: none;
    max-width: none;
  }

  ${props =>
    props.isAlignedRight &&
    css`
      .reactEasyCrop_Image,
      ${BackgroundImage} {
        top: 0;
        right: 0;
        min-height: 0;
        min-width: 0;
        left: unset;
        bottom: unset;
        position: absolute;
      }
    `}

  @supports (mask-size: cover) {
    background: ${props => generateBackground(props.theme)};
    background-repeat: no-repeat;
    background-size: 100%;

    mask: url(${(HeroBackgroundMask as StaticImageData).src}) no-repeat;
    mask-size: cover;

    -webkit-mask-position-x: 0;
    -webkit-mask-position-y: -120px;
    mask-position-x: 0;
    mask-position-y: -120px;

    @media (max-width: 900px) {
      mask-position-x: 20%;
      mask-position-y: -250px;
      -webkit-mask-position-x: 20%;
      -webkit-mask-position-y: -250px;
    }
  }
`;

export const DEFAULT_BACKGROUND_CROP = { x: 0, y: 0 };

export const getCrop = (collective: HeroBackgroundCollective): { x: number; y: number } => {
  return (
    (get(collective.settings, 'collectivePage.background.crop') as { x: number; y: number }) || DEFAULT_BACKGROUND_CROP
  );
};

export const getZoom = (collective: HeroBackgroundCollective): number => {
  return (get(collective.settings, 'collectivePage.background.zoom') as number) || 1;
};

export const getAlignedRight = (collective: HeroBackgroundCollective): boolean => {
  return get(collective.settings, 'collectivePage.background.isAlignedRight') as boolean;
};

/**
 * Wraps the logic to display the hero background. Fallsback on a white background if
 * css `mask` is not supported.
 */
const HeroBackground = ({ collective }: { collective: HeroBackgroundCollective }): React.JSX.Element => {
  const crop = getCrop(collective);
  const zoom = getZoom(collective);
  const isAlignedRight = getAlignedRight(collective);
  const hasBackgroundSettings = has(collective.settings, 'collectivePage.background');

  return (
    <StyledHeroBackground isAlignedRight={isAlignedRight}>
      {collective.backgroundImageUrl && (
        <BackgroundImage
          src={collective.backgroundImageUrl}
          style={
            hasBackgroundSettings
              ? { transform: `translate(${crop.x}px, ${crop.y}px) scale(${zoom})` }
              : { minWidth: '100%' }
          }
        />
      )}
    </StyledHeroBackground>
  );
};

/** @component */
export default HeroBackground;
