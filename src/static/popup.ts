// Served at `<admin>/static/popup_response.js` (Django's popup_response.js): the page a related-object popup
// shows after saving or deleting posts `{ type, action, value, obj, newValue? }` to the window that opened it
// (`window.opener`) and to its parent frame (a theme's iframe / drawer), same-origin only, then closes.
export const POPUP_RESPONSE_JS = `
(function () {
  'use strict';
  var el = document.getElementById('ghuri-admin-popup-response');
  if (!el) return;
  var data;
  try { data = JSON.parse(el.getAttribute('data-popup-response')); } catch (e) { return; }
  var msg = { type: 'ghuri:admin:popup-response', action: data.action, value: data.value, obj: data.obj };
  if (data.newValue !== undefined) msg.newValue = data.newValue;
  var origin = window.location.origin;
  if (window.parent && window.parent !== window) window.parent.postMessage(msg, origin);
  if (window.opener && !window.opener.closed) {
    window.opener.postMessage(msg, origin);
    window.close();
  }
})();
`
