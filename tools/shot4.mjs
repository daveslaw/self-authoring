import { chromium } from 'playwright';
const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1366,height:860}});
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
const url='file:///C:/Users/David%20Lawrence/Projects/self-authoring/prototypes/home-and-next-step/index.html';
for(const v of ['A','B','C']){ await p.goto(url+'#'+v); await p.reload(); await p.screenshot({path:`../prototypes/home-and-next-step/shot-${v}.png`}); }
await p.goto(url+'#A');await p.reload();await p.click('#sNew');await p.screenshot({path:'../prototypes/home-and-next-step/shot-A-new.png'});
await p.click('#sDone');await p.goto(url+'#B');await p.reload();await p.click('#sDone');await p.click('[data-o=pastfirst]');
console.log('B order after toggle:',(await p.locator('#B .card h3').allInnerTexts()).join(' | '));
console.log('errors:',errs.length?errs:'none');await b.close();
