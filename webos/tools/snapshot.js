'use strict';
/* Read public responses fetched from official API URLs. No media is downloaded. */
const fs = require('fs'), models = require('../app/models');
const data = {asOf:new Date().toISOString().slice(0,10),shows:models.response('shows',JSON.parse(fs.readFileSync(process.argv[2]))),
  episodes:models.response('episodes',JSON.parse(fs.readFileSync(process.argv[3]))),byShow:{}};
for (let i=4;i<process.argv.length;i+=2) {
  data.byShow[process.argv[i]]=models.response('episodes',JSON.parse(fs.readFileSync(process.argv[i+1])));
}
process.stdout.write('window.TwitSnapshot = '+JSON.stringify(data)+';\n');
