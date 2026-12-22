import { chromium } from 'playwright';
const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1366,height:820}});
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
const url='file:///C:/Users/David%20Lawrence/Projects/self-authoring/prototypes/review-and-reread/index.html';
for(const v of ['A','B','C']){
  await p.goto(url+'#'+v); await p.reload();
  if(v==='B'){await p.click('.gc >> nth=0');}
  if(v==='C'){await p.click('.gl>button >> nth=1');}
  await p.waitForTimeout(200);
  await p.screenshot({path:`../prototypes/review-and-reread/shot-${v}.png`});
}
// edit test in A and mid mode
await p.goto(url+'#A');await p.reload();await p.click('#A p[data-g="0"][data-r="0"]');await p.fill('textarea.edit','Edited text here');await p.click('h1');
console.log('edit saved:',await p.locator('#A p[data-g="0"][data-r="0"]').innerText());
await p.click('#mMid');console.log('mid gaps:',await p.locator('#A .gap').count());
console.log('errors:',errs.length?errs:'none'); await b.close();
