(function () {
'use strict';
var by = function (id) { return document.getElementById(id); };
var main = by('main'), tabs = by('tabs'), video = by('video'), player = by('player');
var nav = ['Latest','Shows','Archive','About'], state, stack = [], serial = 0, bridges = [], cache = Object.create(null);
var playback, controlTimer, lastFocus, lastSaved, timePosition;
function create(tag, text, cls) {
  var el = document.createElement(tag); if (text) { el.textContent = text; } if (cls) { el.className = cls; } return el;
}
function button(text, action, id) {
  var b = create('button', text);
  if (id) { b.id = id; }
  b.addEventListener('click', action); return b;
}
function focus(id) {
  var node = id && by(id);
  if (node) {
    node.focus();
    if (!playback && node.getBoundingClientRect().top < tabs.parentNode.offsetHeight) {
      window.scrollBy(0, node.getBoundingClientRect().top - tabs.parentNode.offsetHeight - 15);
    }
  }
}
function browse(tab) { stack = []; state = {page:'tab', tab:tab}; window.scrollTo(0,0); render('tab-' + tab); }
function push(s) {
  state.focus = document.activeElement.id;
  state.scroll = window.pageYOffset;
  stack.push(state); s.tab = state.tab; state = s; window.scrollTo(0,0);
  render(s.page === 'detail' ? 'detail-play' : null);
}
function back() {
  if (playback) { closeVideo(); return; }
  if (stack.length) {
    state = stack.pop(); render(state.focus); window.scrollTo(0,state.scroll || 0);
  } else if (state.tab !== 'Latest') { browse('Latest'); }
  else if (typeof PalmSystem !== 'undefined' && PalmSystem.platformBack) { PalmSystem.platformBack(); }
}
function request(kind, show, page, done) {
  var key = kind + ':' + (show || '') + ':' + page, bridge, timeout, finished = false;
  if (cache[key] && Date.now() - cache[key].time < 600000) { return done(null, cache[key].data); }
  function complete(err, data) {
    var i, keys;
    if (finished) { return; } finished = true; clearTimeout(timeout);
    if (bridge) { i = bridges.indexOf(bridge); if (i >= 0) { bridges.splice(i,1); } }
    if (!err) {
      keys = Object.keys(cache);
      if (keys.length >= 20) { keys.sort(function (a,b) { return cache[a].time - cache[b].time; }); delete cache[keys[0]]; }
      cache[key] = {time:Date.now(),data:data};
    }
    done(err,data);
  }
  if (typeof PalmServiceBridge !== 'undefined') {
    try {
      bridge = new PalmServiceBridge(); bridges.push(bridge);
      bridge.onservicecallback = function (value) {
        var data;
        try { data = JSON.parse(value); } catch (err) { return complete(err); }
        complete(data.returnValue === true && Array.isArray(data.items) ? null : new Error(data.errorText || 'Catalogue service unavailable'), data);
      };
      timeout = setTimeout(function () { complete(new Error('Catalogue service timed out')); bridge.cancel(); }, 19000);
      bridge.call('luna://com.danmerchant.twitplayer.catalog/catalog', JSON.stringify({kind:kind,show:show,page:page}));
    } catch (err2) { complete(err2); }
  } else {
    complete(new Error('Not running in the webOS app'));
  }
}
function getShows(page, items, token, done) {
  request('shows',null,page,function (err,data) {
    if (token !== serial) { return; }
    if (err) { return done(err); }
    items = items.concat(data.items);
    if (data.items.length && items.length < data.count && page < 10) { getShows(page+1,items,token,done); }
    else { done(null,{items:items,count:data.count}); }
  });
}
function artwork(url, alternate, label) {
  var box = create('div',null,alternate), img;
  if (!url) { box.textContent = label || ''; return box; }
  img = create('img'); img.alt = ''; img.src = url;
  img.onerror = function () { box.textContent = label || ''; };
  box.appendChild(img); return box;
}
function plain(text) {
  var entities = {'amp':'&','quot':'"','apos':"'",'nbsp':' ','lt':'<','gt':'>'};
  return (text || '').replace(/<[^>]*>/g,' ').replace(/&(#x[0-9a-f]+|#\d+|amp|quot|apos|nbsp|lt|gt);/gi,function (all,key) {
    var n;
    key = key.toLowerCase(); if (entities[key]) { return entities[key]; }
    n = key.charAt(1) === 'x' ? parseInt(key.slice(2),16) : parseInt(key.slice(1),10);
    return n > 0 && n < 65536 ? String.fromCharCode(n) : all;
  }).replace(/\s+/g,' ').trim();
}
function card(item, index, shows) {
  var b = button('',function () {
    if (shows) { push({page:'show', show:item, offset:1}); }
    else { push({page:'detail', episode:item}); }
  },'card-' + index);
  b.className = 'card'; b.setAttribute('aria-label',item.label);
  b.appendChild(artwork(item.art, 'art', item.label));
  b.appendChild(create('span',item.label,'caption')); return b;
}
function list(data, opts, wanted) {
  var items = data.items, grid = create('div',null,'grid'), i;
  if (opts.shows) { items = items.filter(function (s) { return s.active === (state.tab === 'Shows'); }); }
  for (i=0; i<items.length; i++) { grid.appendChild(card(items[i],i,opts.shows)); }
  if (items.length) { main.appendChild(grid); }
  else { main.appendChild(create('p','No entries to display.')); }
  if (!opts.shows && !opts.fallback) {
    if (opts.page > 1) { main.appendChild(button('Newer episodes',function () { state.offset--; window.scrollTo(0,0); render('card-0'); },'newer')); }
    if (items.length && opts.page * 25 < data.count) {
      main.appendChild(button('Older episodes',function () { state.offset = opts.page + 1; window.scrollTo(0,0); render('card-0'); },'older'));
    }
  }
  if (wanted && by(wanted)) { focus(wanted); }
  else if (document.activeElement === document.body) { focus((items.length && 'card-0') || 'tab-' + state.tab); }
}
function render(wanted) {
  var token = ++serial, needed, opts, fallback, e, heading, text, actions;
  main.textContent = ''; tabs.textContent = '';
  nav.forEach(function (t) {
    var b = button(t,function () { browse(t); },'tab-' + t);
    b.setAttribute('aria-selected',String(state.tab === t)); tabs.appendChild(b);
  });
  heading = state.page === 'detail' ? state.episode.label : (state.page === 'show' ? state.show.label : (state.tab === 'Latest' ? 'Latest episodes' : state.tab));
  if (state.page === 'detail') {
    e = state.episode;
    if (e.art) { main.appendChild(artwork(e.art,'detail-image')); }
    text = create('div',null,'detail-text'); text.appendChild(create('h1',heading));
    text.appendChild(create('p',[e.number ? 'Episode '+e.number : '', e.date].filter(Boolean).join(' · '),'muted'));
    if (e.teaser) { text.appendChild(create('p',plain(e.teaser))); }
    actions = create('div',null,'actions');
    if (e.media.length) {
      actions.appendChild(button(position(e.id) >= 8 ? 'Resume' : 'Play episode', function () { openVideo(e, position(e.id)); },'detail-play'));
      if (position(e.id) >= 8) { actions.appendChild(button('Start over',function () { openVideo(e,0); },'detail-restart')); }
    } else {
      text.appendChild(create('p',e.memberOnly ? 'Club TWiT episode. This app plays public video only.' : 'No compatible public video is available for this episode.','muted'));
    }
    actions.appendChild(button('Back',back,'detail-back')); text.appendChild(actions); main.appendChild(text);
    focus(by(wanted || '') ? wanted : 'detail-back'); return;
  }
  main.appendChild(create('h1',heading));
  if (state.page === 'show') {
    if (state.show.teaser) { main.appendChild(create('p',plain(state.show.teaser),'muted')); }
    main.appendChild(button('All shows',back,'all-shows'));
  }
  if (state.tab === 'About') {
    main.appendChild(create('p','An independent, unofficial player by Dan Merchant. Not supported by TWiT.'));
    main.appendChild(create('p','Public episodes are streamed directly from their published addresses. No account or analytics. Resume positions stay on this TV.'));
    main.appendChild(create('p','TWiT content: twit.tv · CC BY-NC-ND 4.0 where applicable. Free to use.','muted'));
    focus('tab-About'); return;
  }
  needed = create('p','Loading the TWiT catalogue…','muted'); main.appendChild(needed);
  if (wanted && by(wanted)) { focus(wanted); }
  opts = {shows:state.page === 'tab' && state.tab !== 'Latest', page:state.offset || 1};
  function received(err, data) {
    if (token !== serial) { return; }
    if (!err) { main.removeChild(needed); list(data,opts,wanted); return; }
    fallback = opts.shows ? window.TwitSnapshot.shows :
      (opts.page === 1 && (state.page === 'show' ? window.TwitSnapshot.byShow[state.show.id] : window.TwitSnapshot.episodes));
    needed.textContent = fallback ? 'Showing the included catalogue snapshot ('+window.TwitSnapshot.asOf+'). Live refresh is unavailable.' :
      'Could not load the TWiT catalogue. Check the TV’s internet connection and try again.';
    needed.title = err.message || '';
    main.appendChild(button('Retry',function () { render('retry'); },'retry'));
    if (fallback) { opts.fallback = true; list(fallback,opts,wanted); }
    else { focus(by(wanted || '') ? wanted : 'retry'); }
  }
  if (opts.shows) { getShows(1,[],token,received); }
  else { request('episodes',state.page === 'show' ? state.show.id : null,opts.page,received); }
}
function position(id) {
  try { return +localStorage.getItem('twit.resume.'+id) || 0; } catch (e) { return 0; }
}
function save(force) {
  var now;
  if (!playback || !video.readyState || !isFinite(video.duration)) { return; }
  now = video.currentTime || 0;
  if (!force && Math.abs(now-lastSaved) < 8) { return; }
  lastSaved = now;
  try {
    if (now < 8 || video.duration-now < 30) { localStorage.removeItem('twit.resume.'+playback.episode.id); }
    else { localStorage.setItem('twit.resume.'+playback.episode.id,String(Math.floor(now))); }
  } catch (e) {}
}
function showControls() {
  by('controls').className = ''; clearTimeout(controlTimer);
  if (!video.paused && !by('play-status').textContent) {
    controlTimer = setTimeout(function () { by('controls').className = 'hidden'; },5500);
  }
}
function setStatus(text) { by('play-status').textContent = text; showControls(); }
function attemptPlay() {
  var p;
  try {
    p = video.play();
    if (p && typeof p.catch === 'function') { p.catch(function (err) { if (playback && err.name === 'NotAllowedError') { setStatus('Press Play to start.'); } }); }
  } catch (e) { setStatus('Press Play to start.'); }
}
function stream() {
  var source, url;
  if (!playback) { return; }
  url = playback.episode.media[playback.index];
  if (!url) { setStatus('This video could not be played. Try another episode or check the TV’s connection.'); return; }
  video.removeAttribute('src'); video.textContent = '';
  source = create('source'); source.src = url;
  source.type = /\.m3u8(?:[?#]|$)/i.test(url) ? 'application/vnd.apple.mpegurl' : 'video/mp4';
  source.onerror = advanceStream;
  video.appendChild(source); setStatus('Opening video…'); video.load(); attemptPlay();
  clearTimeout(playback.openTimer);
  playback.openTimer = setTimeout(function () { if (playback && video.readyState < 2) { advanceStream(); } },22000);
}
function advanceStream() {
  var current = playback;
  if (!current || current.switching) { return; }
  current.switching = true; clearTimeout(current.openTimer);
  if (video.currentTime >= 8) { timePosition = video.currentTime; }
  setTimeout(function () {
    if (playback !== current) { return; }
    current.index++; current.switching = false;
    stream();
  },0);
}
function openVideo(e, start) {
  lastFocus = document.activeElement.id; lastSaved = start; timePosition = start;
  playback = {episode:e,index:0}; player.className = ''; by('playing').textContent = e.label;
  by('time').textContent = '0:00'; by('progress-fill').style.width = '0%';
  focus('play-toggle'); stream();
}
function closeVideo() {
  save(true); clearTimeout(controlTimer); clearTimeout(playback.openTimer); playback = null;
  video.pause(); video.textContent = ''; video.removeAttribute('src'); video.load();
  player.className = 'hidden'; render(lastFocus === 'detail-restart' && !position(state.episode.id) ? 'detail-play' : lastFocus);
}
function toggle() {
  if (video.paused) {
    if (playback && playback.index >= playback.episode.media.length) { playback.index = 0; stream(); }
    else { attemptPlay(); }
  } else { video.pause(); }
  showControls();
}
function seek(delta) {
  if (isFinite(video.duration) && video.duration > 0) {
    try { video.currentTime = Math.max(0,Math.min(video.duration-0.1,video.currentTime+delta)); } catch (e) {}
  }
  showControls();
}
function format(s) {
  if (!isFinite(s)) { return '0:00'; }
  s = Math.floor(s); return Math.floor(s/60)+':'+('0'+(s%60)).slice(-2);
}
video.addEventListener('loadedmetadata',function () {
  if (playback && timePosition > 0 && timePosition < video.duration - 5) {
    try { video.currentTime = timePosition; } catch (e) {}
  }
});
video.addEventListener('playing',function () {
  if (!playback) { return; }
  clearTimeout(playback.openTimer); by('play-toggle').textContent = 'Pause'; setStatus('');
});
video.addEventListener('pause',function () { by('play-toggle').textContent = 'Play'; if (playback) { showControls(); save(true); } });
video.addEventListener('error',function () { if (playback) { advanceStream(); } });
video.addEventListener('ended',function () { if (playback) { save(true); closeVideo(); } });
video.addEventListener('timeupdate',function () {
  var d = video.duration, t = video.currentTime;
  if (!playback) { return; }
  by('time').textContent = format(t) + ' / ' + format(d);
  by('progress-fill').style.width = (isFinite(d) && d > 0 ? 100*t/d : 0)+'%'; save(false);
});
by('play-toggle').onclick = toggle;
by('rewind').onclick = function () { seek(-30); };
by('forward').onclick = function () { seek(30); };
by('close').onclick = closeVideo;
player.onmousemove = function () { if (playback) { showControls(); } };
document.addEventListener('visibilitychange',function () { if (document.hidden && playback) { save(true); video.pause(); } });
function move(code) {
  var container = playback ? by('transport') : document, a = document.activeElement, ar = a.getBoundingClientRect(),
      ax = (ar.left+ar.right)/2, ay = (ar.top+ar.bottom)/2, best, score = Infinity,
      vertical = code === 38 || code === 40;
  Array.prototype.forEach.call(container.querySelectorAll('button'),function (b) {
    var r = b.getBoundingClientRect(), dx = (r.left+r.right)/2-ax, dy = (r.top+r.bottom)/2-ay,
        direct = code === 37 ? -dx : code === 38 ? -dy : code === 39 ? dx : dy,
        cross = Math.abs(vertical ? dx : dy), rank = direct+cross*3.4;
    if (b !== a && r.width && direct > 9 && rank < score) { score = rank; best = b; }
  });
  if (best) { focus(best.id); }
}
document.addEventListener('keydown',function (e) {
  var k = e.keyCode;
  if (k === 461 || k === 27 || k === 8) { e.preventDefault(); back(); return; }
  if (playback) {
    if (k === 415) { e.preventDefault(); attemptPlay(); return; }
    if (k === 19 || k === 413) { e.preventDefault(); video.pause(); return; }
    if (k === 412 || k === 417) { e.preventDefault(); seek(k === 412 ? -30 : 30); return; }
    if (by('controls').className && ((k >= 37 && k <= 40) || k === 13)) {
      e.preventDefault(); showControls(); focus('play-toggle'); return;
    }
  }
  if (k >= 37 && k <= 40) { e.preventDefault(); if (playback) { showControls(); } move(k); }
});
browse('Latest');
}());
