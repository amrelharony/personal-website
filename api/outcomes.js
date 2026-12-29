export const config = { runtime: 'edge' };

// A public click counter. Accept fixed labels only, without forwarding client headers.
const sites = new Map([
  ['https://amrelharony.com','profile'],
  ['https://bilingualexecutive.amrelharony.com','series'],
  ['https://agile.amrelharony.com','agile'],
  ['https://fintechbilinguals.amrelharony.com','community']
]);
const destinations = new Set([...sites.values(),'adplist','calendly','amazon','youtube','spotify','linkedin','email']);
const pages = new Set(['home','other','books','speaking','speaker-kit','mentoring','ar','agentic-banking',
  'agile-at-work-vol-2','human-ai','the-bilingual-executive','amr-elharony','comics',
  'book','decision-log','podcast','review-capacity','reading-paths','archive','category','series','p',
  'episode-36','ar-review', ...Array.from({length:13},(_,i)=>'chapter-'+(i+1))]);
const content = new Set([...pages,...destinations,'book-tool','agile-preview','speaker-email','pdf','epub',
  'checklist','tool','standup','reading-path','book-1','book-2',...Array.from({length:31},(_,i)=>'episode-'+(i+1))]);
const actions = new Set(['completed','opened','started','downloaded','enquiry','booking','listened','read','purchase']);
// Keep the original five-field protocol intact. V2 is restricted to the
// three named clients and uses the current database's bounded content field.
// Reports decode the v2.<event>.<label> tuple. No schema or key changes.
const surfaces = {
  profile: new Set(['home','books','speaking','speaker-kit','mentoring','ar','agentic-banking','agile-at-work-vol-2']),
  series: new Set(['home','the-bilingual-executive','amr-elharony']),
  community: new Set(['home','podcast','review-capacity','ar-review','archive','category','series','p','tags','search','thoughts','reading-paths'])
};
const chapter = /^(?:human-ai|chapter-(?:[1-9]|1[0-3]))(?:-tool|-study)?$/;
const episode = /^episode-[1-9]\d{0,2}$/;
const permitted = new Set([...surfaces.profile,...surfaces.series,...surfaces.community,
  'book-tool','speaker-email','pdf','epub','checklist','tool','standup','reading-path','book-1','book-2',
  'topic-banking','topic-engineering','topic-careers','newsletter','surface']);
const v2dest = new Set(['profile','series','community','adplist','calendly','amazon','youtube','spotify','linkedin','email']);
const verbs = new Set(['view','email','file','store','schedule','play','link','chapter','started','completed',
  'saved','copied','result','selected','drafted','requested']);
function decodeV2(data,originSite) {
  if (data.length!==6 || data[1]!==originSite || !Object.hasOwn(surfaces,originSite)
      || !data.slice(1).every(value=>typeof value==='string')) return null;
  const [,site,route,verb,label,destination] = data;
  if (!surfaces[site].has(route) && !(site==='series' && chapter.test(route)) &&
      !(site==='community' && episode.test(route))) return null;
  if (!verbs.has(verb) || !v2dest.has(destination) ||
      !(permitted.has(label) || v2dest.has(label) || chapter.test(label) || episode.test(label))) return null;
  if ((verb==='view') !== (label==='surface') || (verb==='view' && destination!==site)) return null;
  if (verb==='play' && !['spotify','youtube'].includes(destination)) return null;
  if (verb==='store' && destination!=='amazon') return null;
  if (verb==='schedule' && !['calendly','adplist'].includes(destination)) return null;
  if (verb==='file' && !['pdf','epub'].includes(label)) return null;
  if (verb==='email' && (destination!=='email' || label!=='speaker-email')) return null;
  const encoded = 'v2.'+verb+'.'+label;
  if (encoded.length>32) return null;
  return [site,route,'opened',encoded,destination];
}

export default async function handler(req) {
  const origin=req.headers.get('origin'), source=sites.get(origin);
  const headers={'cache-control':'no-store',vary:'Origin'};
  const done=status=>new Response(null,{headers,status});
  if (!source) return done(403);
  headers['access-control-allow-origin']=origin;
  if(req.method!=='POST') return done(405);
  if(req.headers.get('sec-gpc')==='1'||req.headers.get('dnt')==='1') return done(204);
  const length=Number(req.headers.get('content-length'));
  if (!length||length>192||!req.headers.get('content-type')?.startsWith('text/plain')) return done(400);
  let data;
  try { data=await req.json(); } catch { return done(400); }
  const v2=Array.isArray(data) && data[0]===2;
  if (v2) data=decodeV2(data,source);
  if (!Array.isArray(data)||data.length!==5||source!==data[0]) return done(400);
  const [p_source,p_page,p_action,p_content,p_dest]=data;
  const health=p_page==='health' && p_content==='health' && p_action==='opened' && p_dest===source;
  if (!v2 && !health && (!pages.has(p_page)||!actions.has(p_action)||!content.has(p_content)||!destinations.has(p_dest))) return done(400);
  const key=process.env.SUPABASE_KEY, p_key=process.env.AE_REPORT_WRITE;
  if (!key||!p_key) return done(503);
  try {
    const response=await fetch(process.env.SUPABASE_URL+'/rest/v1/rpc/record_ae_outcome',{
      method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},
      body:JSON.stringify({p_key,p_source,p_page,p_action,p_content,p_dest}),
      signal:AbortSignal.timeout(4000)
    });
    return done(response.ok?204:502);
  } catch { return done(502); }
}
