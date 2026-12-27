// The upstream game owns the graphics context. Connect its loading UI and
// first playable frame to the versioned Spawnite channel for solo pages.
import {
  AppMessageType, ChannelHandshake, PageMessageType as Page,
  appChannelVersion, channelConnect, pageHeartbeatSeconds, pageMessageVersions,
} from '@spawnite/schema/internal';

export function connectGame(isReady) {
  if (window === window.parent) return;
  const host = 'https://spawnite.com';
  function connect(event) {
    if (event.source !== window.parent || event.origin !== host || !event.ports[0]) return;
    const result = channelConnect.safeParse(event.data);
    if (!result.success) return;
    window.removeEventListener('message', connect);
    const port = event.ports[0];
    const send = (type, detail) => {
      if (result.data.version >= pageMessageVersions[type]) port.postMessage({ type, ...detail });
    };
    let started = false;
    let poll, heartbeat, resources;
    function stop() {
      clearInterval(poll);
      clearInterval(heartbeat);
      resources?.disconnect();
      port.close();
    }
    window.addEventListener('pagehide', stop, { once: true });
    port.onmessage = ({ data }) => {
      if (data?.type === AppMessageType.Leave) {
        send(Page.Left, { released: false });
        stop();
      }
      if (data?.type !== AppMessageType.Init || started) return;
      started = true;
      send(Page.Mounted);
      heartbeat = setInterval(() => send(Page.Heartbeat), pageHeartbeatSeconds * 1000);
      let last = 0;
      resources = new PerformanceObserver(() => {
        if (performance.now() - last > 500) {
          last = performance.now();
          send(Page.Progress);
        }
      });
      resources.observe({ entryTypes: ['resource'] });
      poll = setInterval(() => {
        if (!isReady()) return;
        clearInterval(poll);
        resources.disconnect();
        send(Page.Ready);
        send(Page.WorldInView, { isInView: true });
      }, 150);
    };
  }
  window.addEventListener('message', connect);
  window.parent.postMessage({ type: ChannelHandshake.Hello, version: appChannelVersion, release: '0.2.5' }, host);
}
