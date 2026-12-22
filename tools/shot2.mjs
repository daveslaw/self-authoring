import { chromium } from 'playwright';
const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1366,height:820}});
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
const url='file:///C:/Users/David%20Lawrence/Projects/self-authoring/prototypes/progress-model/index.html';
for(const v of ['A','B','C']){
  await p.goto(url+'#'+v); await p.reload();
  for(let i=0;i<4;i++) await p.click('#fwd');          // move into goal 1
  await p.screenshot({path:`../prototypes/progress-model/shot-${v}.png`});
}
console.log('errors:',errs.length?errs:'none'); await b.close();
