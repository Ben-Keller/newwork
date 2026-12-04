import type { VideoView } from '../types';

/** Privacy-respecting player URL for a Vimeo or YouTube film, if it has one. */
export const filmEmbedUrl = (video: VideoView | undefined): string | undefined => {
  if (!video?.providerId) return undefined;
  if (video.provider === 'vimeo') {
    const hash = video.providerHash ? `h=${encodeURIComponent(video.providerHash)}&` : '';
    return `https://player.vimeo.com/video/${encodeURIComponent(video.providerId)}?${hash}dnt=1&title=0&byline=0&portrait=0`;
  }
  if (video.provider === 'youtube') {
    return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.providerId)}?rel=0`;
  }
  return undefined;
};
