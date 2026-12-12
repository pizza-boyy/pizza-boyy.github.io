(() => {
  const $ = id => document.getElementById(id);
  const money = n => '€ ' + Number(n || 0).toFixed(2).replace('.', ',');
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const dateTime = value => { if (!value) return '—'; const d = new Date(value); return isNaN(d) ? esc(value) : d.toLocaleString('it-IT',{dateStyle:'short',timeStyle:'short'}); };
  const dateIT = value => { if(!value)return '—'; const m=String(value).match(/^(\d{4})-(\d{2})-(\d{2})$/); if(m)return `${m[3]}/${m[2]}/${m[1]}`; const d=new Date(value); return isNaN(d)?esc(value):d.toLocaleDateString('it-IT'); };
  const pageState = {};
  function paginate(containerId,key,pageSize=10){const root=$(containerId);if(!root)return;const body=root.querySelector('tbody');if(!body)return;const rows=[...body.querySelectorAll('tr')];const pages=Math.max(1,Math.ceil(rows.length/pageSize));pageState[key]=Math.min(pageState[key]||1,pages);const page=pageState[key];rows.forEach((r,i)=>r.hidden=i<(page-1)*pageSize||i>=page*pageSize);root.querySelector('.pb-pagination')?.remove();if(rows.length<=pageSize)return;const nav=document.createElement('div');nav.className='pb-pagination';nav.innerHTML=`<span>Visualizzati ${Math.min((page-1)*pageSize+1,rows.length)}–${Math.min(page*pageSize,rows.length)} di ${rows.length}</span><div><button type="button" data-pg="prev" ${page===1?'disabled':''}>↑ Precedenti</button><button type="button" data-pg="next" ${page===pages?'disabled':''}>Mostra altri ↓</button></div>`;root.appendChild(nav);nav.querySelectorAll('button').forEach(b=>b.onclick=()=>{pageState[key]=page+(b.dataset.pg==='next'?1:-1);paginate(containerId,key,pageSize);});}
  const statusClass = s => ({'Nuovo':'nuovo','In preparazione':'in-preparazione','Pronto':'pronto','Completato':'completato','Annullato':'annullato','In attesa':'in-attesa','Confermata':'confermata','Completata':'completata','Annullata':'annullata'})[String(s||'')] || 'stato-sconosciuto';
  // Menu a tendina Pizza Boy: mantiene il select originale per FormData e logica applicativa,
  // ma mostra un menu HTML/CSS personalizzato al posto del popup nativo del browser.
  let activeCustomMenu = null;
  function closeCustomSelect(){
    if(!activeCustomMenu)return;
    activeCustomMenu.menu.remove();
    activeCustomMenu.trigger.setAttribute('aria-expanded','false');
    activeCustomMenu=null;
  }
  function enhanceCustomSelect(select){
    if(!(select instanceof HTMLSelectElement) || select.dataset.customized==='true' || select.multiple)return;
    select.dataset.customized='true';
    const wrap=document.createElement('span');wrap.className='pb-select-wrap';
    select.parentNode.insertBefore(wrap,select);wrap.appendChild(select);
    select.classList.add('pb-native-select');
    const trigger=document.createElement('button');trigger.type='button';trigger.className='pb-select-trigger';
    trigger.setAttribute('aria-haspopup','listbox');trigger.setAttribute('aria-expanded','false');
    const label=document.createElement('span');label.className='pb-select-value';
    const chevron=document.createElement('i');chevron.className='fa-solid fa-chevron-down pb-select-chevron';chevron.setAttribute('aria-hidden','true');
    trigger.append(label,chevron);wrap.appendChild(trigger);
    const refresh=()=>{const opt=select.options[select.selectedIndex];label.textContent=opt?opt.textContent.trim():'Seleziona…';trigger.disabled=select.disabled;if(select.matches('.booking-status-select,.order-status-select')){const key=String(select.value||'').toLocaleLowerCase('it-IT');const map={'in attesa':['status-in-attesa','#352f1d','#8b7134','#f0d27e'],'confermata':['status-confermata','#1c3327','#397a50','#9be2b1'],'completata':['status-completata','#18352c','#347a60','#91dfbd'],'annullata':['status-annullata','#303034','#65656d','#c5c5cc'],'nuovo':['status-nuovo','#30202a','#a64b68','#ffb3c5'],'in preparazione':['status-in-preparazione','#352f1d','#8b7134','#f0d27e'],'pronto':['status-pronto','#1c3327','#397a50','#9be2b1'],'completato':['status-completato','#18352c','#347a60','#91dfbd'],'annullato':['status-annullato','#303034','#65656d','#c5c5cc']};const classes=['status-in-attesa','status-confermata','status-completata','status-annullata','status-nuovo','status-in-preparazione','status-pronto','status-completato','status-annullato'];trigger.classList.remove(...classes);const c=map[key];if(c){trigger.classList.add(c[0]);trigger.style.setProperty('background-color',c[1],'important');trigger.style.setProperty('border-color',c[2],'important');trigger.style.setProperty('color',c[3],'important');}else{trigger.style.removeProperty('background-color');trigger.style.removeProperty('border-color');trigger.style.removeProperty('color');}}};
    refresh();
    select.addEventListener('change',refresh);
    const open=()=>{
      if(select.disabled)return;
      if(activeCustomMenu?.trigger===trigger){closeCustomSelect();return;}
      closeCustomSelect();
      const menu=document.createElement('div');menu.className='pb-select-menu';menu.setAttribute('role','listbox');
      select.querySelectorAll('option').forEach((opt,index)=>{
        const item=document.createElement('button');item.type='button';item.className='pb-select-option';
        item.setAttribute('role','option');item.setAttribute('aria-selected',String(opt.value===select.value));
        item.textContent=opt.textContent.trim();item.disabled=opt.disabled;
        if(select.matches('.booking-status-select,.order-status-select')){
          item.classList.add('status-option','status-'+statusClass(opt.value));
        }
        if(opt.value===select.value)item.classList.add('selected');
        item.addEventListener('click',()=>{select.value=opt.value;select.dispatchEvent(new Event('input',{bubbles:true}));select.dispatchEvent(new Event('change',{bubbles:true}));closeCustomSelect();trigger.focus();});
        menu.appendChild(item);
      });
      document.body.appendChild(menu);
      const rect=trigger.getBoundingClientRect(),spaceBelow=innerHeight-rect.bottom,spaceAbove=rect.top;
      const maxH=Math.min(260,Math.max(120,Math.max(spaceBelow,spaceAbove)-12));
      menu.style.maxHeight=maxH+'px';menu.style.minWidth=Math.max(rect.width,170)+'px';
      menu.style.left=Math.max(8,Math.min(rect.left,innerWidth-Math.max(rect.width,170)-8))+'px';
      if(spaceBelow>=Math.min(220,maxH)||spaceBelow>=spaceAbove){menu.style.top=Math.min(innerHeight-maxH-8,rect.bottom+6)+'px';}
      else{menu.style.top=Math.max(8,rect.top-maxH-6)+'px';}
      activeCustomMenu={menu,trigger};trigger.setAttribute('aria-expanded','true');
    };
    trigger.addEventListener('click',open);
    trigger.addEventListener('keydown',e=>{if(['ArrowDown','Enter',' '].includes(e.key)){e.preventDefault();open();}});
  }
  function enhanceAllSelects(root=document){root.querySelectorAll('select').forEach(enhanceCustomSelect);}
  enhanceAllSelects();
  const selectObserver=new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(node=>{
    if(node.nodeType!==1)return;if(node.matches?.('select'))enhanceCustomSelect(node);enhanceAllSelects(node);
  })));
  selectObserver.observe(document.getElementById('app')||document.body,{childList:true,subtree:true});
  document.addEventListener('click',e=>{if(activeCustomMenu&&!activeCustomMenu.menu.contains(e.target)&&!activeCustomMenu.trigger.contains(e.target))closeCustomSelect();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closeCustomSelect();});
  window.addEventListener('resize',closeCustomSelect);window.addEventListener('scroll',closeCustomSelect,true);
  // Sidebar mobile del gestionale: drawer accessibile, chiusura con overlay/Escape.
  const adminSidebar=document.querySelector('.sidebar');
  const adminMenuToggle=$('admin-menu-toggle');
  const adminBackdrop=$('admin-sidebar-backdrop');
  function setAdminSidebar(open){
    if(!adminSidebar||!adminBackdrop)return;
    adminSidebar.classList.toggle('is-open',open);
    adminBackdrop.classList.toggle('is-visible',open);
    document.body.classList.toggle('admin-menu-open',open);
    adminMenuToggle?.setAttribute('aria-expanded',String(open));
    if(adminMenuToggle)adminMenuToggle.innerHTML=open?'<i class="fa-solid fa-xmark"></i>':'<i class="fa-solid fa-bars"></i>';
  }
  adminMenuToggle?.addEventListener('click',()=>setAdminSidebar(!adminSidebar?.classList.contains('is-open')));
  adminBackdrop?.addEventListener('click',()=>setAdminSidebar(false));
  document.addEventListener('keydown',e=>{if(e.key==='Escape')setAdminSidebar(false)});
  window.addEventListener('resize',()=>{if(innerWidth>640)setAdminSidebar(false)});
  const login = $('login-screen'), app = $('app');
  let orders=[], bookings=[], products=[], discounts=[], categories=[], loginFailures=0, loginLockedUntil=0;
  async function checkAdmin(){
    const session=await PizzaBoyCloud.session();
    if(!session)return false;
    const {data,error}=await PizzaBoyCloud.client().from('pb_admin_users').select('user_id').eq('user_id',session.user.id).maybeSingle();
    if(error)throw error;return !!data;
  }
  $('toggle-password')?.addEventListener('click',()=>{const input=$('admin-password'),show=input.type==='password';input.type=show?'text':'password';$('toggle-password').innerHTML=show?'<i class="fa-regular fa-eye-slash"></i>':'<i class="fa-regular fa-eye"></i>';$('toggle-password').setAttribute('aria-label',show?'Nascondi password':'Mostra password');});
  $('login-form').addEventListener('submit',async e=>{
    e.preventDefault();if(Date.now()<loginLockedUntil){$('login-error').textContent='Troppi tentativi. Attendi un minuto e riprova.';return;}$('login-error').classList.add('is-loading');$('login-error').textContent='Verifica accesso…';
    try{await PizzaBoyCloud.signIn($('admin-email').value.trim(),$('admin-password').value);if(!await checkAdmin()){await PizzaBoyCloud.signOut();throw new Error('Questo account non è autorizzato come amministratore.');}loginFailures=0;await showApp();}
    catch(err){console.error(err);loginFailures++;if(loginFailures>=5){loginLockedUntil=Date.now()+60000;loginFailures=0;}$('login-error').classList.remove('is-loading');$('login-error').textContent=loginLockedUntil>Date.now()?'Troppi tentativi. Attendi un minuto.':'Credenziali non valide o accesso non autorizzato.';}
  });
  async function showApp(){login.classList.add('hidden');app.classList.remove('hidden');$('today-label').textContent=new Date().toLocaleDateString('it-IT',{weekday:'long',day:'numeric',month:'long'});await loadAll();}
  const doLogout=async()=>{try{await PizzaBoyCloud.signOut();}finally{location.reload();}};$('logout').addEventListener('click',doLogout);$('logout-mobile')?.addEventListener('click',doLogout);
  async function loadAll(){try{[orders,bookings,products,discounts,categories]=await Promise.all([PizzaBoyCloud.orders(),PizzaBoyCloud.bookings(),PizzaBoyCloud.products(),PizzaBoyCloud.discounts(),PizzaBoyCloud.categories()]);renderAll();renderProducts();renderCategories();renderDiscounts();}catch(e){console.error(e);showToast('Errore database: '+e.message);}}
  function go(page){document.querySelectorAll('.page').forEach(p=>p.classList.add('hidden'));$(page+'-page').classList.remove('hidden');document.querySelectorAll('.nav').forEach(n=>n.classList.toggle('active',n.dataset.page===page));$('page-title').textContent=({dashboard:'Dashboard',statistics:'Statistiche',orders:'Gestione ordini',bookings:'Prenotazioni',customers:'Clienti',products:'Articoli',discounts:'Sconti',site:'Gestione sito',categories:'Categorie',activity:'Attività e backup'})[page];if(page==='statistics')refreshStatistics();if(page==='orders')renderOrders();if(page==='bookings')renderBookings();if(page==='customers')renderCustomers();if(page==='products')renderProducts();if(page==='categories')renderCategories();if(page==='discounts')renderDiscounts();if(page==='site')loadSiteSettings();if(page==='activity')loadActivity();}
  document.querySelectorAll('.nav').forEach(b=>b.addEventListener('click',()=>{go(b.dataset.page);setAdminSidebar(false);}));document.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>go(b.dataset.go)));
  function renderAll(){$('stat-orders').textContent=orders.length;$('stat-pending').textContent=orders.filter(o=>!['Completato','Annullato'].includes(o.status)).length;$('stat-bookings').textContent=bookings.length;$('stat-revenue').textContent=money(orders.filter(o=>o.status!=='Annullato').reduce((a,o)=>a+Number(o.total||0),0));$('order-badge').textContent=orders.filter(o=>o.status==='Nuovo').length;renderRecent();}
  function table(headers,rows){const labeled=rows.map(row=>row.replace(/<td(\s|>)/g,(m,tail)=>{const i=(table._cellIndex=(table._cellIndex||0)+1)-1;return `<td data-label="${esc(headers[i%headers.length])}"${tail}`;}));table._cellIndex=0;return `<div class="table-wrap"><table><thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${labeled.join('')}</tbody></table></div>`;}
  function renderRecent(){const a=orders.slice(0,6);$('recent-orders').innerHTML=a.length?table(['CODICE','CLIENTE','TIPO','TOTALE','STATO'],a.map(o=>`<tr><td><b>${esc(o.code||o.id)}</b></td><td>${esc(o.customer||'Cliente')}<span class="subtext">${esc(o.phone||'')}</span></td><td>${esc(o.mode==='delivery'?'Consegna':'Ritiro')}</td><td>${money(o.total)}</td><td><span class="status ${statusClass(o.status)}">${esc(o.status||'Nuovo')}</span></td></tr>`)):'<div class="empty"><i class="fa-solid fa-inbox"></i>Nessun ordine ricevuto.</div>';}
  function renderOrders(){const q=$('order-search').value.toLowerCase(),f=$('order-filter').value,mode=$('order-mode-filter')?.value||'all',from=$('order-from')?.value||'',to=$('order-to')?.value||'';const a=orders.filter(o=>{const raw=o.createdAt||o.created_at;const day=raw?new Date(raw).toLocaleDateString('sv-SE'):'';return (f==='all'||(o.status||'Nuovo')===f)&&(mode==='all'||(o.mode||'pickup')===mode)&&(!from||day>=from)&&(!to||day<=to)&&[o.code,o.customer,o.phone].join(' ').toLowerCase().includes(q)});$('orders-table').innerHTML=a.length?table(['ORDINE','CLIENTE','DETTAGLI','TOTALE','STATO / AZIONE'],a.map(o=>`<tr><td><b>${esc(o.code||o.id)}</b><span class="subtext">${dateTime(o.createdAt)}</span></td><td>${esc(o.customer)}<span class="subtext">${esc(o.phone)} · ${esc(o.email||'')}</span></td><td>${esc(o.mode==='delivery'?'Consegna':'Ritiro')}<span class="subtext">${esc(o.address||'—')}${o.city?` · ${esc(o.city)}`:''}${o.province?` (${esc(o.province)})`:''}${o.cap?` · CAP ${esc(o.cap)}`:''}</span><span class="subtext">${(o.items||[]).map(i=>`${esc(i.qty)}× ${esc(i.name)}${i.removed?` · Senza: ${esc(i.removed)}`:''}${i.allergies?` · Allergie: ${esc(i.allergies)}`:''}${i.notes?` · Note: ${esc(i.notes)}`:''}`).join(', ')}</span></td><td><b>${money(o.total)}</b><span class="subtext">${esc(o.payment||'')}</span></td><td><div class="row-tools"><button class="secondary" type="button" class="action-pdf" data-order-pdf="${esc(o.id)}"><i class="fa-solid fa-file-pdf" aria-hidden="true"></i> PDF</button>${o.phone?`<a class="secondary" target="_blank" rel="noopener" href="https://wa.me/${String(o.phone).replace(/\D/g,'')}?text=${encodeURIComponent(`Ciao ${o.customer||''}, ti contattiamo da Pizza Boy per il tuo ordine ${o.code||o.id}.`)}"><i class="fa-brands fa-whatsapp" aria-hidden="true"></i> WhatsApp</a>`:''}${o.email?`<a class="secondary" href="mailto:${encodeURIComponent(o.email)}?subject=${encodeURIComponent('Pizza Boy - ordine '+(o.code||o.id))}&body=${encodeURIComponent(`Ciao ${o.customer||''},\n\nti contattiamo da Pizza Boy per il tuo ordine ${o.code||o.id}.`)}"><i class="fa-solid fa-envelope" aria-hidden="true"></i> Email</a>`:''}</div><select class="action-select order-status-select" data-order-status="${esc(o.id)}"><option ${o.status==='Nuovo'?'selected':''}>Nuovo</option><option ${o.status==='In preparazione'?'selected':''}>In preparazione</option><option ${o.status==='Pronto'?'selected':''}>Pronto</option><option ${o.status==='Completato'?'selected':''}>Completato</option><option ${o.status==='Annullato'?'selected':''}>Annullato</option></select></td></tr>`)):'<div class="empty">Nessun ordine trovato.</div>';paginate('orders-table','orders');$('orders-table').querySelectorAll('[data-order-pdf]').forEach(b=>b.onclick=()=>{const o=orders.find(x=>String(x.id)===b.dataset.orderPdf);if(o)printReport('Ordine '+(o.code||o.id),['Codice','Data','Cliente','Telefono','Email','Modalità','Indirizzo','Città','Provincia','CAP','Articoli','Totale','Stato'],[[o.code||o.id,dateTime(o.createdAt),o.customer,o.phone,o.email,o.mode==='delivery'?'Consegna':'Ritiro',o.address,o.city,o.province,o.cap,(o.items||[]).map(i=>`${i.qty}× ${i.name}`).join(' | '),money(o.total),o.status]]);});$('orders-table').querySelectorAll('[data-order-status]').forEach(sel=>sel.addEventListener('change',async()=>{try{await PizzaBoyCloud.updateOrder(sel.dataset.orderStatus,sel.value);await loadAll();renderOrders();}catch(e){showToast('Aggiornamento non riuscito: '+e.message);}}));}
  function renderBookings(){
    const query=($('booking-search')?.value||'').trim().toLocaleLowerCase('it-IT');
    const from=$('booking-from')?.value||'',to=$('booking-to')?.value||'';
    const visible=bookings.filter(b=>{
      const matchesName=[b.name,b.phone,b.email].join(' ').toLocaleLowerCase('it-IT').includes(query);
      const day=String(b.date||'').slice(0,10);return matchesName&&(!from||day>=from)&&(!to||day<=to);
    });
    $('bookings-table').innerHTML=visible.length?table(['CLIENTE','DATA / ORA','OSPITI','CONTATTO','NOTE','STATO'],visible.map(b=>`<tr><td><b>${esc(b.name)}</b><span class="subtext">${esc(b.id||'')}</span></td><td>${dateIT(b.date)}<span class="subtext">${esc(b.time)}</span></td><td>${esc(b.guests)}</td><td>${esc(b.phone)}<span class="subtext">${esc(b.email||'')}</span></td><td>${esc(b.notes||'—')}</td><td><div class="row-tools"><button class="secondary" type="button" class="action-pdf" data-booking-pdf="${esc(b.id)}"><i class="fa-solid fa-file-pdf" aria-hidden="true"></i> PDF</button>${b.phone?`<a class="secondary" target="_blank" rel="noopener" href="https://wa.me/${String(b.phone).replace(/\D/g,'')}?text=${encodeURIComponent(`Ciao ${b.name||''}, ti contattiamo da Pizza Boy per la tua prenotazione del ${dateIT(b.date)} alle ${b.time||''}.`)}"><i class="fa-brands fa-whatsapp" aria-hidden="true"></i> WhatsApp</a>`:''}${b.email?`<a class="secondary" href="mailto:${encodeURIComponent(b.email)}?subject=${encodeURIComponent('Pizza Boy - prenotazione')}&body=${encodeURIComponent(`Ciao ${b.name||''},\n\nti contattiamo da Pizza Boy per la tua prenotazione del ${dateIT(b.date)} alle ${b.time||''}.`)}"><i class="fa-solid fa-envelope" aria-hidden="true"></i> Email</a>`:''}</div><select class="action-select booking-status-select status-${statusClass(b.status||'In attesa')}" data-booking-status="${esc(b.id)}"><option ${b.status==='In attesa'?'selected':''}>In attesa</option><option ${b.status==='Confermata'?'selected':''}>Confermata</option><option ${b.status==='Completata'?'selected':''}>Completata</option><option ${b.status==='Annullata'?'selected':''}>Annullata</option></select></td></tr>`)):'<div class="empty">Nessuna prenotazione corrisponde ai filtri.</div>';
    paginate('bookings-table','bookings');$('bookings-table').querySelectorAll('[data-booking-pdf]').forEach(b=>b.onclick=()=>{const x=bookings.find(v=>String(v.id)===b.dataset.bookingPdf);if(x)printReport('Prenotazione - '+(x.name||''),['Cliente','Data','Ora','Persone','Telefono','Email','Note','Stato'],[[x.name,dateIT(x.date),x.time,x.guests,x.phone,x.email,x.notes,x.status]]);});
    const bookingStatusClasses=['status-in-attesa','status-confermata','status-completata','status-annullata'];
    const paintBookingStatus=sel=>{
      const value=String(sel.value||'In attesa').trim();
      const key=value.toLocaleLowerCase('it-IT');
      const palette={
        'in attesa':['#352f1d','#8b7134','#f0d27e'],
        'confermata':['#1c3327','#397a50','#9be2b1'],
        'completata':['#18352c','#347a60','#91dfbd'],
        'annullata':['#303034','#65656d','#c5c5cc']
      };
      const classMap={'in attesa':'status-in-attesa','confermata':'status-confermata','completata':'status-completata','annullata':'status-annullata'};
      bookingStatusClasses.forEach(c=>sel.classList.remove(c));
      if(classMap[key]) sel.classList.add(classMap[key]);
      const colors=palette[key]||['#171717','#555','#eee'];
      sel.dataset.bookingState=key;
      sel.style.setProperty('background-color',colors[0],'important');
      sel.style.setProperty('border-color',colors[1],'important');
      sel.style.setProperty('color',colors[2],'important');
      sel.style.setProperty('-webkit-text-fill-color',colors[2],'important');
      const trigger=sel.parentElement?.querySelector('.pb-select-trigger');
      if(trigger){bookingStatusClasses.forEach(c=>trigger.classList.remove(c));if(classMap[key])trigger.classList.add(classMap[key]);trigger.style.setProperty('background-color',colors[0],'important');trigger.style.setProperty('border-color',colors[1],'important');trigger.style.setProperty('color',colors[2],'important');}
    };
    $('bookings-table').querySelectorAll('[data-booking-status]').forEach(sel=>{
      paintBookingStatus(sel);
      sel.addEventListener('change',async()=>{
        paintBookingStatus(sel);
        sel.disabled=true;
        try{await PizzaBoyCloud.updateBooking(sel.dataset.bookingStatus,sel.value);await loadAll();renderBookings();}
        catch(e){showToast('Aggiornamento non riuscito: '+e.message);}
        finally{sel.disabled=false;}
      });
    });
  }
  $('booking-search')?.addEventListener('input',()=>{pageState.bookings=1;renderBookings();});
  $('customer-search')?.addEventListener('input',()=>{pageState.customers=1;renderCustomers();});$('customer-filter')?.addEventListener('change',()=>{pageState.customers=1;renderCustomers();});
  $('booking-from')?.addEventListener('change',()=>{pageState.bookings=1;renderBookings();});$('booking-to')?.addEventListener('change',()=>{pageState.bookings=1;renderBookings();});
  $('clear-booking-filters')?.addEventListener('click',()=>{$('booking-search').value='';$('booking-from').value='';$('booking-to').value='';renderBookings();});
  function renderCustomers(){const map=new Map();orders.forEach(o=>{const key=o.phone||o.email||o.customer;if(!key)return;if(!map.has(key))map.set(key,{name:o.customer,phone:o.phone,email:o.email,orders:0,total:0});const c=map.get(key);c.orders++;c.total+=Number(o.total||0);});let a=[...map.values()];const q=($('customer-search')?.value||'').trim().toLocaleLowerCase('it-IT');const filter=$('customer-filter')?.value||'all';a=a.filter(c=>[c.name,c.phone,c.email].join(' ').toLocaleLowerCase('it-IT').includes(q));if(filter==='orders')a.sort((x,y)=>y.orders-x.orders||y.total-x.total);else if(filter==='spending')a.sort((x,y)=>y.total-x.total||y.orders-x.orders);$('customers-table').innerHTML=a.length?table(['NOME','TELEFONO','EMAIL','ORDINI','TOTALE'],a.map(c=>`<tr><td><b>${esc(c.name)}</b></td><td>${esc(c.phone)}</td><td>${esc(c.email)}</td><td>${c.orders}</td><td>${money(c.total)}</td></tr>`)):'<div class="empty">Nessun cliente corrisponde alla ricerca.</div>';paginate('customers-table','customers');}

  function showToast(message){let el=document.getElementById('admin-toast');if(!el){el=document.createElement('div');el.id='admin-toast';el.style.cssText='position:fixed;right:20px;bottom:25px;z-index:300;background:#241316;border:1px solid #c8102e;color:#fff;padding:13px 18px;border-radius:8px;max-width:min(90vw,420px);box-shadow:0 12px 40px #000';document.body.appendChild(el);}el.textContent=message;el.style.display='block';clearTimeout(el._timer);el._timer=setTimeout(()=>el.style.display='none',4200);}
  function openModal(title,content,onSubmit){const root=$('admin-modal-root');root.innerHTML=`<div class="modal-backdrop" role="presentation"><section class="modal-card" role="dialog" aria-modal="true"><div class="modal-head"><h3>${esc(title)}</h3><button type="button" class="modal-close" aria-label="Chiudi">×</button></div>${content}</section></div>`;const backdrop=root.firstElementChild;const close=()=>root.innerHTML='';root.querySelector('.modal-close').onclick=close;backdrop.addEventListener('click',e=>{if(e.target===backdrop)close();});root.querySelector('form')?.addEventListener('submit',async e=>{e.preventDefault();const btn=e.submitter;btn.disabled=true;btn.textContent='SALVATAGGIO…';try{await onSubmit(new FormData(e.currentTarget));close();await loadAll();showToast('Modifiche salvate correttamente.');}catch(err){showToast('Errore: '+err.message);btn.disabled=false;btn.textContent='SALVA';}});root.querySelector('input,select,textarea')?.focus();}
  function categoryOptions(selected=''){const cats=[...new Set(categories.map(c=>c.name))];if(selected&&!cats.includes(selected))cats.push(selected);return cats.map(c=>`<option value="${esc(c)}" ${c===selected?'selected':''}>${esc(({classiche:'Pizze classiche',gourmet:'Pizze gourmet',sfizi:'Sfizi e fritti',bevande:'Bevande'})[c]||c.charAt(0).toUpperCase()+c.slice(1))}</option>`).join('');}
  function renderProducts(){if(!$('products-table'))return;const q=($('product-search')?.value||'').toLocaleLowerCase('it-IT');const filtered=products.filter(p=>[p.name,p.category,p.description].join(' ').toLocaleLowerCase('it-IT').includes(q));$('products-table').innerHTML=filtered.length?table(['ARTICOLO','CATEGORIA','PREZZO','VISIBILITÀ','AZIONI'],filtered.map(p=>`<tr><td><b>${esc(p.name)}</b><span class="subtext">${esc(p.description)}</span></td><td>${esc(p.category)}</td><td>${money(p.price)}</td><td><span class="status ${p.active?'completato':'annullato'}">${p.active?'Visibile':'Nascosto'}</span></td><td><button class="secondary" data-edit-product="${p.id}">Modifica</button> <button class="secondary" data-toggle-product="${p.id}">${p.active?'Nascondi':'Pubblica'}</button> <button class="secondary" data-delete-product="${p.id}">Elimina</button></td></tr>`)):'<div class="empty">Nessun articolo. Aggiungine uno per iniziare.</div>';paginate('products-table','products');const productRows=[...$('products-table').querySelectorAll('tbody tr')];productRows.forEach((tr,i)=>{tr.draggable=true;tr.dataset.productId=filtered[i]?.id;tr.style.cursor='grab';tr.addEventListener('dragstart',e=>{e.dataTransfer.setData('text/plain',tr.dataset.productId);tr.classList.add('dragging')});tr.addEventListener('dragend',()=>tr.classList.remove('dragging'));tr.addEventListener('dragover',e=>e.preventDefault());tr.addEventListener('drop',async e=>{e.preventDefault();const from=e.dataTransfer.getData('text/plain'),to=tr.dataset.productId;if(!from||from===to)return;const arr=[...products],a=arr.findIndex(x=>x.id===from),b=arr.findIndex(x=>x.id===to);const [m]=arr.splice(a,1);arr.splice(b,0,m);try{for(let i=0;i<arr.length;i++)await PizzaBoyCloud.saveProduct({...arr[i],sort_order:i+1});await loadAll();showToast('Ordine articoli aggiornato.')}catch(err){showToast('Riordino non riuscito: '+err.message)}})});document.querySelectorAll('[data-edit-product]').forEach(b=>b.onclick=()=>editProduct(products.find(x=>x.id===b.dataset.editProduct)));document.querySelectorAll('[data-toggle-product]').forEach(b=>b.onclick=async()=>{const p=products.find(x=>x.id===b.dataset.toggleProduct);try{await PizzaBoyCloud.saveProduct({...p,active:!p.active});await loadAll();showToast('Visibilità aggiornata.');}catch(e){showToast(e.message)}});document.querySelectorAll('[data-delete-product]').forEach(b=>b.onclick=async()=>{if(!window.confirm('Eliminare definitivamente questo articolo?'))return;try{await PizzaBoyCloud.deleteProduct(b.dataset.deleteProduct);await loadAll();showToast('Articolo eliminato.');}catch(e){showToast(e.message)}});}
  async function editProduct(p){const content=`<form class="modal-form"><label>Nome articolo<input name="name" required minlength="2" maxlength="100" value="${esc(p?.name||'')}" placeholder="Es. Margherita"></label><label>Categoria<select name="category" required><option value="">Seleziona categoria</option>${categoryOptions(p?.category||'')}</select></label><label>Prezzo (€)<input name="price" type="number" min="0" max="500" step="0.01" required value="${p?.price??''}"></label><label class="full">Descrizione<textarea name="description" maxlength="500" rows="3">${esc(p?.description||'')}</textarea></label><label class="full">Immagine articolo<input name="image_file" type="file" accept="image/*"><small class="muted">Puoi scattare una foto o scegliere un’immagine dal telefono (max 5 MB).</small><input name="image_url" type="url" value="${esc(p?.image_url||'')}" placeholder="Oppure incolla un URL https://..."></label><label>Ordine visualizzazione<input name="sort_order" type="number" step="1" value="${p?.sort_order??0}"></label><label>Disponibilità<select name="active"><option value="true" ${p?.active!==false?'selected':''}>Disponibile e visibile</option><option value="false" ${p?.active===false?'selected':''}>Non disponibile / nascosto</option></select></label><div class="full modal-actions"><button type="button" class="secondary" onclick="document.querySelector('#admin-modal-root').innerHTML=''">ANNULLA</button><button class="primary" type="submit">SALVA</button></div></form>`;openModal(p?'Modifica articolo':'Nuovo articolo',content,async f=>{const category=(f.get('category')||'').trim();const price=Number(f.get('price'));if(!category||!Number.isFinite(price)||price<0)throw new Error('Controlla categoria e prezzo.');let imageUrl=f.get('image_url').trim();const imageFile=f.get('image_file');if(imageFile&&imageFile.size)imageUrl=await PizzaBoyCloud.uploadProductImage(imageFile);await PizzaBoyCloud.saveProduct({...p,name:f.get('name').trim(),category,price,description:f.get('description').trim(),image_url:imageUrl,active:f.get('active')==='true',sort_order:Number(f.get('sort_order')||0)});});}
  $('add-product')?.addEventListener('click',()=>editProduct(null));
  function renderCategories(){if(!$('categories-table'))return;const q=($('category-search')?.value||'').toLocaleLowerCase('it-IT');const filtered=categories.filter(c=>c.name.toLocaleLowerCase('it-IT').includes(q));$('categories-table').innerHTML=filtered.length?table(['CATEGORIA','PERSONALIZZAZIONE','ORDINE','ARTICOLI','AZIONI'],filtered.map(c=>`<tr><td><b>${esc(c.name)}</b></td><td><button type="button" class="${c.customization_enabled?'primary':'secondary'}" data-toggle-category-customization="${c.id}">${c.customization_enabled?'SÌ · ATTIVA':'NO · DISATTIVA'}</button></td><td>${c.sort_order}</td><td>${products.filter(p=>p.category===c.name).length}</td><td><button class="secondary" data-edit-category="${c.id}">Modifica</button> <button class="secondary" data-delete-category="${c.id}">Elimina</button></td></tr>`)):'<div class="empty">Nessuna categoria creata.</div>';paginate('categories-table','categories');document.querySelectorAll('[data-toggle-category-customization]').forEach(b=>b.onclick=async()=>{const c=categories.find(x=>x.id===b.dataset.toggleCategoryCustomization);if(!c)return;try{await PizzaBoyCloud.saveCategory({...c,customization_enabled:!c.customization_enabled});await loadAll();showToast('Personalizzazione categoria aggiornata.');}catch(e){showToast('Impossibile aggiornare: '+e.message);}});document.querySelectorAll('[data-edit-category]').forEach(b=>b.onclick=()=>editCategory(categories.find(c=>c.id===b.dataset.editCategory)));document.querySelectorAll('[data-delete-category]').forEach(b=>b.onclick=async()=>{const c=categories.find(x=>x.id===b.dataset.deleteCategory);if(products.some(p=>p.category===c.name)){showToast('Sposta o elimina prima gli articoli associati.');return;}if(!confirm('Eliminare la categoria?'))return;try{await PizzaBoyCloud.deleteCategory(c.id);await loadAll()}catch(e){showToast(e.message)}});}
  function editCategory(c){const content=`<form class="modal-form"><label class="full">Nome categoria<input name="name" required minlength="2" maxlength="40" value="${esc(c?.name||'')}" placeholder="Es. Pizze speciali"></label><label>Ordine<input name="sort_order" type="number" step="1" value="${c?.sort_order??(categories.length+1)}"></label><div class="full modal-actions"><button type="button" class="secondary" data-close>ANNULLA</button><button class="primary" type="submit">SALVA</button></div></form>`;openModal(c?'Modifica categoria':'Nuova categoria',content,async f=>{const nextName=f.get('name').trim();if(c&&c.name!==nextName){for(const p of products.filter(x=>x.category===c.name))await PizzaBoyCloud.saveProduct({...p,category:nextName});}await PizzaBoyCloud.saveCategory({...c,name:nextName,sort_order:Number(f.get('sort_order')||0)});});$('admin-modal-root').querySelector('[data-close]').onclick=()=>$('admin-modal-root').innerHTML='';}
  $('add-category')?.addEventListener('click',()=>editCategory(null));
  async function renderSiteMetrics(){try{const [stats,logs]=await Promise.all([PizzaBoyCloud.accessStats(),PizzaBoyCloud.consentLogs()]);$('access-stats').innerHTML=stats.length?table(['GIORNO','VISITE'],stats.map(x=>`<tr><td>${dateIT(x.day)}</td><td><b>${Number(x.views)}</b></td></tr>`)):'Nessun accesso registrato.';paginate('access-stats','access-stats',10);$('consent-logs').innerHTML=logs.length?table(['SCELTA','VERSIONE','IP','DATA'],logs.map(x=>`<tr><td>${x.choice==='accepted'?'Accettato':'Rifiutato'}</td><td>${x.policy_version}</td><td>${esc(x.ip_address||'—')}</td><td>${dateTime(x.created_at)}</td></tr>`)):'Nessun consenso registrato.';paginate('consent-logs','consent-logs',10);}catch(e){$('access-stats').textContent='Esegui supabase/gestionale-estensioni.sql. '+e.message;$('consent-logs').textContent='Registro non disponibile.';}}
  async function refreshStatistics(){try{[orders,bookings]=await Promise.all([PizzaBoyCloud.orders(),PizzaBoyCloud.bookings()]);renderStatistics();}catch(e){showToast('Impossibile aggiornare le statistiche: '+e.message);}}
  function renderStatistics(){const from=$('stats-from')?.value,to=$('stats-to')?.value,kind=$('stats-kind')?.value||'all';const inRange=o=>{const raw=o.createdAt||o.created_at;if(!raw)return false;const d=new Date(raw);if(Number.isNaN(d.getTime()))return false;const day=d.toLocaleDateString('sv-SE');return (!from||day>=from)&&(!to||day<=to);};const os=orders.filter(inRange),bs=bookings.filter(inRange),revenue=os.filter(o=>o.status!=='Annullato').reduce((n,o)=>n+Number(o.total||0),0);const productMap={};os.forEach(o=>(o.items||[]).forEach(i=>productMap[i.name]=(productMap[i.name]||0)+Number(i.qty||0)));const best=Object.entries(productMap).sort((a,b)=>b[1]-a[1]).slice(0,8);const byDay={};os.forEach(o=>{const day=new Date(o.createdAt||o.created_at).toLocaleDateString('it-IT');byDay[day]=(byDay[day]||0)+1;});const daily=Object.entries(byDay).sort((a,b)=>{const [da,ma,ya]=a[0].split('/'),[db,mb,yb]=b[0].split('/');return new Date(+ya,+ma-1,+da)-new Date(+yb,+mb-1,+db)}).slice(-14),maxDay=Math.max(1,...daily.map(x=>x[1]));const chart=`<div class="stats-chart"><h3>Ordini per giorno</h3>${daily.length?daily.map(([day,count])=>`<div class="stats-bar-row"><span>${esc(day)}</span><div><i style="width:${count/maxDay*100}%"></i></div><b>${count}</b></div>`).join(''):'<p class="muted">Nessun ordine nel periodo.</p>'}</div>`;const cards=`<div class="stats-grid"><article class="stat"><span>ORDINI</span><strong>${os.length}</strong></article><article class="stat"><span>PRENOTAZIONI</span><strong>${bs.length}</strong></article><article class="stat"><span>INCASSI</span><strong>${money(revenue)}</strong></article><article class="stat"><span>MEDIA ORDINE</span><strong>${money(os.length?revenue/os.length:0)}</strong></article></div>`;const rows=best.map(([n,q])=>`<tr><td>${esc(n)}</td><td>${q}</td></tr>`);$('stats-results').innerHTML=(kind==='bookings'?`<h3>Prenotazioni nel periodo: ${bs.length}</h3>`:kind==='orders'?`<h3>Ordini nel periodo: ${os.length}</h3>`:kind==='revenue'?`<h3>Incassi nel periodo: ${money(revenue)}</h3>`:cards)+chart+`<div class="stats-detail"><h3>Articoli più venduti</h3>${best.length?table(['ARTICOLO','QUANTITÀ'],rows):'<p class="muted">Nessun articolo nel periodo selezionato.</p>'}</div><p class="muted">Periodo: ${from?dateIT(from):'inizio archivio'} — ${to?dateIT(to):'oggi'}. Gli incassi escludono gli ordini annullati.</p>`;}
  $('apply-stats')?.addEventListener('click',refreshStatistics);$('stats-kind')?.addEventListener('change',refreshStatistics);
  $('export-statistics-pdf')?.addEventListener('click',()=>{renderStatistics();const w=window.open('','_blank');if(!w){showToast('Consenti i popup per esportare il PDF.');return;}const logoUrl=new URL('assets/pizza-boy-logo.svg',location.href).href;w.document.write(`<!doctype html><html><head><title>Report Pizza Boy</title><style>body{font:14px Arial;padding:35px;color:#222}h1{color:#c8102e}table{width:100%;border-collapse:collapse;margin:20px 0}td,th{padding:10px;border-bottom:1px solid #ddd;text-align:left}.stats-grid{display:flex;gap:12px}.stat{padding:14px;border:1px solid #ddd;flex:1}</style></head><body><header><img src="${logoUrl}" style="width:90px;vertical-align:middle"><h1>Pizza Boy — Report statistiche</h1></header><p>Generato il ${new Date().toLocaleString('it-IT')}</p>${$('stats-results').innerHTML}<script>window.onload=()=>window.print()<\/script></body></html>`);w.document.close();});
  function renderDiscounts(){
    if(!$('discounts-table'))return;
    const expired=discounts.filter(d=>d.ends_at&&new Date(d.ends_at).getTime()<Date.now());
    const current=discounts.filter(d=>!d.ends_at||new Date(d.ends_at).getTime()>=Date.now());
    const discountUses=d=>orders.filter(o=>JSON.stringify(o).toLowerCase().includes(String(d.code||'').toLowerCase())).length;const row=d=>{const uses=discountUses(d);return `<tr><td><b>${esc(d.code)}</b></td><td>${d.kind==='percent'?'Percentuale':'Importo fisso'}</td><td>${d.kind==='percent'?esc(d.amount)+'%':money(d.amount)}</td><td>${dateTime(d.starts_at)} – ${dateTime(d.ends_at)}</td><td>${d.active?'Attivo':'Disattivo'}</td><td><b>${uses}</b> utilizzi</td><td><button class="secondary" data-toggle-discount="${d.id}">${d.active?'Disattiva':'Attiva'}</button> <button class="secondary" data-edit-discount="${d.id}">Modifica</button> <button class="secondary" data-delete-discount="${d.id}">Elimina</button></td></tr>`};
    $('discounts-table').innerHTML=current.length?table(['CODICE','TIPO','VALORE','VALIDITÀ','STATO','UTILIZZI','AZIONI'],current.map(row)):'<div class="empty">Nessuno sconto attualmente valido.</div>';
    $('expired-discounts-table').innerHTML=expired.length?table(['CODICE','TIPO','VALORE','SCADUTO IL','STATO','UTILIZZI','AZIONI'],expired.map(d=>`<tr><td><b>${esc(d.code)}</b></td><td>${d.kind==='percent'?'Percentuale':'Importo fisso'}</td><td>${d.kind==='percent'?esc(d.amount)+'%':money(d.amount)}</td><td>${dateTime(d.ends_at)}</td><td><span class="status annullato">Scaduto</span></td><td><b>${discountUses(d)}</b> utilizzi</td><td><button class="secondary" data-edit-discount="${d.id}">Modifica</button> <button class="secondary" data-delete-discount="${d.id}">Elimina</button></td></tr>`)):'<div class="empty">Nessuno sconto scaduto.</div>';
    paginate('discounts-table','discounts');paginate('expired-discounts-table','expired-discounts');
    document.querySelectorAll('[data-toggle-discount]').forEach(b=>b.onclick=async()=>{const d=discounts.find(x=>x.id===b.dataset.toggleDiscount);try{await PizzaBoyCloud.saveDiscount({...d,active:!d.active});await loadAll();}catch(e){showToast(e.message)}});
    document.querySelectorAll('[data-edit-discount]').forEach(b=>b.onclick=()=>editDiscount(discounts.find(x=>x.id===b.dataset.editDiscount)));
    document.querySelectorAll('[data-delete-discount]').forEach(b=>b.onclick=async()=>{if(!window.confirm('Eliminare questo codice sconto?'))return;try{await PizzaBoyCloud.deleteDiscount(b.dataset.deleteDiscount);await loadAll();showToast('Sconto eliminato.');}catch(e){showToast('Eliminazione non riuscita: '+e.message);}});
  }
  function toLocalDateTime(value){
    const d=value?new Date(value):new Date();
    if(Number.isNaN(d.getTime()))return '';
    return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);
  }
  function editDiscount(d){
    if(!d)return;
    const nowLocal=toLocalDateTime(new Date());
    const startLocal=toLocalDateTime(d.starts_at);
    const endLocal=toLocalDateTime(d.ends_at);
    const content=`<form class="modal-form">
      <label class="full">Codice sconto<input name="code" value="${esc(d.code)}" readonly aria-readonly="true"><small class="muted">Il codice non è modificabile dopo la creazione.</small></label>
      <label>Tipo<select name="kind"><option value="percent" ${d.kind==='percent'?'selected':''}>Percentuale</option><option value="fixed" ${d.kind==='fixed'?'selected':''}>Importo fisso (€)</option></select></label>
      <label>Valore<input name="amount" type="number" min="0.01" step="0.01" required value="${esc(d.amount)}"></label>
      <label>Inizio validità<input name="starts_at_display" type="datetime-local" value="${startLocal}" readonly aria-readonly="true"><small class="muted">L'inizio non è modificabile.</small></label>
      <label>Fine validità<input name="ends_at" type="datetime-local" min="${nowLocal}" value="${endLocal}" required></label>
      <label class="full">Stato<select name="active"><option value="true" ${d.active?'selected':''}>Attivo</option><option value="false" ${!d.active?'selected':''}>Disattivo</option></select></label>
      <div class="full modal-actions"><button type="button" class="secondary" data-close>ANNULLA</button><button class="primary" type="submit">SALVA MODIFICHE</button></div>
    </form>`;
    openModal('Modifica sconto',content,async f=>{
      const code=d.code;
      const kind=f.get('kind');
      const amount=Number(f.get('amount'));
      const ends=f.get('ends_at');
      if(!/^[A-Z0-9_-]{3,30}$/.test(code))throw new Error('Usa 3–30 caratteri: lettere, numeri, trattino o underscore.');
      if(discounts.some(x=>x.id!==d.id&&String(x.code).toUpperCase()===code))throw new Error('Esiste già uno sconto con questo codice.');
      if(!['percent','fixed'].includes(kind)||!Number.isFinite(amount)||amount<=0||(kind==='percent'&&amount>100))throw new Error('Tipo o valore non valido.');
      if(!ends||new Date(ends)<=new Date()||new Date(ends)<=new Date(d.starts_at))throw new Error('La fine validità deve essere obbligatoria e futura.');
      await PizzaBoyCloud.saveDiscount({...d,code,kind,amount,ends_at:new Date(ends).toISOString(),active:f.get('active')==='true'});
      showToast('Sconto modificato.');
    });
    $('admin-modal-root').querySelector('[data-close]').onclick=()=>$('admin-modal-root').innerHTML='';
  }
  $('add-discount')?.addEventListener('click',()=>{
    const now=new Date();
    const localNow=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,16);
    const content=`<form class="modal-form"><label>Codice<input name="code" required minlength="3" maxlength="30" placeholder="PIZZA10"></label><label>Tipo<select name="kind"><option value="percent">Percentuale</option><option value="fixed">Importo fisso (€)</option></select></label><label>Valore<input name="amount" type="number" min="0.01" step="0.01" required value="10"></label><label>Inizio validità<input name="starts_at" type="datetime-local" value="${localNow}" readonly aria-readonly="true"></label><label>Fine validità<input name="ends_at" type="datetime-local" min="${localNow}" required></label><label>Stato<select name="active"><option value="true">Attivo</option><option value="false">Disattivo</option></select></label><div class="full modal-actions"><button type="button" class="secondary" onclick="document.querySelector('#admin-modal-root').innerHTML=''">ANNULLA</button><button class="primary" type="submit">SALVA</button></div></form>`;
    openModal('Nuovo codice sconto',content,async f=>{
      const kind=f.get('kind'),amount=Number(f.get('amount'));
      if(!['percent','fixed'].includes(kind)||amount<=0||(kind==='percent'&&amount>100))throw new Error('Tipo o valore non valido.');
      const starts=f.get('starts_at'),ends=f.get('ends_at');
      if(!ends||new Date(ends)<=new Date()||new Date(ends)<=new Date(starts))throw new Error('La fine validità deve essere obbligatoria e futura.');
      const code=f.get('code').trim().toUpperCase();
      if(discounts.some(x=>String(x.code).toUpperCase()===code))throw new Error('Esiste già uno sconto con questo codice.');
      await PizzaBoyCloud.saveDiscount({code,kind,amount,starts_at:new Date(starts).toISOString(),ends_at:new Date(ends).toISOString(),active:f.get('active')==='true'});
    });
  });
  async function loadSiteSettings(){renderSiteMetrics();try{const cfg=await PizzaBoyCloud.siteSettings();$('maintenance-toggle').checked=!!cfg?.maintenance;$('maintenance-message').value=cfg?.maintenance_message||'Stiamo effettuando un aggiornamento. Torneremo presto.';const badge=$('site-state-badge');badge.textContent=cfg?.maintenance?'Manutenzione attiva':'Sito online';badge.className='status '+(cfg?.maintenance?'annullato':'completato');}catch(e){$('site-settings-feedback').textContent='Esegui prima il file supabase/site-settings.sql nel SQL Editor.';}}
  $('save-site-settings')?.addEventListener('click',async()=>{const feedback=$('site-settings-feedback');feedback.textContent='Salvataggio…';try{const cfg=await PizzaBoyCloud.saveSiteSettings({maintenance:$('maintenance-toggle').checked,maintenance_message:$('maintenance-message').value.trim()});localStorage.setItem('pb-site-settings',JSON.stringify(cfg));feedback.textContent='Impostazioni salvate.';await loadSiteSettings();}catch(e){feedback.textContent='Errore: '+e.message;}});
  function csv(filename,rows){const content='\ufeff'+rows.map(r=>r.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(';')).join('\n');const blob=new Blob([content],{type:'text/csv;charset=utf-8;'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;a.click();URL.revokeObjectURL(url);}
  $('product-search')?.addEventListener('input',()=>{pageState.products=1;renderProducts();});$('category-search')?.addEventListener('input',()=>{pageState.categories=1;renderCategories();});$('order-search').addEventListener('input',()=>{pageState.orders=1;renderOrders();});$('order-filter').addEventListener('change',renderOrders);['order-mode-filter','order-from','order-to'].forEach(id=>$(id)?.addEventListener('change',renderOrders));
   async function loadActivity(){
    try {
      const rows = await PizzaBoyCloud.adminActivity();

      const sectionLabels = {
        pb_orders: 'Ordini',
        pb_bookings: 'Prenotazioni',
        pb_products: 'Articoli',
        pb_categories: 'Categorie',
        pb_discounts: 'Sconti',
        pb_site_settings: 'Gestione sito',
        website_deployments: 'Sito web'
      };

      const fieldLabels = {
        name: 'Nome',
        title: 'Nome',
        product_name: 'Articolo',
        category_name: 'Categoria',
        price: 'Prezzo',
        sale_price: 'Prezzo scontato',
        discount: 'Sconto',
        discount_value: 'Valore sconto',
        percentage: 'Percentuale',
        code: 'Codice',
        description: 'Descrizione',
        available: 'Disponibilità',
        is_available: 'Disponibilità',
        active: 'Attivo',
        enabled: 'Attivo',
        customization_enabled: 'Personalizzazione',
        status: 'Stato',
        order_status: 'Stato ordine',
        booking_status: 'Stato prenotazione',
        date: 'Data',
        booking_date: 'Data prenotazione',
        time: 'Orario',
        booking_time: 'Orario prenotazione',
        people: 'Persone',
        guests: 'Persone',
        quantity: 'Quantità',
        qty: 'Quantità',
        delivery_type: 'Modalità',
        order_type: 'Tipo ordine',
        address: 'Indirizzo',
        notes: 'Note',
        valid_from: 'Inizio validità',
        valid_until: 'Fine validità',
        start_date: 'Inizio validità',
        end_date: 'Fine validità',
        starts_at: 'Inizio validità',
        ends_at: 'Fine validità',
        min_order: 'Ordine minimo',
        amount: 'Valore',
        kind: 'Tipo sconto',
        sort_order: 'Ordine visualizzazione',
        maintenance: 'Modalità manutenzione',
        maintenance_message: 'Messaggio manutenzione'
      };

      const hiddenFields = new Set([
        'id',
        'created_at',
        'updated_at',
        'user_id',
        'customer_id',
        'actor_id',
        'password',
        'password_hash',
        'token',
        'access_token',
        'refresh_token',
        'secret',
        'service_role_key',
        'ip_address',
        'email',
        'phone',
        'telephone'
      ]);

      const prettyValue = (key, value, data = {}) => {
        if (value === null || value === undefined || value === '') {
          return '—';
        }

        if (typeof value === 'boolean') {
          return value ? 'Sì' : 'No';
        }

        if (key === 'image_url') {
          return value ? 'Immagine impostata' : 'Nessuna immagine';
        }

        if (key === 'kind') {
          if (value === 'percent') return 'Percentuale';
          if (value === 'fixed') return 'Importo fisso';
          return String(value);
        }

        if (
          key === 'amount' &&
          data.kind === 'percent'
        ) {
          return `${value}%`;
        }

        if (
          ['price', 'sale_price', 'amount', 'discount_value', 'min_order', 'total'].includes(key) &&
          !isNaN(Number(value))
        ) {
          return money(value);
        }

        if (
          ['starts_at', 'ends_at', 'valid_from', 'valid_until', 'start_date', 'end_date'].includes(key) &&
          !isNaN(Date.parse(value))
        ) {
          return dateTime(value);
        }

        if (typeof value === 'object') {
          return Array.isArray(value)
            ? `${value.length} elementi`
            : 'Dati aggiornati';
        }

        return String(value);
      };

     const getRecordName = (tableName, data, recordId) => {
  switch (tableName) {
    case 'pb_products':
      return data.name || data.product_name || 'Articolo';

    case 'pb_categories':
      return data.name || data.category_name || 'Categoria';

    case 'pb_discounts':
      return data.code || 'Codice sconto';

    case 'pb_orders': {
      const order = orders.find(o =>
        String(o.id) === String(recordId || data.id)
      );

      return data.code ||
        order?.code ||
        order?.clientCode ||
        'Ordine';
    }

    case 'pb_bookings':
      return data.booking_code || data.code || 'Prenotazione';

    case 'pb_site_settings':
      return 'Impostazioni sito';

    default:
      return '—';
  }
};

      const getDetails = (row, before, after) => {
        const action = String(row.action || '').toUpperCase();

        if (action === 'DEPLOY') {
          return esc(after.commit_message || 'Aggiornamento sito');
        }

        if (action === 'DELETE') {
         const record = getRecordName(row.table_name, before, row.record_id);

          return `Eliminato: ${esc(record)}`;
        }

        if (action === 'INSERT') {
          const fields = Object.entries(after).filter(([key, value]) => {
            return !hiddenFields.has(key.toLowerCase()) &&
              !/(^|_)id$/i.test(key) &&
              value !== null &&
              value !== undefined &&
              value !== '';
          });

          const details = fields.slice(0, 6).map(([key, value]) => {
            const label = fieldLabels[key] ||
              key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

            return `${esc(label)}: ${esc(prettyValue(key, value, after))}`;
          });

          return details.length
            ? `Creato · ${details.join(' · ')}`
            : 'Elemento creato';
        }

        if (action === 'UPDATE') {
          const keys = [...new Set([
            ...Object.keys(before),
            ...Object.keys(after)
          ])].filter(key => {
            return !hiddenFields.has(key.toLowerCase()) &&
              !/(^|_)id$/i.test(key) &&
              JSON.stringify(before[key]) !== JSON.stringify(after[key]);
          });

          if (!keys.length) {
            return 'Modifica registrata';
          }

          const changes = keys.slice(0, 6).map(key => {
            const label = fieldLabels[key] ||
              key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

            const oldValue = prettyValue(key, before[key], before);
            const newValue = prettyValue(key, after[key], after);

            return `${esc(label)}: ${esc(oldValue)} → ${esc(newValue)}`;
          });

          if (keys.length > 6) {
            changes.push(`+${keys.length - 6} altre modifiche`);
          }

          return changes.join('<br>');
        }

        return 'Attività registrata';
      };

      $('activity-table').innerHTML = rows.length
        ? table(
            ['DATA', 'AZIONE', 'SEZIONE', 'RECORD', 'AMMINISTRATORE', 'DETTAGLI'],
            rows.map(row => {
              const before = row.old_data || {};
              const after = row.new_data || {};

              const deploy =
                row.action === 'DEPLOY' ||
                row.table_name === 'website_deployments';

              const section = deploy
                ? 'Sito web'
                : sectionLabels[row.table_name] || row.table_name || '—';

      const record = deploy
  ? 'Pubblicazione'
  : getRecordName(
      row.table_name,
      row.action === 'DELETE' ? before : after,
      row.record_id
    );
              const actionLabels = {
                INSERT: 'CREAZIONE',
                UPDATE: 'MODIFICA',
                DELETE: 'ELIMINAZIONE',
                DEPLOY: 'AGGIORNAMENTO SITO'
              };

              return `
                <tr>
                  <td>${dateTime(row.created_at)}</td>
                  <td>${esc(actionLabels[row.action] || row.action)}</td>
                  <td>${esc(section)}</td>
                  <td>${esc(record)}</td>
                  <td>${esc(row.actor_email || 'Admin')}</td>
                  <td>${getDetails(row, before, after)}</td>
                </tr>
              `;
            })
          )
        : '<div class="empty">Nessuna attività registrata.</div>';

      paginate('activity-table','activity',10);
    } catch (e) {
      $('activity-table').innerHTML =
        '<div class="empty">Registro non disponibile. Controlla la configurazione SQL.</div>';

      console.warn(e);
    }
  }

  $('refresh-activity')?.addEventListener('click', loadActivity);
  function updateBackupReminder(){const stamp=localStorage.getItem('pb_last_backup_at');$('last-backup-label').textContent=stamp?new Date(stamp).toLocaleDateString('it-IT'):'Mai eseguito';if(stamp&&Date.now()-new Date(stamp).getTime()>7*86400000)$('backup-reminder').textContent='È trascorsa più di una settimana dall’ultimo backup: scaricane uno nuovo.';}
  $('download-backup')?.addEventListener('click',async()=>{const btn=$('download-backup');btn.disabled=true;btn.innerHTML='<i class="fa-solid fa-spinner fa-spin"></i> PREPARAZIONE…';try{const data=await PizzaBoyCloud.backupData();const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='pizza-boy-backup-'+new Date().toLocaleDateString('sv-SE')+'.json';document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);localStorage.setItem('pb_last_backup_at',new Date().toISOString());updateBackupReminder();showToast('Backup scaricato. Conservalo in un luogo sicuro.');}catch(e){showToast('Backup non riuscito: '+e.message);}finally{btn.disabled=false;btn.innerHTML='<i class="fa-solid fa-download"></i> SCARICA BACKUP COMPLETO';}});
  updateBackupReminder();
  function printReport(title,headers,rows){const w=window.open('','_blank');if(!w){showToast('Consenti i popup per esportare il PDF.');return;}const body=rows.map(r=>'<tr>'+r.map(v=>'<td>'+esc(v??'—')+'</td>').join('')+'</tr>').join('');const logoUrl=new URL('assets/pizza-boy-logo.svg',location.href).href;w.document.write(`<!doctype html><html lang="it"><head><meta charset="utf-8"><title>${esc(title)}</title><style>@page{size:A4;margin:16mm}body{font:12px Arial,sans-serif;color:#222}header{display:flex;align-items:center;gap:15px;border-bottom:3px solid #c8102e;padding-bottom:14px;margin-bottom:20px}header img{width:80px}h1{font-size:23px;margin:0;color:#c8102e}p{color:#666}table{width:100%;border-collapse:collapse;font-size:10px}th{background:#211719;color:#fff;text-align:left}td,th{padding:8px;border:1px solid #ddd;vertical-align:top;overflow-wrap:anywhere}tr:nth-child(even){background:#f7f5f5}footer{margin-top:22px;border-top:1px solid #ddd;padding-top:10px;color:#777;font-size:9px}@media print{button{display:none}}</style></head><body><header><img src="${logoUrl}"><div><h1>${esc(title)}</h1><p>Generato il ${new Date().toLocaleString('it-IT')}</p></div></header><table><thead><tr>${headers.map(h=>'<th>'+esc(h)+'</th>').join('')}</tr></thead><tbody>${body}</tbody></table><footer>Pizza Boy · Documento gestionale riservato</footer><script>window.onload=()=>window.print()<\/script></body></html>`);w.document.close();}
  $('pdf-orders')?.addEventListener('click',()=>printReport('Registro ordini',['Codice','Data','Cliente','Telefono','Email','Modalità','Indirizzo','Città','Provincia','CAP','Articoli e personalizzazioni','Totale','Stato'],orders.map(o=>[o.code||o.clientCode||o.id,dateTime(o.createdAt),o.customer,o.phone,o.email,o.mode==='delivery'?'Consegna':'Ritiro',o.address||'',o.city||'',o.province||'',o.cap||'',(o.items||[]).map(i=>`${i.qty}× ${i.name}${i.removed?' · Senza: '+i.removed:''}${i.allergies?' · Allergie: '+i.allergies:''}${i.notes?' · Note: '+i.notes:''}`).join(' | '),money(o.total),o.status])));
  $('pdf-bookings')?.addEventListener('click',()=>printReport('Registro prenotazioni',['Cliente','Data','Ora','Persone','Telefono','Email','Note','Stato'],bookings.map(b=>[b.name,dateIT(b.date),b.time,b.guests,b.phone,b.email,b.notes,b.status])));
  $('export-orders').addEventListener('click',()=>csv('pizza-boy-ordini.csv',[['Codice','Data','Cliente','Telefono','Email','Modalita','Indirizzo','Citta','Provincia','CAP','Totale','Pagamento','Stato'],...orders.map(o=>[o.code||o.id,dateTime(o.createdAt),o.customer,o.phone,o.email,o.mode,o.address,o.city,o.province,o.cap,o.total,o.payment,o.status])]));
  $('export-bookings').addEventListener('click',()=>csv('pizza-boy-prenotazioni.csv',[['Nome','Data','Ora','Persone','Telefono','Email','Note','Stato'],...bookings.map(b=>[b.name,dateIT(b.date),b.time,b.guests,b.phone,b.email,b.notes,b.status])]));
  (async()=>{try{if(!PizzaBoyCloud.configured()){$('login-error').textContent='Configura Supabase in assets/js/config.js prima di accedere.';return;}if(await checkAdmin())await showApp();}catch(e){console.error(e);$('login-error').textContent='Connessione non disponibile: '+e.message;}})();
})();
