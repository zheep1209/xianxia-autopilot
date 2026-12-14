const fs = require('fs');
const j = JSON.parse(fs.readFileSync(__dirname + '/../full_capture.json','utf8'));
const want = process.argv[2] || 'sect_state';
const frames = j.frames.map(f => { try { return JSON.parse(f); } catch { return null; } }).filter(Boolean);
for (const f of frames) {
  if (f.t === want) {
    console.log(JSON.stringify(f, null, 2).slice(0, 20000));
  }
}
