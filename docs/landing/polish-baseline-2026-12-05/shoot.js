const { chromium } = require(process.cwd()+'/node_modules/playwright');
(async()=>{
 const b = await chromium.launch();
 for (const [name,vp,mobile] of [['desktop',{width:1440,height:900},false],['mobile',{width:390,height:844},true]]) {
  const p = await b.newPage({viewport:vp, isMobile:mobile, deviceScaleFactor:1});
  const reqs=[]; p.on('response', r=>reqs.push([r.url(), r.request().resourceType(), +(r.headers()['content-length']||0)]));
  await p.goto('http://localhost:3100',{waitUntil:'networkidle'});
  await p.waitForTimeout(1500);
  await p.screenshot({path:`./out/${name}-fold.png`});
  // scroll to trigger lazy/reveals
  const h = await p.evaluate(()=>document.body.scrollHeight);
  for(let y=0;y<h;y+=600){await p.evaluate(y=>scrollTo(0,y),y); await p.waitForTimeout(120);}
  await p.evaluate(()=>scrollTo(0,0)); await p.waitForTimeout(500);
  await p.screenshot({path:`./out/${name}-full.png`, fullPage:true});
  const info = await p.evaluate(()=>({h:document.body.scrollHeight, sections:[...document.querySelectorAll('section')].map(s=>({id:s.id, top:Math.round(s.getBoundingClientRect().top+scrollY), h:Math.round(s.offsetHeight), heading:(s.querySelector('h1,h2')||{}).textContent?.slice(0,70)})), fonts:[...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family+' '+f.weight)}));
  console.log(name, JSON.stringify(info,null,0));
  const tot = {}; for(const [u,t,s] of reqs){tot[t]=(tot[t]||0)+s}
  console.log(name,'requests',reqs.length, JSON.stringify(tot));
  reqs.filter(r=>r[1]==='image').forEach(r=>console.log('  img',r[2],r[0].slice(0,140)));
 }
 await b.close();
})();
