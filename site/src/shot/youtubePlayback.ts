import type { Playback } from './playback.ts';
import type { YouTubeControls } from './youtubeApi.ts';

const ENDED = 0;
const PLAYING = 1;
const BUFFERING = 3;

export function fromYouTube(player: YouTubeControls): Playback {
  const paused = () => ![PLAYING, BUFFERING].includes(player.getPlayerState());
  return {
    time: () => player.getCurrentTime() || 0,
    duration: () => player.getDuration() || 0,
    ended: () => player.getPlayerState() === ENDED,
    paused,
    // YouTube starts to play when it is moved; a film that stood still stays still.
    seek: (t) => {
      const still = paused();
      player.seekTo(t, true);
      if (still) player.pauseVideo();
    },
    play: () => player.playVideo(),
    pause: () => player.pauseVideo(),
    sound: (on) => (on ? player.unMute() : player.mute()),
    // Its clock moves in steps.
    slack: 0.6,
  };
}
