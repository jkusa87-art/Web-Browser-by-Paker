'use strict';
// Udawane profile Chrome i Firefoksa do testów importu.
const fs = require('fs'), path = require('path');
const at = Date.now() - 864e5; let sql = null; try { sql = require('node:sqlite'); } catch { /* starszy silnik */ }
exports.at = at;
exports.chrome = (dir) => {
  const c = (t) => String((t + 11644473600000) * 1000); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'Bookmarks'), JSON.stringify({ roots: { bookmark_bar: { type: 'folder', name: 'Pasek', children: [{ type: 'url', name: 'Onet', url: 'https://www.onet.pl/', date_added: c(at) }, { type: 'folder', name: 'Kuchnia', children: [{ type: 'url', name: 'Przepisy', url: 'https://przepisy.example/', date_added: c(at) }] }] }, other: { type: 'folder', children: [{ type: 'url', name: 'x', url: 'javascript:alert(1)' }] } } }));
  if (!sql) return; const d = new sql.DatabaseSync(path.join(dir, 'History')); d.exec('CREATE TABLE urls(id INTEGER PRIMARY KEY,url,title,last_visit_time INTEGER,hidden INTEGER)'); d.exec(`INSERT INTO urls VALUES(1,'https://kolej.example/bilety','Bilety na pociąg',${c(at)},0),(2,'https://ukryta.example/','x',${c(at)},1)`); d.close();
};
exports.firefox = (dir) => {
  fs.mkdirSync(dir, { recursive: true }); const d = new sql.DatabaseSync(path.join(dir, 'places.sqlite'));
  d.exec("CREATE TABLE moz_places(id INTEGER PRIMARY KEY,url,title,last_visit_date INTEGER,hidden INTEGER);CREATE TABLE moz_bookmarks(id INTEGER PRIMARY KEY,type,fk,parent,position,title,dateAdded INTEGER,guid)");
  d.exec(`INSERT INTO moz_places VALUES(1,'https://lis.example/','Lis',${at * 1000},0),(2,'https://praca.example/','Praca',NULL,0)`);
  d.exec(`INSERT INTO moz_bookmarks VALUES(1,2,NULL,0,0,'','0','root________'),(2,2,NULL,1,0,'toolbar',0,'toolbar_____'),(3,2,NULL,1,1,'tags',0,'tags________'),(4,2,NULL,2,0,'Firma',0,'a'),(5,1,1,2,1,'Lisek',${at * 1000},'b'),(6,1,2,4,0,'Biuro',${at * 1000},'c'),(7,2,NULL,3,0,'etykieta',0,'d'),(8,1,1,7,0,NULL,0,'e')`); d.close();
};
