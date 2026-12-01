import {createHmac,timingSafeEqual} from 'node:crypto';
export const config={api:{bodyParser:false}};
export function verifyStripe(raw,sig,secret,now=Date.now()/1000){
 const parts=String(sig||'').split(',');const t=parts.find(x=>x.startsWith('t='))?.slice(2);
 if(!/^\d{1,12}$/.test(t||'')||Math.abs(now-Number(t))>300||!secret)return false;
 const expected=createHmac('sha256',secret).update(t+'.').update(raw).digest();
 return parts.filter(x=>x.startsWith('v1=')).some(x=>{const h=x.slice(3);return /^[a-f0-9]{64}$/i.test(h)&&timingSafeEqual(expected,Buffer.from(h,'hex'))});
}
export default async function handler(req,res){
 if(req.method!=='POST')return res.status(405).end();
 if(process.env.FINESSERS_RELEASE_ENABLED!=='test'||!process.env.FINESSERS_STRIPE_WEBHOOK_SECRET)return res.status(503).end();
 try{let n=0;const chunks=[];for await(const chunk of req){n+=chunk.length;if(n>1000000)return res.status(413).end();chunks.push(chunk)}const raw=Buffer.concat(chunks);
 if(!verifyStripe(raw,req.headers['stripe-signature'],process.env.FINESSERS_STRIPE_WEBHOOK_SECRET))return res.status(400).end();
 const e=JSON.parse(raw);if(e.livemode!==false||!/^evt_[a-zA-Z0-9]+$/.test(e.id)||typeof e.type!=='string')return res.status(400).end();
 if(!['checkout.session.completed','customer.subscription.created','customer.subscription.updated','customer.subscription.deleted','invoice.paid','invoice.payment_failed'].includes(e.type))return res.status(200).json({received:true});
 const u=new URL(process.env.FINESSERS_SUPABASE_URL),k=process.env.FINESSERS_SUPABASE_SERVICE_ROLE;
 if(u.protocol!=='https:'||!u.hostname.endsWith('.supabase.co')||!k)return res.status(503).end();
 const r=await fetch(u.origin+'/rest/v1/finessers_stripe_events?on_conflict=event_id',{method:'POST',headers:{apikey:k,Authorization:'Bearer '+k,'Content-Type':'application/json',Prefer:'resolution=ignore-duplicates,return=minimal'},body:JSON.stringify({event_id:e.id,event_type:e.type}),signal:AbortSignal.timeout(10000),redirect:'error'});
 return res.status(r.ok?200:502).json({received:r.ok});
 }catch{return res.status(400).end()}
}
