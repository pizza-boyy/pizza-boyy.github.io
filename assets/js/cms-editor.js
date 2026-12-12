/* Pizza Boy CMS: editor visuale con preservazione markup, media upload e versioni. */
(() => {
  const $ = id => document.getElementById(id);
  const frame = $('cms-preview'), pageSelect = $('cms-page-select');
  if (!frame || !pageSelect) return;
  let selected = null, draft = {}, dirty = false;
  let editHistory = [], historyIndex = -1, historyTimer = null;
  const elementBaselines = new Map();
  const pageUrl = slug => `${slug}.html?cms_preview=${Date.now()}`;
  const slug = () => pageSelect.value;
  const notify = (msg, type='info') => { const box=$('cms-feedback'); box.textContent=msg; box.classList.remove('is-success','is-error','is-info'); box.classList.add(type==='success'?'is-success':type==='error'?'is-error':'is-info'); };
  function askConfirm(message, title='Conferma operazione') {
    return new Promise(resolve => {
      const modal=$('cms-confirm-modal'); if(!modal){resolve(window.confirm(message));return;}
      $('cms-confirm-title').textContent=title; $('cms-confirm-message').textContent=message;
      modal.classList.add('is-open'); modal.setAttribute('aria-hidden','false');
      const finish=value=>{modal.classList.remove('is-open');modal.setAttribute('aria-hidden','true');$('cms-confirm-ok').removeEventListener('click',yes);$('cms-confirm-cancel').removeEventListener('click',no);modal.removeEventListener('click',outside);document.removeEventListener('keydown',escape);resolve(value);};
      const yes=()=>finish(true), no=()=>finish(false), outside=e=>{if(e.target===modal)no();}, escape=e=>{if(e.key==='Escape')no();};
      $('cms-confirm-ok').addEventListener('click',yes);$('cms-confirm-cancel').addEventListener('click',no);modal.addEventListener('click',outside);document.addEventListener('keydown',escape);$('cms-confirm-cancel').focus();
    });
  }
  function humanElementName(selector, props={}) {
    let el; try { el=frame.contentDocument?.querySelector(selector); } catch (_) {}
    if(!el) return 'Elemento della pagina';
    const tag=el.tagName.toLowerCase();
    const raw=(tag==='img' ? (el.getAttribute('alt')||el.getAttribute('title')||'Immagine') : (el.getAttribute('aria-label')||el.getAttribute('title')||el.textContent||'')).replace(/\s+/g,' ').trim();
    const short=raw.slice(0,58);
    const kind=tag==='img'?'Immagine':/^h[1-6]$/.test(tag)?'Titolo':tag==='p'?'Testo':tag==='a'||tag==='button'?'Pulsante':tag==='section'||tag==='div'?'Sezione':tag;
    return short ? `${kind}: ${short}` : `${kind} della pagina`;
  }
  function updateHistoryButtons(){
    const undo=$('cms-undo'),redo=$('cms-redo');
    if(undo)undo.disabled=historyIndex<=0;
    if(redo)redo.disabled=historyIndex<0||historyIndex>=editHistory.length-1;
  }
  function saveHistory(immediate=false){
    clearTimeout(historyTimer);
    const save=()=>{
      const snapshot=JSON.stringify(draft);
      if(editHistory[historyIndex]===snapshot){updateHistoryButtons();return;}
      editHistory=editHistory.slice(0,historyIndex+1);editHistory.push(snapshot);historyIndex=editHistory.length-1;
      if(editHistory.length>100){editHistory.shift();historyIndex--;}
      updateHistoryButtons();
    };
    if(immediate)save();else historyTimer=setTimeout(save,300);
  }
  function resetHistory(){clearTimeout(historyTimer);editHistory=[JSON.stringify(draft)];historyIndex=0;updateHistoryButtons();}
  function restoreHistory(index){
    if(index<0||index>=editHistory.length)return;
    clearTimeout(historyTimer);historyIndex=index;draft=JSON.parse(editHistory[historyIndex]);
    const doc=frame.contentDocument;
    doc.querySelectorAll('.pb-cms-selected').forEach(el=>el.classList.remove('pb-cms-selected'));
    elementBaselines.forEach((base,selector)=>{let el;try{el=doc.querySelector(selector)}catch(_){}if(!el)return;const nodes=textNodeInfo(el);base.textNodes.forEach((value,i)=>{if(nodes[i])nodes[i].nodeValue=value;});if(!base.textNodes.length)el.textContent=base.textContent;[['src',base.src],['href',base.href]].forEach(([attr,value])=>{if(value==null)el.removeAttribute(attr);else el.setAttribute(attr,value);});[['color',base.color],['background-color',base.background],['font-size',base.fontSize],['display',base.display]].forEach(([prop,value])=>{if(value)el.style.setProperty(prop,value);else el.style.removeProperty(prop);});if(base.display&&base.displayPriority)el.style.setProperty('display',base.display,base.displayPriority);});
    Object.entries(draft).forEach(([selector,props])=>{let el;try{el=doc.querySelector(selector)}catch(_){}if(el)applyPreview(el,props);});
    if(selected){let el;try{el=doc.querySelector(selected)}catch(_){}if(el){highlight(el);loadInspector(el);}else{selected=null;$('cms-inspector').classList.add('is-disabled');}}
    dirty=true;renderHiddenElements();updateHistoryButtons();notify('Modifica ripristinata. Ricordati di salvare la bozza o pubblicare.','success');
  }
  function renderHiddenElements(){
    const list=$('cms-hidden-list'),count=$('cms-hidden-count'); if(!list||!count)return;
    const entries=Object.entries(draft).filter(([,props])=>props?.hidden===true); count.textContent=String(entries.length);
    if(!entries.length){list.innerHTML='<div class="cms-hidden-empty"><i class="fa-regular fa-eye"></i><b>Non hai nascosto nulla</b><span>Tutti gli elementi di questa pagina sono visibili.</span></div>';return;}
    list.innerHTML=entries.map(([selector,props],index)=>`<div class="cms-hidden-item"><span class="cms-hidden-item-icon"><i class="fa-regular fa-eye-slash"></i></span><span class="cms-hidden-item-info"><b>${escapeHtml(humanElementName(selector,props))}</b><small>Questa parte del sito è nascosta ai visitatori</small></span><button type="button" class="secondary" data-show-hidden-index="${index}"><i class="fa-solid fa-eye"></i> Rendi visibile</button></div>`).join('');
    list.querySelectorAll('[data-show-hidden-index]').forEach(button=>button.addEventListener('click',()=>{const selector=entries[Number(button.dataset.showHiddenIndex)]?.[0];if(selector&&draft[selector]){draft[selector].hidden=false;const el=frame.contentDocument.querySelector(selector);if(el)applyPreview(el,draft[selector]);dirty=true;saveHistory(true);renderHiddenElements();notify('Elemento nuovamente visibile. Ricordati di salvare la bozza o pubblicare.','success');}}));
  }
  function escapeHtml(value){return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  async function withButton(button, busyLabel, successLabel, task) {
    if(!button)return; const original=button.innerHTML; button.disabled=true; button.classList.remove('is-success','is-error'); button.classList.add('is-loading');
    const icon=button.querySelector('i'); if(icon)icon.className='fa-solid fa-spinner'; button.lastChild.textContent=' '+busyLabel;
    try { await task(); button.classList.remove('is-loading'); button.classList.add('is-success'); const i=button.querySelector('i'); if(i)i.className='fa-solid fa-check'; button.lastChild.textContent=' '+successLabel; setTimeout(()=>{button.innerHTML=original;button.classList.remove('is-success');button.disabled=false;},1700); }
    catch(err){button.classList.remove('is-loading');button.classList.add('is-error');const i=button.querySelector('i');if(i)i.className='fa-solid fa-triangle-exclamation';button.lastChild.textContent=' Errore';setTimeout(()=>{button.innerHTML=original;button.classList.remove('is-error');button.disabled=false;},2200);throw err;}
  }
  // La modalità cambia soltanto la larghezza dell'anteprima: le modifiche restano uniche e valgono per tutti i dispositivi.
  let previewDevice = 'desktop';
  function setPreviewDevice(device) {
    const widths = { desktop: '100%', tablet: '820px', mobile: '390px' };
    if (!widths[device]) return;
    previewDevice = device;
    frame.style.width = widths[device];
    frame.style.maxWidth = device === 'desktop' ? '100%' : 'none';
    frame.dataset.device = device;
    document.querySelectorAll('[data-cms-device]').forEach(button => {
      const active = button.dataset.cmsDevice === device;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    const label = document.querySelector('.cms-preview-label');
    if (label) label.innerHTML = `<i class="fa-solid fa-${device === 'desktop' ? 'desktop' : device === 'tablet' ? 'tablet-screen-button' : 'mobile-screen-button'}"></i> ANTEPRIMA ${device.toUpperCase()} — clicca un elemento per selezionarlo`;
  }
  document.querySelectorAll('[data-cms-device]').forEach(button => button.addEventListener('click', () => setPreviewDevice(button.dataset.cmsDevice)));
  setPreviewDevice('desktop');

  const client = () => PizzaBoyCloud.client();
  const safeName = name => name.toLowerCase().replace(/[^a-z0-9._-]+/g,'-');
  function selectorFor(el) {
    if (el.id) return `#${CSS.escape(el.id)}`;
    const parts = [];
    while (el && el.nodeType === 1 && el !== frame.contentDocument.body && el !== frame.contentDocument.documentElement) {
      let part = el.tagName.toLowerCase();
      if (el.classList.length) part += '.' + [...el.classList].filter(c => !c.startsWith('cms-')).slice(0,2).map(CSS.escape).join('.');
      const siblings = el.parentElement ? [...el.parentElement.children].filter(x => x.tagName === el.tagName) : [];
      if (siblings.length > 1) part += `:nth-of-type(${siblings.indexOf(el)+1})`;
      parts.unshift(part); el = el.parentElement;
    }
    return 'body > ' + parts.join(' > ');
  }
  function textNodeInfo(el) {
    const nodes=[]; const walk=frame.contentDocument.createTreeWalker(el,NodeFilter.SHOW_TEXT);
    while(walk.nextNode()) if(walk.currentNode.nodeValue.trim()) nodes.push(walk.currentNode);
    return nodes;
  }
  function getEditableText(el, props={}) {
    const nodes=textNodeInfo(el); const idx=Number.isInteger(props.textNodeIndex)?props.textNodeIndex:Math.max(0,nodes.length-1);
    return {nodes,idx,text:nodes[idx]?.nodeValue.trim() ?? el.textContent.trim()};
  }
  function highlight(el) {
    frame.contentDocument.querySelectorAll('.pb-cms-selected').forEach(n => n.classList.remove('pb-cms-selected'));
    el.classList.add('pb-cms-selected');
  }
  function rgbToHex(rgb) { const m=String(rgb).match(/\d+/g); if(!m||m.length<3)return '#ffffff';return '#'+m.slice(0,3).map(v=>(+v).toString(16).padStart(2,'0')).join(''); }
  function rememberBaseline(el){
    const selector=selectorFor(el);if(elementBaselines.has(selector))return;
    elementBaselines.set(selector,{textNodes:textNodeInfo(el).map(n=>n.nodeValue),textContent:el.textContent,src:el.getAttribute('src'),href:el.getAttribute('href'),color:el.style.getPropertyValue('color'),background:el.style.getPropertyValue('background-color'),fontSize:el.style.getPropertyValue('font-size'),display:el.style.getPropertyValue('display'),displayPriority:el.style.getPropertyPriority('display')});
  }
  function loadInspector(el) {
    rememberBaseline(el);selected=selectorFor(el); const p=draft[selected]||{}; const t=getEditableText(el,p);
    $('cms-element-name').textContent=`${el.tagName.toLowerCase()}${el.id?'#'+el.id:''}`;
    $('cms-text').value=p.text??t.text;
    const imageTarget=el.matches('img');
    $('cms-image-url').value=p.src??(imageTarget?el.getAttribute('src')||'':'');
    $('cms-image-url').disabled=!imageTarget; $('cms-image-file').disabled=!imageTarget;
    $('cms-image-url').closest('label').classList.toggle('is-unavailable',!imageTarget); $('cms-image-file').closest('label').classList.toggle('is-unavailable',!imageTarget);
    $('cms-color').value=p.color||rgbToHex(getComputedStyle(el).color);
    $('cms-bg').value=p.background||rgbToHex(getComputedStyle(el).backgroundColor);
    $('cms-size').value=p.fontSize||Math.round(parseFloat(getComputedStyle(el).fontSize))||16;
    $('cms-hidden').checked=p.hidden===true; $('cms-inspector').classList.remove('is-disabled');
  }
  function applyPreview(el,p) {
    if(p.text!=null){const nodes=textNodeInfo(el);const idx=Number.isInteger(p.textNodeIndex)?p.textNodeIndex:Math.max(0,nodes.length-1);if(nodes[idx])nodes[idx].nodeValue=p.text;else if(!el.children.length)el.textContent=p.text;}
    if(p.src&&el.matches('img'))el.setAttribute('src',p.src);
    if(p.href&&el.matches('a'))el.setAttribute('href',p.href);
    if(p.color)el.style.setProperty('color',p.color); if(p.background)el.style.setProperty('background-color',p.background);
    if(p.fontSize)el.style.setProperty('font-size',p.fontSize);
    if(p.hidden===true)el.style.setProperty('display','none','important'); else if(p.hidden===false)el.style.removeProperty('display');
  }
  async function fetchContent() {
    const {data,error}=await client().from('pb_site_content').select('draft_content,published_content').eq('page_slug',slug()).maybeSingle();
    if(error)throw error; draft=data?.draft_content||data?.published_content||{}; resetHistory(); renderHiddenElements();
  }
  function previewLoad() {
    selected=null; $('cms-inspector').classList.add('is-disabled');
    frame.onload=async()=>{
      const doc=frame.contentDocument;const style=doc.createElement('style');style.textContent='.pb-cms-selected{outline:2px solid #e12632!important;outline-offset:3px;cursor:crosshair!important}';doc.head.appendChild(style);
      doc.addEventListener('click',e=>{const el=e.target.closest('body *');if(!el||['SCRIPT','STYLE','LINK','META'].includes(el.tagName))return;e.preventDefault();e.stopPropagation();highlight(el);loadInspector(el);},true);
      try{await fetchContent();Object.entries(draft).forEach(([sel,props])=>{let el;try{el=doc.querySelector(sel)}catch(_){}if(el)applyPreview(el,props)});}catch(e){notify('Impossibile caricare: '+e.message,'error')}
    };
    frame.src=pageUrl(slug());
  }
  function setProp(key,value) {
    if(!selected)return;const el=frame.contentDocument.querySelector(selected);draft[selected]||={};
    if(value===''||value==null)delete draft[selected][key];else draft[selected][key]=value;
    if(key==='text'&&el){const t=getEditableText(el,draft[selected]);draft[selected].textNodeIndex=t.idx;}
    if(el)applyPreview(el,draft[selected]);dirty=true;saveHistory(key==='hidden'||key==='src'||key==='fontSize');renderHiddenElements();
  }
  $('cms-undo')?.addEventListener('click',()=>restoreHistory(historyIndex-1));
  $('cms-redo')?.addEventListener('click',()=>restoreHistory(historyIndex+1));
  $('cms-text').addEventListener('input',e=>setProp('text',e.target.value));
  $('cms-image-url').addEventListener('change',e=>{if(selected&&frame.contentDocument.querySelector(selected)?.matches('img'))setProp('src',e.target.value.trim());});
  $('cms-color').addEventListener('input',e=>setProp('color',e.target.value)); $('cms-bg').addEventListener('input',e=>setProp('background',e.target.value));
  $('cms-size').addEventListener('change',e=>setProp('fontSize',`${Math.max(8,Math.min(96,+e.target.value||16))}px`)); $('cms-hidden').addEventListener('change',e=>setProp('hidden',e.target.checked));
  $('cms-image-file').addEventListener('change',async e=>{
    const file=e.target.files?.[0];if(!file||!selected)return;const target=frame.contentDocument.querySelector(selected);if(!target?.matches('img')){notify('Puoi sostituire soltanto un’immagine già presente nel sito. Seleziona prima una foto nell’anteprima.','error');e.target.value='';return;}if(!file.type.startsWith('image/')){notify('Seleziona un file immagine valido.');return;}if(file.size>8*1024*1024){notify('Immagine troppo grande: massimo 8 MB.');return;}
    try{notify('Caricamento immagine…');const path=`cms/${slug()}/${Date.now()}-${safeName(file.name)}`;const sb=client();const {error}=await sb.storage.from('pb-site-media').upload(path,file,{upsert:false,contentType:file.type});if(error)throw error;const {data}=sb.storage.from('pb-site-media').getPublicUrl(path);$('cms-image-url').value=data.publicUrl;setProp('src',data.publicUrl);notify('Immagine caricata e applicata. Salva la bozza o pubblica.');}catch(err){notify('Caricamento non riuscito: '+err.message+' — verifica bucket e policy in cms-setup.sql.');}
    e.target.value='';
  });
  $('cms-save-draft').addEventListener('click',async()=>{try{await withButton($('cms-save-draft'),'Salvataggio…','Bozza salvata',async()=>{const sb=client();const {error}=await sb.from('pb_site_content').upsert({page_slug:slug(),draft_content:draft,updated_at:new Date().toISOString()},{onConflict:'page_slug'});if(error)throw error;dirty=false;});notify('Bozza salvata. Non è visibile ai clienti.','success');}catch(e){notify('Salvataggio non riuscito: '+e.message,'error')}});
  // Conserva al massimo 30 versioni per pagina: le più vecchie vengono eliminate automaticamente.
  const HISTORY_LIMIT = 30;
  async function trimHistory(pageSlug) {
    const sb=client();
    const {data,error}=await sb.from('pb_site_content_versions').select('id').eq('page_slug',pageSlug).order('published_at',{ascending:false}).order('id',{ascending:false}).limit(1000);
    if(error)throw error;
    const obsolete=(data||[]).slice(HISTORY_LIMIT).map(row=>row.id);
    if(obsolete.length){const {error:deleteError}=await sb.from('pb_site_content_versions').delete().in('id',obsolete);if(deleteError)throw deleteError;}
  }
  async function archiveVersion(pageSlug, content, publishedAt, note) {
    if(!content || !Object.keys(content).length)return;
    const sb=client();
    const {error}=await sb.from('pb_site_content_versions').insert({page_slug:pageSlug,content,published_at:publishedAt||new Date().toISOString(),note});
    if(error)throw error;
    await trimHistory(pageSlug);
  }
  async function publish(content, isRestore=false) {
    const sb=client();const {data:old,error:readErr}=await sb.from('pb_site_content').select('published_content,published_at').eq('page_slug',slug()).maybeSingle();if(readErr)throw readErr;
    if(old?.published_content)await archiveVersion(slug(),old.published_content,old.published_at,isRestore?'Versione precedente ripristinata':'Backup automatico prima della pubblicazione');
    const now=new Date().toISOString();const {error}=await sb.from('pb_site_content').upsert({page_slug:slug(),draft_content:content,published_content:content,published_at:now,updated_at:now},{onConflict:'page_slug'});if(error)throw error;dirty=false;
  }
  $('cms-publish').addEventListener('click',async()=>{if(!await askConfirm('Pubblicare le modifiche di questa pagina? Verrà salvata automaticamente la versione online precedente.','Pubblica modifiche'))return;try{await withButton($('cms-publish'),'Pubblicazione…','Pubblicato',async()=>{await publish(draft);});notify('Pagina pubblicata. Versione precedente archiviata.','success');loadHistory();}catch(e){notify('Pubblicazione non riuscita: '+e.message,'error')}});
  async function loadHistory(){const box=$('cms-history-list');if(!box)return;box.textContent='Caricamento…';try{const {data,error}=await client().from('pb_site_content_versions').select('id,published_at,note').eq('page_slug',slug()).order('published_at',{ascending:false}).limit(HISTORY_LIMIT);if(error)throw error;if(!data?.length){box.textContent='Nessuna versione precedente salvata.';return;}box.innerHTML=data.map(v=>`<div class="cms-version"><span><b>${new Date(v.published_at).toLocaleString('it-IT')}</b><small>${String(v.note||'Backup automatico').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}</small></span><button class="secondary" data-restore="${v.id}">Ripristina</button></div>`).join('');box.querySelectorAll('[data-restore]').forEach(btn=>btn.addEventListener('click',async()=>{if(!await askConfirm('Ripristinare questa versione? La versione attualmente online verrà prima salvata nella cronologia.','Ripristina versione'))return;try{const {data,error}=await client().from('pb_site_content_versions').select('content').eq('id',btn.dataset.restore).single();if(error)throw error;await publish(data.content,true);draft=data.content;notify('Versione ripristinata e pubblicata.');previewLoad();loadHistory();}catch(e){notify('Ripristino non riuscito: '+e.message)}}));}catch(e){box.textContent='Cronologia non disponibile: '+e.message;}}
  $('cms-history-refresh')?.addEventListener('click',loadHistory);
  $('cms-factory-reset')?.addEventListener('click',async()=>{
    const ok=await askConfirm('Tutte le personalizzazioni CMS di tutte le pagine verranno rimosse. Il sito tornerà ai contenuti originali presenti nei file HTML. Prima verrà archiviata ogni versione pubblicata. La cronologia non verrà cancellata. Continuare?','Reimposta come in origine');
    if(!ok)return;
    try{await withButton($('cms-factory-reset'),'Ripristino…','Ripristinato',async()=>{
      const sb=client();
      const {data:rows,error:readError}=await sb.from('pb_site_content').select('page_slug,published_content,published_at,draft_content');
      if(readError)throw readError;
      for(const row of rows||[]){
        const snapshot=row.published_content||row.draft_content;
        if(snapshot&&Object.keys(snapshot).length)await archiveVersion(row.page_slug,snapshot,row.published_at,'Copia di sicurezza prima del ripristino di fabbrica');
      }
      const {error:deleteError}=await sb.from('pb_site_content').delete().neq('page_slug','__never_match__');
      if(deleteError)throw deleteError;
      draft={};dirty=false;resetHistory();
    });
      notify('Sito reimpostato ai contenuti originali. Le versioni precedenti sono conservate nella cronologia.','success');previewLoad();loadHistory();
    }catch(e){notify('Ripristino di fabbrica non riuscito: '+e.message,'error');}
  });
  $('cms-export')?.addEventListener('click',async()=>{try{const {data,error}=await client().from('pb_site_content').select('*');if(error)throw error;const blob=new Blob([JSON.stringify({format:'pizzaboy-cms-backup-v1',exported_at:new Date().toISOString(),pages:data},null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`pizzaboy-website-backup-${new Date().toISOString().slice(0,10)}.json`;a.click();URL.revokeObjectURL(a.href);notify('Backup Website esportato.');}catch(e){notify('Esportazione non riuscita: '+e.message)}});
  $('cms-import-trigger')?.addEventListener('click',()=>$('cms-import-file').click());
  $('cms-import-file')?.addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;try{const backup=JSON.parse(await file.text());if(backup.format!=='pizzaboy-cms-backup-v1'||!Array.isArray(backup.pages))throw new Error('Formato backup non valido');if(!await askConfirm('Importare il backup? Le versioni online correnti verranno archiviate prima della sostituzione.','Importa backup'))return;for(const row of backup.pages){if(!row.page_slug||!row.published_content)continue;const {data:old}=await client().from('pb_site_content').select('published_content,published_at').eq('page_slug',row.page_slug).maybeSingle();if(old?.published_content)await archiveVersion(row.page_slug,old.published_content,old.published_at,'Backup automatico prima di importazione');const {error}=await client().from('pb_site_content').upsert({page_slug:row.page_slug,draft_content:row.draft_content||row.published_content,published_content:row.published_content,published_at:new Date().toISOString(),updated_at:new Date().toISOString()},{onConflict:'page_slug'});if(error)throw error;}notify('Backup importato. Le pagine sono state ripristinate.');previewLoad();loadHistory();}catch(err){notify('Importazione non riuscita: '+err.message)}finally{e.target.value='';}});
  $('cms-reload').addEventListener('click',async()=>{if(dirty&&!await askConfirm('Hai modifiche non salvate. Ricaricare comunque?','Ricarica anteprima'))return;previewLoad();});
  pageSelect.addEventListener('change',async()=>{if(dirty&&!await askConfirm('Hai modifiche non salvate. Cambiare pagina?','Cambia pagina'))return;previewLoad();loadHistory();});
  window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
  renderHiddenElements();previewLoad();loadHistory();
})();
