// Run only against locally built output. All non-loopback browser traffic is blocked.
const engine=process.env.GE_ENGINE||'chromium';
assertEngine();
function assertEngine(){if(!['chromium','firefox','webkit'].includes(engine))throw Error('Unsupported test engine')}
const driver=require('playwright')[engine];
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {execFileSync}=require('node:child_process');
const sizes=[[320,568],[375,667],[390,844],[430,932],[568,320],[844,390],[767,1024],[768,1024],[820,1024],[1023,1024],[1024,768],[1280,720],[1440,900],[1920,1080]];
const ids=['home','about','services','approach','industries','contact'];
const values=['hoa-board','vendor-contract','risk-assessment','physical-security','general-inquiry'];
const fixture=[['Test section','Synthetic policy text for QA only.']];
async function run(){
 const {preview}=await import('vite');
 assert(fs.readFileSync('public/guardian-elite-logo.png').equals(fs.readFileSync('dist/guardian-elite-logo.png')));
 const browser=await driver.launch({headless:true});console.log('ENGINE',engine,browser.version());
 try{
 for(const enabled of [false,true]){
   if(enabled && !fs.existsSync('dist-ge-test/index.html'))execFileSync('npm',['run','build','--','--outDir','dist-ge-test'],{stdio:'inherit',env:{...process.env,VITE_GE_PRIVACY:'approved',VITE_GE_POLICY_SECTIONS:JSON.stringify(fixture)}});
   const server=await preview({build:{outDir:enabled?'dist-ge-test':'dist'},preview:{port:4173,host:'127.0.0.1',strictPort:true,open:false}});
   try{
   for(const [width,height] of enabled?sizes:[[390,844],[768,1024],[1280,720]]){
    const context=await browser.newContext({viewport:{width,height},hasTouch:width<1100,serviceWorkers:'block',reducedMotion:'reduce'});
    const p=await context.newPage();p.setDefaultTimeout(6000);
    const errors=[],requests=[];let reject=false;console.log('CHECK',engine,width,height,enabled);
    p.on('pageerror',err=>errors.push(err.message));
    await context.route('**/*',async route=>{
      const req=route.request(),url=new URL(req.url());
      if(url.origin==='http://127.0.0.1:4173'&&req.method()==='GET')return route.continue();
      if(url.hostname==='ewcwhhwdnfvowfozkrkc.supabase.co'&&url.pathname==='/functions/v1/smart-api'&&req.method()==='POST'){
        requests.push(req.postDataJSON());
        await new Promise(resolve=>setTimeout(resolve,100));
        return route.fulfill({status:reject?503:200,headers:{'access-control-allow-origin':'*'},json:{success:!reject}});
      }
      if(req.method()==='POST')errors.push('Unexpected POST destination');
      return route.abort();
    });
    try{
      await p.goto('http://127.0.0.1:4173/');
      await p.locator('h1').waitFor();
      const click=async l=>width<1100?l.tap():l.click();
      assert.equal(await p.locator('link[rel=canonical]').getAttribute('href'),'https://guardianelitefl.com/');
      assert.equal(await p.locator('meta[property="og:url"]').getAttribute('content'),'https://guardianelitefl.com/');
      assert.equal(await p.locator('meta[name="description"]').count(),1);
      assert.equal(await p.locator('a[href="mailto:Info@guardianelitefl.com"]').count(),2);
      assert(await p.locator('a[href="tel:+14074349782"]').count()>=2);
      assert((await p.title()).includes('Guardian Elite Risk & Advisory Services'));
      assert((await p.locator('body').innerText()).includes('Guardian Elite Security Services LLC'));
      assert(await p.locator('header img').evaluate(el=>el.naturalWidth>0));
      assert.equal(await p.locator('button.ge-policy').count(),enabled?3:0);
      assert.equal(await p.locator('dialog').count(),enabled?1:0);
      assert.equal(await p.getByRole('button',{name:'Follow Guardian Elite'}).count(),0);
      assert(await p.locator('footer a[href*="instagram.com"]').count());
      const menu=p.locator('#ge-toggle');assert.equal(await menu.isVisible(),width<1024);
      if(width<1024){await click(menu);await menu.focus();await p.keyboard.press('Escape');await p.locator('#ge-panel').waitFor({state:'detached'})}
      for(const id of ids){
        if(width<1024)await click(menu);
        const links=p.locator(width<1024?'#ge-panel a':'header nav a');
        assert.deepEqual((await links.evaluateAll(els=>els.filter(e=>e.innerText.trim()&&e.hash).map(e=>e.hash.slice(1)))).slice(0,6),ids);
        await click(links.filter({hasText:new RegExp('^'+({home:'Home',about:'About',services:'Services',approach:'Our Approach',industries:'Industries',contact:'Contact'})[id]+'$')}).first());
        await p.waitForURL('**/#'+id);
        await p.locator('#ge-panel').waitFor({state:'detached'});
        await p.waitForFunction(key=>{let y=document.getElementById(key).getBoundingClientRect().top;return y>=-1&&y<innerHeight},id);
      }
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('form label')].every(l=>l.control.required===l.innerText.includes('*'))));
      if(enabled)for(const sel of ['form .ge-policy','footer .ge-policy']){
        await click(p.locator(sel));await p.getByText(fixture[0][1]).waitFor();
        await p.keyboard.press('Escape');await p.locator('dialog').waitFor({state:'hidden'});
      }
      assert.deepEqual(await p.locator('select option').evaluateAll(els=>els.map(el=>el.value)),['',...values]);
      await click(p.locator('form button[type=submit]'));assert.equal(requests.length,0);
      if(enabled&&[390,768,1280].includes(width)){
        for(const value of values){
          await p.fill('#name','Synthetic');await p.fill('#email','not-an-email');await p.selectOption('select',value);await p.fill('#message','QA');
          await click(p.locator('[type=submit]'));assert.equal(requests.length,0);
          await p.fill('#email','qa@example.invalid');reject=true;
          await click(p.locator('[type=submit]'));await p.getByText('Something went wrong',{exact:true}).first().waitFor();
          assert.equal(await p.inputValue('#message'),'QA');assert.equal(requests.length,1);
          reject=false;await p.evaluate(()=>{const form=document.querySelector('form');form.requestSubmit();form.requestSubmit()});
          await p.waitForFunction(()=>document.querySelector('#message').value==='');
          assert.equal(requests.length,2);
          assert.deepEqual(requests[1],{name:'Synthetic',email:'qa@example.invalid',company:'',message:'QA',advisoryType:value});
          requests.length=0;
          await p.reload();await p.locator('form').waitFor({state:'attached'});
        }
      }
      assert.deepEqual(errors,[]);console.log('PASS',width,height,enabled?'synthetic policy':'default policy off');
    }finally{await context.close()}
   }
   }finally{await new Promise(resolve=>server.httpServer.close(resolve))}
 }
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
