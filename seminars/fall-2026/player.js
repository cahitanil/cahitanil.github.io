function onYouTubeIframeAPIReady() {
  let failed = false;
  const player = new YT.Player('player', {
    playerVars: {playsinline: 1, origin: location.origin},
    events: {
      onReady() {
        window.addEventListener('message', event => {
          if (event.origin !== location.origin || event.source !== opener) return;
          const {action, value} = event.data;
          switch (action) {
            case 'select':
              player.setVolume(value.volume);
              player.loadPlaylist(value.videos, value.index);
              player.setLoop(value.repeat);
              break;
            case 'play': player.playVideo(); break;
            case 'pause': player.pauseVideo(); break;
            case 'volume': player.setVolume(value); break;
            case 'seek': player.seekTo(value, true); break;
            case 'repeat': player.setLoop(value); break;
          }
        });
        window.opener?.postMessage('ready', location.origin);
        setInterval(report, 400);
      },
      onError() { failed = true; },
      onStateChange(event) { if (event.data === 1) failed = false; }
    }
  });
  function report() {
    const states = ['ENDED', 'PLAYING', 'PAUSED', 'LOADING'];
    window.opener?.postMessage({
      index: player.getPlaylistIndex(),
      seconds: Math.floor(player.getCurrentTime() || 0),
      duration: player.getDuration(),
      status: failed ? 'ERROR' : states[player.getPlayerState()] || 'PRESS PLAY'
    }, location.origin);
  }
}
