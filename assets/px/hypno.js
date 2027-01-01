/* Enhance the static list. Searches never leave the browser. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const normalize = s => s.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f'’]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
  const formats = [...document.querySelectorAll('.h-filter [data-format]')];
  const selected = formats.find(a=>a.hasAttribute('aria-current'))?.dataset.format || '';
  const groups = [...document.querySelectorAll('.h-group')].map(section => {
    const name=section.dataset.group;
    const entries=[...section.querySelectorAll('.h-item')].map(row=>{
      const a=row.querySelector('a');
      const search=normalize([name,a.textContent,a.hostname].join(' '));
      return {row,button:row.querySelector('button'),address:a.href,search};
    });
    return {section,name,entries};
  });
  const all=groups.flatMap(g=>g.entries);
  const keys=new Set(all.map(r=>r.address));
  const box=$('q'),savedBtn=$('saved'),status=$('h-status');
  const tiny=matchMedia('(max-width:370px)');
  function hint(){box.placeholder=tiny.matches?'Search Hypno':'Search by creator, topic or format'}
  hint();
  tiny.addEventListener?.('change',hint);
  const storage='pupxian.saved.hypno.v1';
  const pressed=(btn,on)=>btn.setAttribute('aria-pressed',String(on));
  const behaviour=()=>matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth';
  let saved=new Set(), local=true, showingSaved=false, previous='', timer;
  function readSaved(){
    try {
      const state=JSON.parse(localStorage.getItem(storage)||'[]');
      // Only the overview can prune links that are no longer in the directory.
      if(Array.isArray(state))saved=new Set(state.filter(k=>typeof k==='string'&&(selected||keys.has(k))));
    } catch {local=false}
  }
  readSaved();
  function store(){
    try{
      if(saved.size)localStorage.setItem(storage,JSON.stringify([...saved]));
      else localStorage.removeItem(storage);
      local=true;
    } catch {local=false}
  }
  function say(text){
    clearTimeout(timer);
    $('notice').textContent=local?text:'Saved links are available in this tab only.';
    timer=setTimeout(()=>$('notice').textContent='',2500);
  }
  function render(){
    const words=normalize(box.value).split(' ').filter(Boolean);
    const visible=new Set();
    for(const group of groups){
      let count=0;
      for(const entry of group.entries){
        const marked=saved.has(entry.address);
        pressed(entry.button,marked);
        const match=(!showingSaved||marked)&&words.every(w=>entry.search.includes(w));
        if(match){count++;visible.add(entry.address)}
        entry.row.hidden=!match;
      }
      group.section.hidden=!count;
      group.section.querySelector('.h-num').textContent=count;
      group.count=count;
    }
    for(const link of formats){
      const name=link.dataset.format;
      if(selected && name!==selected)continue;
      link.querySelector('small').textContent=name?groups.find(g=>g.name===name).count:visible.size;
    }
    pressed(savedBtn,showingSaved);
    $('saved-num').textContent=saved.size||'';
    $('clear').hidden=!box.value;
    $('shortcut').hidden=!!box.value;
    const label=visible.size+(visible.size===1?' link':' links');
    status.textContent=label+' in '+(selected||'all formats');
    $('h-state').hidden=!showingSaved&&!words.length;
    $('h-state-title').textContent=(showingSaved?'Saved · ':'Search results · ')+label;
    $('h-saved-info').hidden=!showingSaved||!saved.size;
    $('h-saved-info').querySelector('span').textContent=local?'Saved in this browser.':'Saved in this tab only.';
    $('h-empty').hidden=!!visible.size;
    const empty=showingSaved&&!saved.size;
    $('h-empty').querySelector('h3').textContent=empty?'No saved Hypno links yet':'No matching links';
    $('h-empty').querySelector('p').textContent=empty?'Use the bookmark beside a link to save it here.':'Try a different search or format.';
  }
  function focusResults(){
    const target=$('h-results');
    target.focus({preventScroll:true});
    target.scrollIntoView({block:'start',behavior:behaviour()});
  }
  function reset(){
    box.value='';showingSaved=false;render();
  }
  function updateView(){
    render();
    if($('h-results').getBoundingClientRect().top<0)focusResults();
  }
  all.forEach(({button,address})=>button.onclick=()=>{
    const removing=saved.has(address);
    if(removing)saved.delete(address);else saved.add(address);
    store();render();
    say(removing?'Removed from saved links.':'Link saved in this browser.');
    if(showingSaved&&removing)$('h-results').focus({preventScroll:true});
  });
  savedBtn.setAttribute('aria-label','Saved Hypno links');
  savedBtn.onclick=()=>{
    if(selected && local){
      location.href=$('h-all-formats').href+'#saved';
      return;
    }
    if(!showingSaved){
      previous=box.value;box.value='';showingSaved=true;
    }else{
      showingSaved=false;box.value=previous;
    }
    updateView();
  };
  $('h-unsave').onclick=()=>{
    if(!confirm('Remove all saved Hypno links from this browser?'))return;
    saved.clear();store();render();say('Saved Hypno links cleared.');
    $('h-results').focus({preventScroll:true});
  };
  $('h-reset').onclick=$('h-empty').querySelector('button').onclick=()=>{reset();box.focus()};
  box.oninput=render;
  box.form.onsubmit=e=>{e.preventDefault();render();focusResults()};
  $('clear').onclick=()=>{box.value='';render();box.focus()};
  $('top').onclick=()=>{window.scrollTo({top:0,behavior:behaviour()});box.focus({preventScroll:true})};
  document.addEventListener('keydown',e=>{
    if(e.key==='/'&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!e.target.closest('input,textarea,select,dialog')&&!$('panel').open){
      e.preventDefault();box.focus();box.select();
    }
  });
  window.addEventListener('pageshow',e=>{if(e.persisted && local){readSaved();render()}});
  window.addEventListener('storage',e=>{if(e.key===storage && local){readSaved();render()}});
  if(!selected && location.hash==='#saved')showingSaved=true;
  render();
})();
