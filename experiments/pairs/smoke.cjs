const {chromium}=require("playwright"),assert=require("node:assert/strict"),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({chromiumSandbox:true});
 try{
 for(const width of [390,1280]){
 const page=await browser.newPage({viewport:{width,height:830}});page.setDefaultTimeout(6000);
 await page.goto(require("url").pathToFileURL(path.resolve(process.argv[2])).href);
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && document.querySelector('#a img').naturalWidth>0));
 await page.click('#a');await page.click('#plus');await page.click('#swap');await page.click('#close');
 await page.click('#choices button');await page.click('#next');await page.reload();
 assert.match(await page.textContent('#count'),/^2 /);
 await page.click('#prev');assert.equal(await page.textContent('#choices .on'),'A better');
 for(const kind of ['json','csv']){
 const [d]=await Promise.all([page.waitForEvent('download'),page.click('#'+kind)]);
 const text=require('fs').readFileSync(await d.path(),'utf8');assert(text.includes('A better'));
 }
 await page.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
