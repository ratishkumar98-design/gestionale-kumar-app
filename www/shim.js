/* Ponte tra il gestionale (scritto per Claude) e Firebase.
   Fornisce window.claude.use('user'|'db'|'downloads'|'assets') con la stessa interfaccia. */
(function(){
  const cfg=window.FIREBASE_CONFIG||{};
  const ok=cfg.apiKey&&cfg.apiKey!=='INCOLLA_QUI';
  let auth,fs,st,me=null,loginP=null;
  if(ok){firebase.initializeApp(cfg);auth=firebase.auth();fs=firebase.firestore();st=firebase.storage();
    fs.enablePersistence({synchronizeTabs:true}).catch(()=>{});}
  const css='position:fixed;inset:0;z-index:99999;background:#f6f1e7;display:grid;place-items:center;padding:20px;font:16px system-ui,sans-serif;color:#101828';
  function box(html){let o=document.getElementById('kt-login');if(!o){o=document.createElement('div');o.id='kt-login';o.style.cssText=css;document.body.appendChild(o)}o.innerHTML='<div style="max-width:360px;width:100%;background:#fff;border:1px solid #c9c2b3;border-radius:10px;padding:24px">'+html+'</div>';return o}
  const inp='width:100%;box-sizing:border-box;padding:12px;margin:6px 0 12px;border:1px solid #c9c2b3;border-radius:6px;font:inherit';
  const btn='width:100%;padding:13px;border:0;border-radius:6px;background:#0f6f7c;color:#fff;font:700 16px system-ui;cursor:pointer';
  function setupMissing(){box('<h2 style="margin:0 0 8px">Gestionale Kumar</h2><p>Manca la configurazione Firebase. Compila <b>www/firebase-config.js</b> (vedi README) e ricostruisci l\'app.</p>');return new Promise(()=>{})}
  async function loadMe(u){
    const d=await fs.doc('utenti/'+u.uid).get();
    if(!d.exists)return null;
    const x=d.data();return {uid:u.uid,name:x.name||u.email,role:x.role||'driver',appId:x.appId||u.uid};
  }
  function login(msg){
    return new Promise(res=>{
      const o=box('<h2 style="margin:0 0 4px">Gestionale Kumar</h2><p style="margin:0 0 14px;color:#3f4a5a">Accedi con la tua email.</p>'+(msg?'<p style="color:#b42318;margin:0 0 10px">'+msg+'</p>':'')+'<label>Email<input id="kte" type="email" autocomplete="username" style="'+inp+'"></label><label>Password<input id="ktp" type="password" autocomplete="current-password" style="'+inp+'"></label><button id="ktg" style="'+btn+'">Accedi</button>');
      const go=async()=>{
        const e=o.querySelector('#kte').value.trim(),p=o.querySelector('#ktp').value;
        try{await auth.signInWithEmailAndPassword(e,p);res()}catch(er){res(login(er&&(er.code==='auth/invalid-credential'||er.code==='auth/wrong-password'||er.code==='auth/user-not-found'||er.code==='auth/invalid-email')?'Email o password non corrette.':'Accesso non riuscito ('+(er&&er.code||er)+').'))}
      };
      o.querySelector('#ktg').onclick=go;o.querySelector('#ktp').onkeydown=ev=>{if(ev.key==='Enter')go()};
    });
  }
  async function ensure(){
    if(!ok)return setupMissing();
    if(me)return me;
    if(loginP)return loginP;
    loginP=(async()=>{
      for(;;){
        let u=await new Promise(r=>{const off=auth.onAuthStateChanged(x=>{off();r(x)})});
        if(!u){await login();u=auth.currentUser;if(!u)continue}
        let m;
        try{m=await Promise.race([loadMe(u),new Promise((_,j)=>setTimeout(()=>j({code:'timeout'}),15000))])}
        catch(e){await auth.signOut();await login('Errore nel leggere i dati ('+(e.code||e.message)+'). Controlla le regole di Firestore e il documento in "utenti".');continue}
        if(m){me=m;const o=document.getElementById('kt-login');if(o)o.remove();if(me.role==='admin'){importBtn();accessiBtn()}return me}
        await auth.signOut();await login('Questo account non è autorizzato. Chiedi al titolare di abilitarti.');
      }
    })();
    return loginP;
  }

  function importBtn(){
    try{if(localStorage.getItem('ktImported')==='1')return}catch(e){}
    if(document.getElementById('kt-imp'))return;
    const b=document.createElement('button');b.id='kt-imp';b.textContent='Importa dati';
    b.style.cssText='position:fixed;left:10px;bottom:calc(10px + env(safe-area-inset-bottom,0px));z-index:9999;padding:10px 14px;border:0;border-radius:20px;background:#0b3c49;color:#fff;font:600 14px system-ui;opacity:.9';
    const f=document.createElement('input');f.type='file';f.accept='.json,application/json';f.style.display='none';document.body.appendChild(f);
    b.onclick=()=>f.click();
    f.onchange=async()=>{
      const file=f.files[0];if(!file)return;
      try{
        const j=JSON.parse(await file.text());const docs=j.docs;
        if(!Array.isArray(docs)||!docs.length)throw new Error('File non valido');
        if(!confirm('Importo '+docs.length+' documenti in Firebase. Fallo UNA sola volta: sovrascrive i dati con lo stesso nome. Continuo?'))return;
        for(let i=0;i<docs.length;i+=400){
          b.textContent='Importo '+Math.min(i+400,docs.length)+'/'+docs.length+'…';
          const bt=fs.batch();docs.slice(i,i+400).forEach(d=>bt.set(fs.doc(d.path),d.data));await bt.commit();
        }
        try{localStorage.setItem('ktImported','1')}catch(e){}
        alert('Importazione completata: '+docs.length+' documenti. L\'app si riavvia.');location.reload();
      }catch(e){b.textContent='Importa dati';alert('Importazione non riuscita: '+(e.code||e.message))}
    };
    document.body.appendChild(b);
  }

  /* --- Accessi: il titolare crea gli account di fornitori e autisti --- */
  function accessiBtn(){
    if(document.getElementById('kt-acc'))return;
    const b=document.createElement('button');b.id='kt-acc';b.textContent='Accessi';
    b.style.cssText='position:fixed;right:10px;bottom:calc(10px + env(safe-area-inset-bottom,0px));z-index:9999;padding:10px 14px;border:0;border-radius:20px;background:#0f6f7c;color:#fff;font:600 14px system-ui;opacity:.92';
    b.onclick=openAccessi;document.body.appendChild(b);
  }
  const E=x=>String(x==null?'':x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  async function openAccessi(){
    let o=document.getElementById('kt-accp');if(o)o.remove();
    o=document.createElement('div');o.id='kt-accp';o.style.cssText='position:fixed;inset:0;z-index:100000;background:#f6f1e7;overflow:auto;padding:calc(16px + env(safe-area-inset-top,0px)) 14px 30px;font:15px system-ui;color:#101828';
    o.innerHTML='<p>Carico…</p>';document.body.appendChild(o);
    let aut,con,ute;
    try{
      const [a,c,u]=await Promise.all([fs.collection('autisti').get(),fs.collection('contatti').get(),fs.collection('utenti').get()]);
      aut=a.docs.map(d=>({id:d.id,...d.data()})).sort((x,y)=>(x.order||0)-(y.order||0));
      con={};c.forEach(d=>con[d.id]=d.data().email||'');
      ute=u.docs.map(d=>({uid:d.id,...d.data()}));
    }catch(e){o.innerHTML='<p>Errore: '+E(e.code||e.message)+'</p><button id="x">Chiudi</button>';o.querySelector('#x').onclick=()=>o.remove();return}
    const rows=aut.filter(a=>a.id!=='a1').map(a=>{
      const appId=a.forn&&a.uid?a.uid:a.id,has=ute.find(x=>x.appId===appId);
      return {a,appId,has,email:con[a.id]||''};
    });
    o.innerHTML='<div style="max-width:560px;margin:0 auto"><div style="display:flex;justify-content:space-between;align-items:center"><h2 style="margin:0">Accessi</h2><button id="kt-x" style="padding:8px 14px;border:1px solid #c9c2b3;border-radius:6px;background:#fff;font:inherit">Chiudi</button></div><p style="color:#3f4a5a">Per ogni persona: scrivi l\'email e tocca <b>Crea accesso</b>. Se lasci vuota la password, l\'app manda alla persona una email per sceglierla. Se la scrivi tu (almeno 8 caratteri), la comunichi tu alla persona.</p><div id="kt-rows"></div></div>';
    o.querySelector('#kt-x').onclick=()=>o.remove();
    const box=o.querySelector('#kt-rows');
    rows.forEach((r,i)=>{
      const d=document.createElement('div');d.style.cssText='background:#fff;border:1px solid #c9c2b3;border-radius:10px;padding:14px;margin:12px 0';
      const nm=E(r.a.name)+(r.a.forn?' <small style="color:#3f4a5a">(fornitore)</small>':'');
      if(r.has){d.innerHTML='<b>'+nm+'</b><div style="color:#067647;margin-top:6px">✓ Ha già un accesso'+(r.has.name?' ('+E(r.has.name)+')':'')+'</div>';box.appendChild(d);return}
      const f='width:100%;box-sizing:border-box;padding:11px;margin:6px 0;border:1px solid #c9c2b3;border-radius:6px;font:inherit';
      d.innerHTML='<b>'+nm+'</b><input class="em" type="email" placeholder="Email" value="'+E(r.email)+'" style="'+f+'"><input class="pw" type="text" placeholder="Password (facoltativa)" autocomplete="off" style="'+f+'"><select class="rl" style="'+f+'"><option value="driver">Autista / fornitore</option><option value="admin">Titolare (accesso completo)</option></select><button class="go" style="width:100%;padding:12px;border:0;border-radius:6px;background:#0f6f7c;color:#fff;font:700 15px system-ui">Crea accesso</button><div class="st" style="margin-top:8px"></div>';
      const st=d.querySelector('.st');
      d.querySelector('.go').onclick=async()=>{
        const em=d.querySelector('.em').value.trim(),pw0=d.querySelector('.pw').value,role=d.querySelector('.rl').value;
        if(!/^\S+@\S+\.\S+$/.test(em)){st.style.color='#b42318';st.textContent='Scrivi un\'email valida.';return}
        if(pw0&&pw0.length<8){st.style.color='#b42318';st.textContent='La password deve avere almeno 8 caratteri.';return}
        if(role==='admin'&&!confirm('Il titolare vede e modifica TUTTO, compresi i prezzi riservati. Confermi?'))return;
        const go=d.querySelector('.go');go.disabled=true;st.style.color='#3f4a5a';st.textContent='Creo l\'accesso…';
        try{
          let sec;try{sec=firebase.app('sec')}catch(e){sec=firebase.initializeApp(cfg,'sec')}
          const sa=sec.auth();
          const pw=pw0||(Array.from(crypto.getRandomValues(new Uint8Array(14))).map(n=>'abcdefghjkmnpqrstuvwxyz23456789'[n%31]).join(''));
          const cr=await sa.createUserWithEmailAndPassword(em,pw);
          await fs.doc('utenti/'+cr.user.uid).set({name:r.a.name,role,appId:r.appId,email:em});
          let msg='✓ Accesso creato per '+em+'.';
          if(!pw0){try{await sa.sendPasswordResetEmail(em);msg+=' Email inviata: la persona sceglie la password dal link (controlla anche lo spam).'}catch(e){msg+=' Email non inviata ('+(e.code||e.message)+'): imposta tu una password.'}}
          if(pw0)msg+=' Comunica tu la password alla persona.';
          await sa.signOut();
          st.style.color='#067647';st.textContent=msg;go.style.display='none';
        }catch(e){go.disabled=false;st.style.color='#b42318';st.textContent=e.code==='auth/email-already-in-use'?'Questa email ha già un account. Se è un account vecchio, eliminalo in Firebase > Authentication e riprova.':'Non riuscito ('+(e.code||e.message)+').'}
      };
      box.appendChild(d);
    });
  }
  const isNative=()=>!!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform());
  const downloads={async save({filename,data}){
    const blob=data instanceof Blob?data:new Blob([data]);
    if(isNative()){
      const P=window.Capacitor.Plugins,b64=await new Promise((r,j)=>{const f=new FileReader();f.onload=()=>r(String(f.result).split(',')[1]);f.onerror=j;f.readAsDataURL(blob)});
      const w=await P.Filesystem.writeFile({path:filename,data:b64,directory:'CACHE'});
      try{await P.Share.share({title:filename,url:w.uri,dialogTitle:filename})}catch(e){if(/cancel/i.test(String(e&&e.message)))throw {code:'declined'};throw e}
      return;
    }
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);
  }};
  const assets={
    async upload(blob){const id=Date.now().toString(36)+Math.random().toString(36).slice(2,8);const r=st.ref('docs/'+id);await r.put(blob,{contentType:blob.type||'application/octet-stream'});const url=await r.getDownloadURL();return {id:url,url,sizeBytes:blob.size,contentType:blob.type||''}},
    async list(){return {assets:[],usage:null}},
    async delete(id){try{await st.refFromURL(id).delete()}catch(e){}}
  };
  const user={
    async isOwner(){return me.role==='admin'},
    async canEdit(){return me.role==='admin'},
    async id(){return me.appId},
    async me(){return {name:me.name}},
    async profiles(ids){const out={};const s=await fs.collection('utenti').get();s.forEach(d=>{const x=d.data();if(ids.includes(x.appId))out[x.appId]={name:x.name}});return out},
    async search(q){q=String(q||'').toLowerCase().trim();if(!q)return [];const s=await fs.collection('utenti').get();const o=[];s.forEach(d=>{const x=d.data();if(String(x.name||'').toLowerCase().includes(q))o.push({id:x.appId,name:x.name})});return o}
  };
  window.blobUrl=id=>/^https?:/.test(id)?id:'/_blob/'+id;
  window.claude={async use(n){
    if(n==='user'){await ensure();return user}
    if(n==='db'){await ensure();return fs}
    if(n==='downloads')return downloads;
    if(n==='assets'){await ensure();return assets}
    return null;
  }};
})();
