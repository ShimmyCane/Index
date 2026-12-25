// Second reader for tools/prepare.py: one sentence per line in, one JSON array of syllables per line out (pinyin-pro).
const { pinyin } = require('../vendor/pinyin-pro-3.29.5.js');
const lines = require('fs').readFileSync(0, 'utf8').split('\n').filter(Boolean);
for (const l of lines) console.log(JSON.stringify(pinyin(l, { type: 'all' }).map(x => (x.isZh ? x.pinyin : ''))));
