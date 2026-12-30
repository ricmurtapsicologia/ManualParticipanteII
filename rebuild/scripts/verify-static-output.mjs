// Fail release if the artifact requires a runtime rather than static delivery.
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
const root=path.resolve('out');
async function files(dir){
 const entries=await readdir(dir,{withFileTypes:true});
 const all=[];
 for(const e of entries){
  if(e.isSymbolicLink()||/\.func$|^functions$/.test(e.name)) throw new Error('Unexpected server artifact: '+e.name);
  const p=path.join(dir,e.name);
  if(e.isDirectory()) all.push(...await files(p));
  else if(e.isFile()) all.push(p);
  else throw new Error('Unexpected output: '+p);
 }
 return all;
}
const entries=await files(root);
const pdf=await readFile(path.join(root,'api/manual'));
const epub=await readFile(path.join(root,'api/epub'));
const health=JSON.parse(await readFile(path.join(root,'api/health'),'utf8'));
const home=await readFile(path.join(root,'index.html'),'utf8');
if(!pdf.subarray(0,5).equals(Buffer.from('%PDF-'))||pdf.length<100000) throw new Error('Missing static PDF');
if(!epub.subarray(0,2).equals(Buffer.from('PK'))||epub.length<100000) throw new Error('Missing static EPUB');
if(health.status!=='ok'||health.pages!==223||health.chapters!==34) throw new Error('Invalid static release metadata');
if(!home.includes('data-page-count="223"')||!home.includes('data-testid="approved-cover"')) throw new Error('Missing static reader');
const bytes=(await Promise.all(entries.map(f=>stat(f)))).reduce((n,s)=>n+s.size,0);
console.log('STATIC_OUTPUT_PASS files='+entries.length+' bytes='+bytes+' deployment-functions=0 (static artifact only)');
