/* Enhance the static list. Searches never leave the browser. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const normalize = s => s.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f'’]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
  const buttons = [...document.querySelectorAll('[data-format]')];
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
  let saved=new Set(), local=true, showingSaved=false, selected='', previous, timer;
  try {
    const state=JSON.parse(localStorage.getItem(storage)||'[]');
    if(Array.isArray(state))saved=new Set(state.filter(k=>keys.has(k)));
  } catch {local=false}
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
    const valid=new Set(), visible=new Set();
    for(const group of groups){
      let count=0;
      for(const entry of group.entries){
        const marked=saved.has(entry.address);
        pressed(entry.button,marked);
        const match=(!showingSaved||marked)&&words.every(w=>entry.search.includes(w));
        if(match){count++;valid.add(entry.address)}
        entry.row.hidden=!match||!!selected&&selected!==group.name;
        if(!entry.row.hidden)visible.add(entry.address);
      }
      group.section.hidden=!count||!!selected&&selected!==group.name;
      group.section.querySelector('.h-num').textContent=count;
      group.count=count;
    }
    for(const btn of buttons){
      const name=btn.dataset.format;
      pressed(btn,selected===name);
      btn.querySelector('small').textContent=name?groups.find(g=>g.name===name).count:valid.size;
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
    box.value='';selected='';showingSaved=false;render();
  }
  function updateView(){
    render();
    if($('h-results').getBoundingClientRect().top<0)focusResults();
  }
  buttons.forEach(btn=>btn.onclick=()=>{selected=btn.dataset.format;updateView()});
  all.forEach(({button,address})=>button.onclick=()=>{
    const removing=saved.has(address);
    if(removing)saved.delete(address);else saved.add(address);
    store();render();
    say(removing?'Removed from saved links.':'Link saved in this browser.');
    if(showingSaved&&removing)$('h-results').focus({preventScroll:true});
  });
  savedBtn.setAttribute('aria-label','Saved Hypno links');
  savedBtn.onclick=()=>{
    if(!showingSaved){
      previous={text:box.value,selected};selected='';box.value='';showingSaved=true;
    }else{
      showingSaved=false;box.value=previous.text;selected=previous.selected;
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
  render();
})();
