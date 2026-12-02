import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const dir='extension', names=['manifest.json','operator.js','planner.js','popup.js','popup.html','popup.css','README.md'];
const read=n=>fs.readFileSync(path.join(dir,n));
const m=JSON.parse(read('manifest.json'));assert.equal(m.manifest_version,3);assert.deepEqual(m.permissions,['activeTab','scripting','sidePanel']);assert.equal(m.side_panel.default_path,'popup.html?panel=1');assert.equal(m.action.default_popup,'popup.html');
const scope=vm.createContext({});new vm.Script(read('operator.js').toString()).runInContext(scope);new vm.Script(read('popup.js').toString());
new vm.Script(read('planner.js').toString()).runInContext(scope);
const plan=(cmd,targets)=>JSON.parse(JSON.stringify(scope.commandPlan(cmd,targets)));
const t=[{id:0,label:'Courses',kind:'click',href:''},{id:1,label:'Search',kind:'search',href:''}];
assert.equal(plan('click Courses',t).target.id,0);assert.equal(plan('scroll down',t).direction,'down');assert.equal(plan('search for biology',t).text,'biology');assert.ok(plan('delete files',t).error);assert.ok(plan('click unknown',t).error);
const html=read('popup.html').toString();for(const id of ['connect','stop','capture','plan','targets','click','refresh','up','down','approve','cancel','review','proposal','command','status','screen','page','panel','activity','provider','model','api-key','clear-key','ai-preview','ai-consent','ai-data','ai-send','ai-cancel','managed-account','account-email','account-password','account-signin','account-signout','account-web','account-status','vision','own-key','workflow-start','workflow-end','workflow-status','ai-image'])assert.ok(html.includes('id="'+id+'"'),id);

const payload=scope.plannerPayload('Please locate the Courses section',t);
assert.equal(JSON.stringify(payload),JSON.stringify({task:'Please locate the Courses section',controls:t.map(({id,label,kind})=>({id,label,kind}))}));
assert.equal(scope.parseAIPlan('{"action":"click","id":0}',payload.task,t).target.id,0);
assert.equal(scope.parseAIPlan('{"action":"scroll","direction":"up"}',payload.task,t).direction,'up');
assert.equal(scope.parseAIPlan('{"action":"search","id":1,"text":"biology"}','Find biology',t).text,'biology');
for(const invalid of ['{"action":"click","id":999}','{"action":"click","id":1}','{"action":"search","id":1,"text":"other"}','{"action":"navigate","url":"https://example.com"}','{"action":"scroll","direction":"sideways"}','not JSON'])assert.throws(()=>scope.parseAIPlan(invalid,'Find biology',t));
let calls=0;
const fake=async(url,opts)=>{calls++;assert.equal(url,'https://openrouter.ai/api/v1/chat/completions');assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');assert.equal(opts.headers.Authorization,'Bearer test-key');const body=JSON.parse(opts.body);assert.equal(body.model,'openrouter/free');assert.equal(body.messages[1].content,JSON.stringify(payload));return {ok:true,json:async()=>({choices:[{message:{content:'{"action":"click","id":0}'}}]})}};
const planned=await scope.requestAIPlan({provider:'openrouter',model:'openrouter/free',key:'test-key',payload,targets:t,fetcher:fake});assert.equal(planned.target.id,0);assert.equal(calls,1);
const gem=await scope.requestAIPlan({provider:'gemini',model:'gemini-3.8-flash',key:'test-key',payload,targets:t,fetcher:async(url,opts)=>{assert.equal(url,'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent');assert.equal(opts.headers['x-goog-api-key'],'test-key');return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:'{"action":"click","id":0}'}]}}]})}}});assert.equal(gem.target.id,0);
let quotaCalls=0;await assert.rejects(()=>scope.requestAIPlan({provider:'openrouter',model:'openrouter/free',key:'test-key',payload,targets:t,fetcher:async()=>{quotaCalls++;return {ok:false,status:429}}}),/quota exceeded/);assert.equal(quotaCalls,1);
await assert.rejects(()=>scope.requestAIPlan({provider:'openrouter',model:'openrouter/auto',key:'test-key',payload,targets:t,fetcher:fake}),/free OpenRouter/);
assert.deepEqual(m.optional_host_permissions,['https://openrouter.ai/*','https://generativelanguage.googleapis.com/*','https://finessers-beta-git-finessers-release-staging-jabe2.vercel.app/*']);
console.log('FINESSERS AI planner: payload minimization, valid and invalid proposals, provider adapters and quota handling PASS (mocked provider responses).');

function crc32(b){let c=0xffffffff;for(const x of b){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}return(c^0xffffffff)>>>0}
function makeZip(prefix){
const local=[],central=[];let offset=0;
for(const n of names){const name=Buffer.from(prefix+n),data=read(n),crc=crc32(data);const l=Buffer.alloc(30);l.writeUInt32LE(0x04034b50);l.writeUInt16LE(20,4);l.writeUInt16LE(33,12);l.writeUInt32LE(crc,14);l.writeUInt32LE(data.length,18);l.writeUInt32LE(data.length,22);l.writeUInt16LE(name.length,26);
const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(33,14);c.writeUInt32LE(crc,16);c.writeUInt32LE(data.length,20);c.writeUInt32LE(data.length,24);c.writeUInt16LE(name.length,28);c.writeUInt32LE(offset,42);local.push(l,name,data);central.push(c,name);offset+=l.length+name.length+data.length}
const cd=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(names.length,8);end.writeUInt16LE(names.length,10);end.writeUInt32LE(cd.length,12);end.writeUInt32LE(offset,16);
return Buffer.concat([...local,cd,end]);}
fs.mkdirSync('public',{recursive:true});fs.writeFileSync('public/Finessers-Chrome-Operator.zip',makeZip('finessers-chrome/'));fs.mkdirSync('release/artifacts',{recursive:true});fs.writeFileSync('release/artifacts/Finessers-Store-Candidate.zip',makeZip(''));console.log('FINESSERS extension: manifest, syntax, command tests PASS; unpacked installer and root-manifest store candidate ZIP packaged.');