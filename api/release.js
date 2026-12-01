import {ReleaseError,fail,runManagedPlan,activeSubscription,SYSTEM} from '../server/release-core.mjs';
const E=process.env;
const origin='https://finessers-beta-git-finessers-release-staging-jabe2.vercel.app';
function env(name){const value=E[name];if(!value)fail(503,'Release staging is not configured.');return value}
function base(){const u=new URL(env('FINESSERS_SUPABASE_URL'));if(u.protocol!=='https:'||!u.hostname.endsWith('.supabase.co')||u.pathname!=='/')fail(503,'Database configuration invalid.');return u.origin}
function testKey(){const k=env('FINESSERS_STRIPE_TEST_KEY');if(!/^(sk|rk)_test_/.test(k))fail(503,'Only Stripe test mode is allowed.');return k}
async function json(url,opts={},error='Service unavailable.'){
 let r;try{r=await fetch(url,{...opts,signal:AbortSignal.timeout(15000),redirect:'error',cache:'no-store'})}catch{fail(502,error)}
 if(!r.ok)fail(r.status===429?429:502,error);return r.json()
}
function db(path,opts={}){const k=env('FINESSERS_SUPABASE_SERVICE_ROLE');return json(base()+'/rest/v1/'+path,{...opts,headers:{apikey:k,Authorization:'Bearer '+k,'Content-Type':'application/json',...opts.headers}})}
async function authenticate(token){
 if(typeof token!=='string'||token.length>6000||!token)fail(401,'Sign in first.');
 const k=env('FINESSERS_SUPABASE_ANON_KEY');let r;try{r=await fetch(base()+'/auth/v1/user',{headers:{apikey:k,Authorization:'Bearer '+token},signal:AbortSignal.timeout(10000),redirect:'error'})}catch{fail(502,'Authentication unavailable.')}
 if(!r.ok)fail(401,'Session expired or invalid.');const u=await r.json();if(!u.id||u.is_anonymous||!u.email_confirmed_at)fail(401,'Confirm your email and sign in.');return u
}
async function stripe(path,params,idem){return json('https://api.stripe.com/v1/'+path,{method:params?'POST':'GET',headers:{Authorization:'Bearer '+testKey(),'Stripe-Version':'2025-06-30.basil',...(params?{'Content-Type':'application/x-www-form-urlencoded'}:{}),...(idem?{'Idempotency-Key':idem}:{})},...(params?{body:new URLSearchParams(params)}:{})},'Stripe test service unavailable.')}
async function customer(user,create=false){
 const rows=await db('finessers_customers?select=stripe_customer&user_id=eq.'+encodeURIComponent(user.id));
 if(rows[0])return rows[0].stripe_customer;if(!create)return null;
 const c=await stripe('customers',{'metadata[finessers_user]':user.id},'finessers-test-customer-'+user.id);
 if(c.livemode!==false||!/^cus_/.test(c.id))fail(502,'Unexpected customer response.');
 await db('finessers_customers?on_conflict=user_id',{method:'POST',headers:{Prefer:'resolution=ignore-duplicates,return=representation'},body:JSON.stringify({user_id:user.id,stripe_customer:c.id})});
 return customer(user,false)
}
async function subscriptions(c){return stripe('subscriptions?customer='+encodeURIComponent(c)+'&status=all&limit=100&expand%5B%5D=data.latest_invoice')}
async function entitlement(id){const c=await customer({id});return !!c&&activeSubscription(await subscriptions(c),{customer:c,price:env('FINESSERS_STRIPE_PRICE_ID'),user:id})}
async function plan(input){
 const key=env('FINESSERS_OPENROUTER_KEY'),model=input.image?env('FINESSERS_VISION_MODEL'):env('FINESSERS_TEXT_MODEL');
 if(!/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.:-]+$/.test(model))fail(503,'Model configuration invalid.');
 const text=JSON.stringify({task:input.task,controls:input.controls});
 const content=input.image?[{type:'text',text},{type:'image_url',image_url:{url:input.image}}]:text;
 const d=await json('https://openrouter.ai/api/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({model,messages:[{role:'system',content:SYSTEM},{role:'user',content}],max_tokens:512,temperature:0,stream:false})},'AI provider unavailable or quota exhausted. No retries.');
 return d.choices?.[0]?.message?.content
}
async function login(action,b){
 const k=env('FINESSERS_SUPABASE_ANON_KEY');if(typeof b.email!=='string'||b.email.length>254||typeof b.password!=='string'||b.password.length<8||b.password.length>128)fail(400,'Enter an email and password of 8–128 characters.');
 const url=base()+'/auth/v1/'+(action==='signup'?'signup':'token?grant_type=password');
 let r;try{r=await fetch(url,{method:'POST',headers:{apikey:k,'Content-Type':'application/json'},body:JSON.stringify({email:b.email,password:b.password}),signal:AbortSignal.timeout(10000),redirect:'error'})}catch{fail(502,'Authentication unavailable.')}
 if(!r.ok)fail(r.status===429?429:400,'Authentication unsuccessful.');
 const d=await r.json();return {access_token:d.access_token||null,expires_in:d.expires_in||null,message:d.access_token?'Signed in.':'Check your email to confirm your account.'}
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');res.setHeader('Vary','Origin');
 const o=req.headers.origin,allowed=o===origin||(E.FINESSERS_EXTENSION_ORIGIN&&o===E.FINESSERS_EXTENSION_ORIGIN);
 if(allowed){res.setHeader('Access-Control-Allow-Origin',o);res.setHeader('Access-Control-Allow-Headers','Content-Type, Authorization');res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS')}
 if(req.method==='OPTIONS')return res.status(allowed?204:403).end();
 if(req.method!=='POST')return res.status(405).json({error:'POST required.'});
 if(!allowed)return res.status(403).json({error:'Origin not allowed.'});
 try{
 if(E.FINESSERS_RELEASE_ENABLED!=='test')fail(503,'Release staging is disabled until test services are configured.');
 const b=typeof req.body==='string'?JSON.parse(req.body):req.body;if(!b||JSON.stringify(b).length>750000)fail(400,'Invalid request.');
 const action=b.action; if(action==='signup'||action==='signin')return res.json(await login(action,b));
 const token=String(req.headers.authorization||'').replace(/^Bearer /,'');
 if(action==='plan')return res.json({proposal:await runManagedPlan({token,body:b,deps:{authenticate,entitled:entitlement,reserve:async id=>(await db('rpc/finessers_reserve',{method:'POST',body:JSON.stringify({p_user:id})}))===true,plan}})});
 const u=await authenticate(token);
 if(action==='status')return res.json({active:await entitlement(u.id),mode:'test'});
 if(action==='checkout'){
 const c=await customer(u,true);if(!c)fail(502,'Customer provisioning failed.');
 const list=await subscriptions(c);if(list.has_more||list.data?.some(s=>!['canceled','incomplete_expired'].includes(s.status)))fail(409,'Existing subscription found. Use billing portal.');
 const price=env('FINESSERS_STRIPE_PRICE_ID'),p=await stripe('prices/'+encodeURIComponent(price));
 if(p.livemode!==false||!p.active||p.currency!=='usd'||p.unit_amount!==1999||p.recurring?.interval!=='month'||p.recurring?.interval_count!==1)fail(503,'Test price must be $19.99/month.');
 const session=await stripe('checkout/sessions',{mode:'subscription',customer:c,'line_items[0][price]':price,'line_items[0][quantity]':'1','subscription_data[metadata][finessers_user]':u.id,success_url:origin+'/release-account.html?checkout=success',cancel_url:origin+'/release-account.html?checkout=cancel'},'finessers-test-checkout-'+u.id+'-'+Math.floor(Date.now()/1800000));
 if(session.livemode!==false||new URL(session.url).hostname!=='checkout.stripe.com')fail(502,'Unexpected checkout response.');
 return res.json({url:session.url,mode:'test'})
 }
 if(action==='portal'){const c=await customer(u);if(!c)fail(404,'No billing account.');const s=await stripe('billing_portal/sessions',{customer:c,return_url:origin+'/release-account.html'});if(new URL(s.url).hostname!=='billing.stripe.com')fail(502,'Unexpected portal response.');return res.json({url:s.url})}
 fail(400,'Unknown action.');
 }catch(e){return res.status(e instanceof ReleaseError?e.status:500).json({error:e instanceof ReleaseError?e.message:'Release request failed.'})}
}
