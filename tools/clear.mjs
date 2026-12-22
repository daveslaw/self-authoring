import { chromium } from 'playwright'; import fs from 'fs';
const env=Object.fromEntries(fs.readFileSync('../.env','utf8').split(/\r?\n/).filter(l=>l.includes('=')).map(l=>[l.split('=')[0],l.slice(l.indexOf('=')+1)]));
const ids=process.argv.slice(2);
const b=await chromium.launch(); const p=await (await b.newContext()).newPage();
await p.goto('https://www.selfauthoring.com/Users/Account/AccessDenied?ReturnUrl=%2Fmywork');
await p.fill('#username-email',env.SA_USER); await p.fill('#password',env.SA_PASS);
await Promise.all([p.waitForLoadState('networkidle'),p.click('button[type=submit], input[type=submit]')]);
for(const id of ids){
  await p.goto('https://www.selfauthoring.com/ClearExercise?id='+id);
  const code=(await p.innerText('#layout-content')).match(/enter the text\s*"\s*([^"]+?)\s*"/)[1];
  await p.fill('#confirmationCode-id',code);
  const [r]=await Promise.all([p.waitForNavigation({timeout:30000}).catch(()=>null),p.click('.clear-exercise-buttons')]);
  console.log(id,code,'->',r?r.status():'no nav',new URL(p.url()).pathname);
}
await p.goto('https://www.selfauthoring.com/mywork');
for(const row of await p.locator('table').first().locator('tbody tr').all()){const t=(await row.innerText()).replace(/\s+/g,' ').trim(); if(!t.startsWith('*')) console.log(t);}
await b.close();
