import { useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { BARE_UI_SCALE, playerVars, youtubeErrorText, type PlayerProps } from './player-types';

// YouTube refuses an embed without a real origin/referrer (errors 152/153).
const ORIGIN = 'https://edujp.uz';

/** The official YouTube IFrame Player inside a WebView, driven over postMessage. */
export function YouTubePlayer({ videoId, start, end, playing, bare = false, onTime, onPlayingChange, onDuration, onEnded, onError, style, ref }: PlayerProps) {
  const web = useRef<WebView>(null);
  const run = (code: string) => web.current?.injectJavaScript(`try{${code}}catch(e){};true;`);
  useImperativeHandle(ref, () => ({
    seekTo: ms => run(`player.seekTo(${Math.max(0, ms / 1000)},true);player.playVideo();`),
    play: () => run('player.playVideo();'),
    pause: () => run('player.pauseVideo();'),
    setRate: rate => run(`player.setPlaybackRate(${Number(rate) || 1});`),
  }));
  useEffect(() => { run(playing ? 'player.playVideo();' : 'player.pauseVideo();'); }, [playing]);

  const html = useMemo(() => `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<style>html,body{margin:0;height:100%;background:#000;overflow:hidden}#p{position:absolute;left:0;top:0;width:100%;height:100%}${bare ? `#p{width:${100 / BARE_UI_SCALE}%;height:${100 / BARE_UI_SCALE}%;transform:scale(${BARE_UI_SCALE});transform-origin:0 0}` : ''}</style></head>
<body><div id="p"></div><script src="https://www.youtube.com/iframe_api"></script><script>
var player,timer;function send(m){window.ReactNativeWebView.postMessage(JSON.stringify(m));}
function tick(){if(player&&player.getCurrentTime)send({t:'time',v:player.getCurrentTime()});}
function onYouTubeIframeAPIReady(){player=new YT.Player('p',{width:'100%',height:'100%',videoId:${JSON.stringify(videoId)},
playerVars:${JSON.stringify(playerVars(start, end, bare, ORIGIN))},
events:{onReady:function(){send({t:'ready',d:player.getDuration()});${playing ? 'player.playVideo();' : ''}},
onStateChange:function(e){send({t:'state',s:e.data});clearInterval(timer);if(e.data===1)timer=setInterval(tick,100);else tick();},
onError:function(e){send({t:'error',c:e.data});}}});}
</script></body></html>`, [videoId, start, end, bare]); // eslint-disable-line react-hooks/exhaustive-deps -- `playing` only matters at load

  const onMessage = (event: WebViewMessageEvent) => {
    let message: { t: string; v?: number; d?: number; s?: number; c?: number };
    try { message = JSON.parse(event.nativeEvent.data); } catch { return; }
    if (message.t === 'time' && typeof message.v === 'number') onTime(message.v * 1000);
    else if (message.t === 'ready' && message.d) onDuration?.(message.d);
    else if (message.t === 'state') {
      // Buffering (3) and cued (5) are not a pause; reporting them would pause the video.
      if (message.s === 1 || message.s === 2 || message.s === 0) onPlayingChange?.(message.s === 1);
      if (message.s === 0) onEnded?.();
    } else if (message.t === 'error') onError?.(youtubeErrorText(message.c ?? 0));
  };

  return <View style={[styles.frame, style]} pointerEvents={bare ? 'none' : 'auto'}>
    <WebView ref={web} source={{ html, baseUrl: ORIGIN }} originWhitelist={['*']} onMessage={onMessage} javaScriptEnabled
      allowsInlineMediaPlayback mediaPlaybackRequiresUserAction={false} allowsFullscreenVideo={!bare} scrollEnabled={false}
      setSupportMultipleWindows={false} style={styles.web} />
  </View>;
}

const styles = StyleSheet.create({ frame: { backgroundColor: '#000', overflow: 'hidden' }, web: { flex: 1, backgroundColor: '#000' } });
