// node tools/build-seed.js ไฟล์.xlsx 2569-11  -> docs/data/population.json
const fs = require('fs'), path = require('path'), XLSX = require('xlsx-js-style');
const src = fs.readFileSync(path.join(__dirname, '../gas/Parse.html'), 'utf8').replace(/<\/?script>/g, '');
const P = new Function(src + ';return PopParse;')();
const wb = XLSX.read(fs.readFileSync(process.argv[2]), { cellDates: true });
const r = P.build(P.read(XLSX, wb), process.argv[3]);
if (r.errors.length) throw new Error(r.errors.join('\n'));
fs.writeFileSync(path.join(__dirname, '../docs/data/population.json'), JSON.stringify({ schema: 2, updated_at: new Date().toISOString(), periods: [r.data] }));
console.log(r.total, r.data.data_date, r.data.units.length, r.warnings);
