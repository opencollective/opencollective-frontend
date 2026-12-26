import React from 'react';

import { Span } from './Text';

type FontSize = string | number | Array<string | number | null>;

type AutosizeTextProps = {
  children?: (args: { value?: string | null; fontSize: FontSize }) => React.ReactNode;
  value?: string | null;
  minFontSizeInPx: number;
  maxFontSizeInPx: number;
  maxLength: number;
  lengthThreshold: number;
  mobileRatio?: number;
  valueFormatter?: (size: number) => string | number;
};

const getBaseFontSize = (
  value: string | null | undefined,
  minFontSizeInPx: number,
  maxFontSizeInPx: number,
  maxLength: number,
  lengthThreshold: number,
) => {
  if (!value || value.length < lengthThreshold) {
    return maxFontSizeInPx;
  } else if (value.length > maxLength) {
    return minFontSizeInPx;
  } else {
    const lengthRange = maxLength - lengthThreshold;
    const lengthReductionRatio = (value.length - lengthThreshold) / lengthRange;
    const sizeRange = maxFontSizeInPx - minFontSizeInPx;
    const sizeReduction = sizeRange * lengthReductionRatio;
    return Math.round(maxFontSizeInPx - sizeReduction);
  }
};

const formatResult = (
  result: number | Array<number | null>,
  valueFormatter: AutosizeTextProps['valueFormatter'],
): FontSize => {
  if (!valueFormatter) {
    return result;
  } else if (Array.isArray(result)) {
    return result.map(entry => (typeof entry === 'number' ? valueFormatter(entry) : entry));
  } else {
    return valueFormatter(result);
  }
};

const AutosizedSpan = ({ value, fontSize }: { value?: string | null; fontSize: FontSize }) => {
  return <Span fontSize={`${fontSize}px`}>{value}</Span>;
};

/**
 * A magic text component whose size adapts based on string length.
 * By default the `maxFontSizeInPx` will be used, until the breakpoint defined by `lengthThreshold`
 * is reached. At this point the size will decreaze linearly until `maxLength` is reached, the
 * value will then always be equal to `minFontSizeInPx`.
 *
 * Please note that this component always round the font size to whole numbers, font-sizes like
 * `12.5px` are not supported.
 */
const AutosizeText = ({
  children = AutosizedSpan,
  value,
  minFontSizeInPx,
  maxFontSizeInPx,
  maxLength,
  lengthThreshold,
  mobileRatio,
  valueFormatter,
}: AutosizeTextProps) => {
  const baseFontSize = getBaseFontSize(value, minFontSizeInPx, maxFontSizeInPx, maxLength, lengthThreshold);
  const result = mobileRatio ? [Math.round(baseFontSize * mobileRatio), null, baseFontSize] : baseFontSize;
  return children({
    value,
    fontSize: formatResult(result, valueFormatter),
  });
};

export default AutosizeText;
