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
console.log('opened in', popup?'new tab':'same tab', new URL(x.url()).origin);
await x.screenshot({path:`../reference/screens/${name}-01.png`, fullPage:true});
const s = await x.evaluate(()=>({
  title:document.title,
  headings:[...document.querySelectorAll('h1,h2,h3,h4')].map(e=>e.innerText.trim()).filter(Boolean).slice(0,20),
  buttons:[...document.querySelectorAll('button,a.btn,[role=button],input[type=button],input[type=submit]')].map(e=>(e.innerText||e.value||'').trim()).filter(Boolean).slice(0,20),
  fields:[...document.querySelectorAll('input,textarea,select')].map(e=>e.tagName+':'+(e.type||'')).slice(0,20),
  nav:[...document.querySelectorAll('nav a, [class*=menu] a, [class*=step] *')].map(e=>e.innerText.trim()).filter(t=>t&&t.length<60).slice(0,30),
  text:document.body.innerText.replace(/\s+/g,' ').slice(0,900)
}));
console.log(JSON.stringify(s,null,1));
await b.close();
