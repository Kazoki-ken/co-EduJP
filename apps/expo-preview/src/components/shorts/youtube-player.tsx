import { useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { youtubeErrorText, type PlayerProps } from './player-types';

// The embed needs a real origin, or YouTube refuses to play (error 153).
const ORIGIN = 'https://edujp.uz';

/**
 * YouTube IFrame Player inside a WebView. YouTube's own controls and branding
 * stay visible and nothing is drawn over the player (YouTube API terms).
 */
export function YouTubePlayer({ videoId, start, end, playing, onTime, onPlayingChange, onDuration, onEnded, onError, style, ref }: PlayerProps & { videoId: string; start: number | null; end: number | null }) {
  const web = useRef<WebView>(null);
  const run = (code: string) => web.current?.injectJavaScript(`try{${code}}catch(e){};true;`);
  useImperativeHandle(ref, () => ({
    seekTo: ms => run(`player.seekTo(${Math.max(0, ms / 1000)},true);player.playVideo();`),
    play: () => run('player.playVideo();'),
    pause: () => run('player.pauseVideo();'),
  }));
  useEffect(() => { run(playing ? 'player.playVideo();' : 'player.pauseVideo();'); }, [playing]);

  const html = useMemo(() => `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<style>html,body{margin:0;height:100%;background:#000;overflow:hidden}#p{position:absolute;inset:0;width:100%;height:100%}</style></head>
<body><div id="p"></div><script src="https://www.youtube.com/iframe_api"></script><script>
var player,timer;function send(m){window.ReactNativeWebView.postMessage(JSON.stringify(m));}
function tick(){if(player&&player.getCurrentTime)send({t:'time',v:player.getCurrentTime()});}
function onYouTubeIframeAPIReady(){player=new YT.Player('p',{width:'100%',height:'100%',videoId:${JSON.stringify(videoId)},
playerVars:{playsinline:1,rel:0,controls:1,origin:${JSON.stringify(ORIGIN)}${start != null ? `,start:${start}` : ''}${end != null ? `,end:${end}` : ''}},
events:{onReady:function(){send({t:'ready',d:player.getDuration()});${playing ? 'player.playVideo();' : ''}},
onStateChange:function(e){send({t:'state',s:e.data});clearInterval(timer);if(e.data===1)timer=setInterval(tick,250);else tick();},
onError:function(e){send({t:'error',c:e.data});}}});}
</script></body></html>`, [videoId, start, end]); // eslint-disable-line react-hooks/exhaustive-deps -- `playing` only matters at load

  const onMessage = (event: WebViewMessageEvent) => {
    let message: { t: string; v?: number; d?: number; s?: number; c?: number };
    try { message = JSON.parse(event.nativeEvent.data); } catch { return; }
    if (message.t === 'time' && typeof message.v === 'number') onTime(message.v * 1000);
    else if (message.t === 'ready' && message.d) onDuration?.(message.d);
    else if (message.t === 'state') {
      // Buffering (3) and cued (5) are not a pause; reporting them would pause the video.
      if (message.s === 1 || message.s === 2 || message.s === 0) onPlayingChange?.(message.s === 1); if (message.s === 0) onEnded?.(); }
    else if (message.t === 'error') onError?.(youtubeErrorText(message.c ?? 0));
  };

  return <View style={[styles.frame, style]}>
    <WebView ref={web} source={{ html, baseUrl: ORIGIN }} originWhitelist={['*']} onMessage={onMessage} javaScriptEnabled
      allowsInlineMediaPlayback mediaPlaybackRequiresUserAction={false} allowsFullscreenVideo scrollEnabled={false}
      setSupportMultipleWindows={false} style={styles.web} />
  </View>;
}

const styles = StyleSheet.create({ frame: { backgroundColor: '#000', overflow: 'hidden' }, web: { flex: 1, backgroundColor: '#000' } });
