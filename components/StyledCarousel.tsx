import React, { useState } from 'react';
import { useSwipeable } from 'react-swipeable';
import { styled } from 'styled-components';

import Container from './Container';
import { Box, Flex } from './Grid';
import StyledRoundButton from './StyledRoundButton';

type CarouselContainerProps = {
  sliding?: boolean;
  direction?: string;
  numSlides?: number;
};

const CarouselContainer = styled(Container)<CarouselContainerProps>`
  display: flex;
  transition: ${props => (props.sliding ? 'none' : 'transform 1s ease')};
  transform: ${props => {
    if (props.numSlides === 1) {
      return 'translateX(0%)';
    }

    if (props.numSlides === 2) {
      if (!props.sliding && props.direction === 'next') {
        return 'translateX(calc(-100% - 20px))';
      }
      if (!props.sliding && props.direction === 'prev') {
        return 'translateX(0%)';
      }
      if (props.direction === 'prev') {
        return 'translateX(calc(-100% - 20px))';
      }
      if (!props.sliding) {
        return 'translateX(0%)';
      }

      return 'translateX(0%)';
    }

    if (!props.sliding) {
      return 'translateX(calc(-100% - 20px))';
    }
    if (props.direction === 'prev') {
      return 'translateX(calc(2 * (-100% - 20px)))';
    }
    return 'translateX(0%)';
  }};
`;

const CarouselSlot = styled(Container)<{ order?: number }>`
  flex: 1 0 100%;
  flex-basis: 100%;
  order: ${props => props.order};
`;

const Indicator = styled(Box)<{ active?: boolean }>`
  cursor: pointer;
  width: 8px;
  height: 8px;
  border: none;
  box-shadow: inset 0px 2px 2px rgba(20, 20, 20, 0.08);
  border-radius: 8px;
  background: ${props => (props.active ? '#DC5F7D' : '#E8E9EB')};
`;

const ControllerButton = styled(StyledRoundButton)`
  padding: 12px;

  &:active {
    background: #141414;
  }
`;

type StyledCarouselProps = {
  /** Uses `.length` to compute the number of slides, so arrays and single elements are accepted */
  children: React.ReactNode & { length?: number };
  onChange?: (index: number) => void;
  showArrowController?: boolean;
  controllerPosition?: 'side' | 'bottom';
  contentPosition?: string;
};

const StyledCarousel = ({
  children,
  onChange,
  showArrowController = true,
  controllerPosition = 'bottom',
  contentPosition = 'center',
  ...props
}: StyledCarouselProps) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState('');
  const [sliding, setSliding] = useState(false);

  const getOrder = (itemIndex: number) => {
    const numItems = children.length || 1;
    if (numItems === 2) {
      return itemIndex;
    }

    return (numItems + 1 - activeIndex + itemIndex) % numItems;
  };

  const nextSlide = () => {
    const numItems = children.length || 1;
    if (numItems === activeIndex + 1) {
      return;
    }

    performSliding('next', activeIndex === numItems - 1 ? 0 : activeIndex + 1);
  };

  const prevSlide = () => {
    if (activeIndex === 0) {
      return;
    }

    performSliding('prev', activeIndex - 1);
  };

  const performSliding = (direction: string, activeIndex: number) => {
    setDirection(direction);
    setActiveIndex(activeIndex);
    setSliding(true);

    setTimeout(() => {
      setSliding(false);

      if (onChange) {
        onChange(activeIndex);
      }
    }, 50);
  };

  const handleSwipe = (isNext?: boolean) => {
    if (isNext) {
      nextSlide();
    } else {
      prevSlide();
    }
  };

  const handleOnClickIndicator = (index: number) => {
    if (index > activeIndex) {
      performSliding('next', index);
      return;
    }

    if (index < activeIndex) {
      performSliding('prev', index);
    }
  };

  const renderRightController = () => {
    const numItems = children.length! - 1;

    return (
      <ControllerButton size={40} mx={1} onClick={() => handleSwipe(true)} disabled={activeIndex === numItems}>
        →
      </ControllerButton>
    );
  };

  const renderLeftController = () => {
    return (
      <ControllerButton padding="12px" size={40} mx={1} onClick={() => handleSwipe()} disabled={activeIndex === 0}>
        ←
      </ControllerButton>
    );
  };

  const handlers = useSwipeable({ onSwipedLeft: () => handleSwipe(true), onSwipedRight: () => handleSwipe() });

  return (
    <Container {...props}>
      <Flex justifyContent={contentPosition} alignItems="center" width={1}>
        {showArrowController && controllerPosition === 'side' && renderLeftController()}
        <Box overflow="hidden" px={2}>
          <Container {...handlers}>
            <CarouselContainer sliding={sliding} direction={direction} numSlides={children.length}>
              {React.Children.map(children, (child, index) => {
                return (
                  <CarouselSlot order={getOrder(index)} mx={2}>
                    {child}
                  </CarouselSlot>
                );
              })}
            </CarouselContainer>
          </Container>
        </Box>
        {showArrowController && controllerPosition === 'side' && renderRightController()}
      </Flex>
      <Container width={1} display="flex" alignItems="center" justifyContent={'center'}>
        {showArrowController && controllerPosition === 'bottom' && renderLeftController()}
        <Flex mx={3} my={3}>
          {Array.from({ length: children.length ?? 0 }, (_, i) => (
            <Indicator key={i} active={i === activeIndex} mx={1} onClick={() => handleOnClickIndicator(i)} />
          ))}
        </Flex>
        {showArrowController && controllerPosition === 'bottom' && renderRightController()}
      </Container>
    </Container>
  );
};

export default StyledCarousel;
