import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/outcomes.js';
const client = readFileSync(new URL('../Js/ae-outcomes.js',import.meta.url),'utf8');
const origins = ['https://amrelharony.com','https://bilingualexecutive.amrelharony.com','https://fintechbilinguals.amrelharony.com'];
const [p,b,f]=origins;
function harness(url,opt={},api=false) {
  const events=new Map(),sent=[],listeners={},location=new URL(url);
  const on=(key,fn)=>{(listeners[key] ||= []).push(fn)};
  const emit=(key,e={})=>{for(const fn of listeners[key]||[])fn(e)};
  let document={addEventListener:on,visibilityState:'visible',...opt.doc};
  const nav={addEventListener:on};
  function update(state,title,url){if(url)location.href=new URL(url,location);if(api)emit('currententrychange')}
  const h={document,history:{pushState:update,replaceState:update},navigator:opt.nav||{},location,URL,
    navigation:api?nav:null,addEventListener:on,fetch:async(endpoint,data)=>{
      assert.equal(endpoint,p+'/api/outcomes');
      assert.equal(data.credentials,'omit');assert.equal(data.referrerPolicy,'no-referrer');
      sent.push(JSON.parse(data.body))
    }};
  h.window=h;
  vm.runInNewContext(client,h);
  const click=(href,dataset={},isTrusted=true)=>emit('click',{isTrusted,target:{closest:()=>({href,dataset,closest:s=>s.includes('invitation')})}});
  return {h,emit,sent,click,document};
}
for (const api of [true,false])test('one view for each arrival / SPA and bfcache, Navigation API '+api,()=>{
  const {h,emit,sent}=harness(f+'/p/one?token=private#ref',{},api);
  h.history.replaceState({},'','/p/one#another'); emit('pageshow'); emit('visibilitychange');
  h.history.pushState({},'','/p/two');h.history.replaceState({},'','/p/two?value=private');
  h.history.pushState({},'','/podcast/ahmed-fakhry');emit('popstate');
  h.history.pushState({},'','/admin');h.history.pushState({},'','/podcast/ahmed-fakhry');
  emit('pageshow',{persisted:true});
  assert.deepEqual(sent.map(r=>r[2]),['p','p','episode-6','episode-6','episode-6']);
  assert.ok(sent.every(d=>d[3]==='view' && d[4]==='surface'));
  assert.ok(!JSON.stringify(sent).includes('private'))
});
test('per-chapter surfaces, no hashes or raw parameters, invalid labels dropped',()=>{
 assert.equal(harness(b+'/human-ai/?chapter=02').sent[0][2],'chapter-2');
 const {h,sent,emit}=harness(b+'/human-ai/?chapter=8');
 for (let view of ['tools','tools','academy','read'])h.history.pushState({},'','?chapter=8&view='+view);
 assert.deepEqual(sent.map(r=>r[2]),['chapter-8','chapter-8-tool','chapter-8-study','chapter-8']);
 for(let action of ['result','saved','copied'])emit('ae:outcome',{detail:{action,content:'book-tool'}});
 emit('ae:outcome',{detail:{action:'result',content:'private phrase'}});
 assert.equal(sent.length,7);
});
test('same-chapter anchors stay local, exercise and new chapter count once',()=>{
 const {click,sent}=harness(b+'/human-ai/?chapter=8#review-case');
 click(b+'/human-ai/?chapter=8#ch08-s8');
 click(b+'/human-ai/?chapter=8#top');
 click(b+'/human-ai/?chapter=8&view=tools');
 click(b+'/human-ai/?chapter=9');
 assert.deepEqual(sent.map(e=>e[3]),['view','started','chapter']);
 const pilot=f+'/podcast/mohamed-yusuf';
 const q=harness(pilot);
 q.click(pilot+'#decision',{aeContent:'episode-19',aeAction:'started'});
 assert.deepEqual(q.sent.map(e=>e[3]),['view','started']);
});
test('privacy, background tabs and unsupported paths',()=>{
 for(const nav of [{webdriver:true},{doNotTrack:'1'},{globalPrivacyControl:true}])assert.deepEqual(harness(p,{nav}).sent,[]);
 for(const u of [f+'/admin',f+'/api/newsletter/confirm?token=ignore',p+'/undocumented',b+'/vip','https://invalid.example/'])assert.equal(harness(u).sent.length,0);
 const {sent,emit,document,h}=harness(f+'/ar/review-capacity',{doc:{visibilityState:'hidden'}});
 assert.equal(sent.length,0);document.visibilityState='visible';emit('visibilitychange');emit('visibilitychange');
 assert.deepEqual(sent,[[2,'community','ar-review','view','surface','community']]);
 h.navigator.globalPrivacyControl=true;emit('ae:outcome',{detail:{action:'completed',content:'review-capacity'}});assert.equal(sent.length,1)
});
test('trusted links send one bounded intent each and no PII',()=>{
 const {click,emit,sent}=harness(p+'/speaking');
 click('https://www.amazon.com/dp/private');click('https://calendly.com/private');
 click('https://open.spotify.com/episode/private',{aeAction:'listened',aeContent:'episode-32'});
 click('mailto:private?body=private');click(b+'/human-ai/?chapter=8');click(b+'/human-ai/example.epub');
 click(p+'/speaking#invite',{},false);click('https://unlisted.example/');
 emit('ae:outcome',{detail:{action:'selected',content:'topic-engineering'}});
 assert.deepEqual(sent.map(r=>r[3]),['view','store','schedule','play','email','chapter','file','selected']);
 assert.ok(!JSON.stringify(sent).includes('private'));
});
test('server and client agree. Legacy, v2 and health coexist on the pre-existing constrained writer.',async()=>{
 const writes=[];
 process.env.SUPABASE_URL='https://invalid.example';process.env.SUPABASE_KEY='fixture';process.env.AE_REPORT_WRITE='fixture';
 globalThis.fetch=async (url,opts)=>{assert.equal(url,'https://invalid.example/rest/v1/rpc/record_ae_outcome');writes.push(JSON.parse(opts.body));return new Response(null,{status:204})};
 async function post(origin,event,status=204,extra={}){
  const body=JSON.stringify(event);
  const r=await handler(new Request(p+'/api/outcomes',{method:'POST',headers:{origin,'content-type':'text/plain','content-length':String(Buffer.byteLength(body)),...extra},body}));
  assert.equal(r.status,status,body);if(status!==403)assert.equal(r.headers.get('access-control-allow-origin'),origin)
 }
 await post(p,['profile','health','opened','health','profile']);
 await post(f,['community','podcast','listened','episode-31','spotify']);
 assert.equal(writes[1].p_action,'listened');
 const {sent,click}=harness(f+'/podcast/bishoy-sawiris');
 for(let i=1;i<=32;i++)click('https://open.spotify.com/episode/id',{aeContent:'episode-'+i});
 for(let event of sent)await post(f,event);
 assert.equal(writes.at(-1).p_content,'v2.play.episode-32');
 const routes=[[p,'/ar'],[p,'/speaker-kit'],[p,'/agentic-banking'],[b,'/human-ai/?chapter=8&view=tools'],[b,'/human-ai/?chapter=8&view=academy'],[f,'/review-capacity'],[f,'/ar/review-capacity'],[f,'/p/one'],[f,'/podcast/ahmed-fakhry'],[f,'/podcast/mohamed-yusuf']];
 for (const [origin,path] of routes){
   const q=harness(origin+path);assert.equal(q.sent.length,1);
   if(origin===p)q.emit('ae:outcome',{detail:{action:'drafted',content:'speaker-email'}});
   if(origin===b)q.emit('ae:outcome',{detail:{action:'result',content:'book-tool'}});
   if(origin===f)q.emit('ae:outcome',{detail:{action:'requested',content:'newsletter'}});
   for(const event of q.sent)await post(origin,event);
 }
 assert.ok(writes.every(x=>x.p_page.length<=32&&x.p_content.length<=32));
 const before=writes.length;
 await post(p, sent[0],400);
 await post('https://example.org',sent[0],403);
 await post(f,sent[0],204,{dnt:'1'});await post(f,sent[0],204,{'sec-gpc':'1'});
 for (const ev of [[2,'community','podcast','play','episode-0','spotify'],[2,'community','podcast','view','surface','email'],[2,'community','p','store','private@example.org','amazon'],[2,'community','https://malformed','play','episode-3','spotify'],[2,'community','p','purchase','amazon','amazon'],[2,'community','p','play',['episode-1'],'spotify']])await post(f,ev,400);
 assert.equal(writes.length,before);
});
