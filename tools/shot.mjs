import { chromium } from 'playwright';
const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1366,height:800}});
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
const url='file:///C:/Users/David%20Lawrence/Projects/self-authoring/prototypes/writing-experience/index.html';
for(const v of ['A','B','C']){
  await p.goto(url+'#'+v); await p.reload();
  await p.locator(`#${v} textarea`).click();
  await p.keyboard.type('Mostly I want to stop putting things off at work, and to look after my sleep better.',{delay:5});
  await p.waitForTimeout(900);
  await p.screenshot({path:`../prototypes/writing-experience/shot-${v}.png`});
}
console.log('errors:',errs.length?errs:'none'); await b.close();
