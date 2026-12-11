/*
 * A page the app must not trust: the same server as the fake host, reached
 * through another origin (localhost instead of 127.0.0.1). It embeds the app
 * with its own query string, records whatever the app posts to it, and lets a
 * test post messages to the app with the wildcard target, as a hostile page
 * would.
 */
import { APP_ORIGIN } from '../support/servers';

const iframe = document.querySelector('iframe') as HTMLIFrameElement;
const received: unknown[] = [];

window.addEventListener('message', (event) => {
  if (event.source === iframe.contentWindow) received.push(event.data);
});

window.untrustedHost = {
  received,
  send: (message) => iframe.contentWindow?.postMessage(message, '*'),
};

const appUrl = new URL('/', APP_ORIGIN);
appUrl.search = window.location.search;
iframe.src = appUrl.toString();
