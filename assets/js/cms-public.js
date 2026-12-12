/* Applica solo contenuti pubblicati; modifica il nodo testuale e conserva icone/markup. */
(() => {
  const page=(location.pathname.split('/').pop()||'index.html').replace('.html','')||'index';
  const client=()=>window.supabase?.createClient(window.PB_SUPABASE_URL,window.PB_SUPABASE_ANON_KEY);
  function textNodes(el){const out=[];const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);while(w.nextNode())if(w.currentNode.nodeValue.trim())out.push(w.currentNode);return out;}
  function apply(items){if(!items||typeof items!=='object')return;Object.entries(items).forEach(([selector,p])=>{let el;try{el=document.querySelector(selector)}catch(_){return}if(!el||!p)return;
    if(typeof p.text==='string'){const nodes=textNodes(el),idx=Number.isInteger(p.textNodeIndex)?p.textNodeIndex:Math.max(0,nodes.length-1);if(nodes[idx])nodes[idx].nodeValue=p.text;else if(!el.children.length)el.textContent=p.text;}
    if(typeof p.src==='string'&&el.matches('img,source'))el.setAttribute('src',p.src);
    if(typeof p.href==='string'&&el.matches('a,link'))el.setAttribute('href',p.href);
    if(p.color)el.style.setProperty('color',p.color);if(p.background)el.style.setProperty('background-color',p.background);if(p.fontSize)el.style.setProperty('font-size',p.fontSize);
    if(p.hidden===true)el.style.setProperty('display','none','important');if(p.hidden===false)el.style.removeProperty('display');
  });}
  async function load(){try{const sb=client();if(!sb)return;const {data,error}=await sb.from('pb_site_content').select('published_content').eq('page_slug',page).maybeSingle();if(!error&&data?.published_content)apply(data.published_content);}catch(e){console.warn('Pizza Boy CMS non disponibile:',e.message)}}load();
})();
