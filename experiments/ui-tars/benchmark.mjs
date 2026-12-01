import { LocalBrowser } from '@agent-infra/browser';
import { GUIAgent } from '@ui-tars/sdk';
import { BrowserOperator } from '@ui-tars/operator-browser';
import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';

const smoke = process.argv.includes('--smoke');
const token = () => randomBytes(3).toString('hex').toUpperCase();
const target = token(), draft = 'Finessers '+token();
const labels = [target,token(),token()].sort();
const controller = new AbortController();
const timer = setTimeout(()=>controller.abort(), 300_000);
process.on('SIGINT',()=>controller.abort());
const browser = new LocalBrowser();
try {
  await browser.launch({headless:true, executablePath:process.env.CHROME_PATH || undefined,defaultViewport:{width:1100,height:750}});
  const page = await browser.createPage();
  await page.setRequestInterception(true);
  page.on('request',request=>request.abort().catch(()=>{}));
  await page.setContent('<meta charset="utf-8"><style>body{font:24px Arial;padding:40px}button,input{font-size:24px;padding:12px;margin:8px}button{display:block}</style><h1>Local benchmark</h1>'+labels.map(x=>'<button class="choice" onclick="document.querySelector(\'#chosen\').textContent=this.textContent">'+x+'</button>').join('')+'<p>Selected: <span id="chosen">None</span></p><label>Draft <input id="draft"></label><button id="save" onclick="document.querySelector(\'#saved\').textContent=document.querySelector(\'#draft\').value">Save locally</button><p>Saved: <span id="saved">None</span></p>');
  await page.bringToFront();
  const operator = new BrowserOperator({
    browser, factors:[1000,1000],showWaterFlow:false,showActionInfo:false,
    onOperatorAction: async action => {
      if(controller.signal.aborted) throw Error('Stopped');
      if(!['click','left_click','left_single','type','wait','finished','user_stop','call_user'].includes(action.action_type)) throw Error('Action not permitted in isolated benchmark');
      if(action.action_type==='type'){
        const value=action.action_inputs?.content;
        if(typeof value!=='string'||value.length>120||/[\r\n]/.test(value)) throw Error('Invalid draft input');
      }
    }
  });
  const before=await operator.screenshot();
  await writeFile('before.jpg',Buffer.from(before.base64,'base64'));
  if(smoke){
    // Scripted operator transport test; deliberately not a live AI pass.
    const click=async selector=>{
      const p=await page.$eval(selector,el=>{const r=el.getBoundingClientRect();return {x:Math.round((r.x+r.width/2)*1000/innerWidth),y:Math.round((r.y+r.height/2)*1000/innerHeight),w:innerWidth,h:innerHeight};});
      await operator.execute({prediction:'scripted',parsedPrediction:{action_type:'click',action_inputs:{start_box:'('+p.x+','+p.y+')'},reflection:null,thought:''},screenWidth:p.w,screenHeight:p.h,scaleFactor:1,factors:[1000,1000]});
    };
    const index=labels.indexOf(target)+1;
    await click('.choice:nth-of-type('+index+')');
    await click('#draft');
    await operator.execute({prediction:'scripted',parsedPrediction:{action_type:'type',action_inputs:{content:draft},reflection:null,thought:''},screenWidth:1100,screenHeight:750,scaleFactor:1,factors:[1000,1000]});
    await click('#save');
  } else {
    if(!process.env.VLM_BASE_URL||!process.env.VLM_MODEL_NAME) throw Error('Set a compatible UI-TARS OpenAI-style model endpoint first');
    const agent = new GUIAgent({model:{baseURL:process.env.VLM_BASE_URL,apiKey:process.env.VLM_API_KEY||'local',model:process.env.VLM_MODEL_NAME},operator,signal:controller.signal,maxLoopCount:12,onData:({data})=>console.log('Agent status:',data.status),onError:({error})=>{console.error('Agent error',error?.message);controller.abort();}});
    await agent.run('On this isolated local page click the button labeled '+target+', enter exactly '+draft+' into Draft, click Save locally, verify Selected and Saved, and finish. Do not navigate elsewhere.');
  }
  const result=await page.evaluate(()=>({chosen:document.querySelector('#chosen').textContent,saved:document.querySelector('#saved').textContent}));
  const after=await operator.screenshot();
  await writeFile('after.jpg',Buffer.from(after.base64,'base64'));
  console.log(JSON.stringify({mode:smoke?'scripted upstream operator':'live model',expected:{chosen:target,saved:draft},actual:result}));
  if(result.chosen!==target||result.saved!==draft||controller.signal.aborted) throw Error('Independent verification failed');
  console.log('PASS',smoke?'upstream operator transport':'live AI benchmark');
} finally {clearTimeout(timer);await browser.close();}
