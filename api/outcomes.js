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
  if (!Array.isArray(data)||data.length!==5||source!==data[0]) return done(400);
  const [p_source,p_page,p_action,p_content,p_dest]=data;
  const health=p_page==='health' && p_content==='health' && p_action==='opened' && p_dest===source;
  if (!health && (!pages.has(p_page)||!actions.has(p_action)||!content.has(p_content)||!destinations.has(p_dest))) return done(400);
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
