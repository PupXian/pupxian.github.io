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
  let activeKind='events', selectedFormat='all';
  const names = typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames(['en'],{type:'region'}) : null;
  const fullName = code => code ? names?.of(code) || code : 'Multiple locations';
  const modes = Array.from(document.querySelectorAll('#tr-bar [data-mode]'));
  const allHint = input.placeholder;
  const rows = Array.from(results.querySelectorAll('.oc-row'), row => {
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
  });
  function readBookmarks() {
    try {
      const data = JSON.parse(localStorage.getItem(storageKey) || '[]');
      if (!Array.isArray(data)) return;
      saved.clear();
      for (const {id} of rows) if (data.includes(id)) saved.add(id);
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
    for (const button of modes) button.onclick=()=>{
      activeKind=button.dataset.mode;
      if (activeKind!=='events') selectedFormat='all';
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
      const match = (!localTravel || kind && (!country.value || (code||'-')===country.value)) &&
        (!localTravel || kind!=='events' || selectedFormat==='all' || row.dataset.eventFormat===selectedFormat) &&
        (!savedOnly || saved.has(id)) && (!exact || name===query) &&
        words.every(word=>haystack.includes(word) || (word.length>=3 && compact.includes(word)));
      row.hidden = !match;
      if (match) { count++; if(kind) counts[kind]++; }
    }
    if (localTravel) {
      if (!keepMode && selectedFormat==='all' && !counts[activeKind] && count) activeKind=Object.keys(counts).find(k=>counts[k]);
      for (const option of options) option.setAttribute('aria-pressed',String(selectedFormat===option.dataset.format));
      for (const button of modes) {
        const key=button.dataset.mode;
        button.setAttribute('aria-pressed',String(activeKind===key));
        button.querySelector('small').textContent=counts[key];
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
    $('oc-empty').hidden=!searching || count>0;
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
