'use strict';
(() => {
  const frame = document.querySelector('.frame');
  const stage = document.querySelector('.stage');
  const board = document.querySelector('.wide-desk');
  const phoneBoard = document.querySelector('.phone-desk');
  const compact = matchMedia('(max-width:820px), (max-width:960px) and (max-height:500px) and (orientation:landscape)');
  const tablet = matchMedia('(max-aspect-ratio:6/5)');
  const trading = document.querySelector('.to-desk');
  const macro = document.querySelector('.to-macro');
  const menuButton = document.querySelector('.home-corner');
  const menu = document.getElementById('home-menu');
  const resume = menu.querySelector('.resume');
  const options = document.getElementById('home-options');
  const query = document.getElementById('home-query');
  const status = document.getElementById('search-status');
  const from = new URLSearchParams(location.search).get('from');
  const memberEntry='./team.html';
  const destinations = [
    {name:'Team workspace', detail:'Private Lab', keywords:'full lab github member team trading workflow workspace', url:memberEntry},
    {name:'Basket desk', detail:'Team workspace', keywords:'basket etf xetf alfa brix microstructure order book', url:memberEntry},
    {name:'Macro desk', detail:'Team workspace', keywords:'macro news rates fx quarterly releases', url:memberEntry},
    {name:'Coding', detail:'Team workspace', keywords:'python notebooks strategy algorithmic algorithms editor', url:memberEntry},
    {name:'Training', detail:'Team workspace', keywords:'practice drills lessons cases games', url:memberEntry},
    {name:'Research', detail:'Team workspace', keywords:'library pbook history replay data research rounds review', url:memberEntry},
    {name:'Basket preview', detail:'Browser preview', keywords:'practice xetf etf basket', url:'./desk.html#basket'},
    {name:'Macro preview', detail:'Browser preview', keywords:'practice macro news releases', url:'./desk.html#macro'},
  ];
  const href = key => './desk.html#' + key;
  let active = -1;
  let selectedDesk = 'basket';
  let shown = '';
  let expiryTimer;

  function liveDesk() {
    try {
      const rounds = JSON.parse(localStorage.getItem('trading-lab.pages.mobile-preview.v1')) || {};
      const now = Date.now();
      const running = ['basket','macro'].filter(k=>{
        const r=rounds[k];
        return r?.phase==='live' && Number.isFinite(r.start) && r.start<=now && r.start+180000>now;
      });
      clearTimeout(expiryTimer);
      if (running.length) {
        const nextExpiry = Math.min(...running.map(k => rounds[k].start + 180000));
        expiryTimer = setTimeout(updateEntry, Math.max(1, nextExpiry - now + 1));
      }
      if (running.includes(from)) return from;
      return running.sort((a,b)=>rounds[b].start-rounds[a].start)[0];
    } catch { return undefined; }
  }
  function display(key) {
    if (shown===key) return;
    shown=key;
    phoneBoard.src='./preview-'+key+'-phone.webp';
    paintDeskPreview(key);
  }
  function updateEntry() {
    const activeDesk=liveDesk();
    selectedDesk=activeDesk || 'basket';
    resume.hidden=!activeDesk;
    if (activeDesk) resume.href=href(activeDesk);
    display(selectedDesk);
  }
  resume.addEventListener('click',updateEntry);
  window.addEventListener('pageshow',updateEntry);
  window.addEventListener('storage', updateEntry);
  document.addEventListener('visibilitychange',()=>{ if (!document.hidden) updateEntry(); });
  function hoverPreview(key, on) { display(on ? key : selectedDesk); }
  for(const [el,key] of [[macro,'macro'],[trading,'basket']]) {
    el.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch') hoverPreview(key || selectedDesk,true);});
    el.addEventListener('pointerleave',()=>hoverPreview(key,false));
    el.addEventListener('focus',()=>hoverPreview(key || selectedDesk,true));
    el.addEventListener('blur',()=>hoverPreview(key,false));
  }
  function fit() {
    const {width,height} = stage.getBoundingClientRect();
    if (!width) return;
    const d=devicePixelRatio||1, m=document.querySelector('.lab-mark');
    m.style.width=m.style.height=14*Math.round(21*d/14)/d+'px';
    if (compact.matches) {
      frame.dataset.card='';
      for(const k of ['--surface-width','--distance','--tilt']) frame.style.removeProperty(k);
      const top=stage.getBoundingClientRect().top+scrollY;
      const maxScale=innerWidth>innerHeight ? (innerHeight-top-14)/844 : 1;
      const scale=Math.max(.1,Math.min(width/390,maxScale));
      frame.style.setProperty('--card-max',390*scale+'px');
      frame.style.setProperty('--surface-height',844*scale+2+'px');
      phoneBoard.style.transform='scale('+scale+')';
      return;
    }
    delete frame.dataset.card;
    if (!height) return;
    const ratio=(tablet.matches ? 1440/900 : 2880/1560)*.952;
    const maxCosine=!tablet.matches && innerWidth>=1000 ? .98 : .94;
    const nearWidth=Math.min(width,innerWidth*.94,Math.max(innerWidth*.755,height*ratio/maxCosine));
    const radians=Math.acos(Math.min(maxCosine,Math.max(.55,height*ratio/nearWidth)));
    const distance=height*Math.tan(radians)/.176;
    const depth=Math.sin(radians)/distance;
    const h=Math.min(nearWidth/(ratio+nearWidth*depth),height/(Math.cos(radians)+height*depth));
    const w=h*ratio, scale=Math.max(w/1440,h/900);
    frame.style.setProperty('--surface-width',w+'px');
    frame.style.setProperty('--surface-height',h+'px');
    frame.style.setProperty('--distance',distance+'px');
    frame.style.setProperty('--tilt',radians+'rad');
    frame.style.setProperty('--top-bar',58*scale+'px');
    board.style.transform='translateX('+((w-1440*scale)/2)+'px) scale('+scale+')';
  }
  window.addEventListener('resize',fit);
  new ResizeObserver(fit).observe(stage);
  compact.addEventListener('change',fit);
  function closeMenu(focus=false) {
    menu.hidden=true; menuButton.setAttribute('aria-expanded','false');
    if(focus) menuButton.focus();
  }
  menuButton.addEventListener('click',()=>{
    updateEntry();
    const open=menu.hidden;
    closeResults(); menu.hidden=!open; menuButton.setAttribute('aria-expanded',String(open));
  });
  menu.addEventListener('keydown',e=>{
    if(e.key==='Escape') {e.preventDefault(); closeMenu(true);}
    if(!['ArrowUp','ArrowDown','Home','End'].includes(e.key)) return;
    const links=Array.from(menu.querySelectorAll('a:not([hidden])'));
    const index=links.indexOf(document.activeElement);
    const next=e.key==='Home'?0:e.key==='End'?links.length-1:(index+(e.key==='ArrowUp'?-1:1)+links.length)%links.length;
    e.preventDefault(); links[next].focus();
  });
  menuButton.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!menu.hidden) closeMenu(true);
    if(e.key!=='ArrowDown') return;
    e.preventDefault(); if(menu.hidden) menuButton.click(); menu.querySelector('a:not([hidden])').focus();
  });
  document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target)&&!menuButton.contains(e.target)) closeMenu();});
  document.addEventListener('focusin',e=>{if(!menu.contains(e.target)&&!menuButton.contains(e.target)) closeMenu();});
  function closeResults() {
    options.hidden=true; active=-1; query.setAttribute('aria-expanded','false'); query.removeAttribute('aria-activedescendant');status.textContent='';
  }
  function select(index) {
    const items=[...options.querySelectorAll('[role=option]')];
    if(!items.length) return;
    active=(index+items.length)%items.length;
    items.forEach((el,i)=>el.setAttribute('aria-selected',String(i===active)));
    query.setAttribute('aria-activedescendant',items[active].id);
  }
  function results() {
    const text=query.value.trim().toLowerCase();
    if (!text) { closeResults();return; }
    const words=text.split(/\s+/);
    const matches=destinations.filter(d=>words.every(word=>(d.name+' '+d.detail+' '+d.keywords).toLowerCase().includes(word)));
    options.replaceChildren(); closeMenu(); options.hidden=false;query.setAttribute('aria-expanded','true');
    for(const [i,desk] of matches.entries()) {
      const a=document.createElement('a');a.href=desk.url;a.id='home-option-'+i;a.tabIndex=-1;a.setAttribute('role','option');
      a.textContent=desk.name;const detail=document.createElement('small');detail.textContent=desk.detail;a.append(detail);
      a.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')e.preventDefault();});
      options.append(a);
    }
    if(matches.length) { select(0); status.textContent=matches.length+' matching '+(matches.length===1?'result':'results'); }
    else { active=-1;query.removeAttribute('aria-activedescendant');const p=document.createElement('div');p.className='empty-search';p.textContent='No matches';options.append(p);status.textContent=p.textContent; }
  }
  query.addEventListener('input',results);
  query.addEventListener('focus',()=>{if(query.value.trim())results();});
  query.addEventListener('keydown',e=>{
    if(e.isComposing || e.keyCode===229) return;
    if(e.key==='Escape') {query.value='';closeResults();return;}
    if(options.hidden) return;
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();select(active+(e.key==='ArrowDown'?1:-1));}
    if(e.key==='Enter'&&active>=0) {e.preventDefault();location.assign(options.querySelectorAll('[role=option]')[active].href);}
  });
  document.addEventListener('click',e=>{if(!e.target.closest('.home-search'))closeResults();});
  document.addEventListener('focusin',e=>{if(!e.target.closest('.home-search'))closeResults();});
  document.addEventListener('keydown',e=>{
    if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();query.focus();}
  });
  updateEntry();fit();
})();
