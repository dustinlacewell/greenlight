/** YouTube's player script (the IFrame API). It is asked for only when a player is first put on a page. */
export interface YouTubeControls {
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  seekTo: (seconds: number, ahead: boolean) => void;
  playVideo: () => void;
  loadVideoById: (film: { videoId: string; startSeconds: number }) => void;
  pauseVideo: () => void;
  mute: () => void;
  unMute: () => void;
  destroy: () => void;
}
interface Events { onReady: () => void; onStateChange: () => void; onError: () => void }
export interface YouTube { Player: new (frame: HTMLIFrameElement, options: { events: Events }) => YouTubeControls }

declare global {
  interface Window { YT?: YouTube; onYouTubeIframeAPIReady?: () => void }
}

let loading: Promise<YouTube> | undefined;

export function youtubeApi(): Promise<YouTube> {
  return (loading ??= new Promise((done, fail) => {
    const script = document.createElement('script');
    const giveUp = () => {
      clearTimeout(timer);
      script.remove();
      loading = undefined;
      fail(new Error('the YouTube player did not load'));
    };
    const timer = setTimeout(giveUp, 12_000);
    window.onYouTubeIframeAPIReady = () => { clearTimeout(timer); done(window.YT!); };
    script.src = 'https://www.youtube.com/iframe_api';
    script.onerror = giveUp;
    document.head.append(script);
  }));
}
