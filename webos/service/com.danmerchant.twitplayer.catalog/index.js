/* ES5, webOS 3.x Node 0.12. Metadata only; video goes straight to the publisher. */
'use strict';
var https = require('https'), models = require('./models');
var cache = Object.create(null);
function request(params, done) {
  params = params || {};
  var kind = params.kind, show = params.show, page = params.page || 1;
  var path, ended = false, req, timer, body = '', bytes = 0;
  function finish(err, data) { if (!ended) { ended = true; clearTimeout(timer); done(err, data); } }
  if ((kind !== 'shows' && kind !== 'episodes') ||
      (show && (kind !== 'episodes' || typeof show !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(show))) ||
      (typeof page !== 'number' || page % 1 || page < 1 || page > 2000)) {
    return finish(new Error('Invalid catalogue request'));
  }
  path = '/api/v1.0/' + kind + '?page=' + page + (kind === 'shows' ? '&range=100&sort=label' : '&range=25&sort=-airingDate');
  if (show) { path += '&filter%5Bshows%5D=' + encodeURIComponent(show); }
  if (cache[path] && Date.now() - cache[path].time < 600000) { return finish(null, cache[path].data); }
  req = https.get({hostname:'api.twit.tv', path:path, headers:{Accept:'application/hal+json'}}, function (res) {
    if (res.statusCode !== 200) { res.resume(); return finish(new Error('TWiT HTTP ' + res.statusCode)); }
    res.setEncoding('utf8');
    res.on('error', finish);
    res.on('data', function (chunk) {
      bytes += Buffer.byteLength(chunk, 'utf8');
      if (bytes > 8 * 1024 * 1024) { finish(new Error('Catalogue response too large')); req.abort(); }
      else if (!ended) { body += chunk; }
    });
    res.on('end', function () {
      var data, keys;
      if (ended) { return; }
      try { data = models.response(kind, JSON.parse(body)); }
      catch (err) { return finish(err); }
      keys = Object.keys(cache);
      if (keys.length >= 20) { keys.sort(function (a,b) { return cache[a].time - cache[b].time; }); delete cache[keys[0]]; }
      cache[path] = { time: Date.now(), data: data };
      finish(null, data);
    });
  });
  req.on('error', finish);
  timer = setTimeout(function () { finish(new Error('Catalogue request timed out')); req.abort(); }, 17000);
}
module.exports = request;
if (require.main === module) {
  var Service = require('webos-service'), service = new Service('com.danmerchant.twitplayer.catalog');
  service.register('catalog', function (message) {
    request(message.payload, function (err, result) {
      if (err) { message.respond({returnValue:false, errorText:err.message}); }
      else { message.respond({returnValue:true, count:result.count, items:result.items}); }
    });
  });
}
