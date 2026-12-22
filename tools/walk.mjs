// Read-only explorer: logs in, opens an exercise, records structure + screenshot. Types nothing into exercise fields.
import { chromium } from 'playwright';
import fs from 'fs';
const env = Object.fromEntries(fs.readFileSync('../.env','utf8').split(/\r?\n/).filter(l=>l.includes('=')).map(l=>[l.split('=')[0],l.slice(l.indexOf('=')+1)]));
const id = process.argv[2], name = process.argv[3];
const b = await chromium.launch(); const ctx = await b.newContext({viewport:{width:1280,height:900}});
const p = await ctx.newPage();
await p.goto('https://www.selfauthoring.com/Users/Account/AccessDenied?ReturnUrl=%2Fmywork');
await p.fill('#username-email', env.SA_USER); await p.fill('#password', env.SA_PASS);
await Promise.all([p.waitForLoadState('networkidle'), p.click('button[type=submit], input[type=submit]')]);
await p.goto('https://www.selfauthoring.com/Contents/Item/Display/'+id);
const [popup] = await Promise.all([ctx.waitForEvent('page',{timeout:15000}).catch(()=>null), p.click('.open-exercise-button')]);
const x = popup || p; await x.waitForLoadState('networkidle').catch(()=>{}); await x.waitForTimeout(3000);

const grab = () => x.evaluate(()=>({
  url:location.pathname, title:document.title,
  headings:[...document.querySelectorAll('h1,h2,h3,h4')].map(e=>e.innerText.trim()).filter(Boolean),
  buttons:[...document.querySelectorAll('button,a.btn,input[type=submit],input[type=button]')].map(e=>(e.innerText||e.value||'').trim()).filter(Boolean),
  fields:[...document.querySelectorAll('input:not([type=hidden]):not([type=submit]),textarea,select')].map(e=>e.tagName.toLowerCase()+(e.tagName=='INPUT'?':'+e.type:'')),
  text:document.body.innerText.replace(/\s+/g,' ').trim()
}));
const safe = async()=>{ for(let t=0;t<5;t++){ try{ return await grab(); }catch(e){ await x.waitForTimeout(1500);} } return null; };
const pages=[]; let last='';
for(let i=1;i<=80;i++){
  await x.waitForLoadState('load').catch(()=>{}); await x.waitForTimeout(1500);
  const d = await safe(); if(!d){console.log('eval failed',i);break;}
  d.n=i; pages.push(d);
  if(i<=3||i%10==0) await x.screenshot({path:`../reference/screens/${name}-${String(i).padStart(2,'0')}.png`,fullPage:true}).catch(()=>{});
  const sig=d.url+d.text.slice(0,200); if(sig===last){console.log('STUCK at',i,d.buttons);break;} last=sig;
  const btn=x.locator('input[type=submit][value=Continue],button:has-text("Continue"),input[value=Next],button:has-text("Next")').first();
  if(!(await btn.count())){console.log('NO CONTINUE at',i,d.buttons);break;}
  await btn.click().catch(()=>console.log('click fail',i));
}
fs.writeFileSync(`../reference/${name}.json`,JSON.stringify(pages,null,1));
console.log('pages',pages.length);
pages.forEach(p=>console.log(p.n,'|',p.headings.join(' / ').slice(0,60),'|',p.fields.length+' fields','|',p.buttons.join(',').slice(0,40)));
await b.close();
