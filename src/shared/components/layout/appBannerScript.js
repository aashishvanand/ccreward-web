// A plain module, so the server layout can put the script in <head>. It sets, on <html>:
// - data-phone, 'ios' or 'android', on phones but not tablets. See PhoneAppGate.jsx.
// - data-app-banner, the same on phones and tablets that get the banner. See AppBanner.jsx.
export const CLOSED_KEY = 'app-banner-closed';

// The crawler list is the one in deviceUtils.js
export const APP_BANNER_SCRIPT = `(function(){try{var n=navigator,u=n.userAgent;if(/bot|crawl|spider|slurp|mediapartners|google-inspectiontool|lighthouse|facebookexternalhit|embedly|whatsapp/i.test(u))return;var i=/iphone|ipad|ipod/i.test(u)||(/macintosh/i.test(u)&&n.maxTouchPoints>1);var a=/android/i.test(u);if(!i&&!a)return;var d=document.documentElement;if(/iphone|ipod/i.test(u))d.setAttribute('data-phone','ios');else if(a&&/mobile/i.test(u))d.setAttribute('data-phone','android');if(sessionStorage.getItem('${CLOSED_KEY}'))return;if(i&&/safari/i.test(u)&&!/crios|fxios|edgios|opios|gsa\\//i.test(u))return;d.setAttribute('data-app-banner',i?'ios':'android')}catch(e){}})()`;
