/* Pizza Boy CMS pubblico: applica esclusivamente i contenuti pubblicati su Supabase. */
(() => {
  'use strict';

  const file = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
  const page = file.endsWith('.html') ? file.slice(0, -5) : (file || 'index');

  function textNodes(element) {
    const nodes = [];
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      if (walker.currentNode.nodeValue.trim()) nodes.push(walker.currentNode);
    }
    return nodes;
  }

  function applyPublishedContent(items) {
    if (!items || typeof items !== 'object') return;

    Object.entries(items).forEach(([selector, properties]) => {
      if (!properties || typeof properties !== 'object') return;
      let element;
      try { element = document.querySelector(selector); } catch (_) { return; }
      if (!element) return;

      if (typeof properties.text === 'string') {
        const nodes = textNodes(element);
        const index = Number.isInteger(properties.textNodeIndex)
          ? properties.textNodeIndex
          : Math.max(0, nodes.length - 1);
        if (nodes[index]) nodes[index].nodeValue = properties.text;
        else if (!element.children.length) element.textContent = properties.text;
      }

      if (typeof properties.src === 'string' && element.matches('img,source')) {
        element.setAttribute('src', properties.src);
      }
      if (typeof properties.href === 'string' && element.matches('a,link')) {
        element.setAttribute('href', properties.href);
      }
      if (properties.color) element.style.setProperty('color', properties.color);
      if (properties.background) element.style.setProperty('background-color', properties.background);
      if (properties.fontSize) element.style.setProperty('font-size', properties.fontSize);
      if (properties.hidden === true) element.style.setProperty('display', 'none', 'important');
      else if (properties.hidden === false) element.style.removeProperty('display');
    });
  }

  async function loadPublishedContent() {
    try {
      // Usa lo stesso client Supabase già configurato dal backend del sito.
      // Non creare un secondo client senza URL e chiave: causerebbe il mancato caricamento CMS.
      const cloud = window.PizzaBoyCloud;
      if (!cloud || typeof cloud.client !== 'function') {
        throw new Error('Backend Pizza Boy non inizializzato: controlla config.js e backend.js.');
      }
      const supabase = cloud.client();
      const { data, error } = await supabase
        .from('pb_site_content')
        .select('published_content')
        .eq('page_slug', page)
        .maybeSingle();

      if (error) throw error;
      if (data?.published_content) applyPublishedContent(data.published_content);
    } catch (error) {
      console.warn(`[Pizza Boy CMS] Impossibile caricare i contenuti pubblicati per "${page}":`, error);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadPublishedContent, { once: true });
  } else {
    loadPublishedContent();
  }
})();
