// Catalogo cloud Pizza Boy: il database è la fonte unica per articoli e categorie.
(function(){
  let refreshTimer=null;
  let refreshInProgress=false;

  function removeUnavailableFromCart(rows){
    const availableNames=new Set((rows||[])
      .filter(p=>p.active===true)
      .map(p=>String(p.name||'').trim().toLocaleLowerCase('it')));
    try{
      const saved=JSON.parse(localStorage.getItem('pizzaboy-cart')||'[]');
      if(!Array.isArray(saved))return;
      const filtered=saved.filter(item=>availableNames.has(String(item.name||'').trim().toLocaleLowerCase('it')));
      if(filtered.length!==saved.length){
        localStorage.setItem('pizzaboy-cart',JSON.stringify(filtered));
        window.dispatchEvent(new CustomEvent('pb-cart-catalog-sync',{detail:{removed:saved.length-filtered.length}}));
      }
    }catch(e){console.warn('Sincronizzazione carrello non riuscita.',e);}
  }

  async function refreshCatalog(){
    if(refreshInProgress || !window.PizzaBoyCloud?.configured())return;
    refreshInProgress=true;
    try{
      const [rows,cats]=await Promise.all([window.PizzaBoyCloud.products(),window.PizzaBoyCloud.categories()]);
      removeUnavailableFromCart(rows);
      const old=window.productsList.slice();
      const categorySettings=new Map((cats||[]).map(c=>[String(c.name).trim().toLocaleLowerCase('it'),c.customization_enabled===true]));
      const active=(rows||[]).filter(p=>p.active===true&&Number.isFinite(Number(p.price))&&Number(p.price)>=0);
      window.productsList.length=0;
      const used=new Set();let nextId=Math.max(999,...old.map(p=>Number(p.id)||0))+1;
      for(const p of active){
        const key=String(p.name||'').trim().toLocaleLowerCase('it');if(!key||used.has(key))continue;
        const prior=old.find(x=>String(x.name||'').trim().toLocaleLowerCase('it')===key);
        window.productsList.push({id:prior?.id??nextId++,name:String(p.name),cat:String(p.category),customize:categorySettings.get(String(p.category).trim().toLocaleLowerCase('it'))===true,price:Number(p.price),desc:String(p.description||''),img:/^https:\/\//i.test(p.image_url||'')?p.image_url:'assets/pizza-boy-logo.svg'});used.add(key);
      }
      const filter=document.querySelector('.category-filter-scroll');
      if(filter&&cats?.length){
        filter.innerHTML='';
        const all=document.createElement('button');all.type='button';all.className='cat-btn active border-b-2 border-pbRed text-white pb-2';all.textContent='Tutte';all.addEventListener('click',e=>filterCategory('all',e));filter.appendChild(all);
        cats.forEach(c=>{const b=document.createElement('button');b.type='button';b.className='cat-btn text-pbSilver hover:text-white border-b-2 border-transparent pb-2';b.textContent=c.name;b.addEventListener('click',e=>filterCategory(c.name,e));filter.appendChild(b);});
      }
      if(typeof renderMenuGrid==='function')renderMenuGrid();
    }catch(err){console.warn('Catalogo cloud non disponibile, mantengo il menu locale.',err);}
    finally{refreshInProgress=false;}
  }

  async function start(){
    if(!window.PizzaBoyCloud?.configured() || !Array.isArray(window.productsList))return;
    await refreshCatalog();
    // Il polling copre anche i casi in cui Realtime non sia abilitato nel progetto.
    if(!refreshTimer)refreshTimer=setInterval(refreshCatalog,15000);
    try{
      window.PizzaBoyCloud.client().channel('pb-public-catalog-sync')
        .on('postgres_changes',{event:'*',schema:'public',table:'pb_products'},refreshCatalog)
        .subscribe();
    }catch(e){console.warn('Realtime catalogo non disponibile: resta attivo il controllo periodico.',e);}
  }

  start();
})();

