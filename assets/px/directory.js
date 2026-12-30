/* PupXian. Jekyll embeds _data/shops.json in #shop-data and README.md in #editorial.
   No API, traffic measurement, remote icons, search logs or client-side Markdown parser. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const el = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  const makeButton = (text, fn, cls) => {
    const b = el('button', text, cls);
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
  };
  const icon = name => {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    const use = document.createElementNS(ns, 'use');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('aria-hidden', 'true');
    use.setAttribute('href', '#i-' + name);
    svg.append(use);
    return svg;
  };
  const pressed = (b, on) => b.setAttribute('aria-pressed', String(on));
  const normalize = s => s.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g, '')
    .replace(/['’]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
  const collator = new Intl.Collator('en', {sensitivity:'base', numeric:true});
  const byName = (a,b) => collator.compare(a.name,b.name);
  // UK and GB share one filter. Keep historically ambiguous CH and SW labels literal.
  const regionCode = code => code === 'UK' ? 'GB' : code;
  const english = typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames('en', {type:'region'}) : null;
  const dutch = typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames('nl', {type:'region'}) : null;
  function labelFor(code, names=english) {
    if (code==='CN') return 'China';
    if (code==='CH' || code==='SW' || !names || !/^[A-Z]{2}$/.test(code)) return code;
    return names.of(regionCode(code)) || code;
  }
  const keywords = {
    'pup--pet-play':'pupplay petplay puppy pups pupgear halsband',
    'rubber--latex':'rubberkleding latexkleding latexwear',
    'rope--shibari':'touw kinbaku', 'electro':'estim e stim electrostim',
    'gas-masks--connectors':'gasmaske gasmask gasmasker gasmaskers',
    'leather':'leer leder leatherwear', 'underwear--clothing':'underwear kleding ondergoed',
    'underwear':'ondergoed ondermode onderkleding clothing',
    'casual--streetwear':'casualwear street wear vrijetijdskleding kleding clothing',
    'harnesses':'harness harnas harnassen harnais',
    'gags':'knebel knevel mondknevels',
    'cuffs--restraints':'boeien handboeien polsboeien restraints',
    'vacbeds--vacuum-gear':'vacbed vacuumbed vacuumbedden',
    'sleepsacks--straitjackets':'slaapzak dwangbuis dwangbuizen straightjacket',
    'inflatables':'opblaasbaar opblaasbare',
    'impact-play':'impactspel slagspel',
    'neoprene':'neopreen', 'silicone':'siliconen',
    'care--maintenance':'onderhoud verzorging',
    'diy--repair-supplies':'reparatie zelfbouw',
    'workwear':'werkkleding', 'mx-gear':'motocross motorcross',
    'machines--automation':'machines automatisering',
    'art-work':'artwork kunst','sportswear':'sportkleding'
  };
  // Keep the original links to categories working, including #rubber--latex.
  function categoryId(name) {
    if (name === 'Art & Illustration') return 'art-work';
    return name.toLowerCase().replace(/ +/g,'-').replace(/[^a-z0-9-]/g,'') || encodeURIComponent(name);
  }
  // A tag uses the same search vocabulary as a category, but never creates a filter.
  function searchLabel(label) {
    const id = categoryId(label);
    return Object.hasOwn(keywords,id) ? label + ' ' + keywords[id] : label;
  }
  const shops = new Map(), categories = new Map();
  const source = $('editorial');
  function asURL(raw) {
    try {
      const url = new URL(raw);
      if (['https:', 'http:'].includes(url.protocol)) return url;
    } catch { /* Invalid entries remain out of the directory. */ }
  }

  // Never interpret shop text as HTML. Without usable data leave the static page visible.
  const data = $('shop-data');
  if (!data) return;
  let records;
  try { records = JSON.parse(data.textContent); } catch { return; }
  if (!Array.isArray(records)) return;
  function labels(values) {
    if (!Array.isArray(values)) return [];
    return values.filter(v=>typeof v==='string' && v.trim()).map(v=>v.trim());
  }
  for (const shop of records) {
    if (typeof shop?.name!=='string' || !shop.name.trim() || typeof shop.url!=='string') continue;
    const url = asURL(shop.url);
    const groups = labels(shop.categories);
    if (!url || !groups.length) continue;
    const key = url.href.replace('://www.', '://').replace(/\/$/,'');
    const name = shop.name.trim();
    const item = shops.get(key) || {key,name,url:url.href,aliases:new Set(),categories:new Set(),regions:new Set(),tags:new Set()};
    item.aliases.add(name);
    for (const alias of labels(shop.aliases)) item.aliases.add(alias);
    for (const tag of labels(shop.tags)) item.tags.add(tag);
    for (const code of labels(shop.countries)) {
      const upper = code.toUpperCase();
      item.regions.add(upper==='GB' ? 'UK' : upper);
    }
    for (const label of groups) {
      let id = categoryId(label);
      if (categories.has(id) && categories.get(id).name!==label) id+='-'+encodeURIComponent(label);
      if (!categories.has(id)) categories.set(id, {id, name:label, count:0});
      const group = categories.get(id);
      if (!item.categories.has(group)) group.count++;
      item.categories.add(group);
    }
    shops.set(key,item);
  }
  if (!shops.size) return;
  const entries = Array.from(shops.values()).sort(byName);
  const regions = new Set();
  for (const item of entries) {
    item.regions.forEach(code=>regions.add(code));
    item.names = Array.from(item.aliases,normalize);
    item.hostname = new URL(item.url).hostname.replace(/^www\./,'');
    const topics = [...item.tags, ...Array.from(item.categories, c => c.name)];
    item.index = normalize([...item.aliases, ...topics.map(searchLabel), item.hostname].join(' '));
    item.compact = item.index.replaceAll(' ','');
  }
  const query = $('q'), region = $('region'), order = $('order');
  const countryCodes = [...regions].sort((a,b)=>collator.compare(labelFor(a),labelFor(b)));
  for (const code of countryCodes) region.add(new Option(labelFor(code), code));
  region.add(new Option('Unlabelled','?'));
  const countryWords = new Map();
  for (const code of countryCodes) {
    countryWords.set(code.toLowerCase(),code);
    countryWords.set(normalize(labelFor(code)),code);
    countryWords.set(normalize(labelFor(code,dutch)),code);
  }
  for (const [code,words] of Object.entries({
    NL:'nederland nederlands dutch nederlandse holland', DE:'deutschland duitsland german duitse duits',
    UK:'britain british engeland england gb vk', US:'usa america american amerika',
    FR:'frankrijk french', ES:'spanje spanish', AT:'oostenrijk', PL:'polen polish',
    CA:'canadian', DK:'denemarken', SE:'zweden', JP:'japanse', AU:'australian'
  })) for (const word of words.split(' ')) countryWords.set(word,code);

  // Longer country names are matched as phrases before splitting a query into words.
  const countryPhrases = [...countryWords].filter(([name])=>name.includes(' '))
    .sort(([a],[b])=>b.length-a.length);

  // Local keyword matching. Country codes only match source labels, never a domain suffix.
  const noise = new Set('show find me i am looking for shops shop stores store webshops webshop in the from with and or near please gear kink voor en met op uit zoek naar geef toon ik wil winkels winkel vind het een'.split(' '));
  function predicate(value) {
    const whole = normalize(value);
    if (!whole) return ()=>true;
    let text = ' '+whole+' ';
    for (const [phrase,code] of countryPhrases) {
      text = text.replaceAll(' '+phrase+' ', ' '+code.toLowerCase()+' ');
    }
    const words = text.trim().replace(/\be stim\b/g,'estim')
      .replace(/\b(latex|rubber|leer|pup|leather)(?:winkels?|shops?)\b/g,'$1').split(' ');
    const meaningful = words.filter((w,i)=>{
      const lastCountry = i===words.length-1 && countryWords.has(w);
      return (lastCountry || !noise.has(w)) && (w!=='de' || lastCountry || /\bDE\b/.test(value));
    });
    const tokens = meaningful.length ? meaningful : words;
    const codes = tokens.filter(w=>countryWords.has(w)).map(w=>countryWords.get(w));
    const terms = tokens.filter(w=>!countryWords.has(w));
    return item => {
      if (item.names.includes(whole)) return true;
      if (value.includes('.') && item.hostname.includes(value.trim().toLowerCase().replace(/^www\./,''))) return true;
      return (!codes.length || codes.some(code=>item.regions.has(code))) &&
        terms.every(word=>item.index.includes(word) || (word.length>3 && item.compact.includes(word)));
    };
  }
  const matches = () => {
    const accept = predicate(query.value);
    const results = entries.filter(item=> (!savedOnly || saved.has(item.key)) &&
      (!category || item.categories.has(category)) &&
      (!region.value || (region.value==='?' ? !item.regions.size : item.regions.has(region.value))) && accept(item));
    if (order.value==='za') results.reverse();
    const whole = normalize(query.value);
    // Keep an exact name first, even when it also contains a common category.
    if (whole) results.sort((a,b)=>Number(b.names.includes(whole))-Number(a.names.includes(whole)));
    return results;
  };
  const storage = 'pupxian.saved.v1';
  let saved = new Set(), persist = true, savedOnly = false, category = null, limit = 24;
  let timer;
  try {
    const data = JSON.parse(localStorage.getItem(storage) || '[]');
    if (Array.isArray(data)) saved = new Set(data.filter(id=>shops.has(id)));
  } catch { persist = false; }
  function toast(text) {
    clearTimeout(timer);
    $('notice').textContent = text;
    timer = setTimeout(()=>{$('notice').textContent='';},2900);
  }
  function storeSaved() {
    try {
      if (saved.size) localStorage.setItem(storage, JSON.stringify([...saved]));
      else localStorage.removeItem(storage);
      persist = true;
    } catch { persist = false; }
    $('saved-num').textContent = saved.size || '';
  }
  function card(item) {
    const box = el('div',null,'shop'), link = el('a');
    const names = [...item.aliases].filter((name,i,names) =>
      i === names.findIndex(n => normalize(n).replaceAll(' ','') === normalize(name).replaceAll(' ',''))
    ).join(' / ');
    link.href = item.url;
    link.rel = 'noopener noreferrer nofollow';
    link.target = '_blank';
    link.title = names + ' · ' + item.hostname + ' (new tab)';
    const brand = el('div',null,'name');
    brand.append(el('strong', names),el('span',item.hostname));
    const cat = el('div',Array.from(item.categories,c=>c.name).join(' · '),'kind');
    const country = el('div',null,'country');
    if (!item.regions.size) {
      country.append(el('span','—','missing'));
      country.title='No country listed';
    } else {
      const codes = [...item.regions];
      if (codes.length===1 && /^[A-Z]{2}$/.test(codes[0])) {
        const flag = el('span',null,'flag f-'+regionCode(codes[0]));
        flag.setAttribute('aria-hidden','true');
        country.append(flag);
      }
      const countryName=el('span', codes.length>1 ? codes.join(' / ') : labelFor(codes[0]));
      countryName.dataset.code=codes.join('/');
      country.append(countryName);
      country.title = codes.map(code=>labelFor(code)).join(' / ');
    }
    link.append(brand,cat,country);
    const heart = makeButton(null,()=>{
      const remove = saved.has(item.key);
      if (remove) saved.delete(item.key); else saved.add(item.key);
      storeSaved();
      pressed(heart,!remove);
      if (savedOnly) {
        const pos = [...$('shops').children].indexOf(box);
        render();
        ($('shops').children[pos]?.querySelector('button') || $('results')).focus({preventScroll:true});
      }
      toast(!persist ? 'Changes apply to this tab only.' : remove ? 'Removed from saved shops.' : 'Saved in this browser.');
    });
    heart.setAttribute('aria-label','Save '+item.name);
    heart.append(icon('bookmark'));
    pressed(heart,saved.has(item.key));
    box.append(link,heart);
    return box;
  }
  const smooth = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
  function goResults() {
    $('results').focus({preventScroll:true});
    $('results').scrollIntoView({behavior:smooth(),block:'start'});
  }
  function reset() {
    query.value = region.value = '';
    category = null;
    savedOnly = false;
    order.value = 'az';
  }
  function choose(c) {
    category = c && category!==c ? c : null;
    render();
    if ($('results').getBoundingClientRect().top < 0) goResults();
  }
  $('all-cats').querySelector('small').textContent=entries.length;
  $('all-cats').onclick=()=>choose(null);
  for (const c of [...categories.values()].sort(byName)) {
    const row=makeButton(null,()=>choose(c),'cat');
    row.append(el('span',c.name),el('small',c.count));
    row.dataset.category=c.id;
    $('extras').append(row);
    $('mobile-category').add(new Option(c.name,c.id));
  }
  $('mobile-category').onchange = e=>choose(categories.get(e.target.value));
  function refreshChips() {
    const group = $('active');
    group.replaceChildren();
    function chip(text, action) {
      const b = makeButton(text,()=>{action();render();goResults();});
      b.setAttribute('aria-label','Remove filter '+text);
      b.append(icon('close'));
      group.append(b);
    }
    if (category && (savedOnly || query.value.trim())) chip(category.name,()=>category=null);
    if (query.value.trim()) chip('“'+query.value.trim()+'”',()=>query.value='');

    if (savedOnly) chip('Saved',leaveSaved);
    if (query.value.trim()) group.append(el('span', 'Results also include shops that carry related products.'));
    group.hidden = !group.childElementCount;
  }
  function render(more=false) {
    if (!more) limit=24;
    const results = matches();
    const searching = !!query.value.trim();
    $('heading').textContent = savedOnly ? 'Saved shops' : searching ? 'Search results' : category ? category.name : region.value ? 'Shops' : 'All shops';
    $('count').textContent = results.length;
    $('clear').hidden = !query.value;
    $('saved-num').textContent = saved.size || '';
    $('saved-info').hidden = !savedOnly || !saved.size;
    $('saved-info').firstChild.textContent = persist ? 'Saved in this browser only. ' : 'Saved in this tab only. ';
    pressed($('saved'),savedOnly);
    $('mobile-category').value = category?.id || '';
    $('shortcut').hidden = !!query.value;
    $('columns').hidden = !results.length;
    pressed($('all-cats'),!category);
    for (const b of $('browse').querySelectorAll('[data-category]')) pressed(b,b.dataset.category===category?.id);
    refreshChips();
    if (!more) $('shops').replaceChildren();
    const start = $('shops').childElementCount;
    const nodes = results.slice(start,limit).map(card);
    $('shops').append(...nodes);
    $('more').hidden = results.length<=limit;
    $('more').textContent='Show more shops ('+Math.min(limit,results.length)+' of '+results.length+')';
    if (more) nodes[0]?.firstElementChild.focus({preventScroll:true});
    $('empty').hidden = results.length>0;
    const noFav = savedOnly && !saved.size;
    $('empty').querySelector('h3').textContent=noFav?'No saved shops yet':'No matching shops';
    $('empty').querySelector('p').textContent=noFav?'Use the bookmark beside a shop to save it in this browser.':'Try a different spelling or remove a filter. Some shops have no country label.';
  }
  const compact = matchMedia('(max-width: 940px)');
  const tiny = matchMedia('(max-width: 370px)');
  function sizeLabels() {
    query.placeholder = tiny.matches ? 'Search shops…' : compact.matches ? 'Shop, product type or country' : 'Search by shop, product type or country';
    $('mobile-category').options[0].textContent = tiny.matches ? 'Category' : 'All categories';
    region.options[0].textContent = tiny.matches ? 'Country' : 'All countries';
    $('subtitle').textContent = compact.matches
      ? entries.length+' kink shops in '+categories.size+' categories.'
      : 'A community guide to '+entries.length+' kink shops across '+categories.size+' categories.';
  }
  sizeLabels();
  compact.addEventListener?.('change',sizeLabels);
  tiny.addEventListener?.('change',sizeLabels);
  document.addEventListener('keydown',e=>{
    if(e.key==='/' && !e.metaKey && !e.ctrlKey && !e.altKey &&
       !e.target.closest('input,textarea,select,dialog') && !$('panel').open){
      e.preventDefault();query.focus();query.select();
    }
  });
  query.oninput = ()=>render();
  query.form.onsubmit = e=>{e.preventDefault();render();goResults();};
  $('clear').onclick = ()=>{query.value='';render();query.focus();};
  let previous;
  function leaveSaved() {
    savedOnly=false;
    if (previous) {
      query.value=previous.query;
      region.value=previous.region;
      order.value=previous.order;
      category=previous.category;
    }
  }
  $('saved').onclick = ()=>{
    menu(false);
    if (savedOnly) leaveSaved();
    else {
      previous={query:query.value, region:region.value, order:order.value, category};
      reset();
      savedOnly=true;
    }
    render();
    if ($('results').getBoundingClientRect().top<0 || compact.matches) goResults();
  };
  $('empty').querySelector('button').onclick = ()=>home();
  $('more').onclick = ()=>{limit+=24;render(true);};
  $('top').onclick = ()=>{window.scrollTo({top:0,behavior:smooth()});query.focus({preventScroll:true});};
  region.onchange = order.onchange = ()=>render();
  for (const mode of ['grid','list']) $(mode).onclick = ()=>{
    $('shops').classList.toggle('list',mode==='list');
    pressed($('list'),mode==='list');
    pressed($('grid'),mode==='grid');
  };

  const modal = $('panel'), body = $('panel-body');
  function show(title) {
    $('panel-title').textContent = title;
    body.replaceChildren();
    if (!modal.open) modal.showModal();
    modal.scrollTop = 0;
  }
  function paragraph(text) {body.append(el('p',text));}
  function section(text) {body.append(el('h3',text));}
  function external(a,label,tail='') {
    const url = asURL(a.getAttribute('href'));
    if (!url) return el('span',a.textContent);
    const link = el('a',label || a.textContent);
    link.href = tail ? url.href.replace(/\/$/,'') + tail : url.href;
    link.target='_blank';
    link.rel='noopener noreferrer nofollow';
    return link;
  }
  // Jekyll has already grouped and escaped the links from _data/links.json.
  const linkGroups = $('resource-groups');
  const linkSlugs = new Set(Array.from(linkGroups.querySelectorAll('[data-link-slug]'), h=>h.dataset.linkSlug));
  const reportId = 'report-broken-links-or-suggest-new-sites';
  const about = ()=> {
    show('About PupXian');
    paragraph(source.querySelector('p')?.textContent || 'A community guide to kink shops for adults.');
    const credit = source.querySelector('a[href*="airtable.com"]');
    if (credit) {
      const p=el('p','With thanks to ');
      p.append(external(credit),'.');body.append(p);
    }
    section('Using the webshop list');
    paragraph('Categories show what a shop specializes in. General is for shops with a wide range. Specialized covers niches without a dedicated category.');
    paragraph('Search also finds shops that carry a product outside their main specialties. Try “pup play US” or “latex NL”. Clear the category filter to search all shops.');
    paragraph('Country labels come from the community. They do not confirm shipping or business locations. SW is shown as supplied.');
    section('Adults only · 18+');
    paragraph($('disclaimer')?.nextElementSibling?.textContent || 'Only for adults aged 18 or older.');
    section('Privacy');
    paragraph('Filtering runs in your browser. The webshop list does not send your searches to a search service. Bookmarks save shop URLs in this browser, visible to anyone using the same profile. Remove a bookmark or use Clear saved shops in Saved. Hosting and external websites have their own privacy policies.');
  };
  const panels = {
    about, disclaimer:about,
    contribute:()=>{
      show('Help improve the webshop list');
      paragraph('Know a shop we missed? Share its name, website, category and country if known. To report a broken link, include the shop name and what went wrong.');
      const contacts = $(reportId)?.nextElementSibling?.querySelectorAll('a') || [];
      for (const a of contacts) {
        const github = a.hostname==='github.com';
        const p=el('p');
        p.append(external(a,github?'Open a GitHub issue':a.textContent,github?'/issues/new':''));
        body.append(p);
      }
      paragraph('GitHub issues are public. Keep personal information out of your report.');
    },
    updates:()=>{
      show('Updates');
      const automatic = $('automatic-updates');
      const earlier = $('updates')?.nextElementSibling?.querySelectorAll('li') || [];
      if (automatic) {
        for (const day of automatic.children) {
          const sectionCopy = day.cloneNode(true);
          // Keep long update days readable while retaining every underlying entry.
          for (const list of sectionCopy.querySelectorAll('ul')) {
            if (list.childElementCount <= 10) continue;
            const fold = el('details');
            const summary = el('summary', 'View ' + list.childElementCount + ' entries', 'accent');
            summary.style.cursor = 'pointer';
            list.replaceWith(fold);
            fold.append(summary, list);
          }
          body.append(sectionCopy);
        }
        if (earlier.length) section('Earlier updates');
      } else if (!earlier.length) paragraph('No updates yet.');
      for (const li of earlier) {
        const row=el('p'), date=li.textContent.match(/^\d{4}-\d{2}-\d{2}/)?.[0];
        if (date) {
          const time = el('time',date);
          time.dateTime = date;
          row.append(time);
        }
        row.append(li.textContent.slice(date?.length||0).trim());body.append(row);
      }
    },
    resources:()=>{
      show('Interesting links');
      for (const node of linkGroups.children) body.append(node.cloneNode(true));
    }
  };
  $('close').onclick = ()=>modal.close();
  modal.onclick = e=>{
    if (e.target!==modal) return;
    const r=modal.getBoundingClientRect();
    if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) modal.close();
  };
  $('clear-saved').onclick = ()=>{
    show('Clear saved shops?');
    paragraph('This removes all saved shops from this browser.');
    body.append(makeButton('Clear all',()=>{
      saved.clear();storeSaved();modal.close();render();toast(persist?'Saved shops cleared.':'Only cleared for this tab.');
    },'solid'),makeButton('Cancel',()=>modal.close()));
  };
  function menu(open) {
    $('nav').classList.toggle('open',open);
    $('menu').setAttribute('aria-expanded',String(open));
  }
  $('menu').onclick = ()=>menu(!$('nav').classList.contains('open'));
  document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false);});
  function home() {
    reset();render();
    window.scrollTo({top:0,behavior:smooth()});
  }
  function route(id) {
    if (id===reportId) id='contribute';
    // The old combined category was split into Underwear and Casual & Streetwear.
    if (id==='underwear--clothing' && !categories.has(id)) {
      reset();query.value='clothing';render();goResults();return;
    }
    if (id==='shop-updates') id='updates';
    // Keep old README anchors working without shadowing a shop category or a menu item.
    if (id==='additional-interesting-kink-sites--channels' || id==='chastity-1') id='resources';
    if (id && linkSlugs.has(id) && !categories.has(id) && !Object.hasOwn(panels,id) &&
        id!=='home' && id!=='kink--gear-shops') id='resources';
    if (Object.hasOwn(panels,id)) panels[id]();
    else if (categories.has(id)) { reset();choose(categories.get(id));goResults(); }
    else if (id==='home' || id==='kink--gear-shops') home();
  }
  document.addEventListener('click',e=>{
    if (!e.target.closest('#menu')) menu(false);
    const a=e.target.closest('a[href^="#"]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    route(a.hash.slice(1));
  });
  render();
  document.body.classList.add('ready');
  window.addEventListener('hashchange',()=>route(location.hash.slice(1)));
  if (location.hash) requestAnimationFrame(()=>route(location.hash.slice(1)));
})();
