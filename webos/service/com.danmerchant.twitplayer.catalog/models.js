/* Public TWiT API fields and quality rules adapted from TwitPlayer/Models.swift. */
(function (root) {
  'use strict';
  function str(value) { return typeof value === 'string' ? value : ''; }
  function https(value) { return /^https:\/\/[a-z0-9.-]+(?::443)?\//i.test(str(value)) ? value : ''; }
  function art(value) {
    var best = '', width = Infinity;
    if (!value) { return ''; }
    Object.keys(value.derivatives || {}).forEach(function (key) {
      var d = /(\d+)x(\d+)$/.exec(key), url = https(value.derivatives[key]);
      if (d && url && value.width > 0 && value.height > 0 && +d[1] >= 420 && +d[1] < width &&
          Math.abs(+d[1] / +d[2] - value.width / value.height) < 0.05) {
        width = +d[1]; best = url;
      }
    });
    return best || https(value.url);
  }
  function show(s) {
    return { id: str(s.id), label: str(s.label), teaser: str(s.tagLine), active: s.active === true, art: art(s.coverArt) };
  }
  function episode(e) {
    var media = [];
    if (e.memberOnly !== true) {
      ['video_hd', 'video_large', 'video_small'].forEach(function (key) {
        var value = e[key], url = https(typeof value === 'string' ? value : value && value.mediaUrl);
        if (url && /\.(mp4|m4v|m3u8)(?:[?#]|$)/i.test(url) && media.indexOf(url) < 0) { media.push(url); }
      });
    }
    return { id: str(e.id), label: str(e.label), number: str(e.episodeNumber), date: str(e.airingDate).slice(0, 10),
      teaser: str(e.teaser).slice(0, 1800), memberOnly: e.memberOnly === true, art: art(e.heroImage), media: media };
  }
  function response(kind, data) {
    if (!data || !Array.isArray(data[kind])) { throw new Error('Unexpected TWiT response'); }
    return { count: Number(data.count) || data[kind].length, items: data[kind].map(kind === 'shows' ? show : episode)
      .filter(function (item) { return !!item.id && !!item.label; }) };
  }
  var model = { response: response, episode: episode };
  if (typeof module !== 'undefined' && module.exports) { module.exports = model; } else { root.TwitModels = model; }
}(this));
