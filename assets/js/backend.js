(function(){
  const ready=()=>Boolean(window.PB_SUPABASE_URL&&window.PB_SUPABASE_ANON_KEY&&window.supabase);
  let client=null;

  function traduciErroreOTP(error){
    const msg=String(error?.message||error||'').toLowerCase();

    if(msg.includes('for security purposes') ||
       msg.includes('request this after') ||
       msg.includes('email rate limit exceeded') ||
       msg.includes('too many requests')){
      return 'Per motivi di sicurezza, attendi prima di richiedere un nuovo codice.';
    }

    if(msg.includes('invalid otp') ||
       msg.includes('invalid token') ||
       msg.includes('token is invalid')){
      return 'Codice di verifica errato. Controlla il codice e riprova.';
    }

    if(msg.includes('expired')){
      return 'Il codice di verifica non è valido. Controlla il codice inserito e riprova.';
    }

    return 'Si è verificato un errore durante la verifica. Riprova.';
  }

  function db(){
    if(!ready())throw new Error('Configurazione cloud Supabase mancante.');
    if(!client)client=window.supabase.createClient(
      window.PB_SUPABASE_URL,
      window.PB_SUPABASE_ANON_KEY
    );
    return client;
  }

  async function submit(type,payload){
    const supabase=db();

    // Recupera la sessione creata dopo la verifica OTP
    const {data:sessionData,error:sessionError}=await supabase.auth.getSession();

    if(sessionError)throw sessionError;

    const session=sessionData.session;

    if(!session?.access_token){
      throw new Error('Sessione di verifica mancante. Ripeti la verifica email.');
    }

    // Invio con il token della sessione verificata
    const {data,error}=await supabase.functions.invoke('submit-public',{
      body:{type,payload},
      headers:{
        Authorization:`Bearer ${session.access_token}`
      }
    });

    if(error){
      let message=error.message;

      try{
        const response=error.context;

        if(response&&typeof response.json==='function'){
          const details=await response.json();
          message=details.error||details.message||message;
        }
      }catch(e){}

      throw new Error(message||'Invio non riuscito');
    }

    if(!data?.ok){
      throw new Error(data?.error||'Invio non riuscito');
    }

    return {
      ...payload,
      id:payload.id||data.id,
      createdAt:data.created_at
    };
  }

  async function list(table){
    const {data,error}=await db()
      .from(table)
      .select('id,payload,status,created_at')
      .order('created_at',{ascending:false});

    if(error)throw error;

    return (data||[]).map(r=>({
      ...r.payload,
      clientCode:r.payload.id||r.payload.code||null,
      id:r.id,
      status:r.status,
      createdAt:r.created_at
    }));
  }

  async function update(table,id,status){
    const {data,error}=await db()
      .from(table)
      .update({status})
      .eq('id',id)
      .select('id')
      .maybeSingle();

    if(error)throw error;

    if(!data){
      throw new Error('Record non trovato o permessi insufficienti. Verifica le policy admin.');
    }

    return data;
  }

  async function emailOtp(email){
    const normalized=String(email||'').trim().toLowerCase();

    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)){
      throw new Error('Inserisci un indirizzo email valido.');
    }

    const supabase=db();

    const {error}=await supabase.auth.signInWithOtp({
      email:normalized,
      options:{shouldCreateUser:true}
    });

    if(error)throw new Error(traduciErroreOTP(error));

    const overlay=document.createElement('div');

    overlay.className='pb-otp-overlay';

    overlay.innerHTML=`
      <section class="pb-otp-card" role="dialog" aria-modal="true" aria-labelledby="pb-otp-title">
        <button type="button" class="pb-otp-cancel" aria-label="Chiudi verifica">×</button>
        <div class="pb-otp-brand"><img class="pb-otp-logo" src="assets/pizza-boy-logo.svg" alt="Pizza Boy" width="220" height="50"></div>
        <span class="pb-otp-kicker">ACCESSO SICURO</span>
        <h2 id="pb-otp-title">Controlla la tua email</h2>
        <p class="pb-otp-description">Ti abbiamo inviato un codice a <b class="pb-otp-email"></b>. Inserisci le 6 cifre per continuare.</p>
        <label class="pb-otp-label" for="pb-otp-code">CODICE DI VERIFICA</label>
        <input id="pb-otp-code" inputmode="numeric" autocomplete="one-time-code" type="text" maxlength="6" pattern="[0-9]*" placeholder="••••••" aria-label="Codice di verifica" />
        <div class="pb-otp-progress" aria-hidden="true"><span></span></div>
        <small class="pb-otp-error" aria-live="polite">La verifica partirà automaticamente.</small>
        <button type="button" class="pb-otp-resend">Non hai ricevuto il codice? <b>Inviane un altro</b></button>
      </section>
    `;

    overlay.querySelector('.pb-otp-email').textContent=normalized;

    document.body.appendChild(overlay);

    const input=overlay.querySelector('input');
    const errorBox=overlay.querySelector('.pb-otp-error');

    input.focus();

    const close=()=>overlay.remove();

    overlay.querySelector('.pb-otp-cancel').onclick=()=>close();

    let verifying=false;
    let verifyTimer=null;

    const verify=async()=>{
      const token=input.value.trim();

      if(!/^\d{6}$/.test(token) || verifying) return false;

      verifying=true;
      input.disabled=true;
      input.classList.add('is-verifying');
      errorBox.textContent='Verifica in corso…';

      try{
        // Verifica OTP
        const {data,error:verifyError}=await supabase.auth.verifyOtp({
          email:normalized,
          token,
          type:'email'
        });

        if(verifyError)throw verifyError;

        // Recupera la sessione appena creata
        let session=data?.session;

        if(!session?.access_token){
          const {data:sessionData,error:sessionError}=await supabase.auth.getSession();

          if(sessionError)throw sessionError;

          session=sessionData.session;
        }

        if(!session?.access_token){
          throw new Error('Autenticazione completata, ma la sessione Supabase non è disponibile.');
        }

        // Verifica anche l'utente autenticato
        const {data:userData,error:userError}=await supabase.auth.getUser(
          session.access_token
        );

        if(userError)throw userError;

        if(!userData?.user){
          throw new Error('Impossibile confermare l’identità dell’utente.');
        }

        close();

        return true;

      }catch(e){
        errorBox.textContent=traduciErroreOTP(e);
        input.disabled=false;
        input.classList.remove('is-verifying');
        input.value='';
        input.focus();
        verifying=false;
        return false;
      }
    };

    // Invio automatico della verifica appena sono presenti tutte le 6 cifre.
    // Questo componente condiviso viene usato sia dal checkout/carrello,
    // sia dalle prenotazioni (menu.html e prenota.html).
    const autoVerify=()=>{
      clearTimeout(verifyTimer);
      if(input.value.length!==6 || verifying) return;
      verifyTimer=setTimeout(async()=>{
        const ok=await verify();
        if(ok) overlay.dispatchEvent(new CustomEvent('pb-otp-verified'));
      },80);
    };

    input.addEventListener('input',()=>{
      input.value=input.value.replace(/\D/g,'').slice(0,6);
      if(input.value.length===6){
        errorBox.textContent='6 cifre inserite. Verifica automatica in corso…';
        autoVerify();
      }else{
        clearTimeout(verifyTimer);
        errorBox.textContent='La verifica partirà automaticamente dopo la sesta cifra.';
      }
    });

    // Supporta anche autofill del codice e incolla da email/SMS.
    input.addEventListener('change',()=>{
      input.value=input.value.replace(/\D/g,'').slice(0,6);
      autoVerify();
    });

    input.addEventListener('paste',()=>setTimeout(()=>{
      input.value=input.value.replace(/\D/g,'').slice(0,6);
      autoVerify();
    },0));

    input.addEventListener('keydown',e=>{
      if(e.key==='Enter' && input.value.length===6){
        e.preventDefault();
        autoVerify();
      }
    });

    overlay.querySelector('.pb-otp-resend').onclick=async()=>{
      const btn=overlay.querySelector('.pb-otp-resend');

      btn.disabled=true;

      try{
        const {error:e}=await supabase.auth.signInWithOtp({
          email:normalized,
          options:{shouldCreateUser:true}
        });

        if(e)throw e;

        errorBox.textContent='Nuovo codice inviato.';

      }catch(e){
        errorBox.textContent=traduciErroreOTP(e);

      }finally{
        btn.disabled=false;
      }
    };

    return await new Promise((resolve,reject)=>{
      overlay.addEventListener(
        'pb-otp-verified',
        ()=>resolve(true),
        {once:true}
      );

      overlay.querySelector('.pb-otp-cancel').addEventListener(
        'click',
        ()=>reject(new Error('Verifica email annullata.')),
        {once:true}
      );
    });
  }

  window.PizzaBoyCloud={
    configured:ready,
    client:db,

    createOrder:async o=>{
      await emailOtp(o.email);
      return submit('order',o);
    },

    createBooking:async b=>{
      await emailOtp(b.email);
      return submit('booking',b);
    },

    orders:()=>list('pb_orders'),
    bookings:()=>list('pb_bookings'),

    updateOrder:(id,s)=>update('pb_orders',id,s),
    updateBooking:(id,s)=>update('pb_bookings',id,s),

    categories:async()=>{
      const {data,error}=await db()
        .from('pb_categories')
        .select('*')
        .order('sort_order')
        .order('name');

      if(error)throw error;

      return data||[];
    },

    saveCategory:async c=>{
      const {data,error}=await db()
        .from('pb_categories')
        .upsert(c)
        .select()
        .single();

      if(error)throw error;

      return data;
    },

    deleteCategory:async id=>{
      const {error}=await db()
        .from('pb_categories')
        .delete()
        .eq('id',id);

      if(error)throw error;
    },

    uploadProductImage:async file=>{
      if(!file||!file.type.startsWith('image/')){
        throw new Error('Seleziona un file immagine.');
      }

      if(file.size>5*1024*1024){
        throw new Error('Immagine troppo grande: massimo 5 MB.');
      }

      const ext=(file.name.split('.').pop()||'jpg')
        .toLowerCase()
        .replace(/[^a-z0-9]/g,'');

      const path=`products/${crypto.randomUUID()}.${ext}`;

      const {error}=await db()
        .storage
        .from('pb-product-images')
        .upload(path,file,{
          cacheControl:'3600',
          upsert:false,
          contentType:file.type
        });

      if(error)throw error;

      const {data}=db()
        .storage
        .from('pb-product-images')
        .getPublicUrl(path);

      return data.publicUrl;
    },

    accessStats:async()=>{
      const {data,error}=await db()
        .from('pb_access_stats')
        .select('day,views')
        .order('day',{ascending:false})
        .limit(30);

      if(error)throw error;

      return data||[];
    },

    consentLogs:async()=>{
      const {data,error}=await db()
        .from('pb_consent_logs')
        .select('id,choice,policy_version,ip_address,created_at')
        .order('created_at',{ascending:false})
        .limit(100);

      if(error)throw error;

      return data||[];
    },

    discountByCode:async code=>{
      const {data,error}=await db()
        .from('pb_discounts')
        .select('*')
        .eq('code',String(code).toUpperCase())
        .eq('active',true)
        .maybeSingle();

      if(error)throw error;

      if(!data)throw new Error('Codice sconto non valido.');

      const now=Date.now();

      if(data.starts_at&&new Date(data.starts_at).getTime()>now){
        throw new Error('Questo sconto non è ancora attivo.');
      }

      if(data.ends_at&&new Date(data.ends_at).getTime()<now){
        throw new Error('Questo sconto è scaduto.');
      }

      return data;
    },

    recordConsent:async choice=>{
      const {error}=await db().functions.invoke('record-consent',{
        body:{choice,policy_version:1}
      });

      if(error)throw error;
    },

    products:async()=>{
      const {data,error}=await db()
        .from('pb_products')
        .select('*')
        .order('sort_order')
        .order('name');

      if(error)throw error;

      return data||[];
    },

    saveProduct:async p=>{
      const {data,error}=await db()
        .from('pb_products')
        .upsert(p)
        .select()
        .single();

      if(error)throw error;

      return data;
    },

    deleteProduct:async id=>{
      const {error}=await db()
        .from('pb_products')
        .delete()
        .eq('id',id);

      if(error)throw error;
    },

    discounts:async()=>{
      const {data,error}=await db()
        .from('pb_discounts')
        .select('*')
        .order('created_at',{ascending:false});

      if(error)throw error;

      return data||[];
    },

    saveDiscount:async d=>{
      const {data,error}=await db()
        .from('pb_discounts')
        .upsert(d)
        .select()
        .single();

      if(error)throw error;

      return data;
    },

    deleteDiscount:async id=>{
      const {error}=await db()
        .from('pb_discounts')
        .delete()
        .eq('id',id);

      if(error)throw error;
    },

    adminActivity:async()=>{
      const {data,error}=await db().from('pb_admin_activity').select('id,table_name,record_id,action,old_data,new_data,created_at,actor_email').order('created_at',{ascending:false}).limit(200);
      if(error)throw error;
      return data||[];
    },
    backupData:async()=>{
      const names=['pb_orders','pb_bookings','pb_products','pb_categories','pb_discounts','pb_site_settings'];
      const results=await Promise.all(names.map(async name=>{
        const {data,error}=await db().from(name).select('*');
        if(error)throw new Error('Backup non completato ('+name+'): '+error.message);
        return [name,data||[]];
      }));
      return {format:'PizzaBoyBackup',version:1,created_at:new Date().toISOString(),tables:Object.fromEntries(results)};
    },
    siteSettings:async()=>{
      const {data,error}=await db()
        .from('pb_site_settings')
        .select('*')
        .eq('id',1)
        .maybeSingle();

      if(error)throw error;

      return data;
    },

    saveSiteSettings:async settings=>{
      const {data,error}=await db()
        .from('pb_site_settings')
        .upsert({id:1,...settings})
        .select()
        .single();

      if(error)throw error;

      return data;
    },

    signIn:async(email,password)=>{
      const {data,error}=await db()
        .auth
        .signInWithPassword({email,password});

      if(error)throw error;

      return data;
    },

    signOut:async()=>{
      const {error}=await db().auth.signOut();

      if(error)throw error;
    },

    session:async()=>{
      const {data,error}=await db().auth.getSession();

      if(error)throw error;

      return data.session;
    }
  };
})();
