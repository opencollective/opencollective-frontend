import React from 'react';
import { styled } from 'styled-components';

// A map of provider name => regex
const ProvidersRegexs = {
  YouTube: /(?:youtube\.com\/(?:[^/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?/ ]{11})/i,
  Vimeo: /:\/\/(www\.)?vimeo.com\/(?:channels\/(?:\w+\/)?|groups\/([^/]*)\/videos\/|)(\d+)(?:|\/\?)/i,
};

/** A list of supported video provider names */
export const supportedVideoProviders = Object.keys(ProvidersRegexs);

/** Get provider name, or returns null if URL is null or not supported */
const getProvider = (url?: string | null) => {
  if (!url) {
    return null;
  }

  return supportedVideoProviders.find(providerName => {
    return ProvidersRegexs[providerName as keyof typeof ProvidersRegexs].test(url);
  });
};

/** An iframe that grows with its content */
const ResponsiveIframe = styled(({ src, iframeProps, ...props }) => (
  <div {...props}>
    <iframe title="Responsive Frame" src={src} allowFullScreen frameBorder="0" allow="fullscreen" {...iframeProps} />
  </div>
))`
  position: relative;
  width: 100%;
  padding-bottom: 56.25%; // 16:9 aspect ratio equivalent (9/16 === 0.5625)
  background: black;

  iframe {
    position: absolute;
    height: 100%;
    width: 100%;
    top: 0;
    left: 0;
  }
`;

interface VideoPlayerProps {
  /** URL of the video */
  url?: string | null;
  /** Rendered when the video is not supported. */
  placeholder?: React.ReactNode;
}

const YOUTUBE_IFRAME_PROPS = {
  referrerPolicy: 'strict-origin-when-cross-origin',
} as const;

/**
 * A video player that supports YouTube and Vimeo.
 * Implemented as a pure component to avoid re-checking the URL and re-rendering
 * the iframe on each update.
 */
const VideoPlayer = React.memo(({ url, placeholder = null }: VideoPlayerProps) => {
  const provider = getProvider(url);

  if (provider === 'YouTube') {
    const youtubeId = ProvidersRegexs.YouTube.exec(url!)![1]; // `getProvider` matched this regex on `url`
    if (youtubeId) {
      // youtube-nocookie is a special enpoint that don't send any cookie to the
      // users until they actually start playing the video. It's better for privacy
      // and lighter for users. The service is officially supported by Google.
      // See https://support.google.com/youtube/answer/171780?hl=en > "Turn on privacy-enhanced mode"
      return (
        <ResponsiveIframe
          src={`https://www.youtube-nocookie.com/embed/${youtubeId}`}
          iframeProps={YOUTUBE_IFRAME_PROPS}
        />
      );
    }
  } else if (provider === 'Vimeo') {
    const vimeoId = ProvidersRegexs.Vimeo.exec(url!)![3]; // `getProvider` matched this regex on `url`
    if (vimeoId) {
      return <ResponsiveIframe src={`https://player.vimeo.com/video/${vimeoId}?color=145ECC/`} />;
    }
  }

  return placeholder;
});

VideoPlayer.displayName = 'VideoPlayer';

export default VideoPlayer;
