import { gsap } from 'gsap';
import { Observer } from 'gsap/Observer';
import { useCallback, useContext } from 'react';
import styled, { keyframes } from 'styled-components';

import { ActionButton } from '../static';

import ScrollPromptContext from './ScrollPromptContext';

const scrollPromptLabelWidth = '8rem';

const scrollPromptLeftAnimation = keyframes`
  0% {
    opacity: 1;
    transform: skewY(25deg);
  }
  
  50% {
    opacity: 0.85;
    transform: skewY(25deg) scale(0.96) translate3d(2px, -4px, 0);
  }

  100% {
    opacity: 1;
    transform: skewY(25deg);
  }
`;

const scrollPromptRightAnimation = keyframes`
  0% {
    opacity: 1;
    transform: skewY(-25deg);
  }
  
  50% {
    opacity: 0.85;
    transform: skewY(-25deg) scale(0.96) translate3d(-2px, -4px, 0);
  }

  100% {
    opacity: 1;
    transform: skewY(-25deg);
  }
`;

const ScrollPromptTextAnimation = keyframes`
  0% {
    opacity: 1;
  }

  50% {
    opacity: 0.9;
  }

  100% {
    opacity: 1;
  }
`;

const ScrollPromptText = styled.span`
  display: block;
  position: absolute;
  left: 50%;
  top: 0;
  margin-left: calc(${scrollPromptLabelWidth} / -2);
  width: ${scrollPromptLabelWidth};
  font-weight: 600;
  opacity: 0;
  text-align: center;
  text-transform: uppercase;
  transition: all 200ms ease-in-out;
  user-select: none;
`;

const ScrollPromptFocusRing = styled.span`
  position: absolute;
  inset-block: 0;
  left: 50%;
  width: max(100%, ${scrollPromptLabelWidth});
  transform: translateX(-50%);
  pointer-events: none;
`;

const ScrollPromptButton = styled(ActionButton)`
  display: block;
  position: fixed;
  bottom: 10px;
  left: 50%;
  margin-left: -45px;
  width: 90px;
  height: 60px;
  cursor: pointer;
  mix-blend-mode: difference;
  transition: opacity 200ms ease-in-out;

  &:disabled {
    opacity: 0;
    pointer-events: none;
  }

  &:focus-visible {
    outline: none;

    ${ScrollPromptFocusRing} {
      outline: 2px solid #80f5f5;
      outline-offset: 3px;
    }
  }

  &::before, &&::after {
    display: block;
    position: absolute;
    top: 25px;
    width: 45px;
		height: 10px;
    background: #ffffff;
    content: '';
  }

  &::before {
    transform-origin: 0% 100%;
    transform: skewY(25deg);
  }

  &::after {
    transform-origin: 100% 100%;
    transform: skewY(-25deg);
    right: 0;
  }
  
  &:hover, &:focus-visible {
    &::before {
      animation: ${scrollPromptLeftAnimation} 2s ease-out infinite;
    }
  
    &::after {
      animation: ${scrollPromptRightAnimation} 2s ease-out infinite;
    }

    ${ScrollPromptText} {
      animation: ${ScrollPromptTextAnimation} 2s 400ms ease-out infinite;
      opacity: 1;
    }
  }
`;

const ScrollPrompt = () => {
  const { isEnabled, pageObserverName } = useContext(ScrollPromptContext);

  gsap.registerPlugin(Observer);

  const handleClick = useCallback((): void => {
    const observer = Observer.getById(pageObserverName);
    if (observer) {
      observer.vars.onUp?.(observer);
    }
  }, [pageObserverName]);

  return (
    <div>
      <ScrollPromptButton type="button" disabled={!isEnabled} onClick={handleClick}>
        <ScrollPromptText>Scroll Down</ScrollPromptText>
        <ScrollPromptFocusRing aria-hidden="true" />
      </ScrollPromptButton>
    </div>
  );
};

export default ScrollPrompt;