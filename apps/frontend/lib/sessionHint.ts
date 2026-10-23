/**
 * "Someone was signed in on this browser last time." Kept outside the client
 * components so the root layout (a server component) can inline the script.
 */
export const SESSION_HINT_KEY = 'vocabjp-session-hint';

/**
 * Runs in <head> before first paint: a browser that was signed in last time
 * gets `html[data-session]`, which swaps the guest page for the spinner until
 * the sign-in check answers (see AppLayoutShell and globals.css).
 */
export const SESSION_HINT_SCRIPT = `
(function () {
  try {
    if (localStorage.getItem('${SESSION_HINT_KEY}') === '1') document.documentElement.setAttribute('data-session', '1');
  } catch (e) {}
})();
`;
