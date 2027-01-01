/* Each topic is a real Jekyll page. Filtering, search and bookmarks are optional enhancements. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const main = document.querySelector('.oc-main');
  const current = main.dataset.current;
  const input = $('q'), savedButton = $('saved'), results = $('oc-results');
  const groups = Array.from(results.querySelectorAll('.oc-group'));
  const storageKey = 'pupxian-other-content-v1';
  const saved = new Set();
  const normalize = s => s.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g,'')
    .replace(/[^a-z0-9]+/g,' ').trim();
  let savedOnly = false, previous = '', timer;
  const message = text => {
    clearTimeout(timer);
    $('notice').textContent = text;
    timer = setTimeout(()=> { $('notice').textContent=''; }, 2600);
  };
  const traveling = current==='travel';
  const country=$('tr-country'), bar=$('tr-bar');
  const formats=$('tr-formats');
  const options=Array.from(results.querySelectorAll('[data-format]'));
  const fixedKind=main.dataset.kind;
  let activeKind=fixedKind || 'events', selectedFormat='all';
  const names = typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames(['en'],{type:'region'}) : null;
  const fullName = code => code ? names?.of(code) || code : 'Multiple locations';
  const modes = Array.from(document.querySelectorAll('#tr-bar [data-mode]'));
  const allHint = input.placeholder;
  function prepareRow(row) {
    const id = row.dataset.id;
    const group = row.closest('.oc-group');
    const topic = group.querySelector('.oc-tname').textContent + ' ' + group.dataset.keywords;
    const section = row.closest('.oc-sub');
    const kind = section.dataset.kind || '';
    const code = row.dataset.country || '';
    const heading = section.querySelector('h2').textContent;
    const title = row.querySelector('.oc-name').textContent.trim();
    const keywords = [row.dataset.tags || '',row.textContent,code,code ? fullName(code) : '',code==='GB' ? 'UK' : '',id];
    const text = normalize([topic,heading,...keywords].join(' '));
    const local = normalize([kind,...keywords].join(' '));
    const mark = document.createElement('button');
    mark.type = 'button';
    mark.className = 'oc-mark';
    mark.setAttribute('aria-label','Save ' + title);
    mark.append(savedButton.querySelector('svg').cloneNode(true));
    mark.addEventListener('click', () => {
      if (saved.has(id)) saved.delete(id); else saved.add(id);
      try {
        if (saved.size) localStorage.setItem(storageKey,JSON.stringify([...saved]));
        else localStorage.removeItem(storageKey);
        message(saved.has(id) ? 'Saved on this device.' : 'Removed from Saved.');
      } catch { message('Storage unavailable. Changes last until you leave this page.'); }
      render();
    });
    row.append(mark);
    return {row,id,mark,text,name:normalize(title),local,kind,code};
  }
  const rows = Array.from(results.querySelectorAll('.oc-row'), prepareRow);

  // The rendered topic pages are the search index. Load only their relevant
  // groups, once, on a global search or when someone opens a non-empty Saved.
  // Never send the search terms or bookmarked addresses with these requests.
  const topics = JSON.parse(main.dataset.topics);
  const loaded = new Set(current && !fixedKind ? [current] : []);
  const progress = $('oc-progress');
  let loading = false;
  async function getGroup(topic) {
    const target = main.dataset.root + (topic==='travel' ? 'travel-events/' : 'other-content/'+topic+'/');
    const response = await fetch(target, {mode:'same-origin'});
    if (!response.ok) throw Error('Topic unavailable');
    const source = new DOMParser().parseFromString(await response.text(),'text/html');
    const group = source.querySelector('#oc-results .oc-group');
    if (!group || group.dataset.topic !== topic) throw Error('Unexpected topic');
    group.querySelector('.oc-tname a').setAttribute('href',target);
    // Keep controls from the current page only.
    group.querySelectorAll('#tr-formats,.tr-empty,#tr-status').forEach(el=>el.remove());
    return group;
  }
  async function loadTopics() {
    if (loading || loaded.size===topics.length) return;
    loading = true;
    progress.textContent = 'Loading topics…';
    const pending = topics.filter(name=>!loaded.has(name));
    const replies = await Promise.allSettled(pending.map(getGroup));
    replies.forEach((reply,i)=>{
      if (reply.status!=='fulfilled') return;
      const topic = pending[i], group = reply.value;
      let addition = group;
      if (topic===current && fixedKind) {
        // A dedicated travel URL already has one of the two sections.
        const existing = results.querySelector('.oc-group[data-topic="travel"]');
        addition = Array.from(group.querySelectorAll('.tr-list')).find(el=>el.dataset.kind!==fixedKind);
        if (!addition) return;
        if (fixedKind==='clubs') existing.querySelector('.tr-list').before(addition);
        else existing.append(addition);
      } else {
        results.append(group);
        groups.push(group);
      }
      rows.push(...Array.from(addition.querySelectorAll('.oc-row'),prepareRow));
      loaded.add(topic);
    });
    loading = false;
    progress.textContent = '';
    if (loaded.size!==topics.length) {
      progress.textContent = 'Some topics could not be loaded. ';
      const retry=document.createElement('button');
      retry.type='button';
      retry.textContent='Try again';
      retry.onclick=()=>{ loadTopics(); render(); };
      progress.append(retry);
    } else {
      // Only a complete index can distinguish removed items from unloaded ones.
      const known = new Set(rows.map(r=>r.id));
      for (const id of saved) if (!known.has(id)) saved.delete(id);
    }
    render();
  }

  function readBookmarks() {
    try {
      const data = JSON.parse(localStorage.getItem(storageKey) || '[]');
      if (!Array.isArray(data)) return;
      saved.clear();
      for (const id of data) if (typeof id==='string') saved.add(id);
    } catch { /* Bookmarks still work while the page is open. */ }
  }
  if (traveling) {
    const countries = [...new Set(rows.filter(r=>r.kind).map(r=>r.code))];
    for (const code of countries.sort((a,b)=>fullName(a).localeCompare(fullName(b)))) {
      country.add(new Option(fullName(code),code||'-'));
    }
    country.onchange = () => render();
    const help=formats.querySelector('.tr-help');
    const guide=$('tr-guide');
    help.onclick=()=>{
      guide.hidden=!guide.hidden;
      help.setAttribute('aria-expanded',String(!guide.hidden));
    };
    for (const option of options) option.onclick=()=>{
      selectedFormat=option.dataset.format;
      render(true);
    };
    results.querySelector('.tr-empty button').onclick=()=>{
      input.value=''; country.value=''; selectedFormat='all'; render(); input.focus();
    };
  }
  function render(keepMode=false) {
    const query = normalize(input.value).replace(/\bbutplug\b/g,'buttplug');
    const words = query.split(' ').filter(Boolean);
    const localTravel = traveling && !savedOnly;
    const searching = !localTravel && (Boolean(query) || savedOnly);
    const needTopics = searching && (!savedOnly || saved.size>0);
    if (needTopics && !progress.textContent) loadTopics();
    progress.hidden = !needTopics || !progress.textContent;
    if (bar) {
      bar.hidden = !localTravel;
      input.placeholder = savedOnly ? 'Search saved items' : allHint;
      input.setAttribute('aria-label',input.placeholder);
    }
    if ($('oc-index')) $('oc-index').hidden = searching;
    main.classList.toggle('oc-filtering',searching);
    results.hidden = !current && !searching;
    $('clear').hidden = !input.value;
    $('shortcut').hidden = Boolean(input.value);
    $('saved-num').textContent = saved.size ? saved.size : '';
    savedButton.setAttribute('aria-pressed',String(savedOnly));
    const counts = {events:0,clubs:0};
    const exact = !!query && !localTravel && !rows.some(r => r.kind==='events' && r.name===query) && rows.some(r => r.name===query && (!savedOnly || saved.has(r.id)));
    let count=0;
    for (const {row,id,mark,text,name,local,kind,code} of rows) {
      mark.setAttribute('aria-pressed',String(saved.has(id)));
      const haystack=localTravel ? local : text;
      const compact=haystack.replace(/ /g,'');
      const match = (!localTravel || kind && (!fixedKind || fixedKind===kind) && (!country.value || (code||'-')===country.value)) &&
        (!localTravel || kind!=='events' || selectedFormat==='all' || row.dataset.eventFormat===selectedFormat) &&
        (!savedOnly || saved.has(id)) && (!exact || name===query) &&
        words.every(word=>haystack.includes(word) || (word.length>=3 && compact.includes(word)));
      row.hidden = !match;
      if (match) { count++; if(kind) counts[kind]++; }
    }
    if (localTravel) {
      if (!keepMode && selectedFormat==='all' && !counts[activeKind] && count) activeKind=Object.keys(counts).find(k=>counts[k]);
      for (const option of options) option.setAttribute('aria-pressed',String(selectedFormat===option.dataset.format));
      for (const link of modes) {
        const key=link.dataset.mode;
        if (activeKind===key) link.setAttribute('aria-current',fixedKind ? 'page' : 'true');
        else link.removeAttribute('aria-current');
        if (!fixedKind || fixedKind===key) link.querySelector('small').textContent=counts[key];
      }
      results.querySelector('.tr-empty').hidden=!!counts[activeKind];
      $('tr-status').textContent=counts[activeKind]+' matching '+activeKind;
    } else if (bar) results.querySelector('.tr-empty').hidden=true;
    if (formats) formats.hidden=!localTravel || activeKind!=='events';
    for (const group of groups) {
      group.hidden = searching ? !group.querySelector('.oc-row:not([hidden])') : current!==group.dataset.topic;
      group.querySelector('.oc-tname').hidden = !searching;
      for (const section of group.querySelectorAll('.oc-sub')) {
        const kind=section.dataset.kind;
        section.hidden = !section.querySelector('.oc-row:not([hidden])') || (localTravel && !!kind && activeKind!==kind);
        section.querySelector('h2').hidden = searching || (localTravel && kind==='events');
      }
    }
    results.querySelector('.oc-result-head').hidden=!searching;
    $('oc-status').textContent=searching ? (savedOnly ? 'Saved' : 'Search results')+' ('+count+')' : '';
    $('oc-reset').textContent=current ? 'Back to '+$('headline').textContent : 'Show all topics';
    $('oc-empty').hidden=!searching || count>0 || !progress.hidden;
    $('oc-empty').textContent=savedOnly && !saved.size ?
      'Select the bookmark beside a link or note to save it here.' : 'No matches. Try a topic, a site name or a device.';
  }
  const jump = () => {
    if (!results.hidden) { results.focus({preventScroll:true}); results.scrollIntoView({block:'start'}); }
  };
  input.oninput = () => render();
  input.form.onsubmit = e => { e.preventDefault(); render(); jump(); };
  $('clear').onclick = () => { input.value = ''; render(); input.focus(); };
  $('oc-reset').onclick = () => {
    savedOnly = false; input.value=''; render(); input.focus();
  };
  savedButton.onclick = () => {
    savedOnly = !savedOnly;
    if (savedOnly) { previous = input.value; input.value=''; }
    else input.value=previous;
    render();
    if (main.getBoundingClientRect().top < 0) window.scrollTo(0,0);
  };
  $('top').onclick = () => { window.scrollTo(0,0); input.focus({preventScroll:true}); };
  if ($('oc-switch')) $('oc-switch').onchange = e => { location.href=e.target.value; };
  window.addEventListener('pageshow', event => {
    if (event.persisted) { readBookmarks(); render(); }
    if ($('oc-switch')) $('oc-switch').value = document.querySelector('.oc-side [aria-current]').getAttribute('href');
  });
  window.addEventListener('storage', () => { readBookmarks(); render(); });
  document.addEventListener('keydown', e => {
    if (e.key==='/' && !e.metaKey && !e.ctrlKey && !e.altKey &&
        !e.target.closest('input,textarea,select,dialog') && !$('panel').open) {
      e.preventDefault(); input.focus(); input.select();
    }
  });
  readBookmarks();
  render();
})();
