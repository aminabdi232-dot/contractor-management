import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {buildSync} from 'esbuild';
const b=buildSync({stdin:{contents:'export {matchOne} from "./src/estimateMatchBatch";export {lineGroup,isEstimateRow} from "./src/estimateBook";export {measurementRows,parseDelimited} from "./src/priceBooks";',resolveDir:process.cwd(),loader:'ts'},platform:'node',bundle:true,format:'esm',write:false});
const {matchOne,lineGroup,parseDelimited,measurementRows,isEstimateRow}=await import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].text).toString('base64'));
const dir='public/price-books/1404/',disciplines=['11','12','13','21'],all=JSON.parse(readFileSync(dir+'index.json','utf8'));
function readBook(d){const book=all.find(x=>x.code===d),raw=JSON.parse(gunzipSync(Buffer.from(readFileSync(dir+book.file,'utf8'),'base64')));assert.equal(raw.length,book.count);assert.equal(new Set(raw.map(r=>r[0])).size,raw.length);return raw.map(([code,description,unit,price,page,sheetRow])=>({code,description,unit,price,page,sheetRow,discipline:d}));}
if(process.env.AUDIT_BOOKS){let count=0;for(const book of all.filter(b=>b.status==='available')){const rows=readBook(book.code);assert(rows.every(r=>/^\d{6}$/.test(r.code)&&r.description));assert(rows.some(isEstimateRow));count+=rows.length;}console.log('Catalog audit',all.length,count);}
const handwritten=new Set(JSON.parse(readFileSync("tools/field-fixtures/handwritten.json","utf8")).map(([d,c,desc])=>JSON.stringify([d,c,desc]))),hard={rows:0,high:0,highCorrect:0,none:0,top1:0,top2:0};
const catalog=disciplines.flatMap(readBook),total={rows:0,high:0,highCorrect:0,suggested:0,none:0,unpriced:0,top1:0,top2:0},failed=[];
for(let i=1;i<=10;i++){
 const name='tools/field-fixtures/field-'+String(i).padStart(2,'0');
 const expected=JSON.parse(readFileSync(name+'.json','utf8')),rows=measurementRows(parseDelimited(readFileSync(name+'.csv','utf8')));
 assert.equal(rows.length,expected.length);assert(rows.every(r=>!r.code));
 const request={rows,catalog,disciplines,votes:[]},t={rows:rows.length,high:0,highCorrect:0,suggested:0,none:0,unpriced:0,top1:0,top2:0};
 for(let j=0;j<rows.length;j++){const l=matchOne(request,j),[d,c]=expected[j],ok=r=>r?.discipline===d&&r?.code===c;const first=l.selected||l.candidates[0]?.row,g=lineGroup(l);t.top1+=+ok(first);t.top2+=+(ok(first)||l.candidates.some(x=>ok(x.row)));if(g==='definite'){t.high++;t.highCorrect+=+ok(l.selected)}else if(g==='suggested')t.suggested++;else if(g==='none')t.none++;else t.unpriced++;if(handwritten.has(JSON.stringify(expected[j].slice(0,3)))){hard.rows++;hard.high+=+(g==="definite");hard.highCorrect+=+(g==="definite"&&ok(l.selected));hard.none+=+(g==="none");hard.top1+=+ok(first);hard.top2+=+(ok(first)||l.candidates.some(x=>ok(x.row)));}if(!ok(first)&&process.env.DEBUG_FIELD) console.log('miss',i,j,d,c,rows[j].description,'=>',first?.discipline,first?.code);}
 for(const k of Object.keys(t))total[k]+=t[k];
 if(t.high/t.rows<.5||t.highCorrect/Math.max(1,t.high)<.9||t.none/t.rows>=.05)failed.push(i);
 console.log('field-'+i,JSON.stringify(t));
}
console.log('TOTAL',total,'failed files',failed);console.log("HANDWRITTEN",hard);
if(process.env.ENFORCE_FIELD){assert.equal(failed.length,0,'Field test gates failed');
 assert(hard.high/hard.rows>=.5&&hard.highCorrect/hard.high>=.9&&hard.none/hard.rows<.05,"Handwritten field test failed");}
