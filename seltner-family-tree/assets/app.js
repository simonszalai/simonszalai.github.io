(function(){
'use strict';
var T = window.TREE;
var $ = function(id){return document.getElementById(id);};
var P = {}, F = {}, CL = {};
T.p.forEach(function(p){P[p.id]=p;});
T.f.forEach(function(f){F[f.id]=f;});
T.cl.forEach(function(c){CL[c.code]=c;});
var GC = {proven:'#222222', probable:'#1f5fbf', possible:'#c0392b'};
var parentsOf = {}, famsOf = {}, linksOf = {};
T.f.forEach(function(f){
  [f.h,f.w].forEach(function(x){ if(x){(famsOf[x]=famsOf[x]||[]).push(f);} });
  f.k.forEach(function(k){(parentsOf[k[0]]=parentsOf[k[0]]||[]).push({f:f,g:k[1],why:k[2]});});
});
T.l.forEach(function(l,i){ l.i=i; (linksOf[l.a]=linksOf[l.a]||[]).push(l); (linksOf[l.b]=linksOf[l.b]||[]).push(l); });

function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
// accent-insensitive, spelling-tolerant folding (ö/oe, ü/ue, ä/ae, ß/ss, doubled consonants, ph/f, y/i, th/t, sz/s, tz/z, ck/k)
function fold(s){
  s = String(s||'').toLowerCase().replace(/ß/g,'ss').replace(/ö/g,'o').replace(/ü/g,'u').replace(/ä/g,'a').replace(/ő/g,'o').replace(/ű/g,'u');
  s = s.normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  s = s.replace(/oe/g,'o').replace(/ue/g,'u').replace(/ae/g,'a').replace(/ph/g,'f').replace(/y/g,'i').replace(/th/g,'t').replace(/ck/g,'k').replace(/tz/g,'z').replace(/sz/g,'s').replace(/([a-z])\1+/g,'$1');
  return s.replace(/[^a-z0-9 ]+/g,' ').replace(/\s+/g,' ').trim();
}
var MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function fmtEv(ev){
  if(!ev) return '';
  var i = ev.indexOf('@'), d = ev, pl = '';
  if(i>=0){ d = ev.slice(0,i).trim(); pl = ev.slice(i+1).trim(); }
  var m = /^(c\.|bef\.|aft\.)?(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?(.*)$/.exec(d);
  if(m){
    var out = (m[1]?m[1]+' ':'') + (m[4]?parseInt(m[4],10)+' ':'') + (m[3]?MON[parseInt(m[3],10)-1]+' ':'') + m[2] + (m[5]||'');
    d = out;
  }
  return esc(d) + (pl ? ' <span style="color:#555">· ' + esc(pl) + '</span>' : '');
}
function yr(ev){ var m=/(1[5-9]\d\d|20\d\d)/.exec(ev||''); return m?m[1]:''; }
function years(p){
  if(p.red) return 'name only';
  var b = yr(p.b)||yr(p.bp), d = yr(p.d)||yr(p.bu), pre = (!p.b && p.bp)?'bp. ':'';
  if(b && d) return pre+b+' – '+d;
  if(b) return (pre||'b. ')+b;
  if(d) return 'd. '+d;
  return '';
}
function shortName(n,k){ return n.length>k ? n.slice(0,k-1)+'…' : n; }

// ---------- elements ----------
var els = [];
T.cl.forEach(function(c){
  els.push({group:'nodes', data:{id:'cl_'+c.code, kind:'cluster', code:c.code, label:c.label+'  ('+c.n+')', color:c.color}});
  els.push({group:'nodes', classes:'sum hide', data:{id:'cs_'+c.code, kind:'summary', code:c.code, label:c.label+'\n'+c.n+' people – tap to expand', color:c.color},
            position:{x:(c.bb[0]+c.bb[2])/2, y:(c.bb[1]+c.bb[3])/2}});
});
T.p.forEach(function(p){
  var cls = 'person ' + (p.sx==='F'?'f ':(p.sx==='M'?'m ':'')) + (p.dir?'dl ':'') + (p.cand?'cand ':'') + (p.red?'red ':'');
  els.push({group:'nodes', classes:cls, data:{id:p.id, kind:'person', parent:'cl_'+p.cl, label:shortName(p.n,30)+'\n'+years(p), full:p.n}, position:{x:p.x,y:p.y}});
});
T.f.forEach(function(f){
  var anchor = f.h||f.w;
  var m = f.m && !f.mr ? f.m.split('@')[0].trim() : '';
  els.push({group:'nodes', classes:'fam', data:{id:f.id, kind:'fam', parent:'cl_'+P[anchor].cl, label:(m&&yr(m))?('m. '+yr(m)):''}, position:{x:f.x,y:f.y}});
  [f.h,f.w].forEach(function(x){
    if(!x) return;
    var g = (f.h&&f.w)?f.mg:'proven';
    var dl = P[x].dir && f.k.some(function(k){return P[k[0]].dir;});
    els.push({group:'edges', classes:'ms '+g+(dl?' dl':''), data:{id:'s_'+f.id+'_'+x, source:x, target:f.id, grade:g, etype:'spouse'}});
  });
  f.k.forEach(function(k){
    var dl = P[k[0]].dir && ((f.h&&P[f.h].dir)||(f.w&&P[f.w].dir));
    var lab = (k[1]==='possible' && k[2]) ? 'possible: '+k[2] : '';
    els.push({group:'edges', classes:'pc '+k[1]+(dl?' dl':''), data:{id:'c_'+f.id+'_'+k[0], source:f.id, target:k[0], grade:k[1], why:k[2], etype:'child', lab:lab}});
  });
});
T.l.forEach(function(l){
  var lab = l.grade+' '+l.kind+': '+l.reason;
  els.push({group:'edges', classes:'xl '+l.grade, data:{id:'x_'+l.i, source:l.a, target:l.b, grade:l.grade, kind:l.kind, why:l.reason, etype:'link', lab:lab, li:l.i}});
});

var cy = cytoscape({
  container:$('cy'), elements:els, layout:{name:'preset'},
  minZoom:0.015, maxZoom:2.5, wheelSensitivity:0.25, selectionType:'single', boxSelectionEnabled:false, pixelRatio:'auto',
  hideEdgesOnViewport:false, textureOnViewport:false,
  style:[
   {selector:'node.person',style:{shape:'round-rectangle',width:172,height:46,'background-color':'#fff','border-width':2,'border-color':'#777',
     label:'data(label)','text-wrap':'wrap','text-max-width':160,'font-size':13,'line-height':1.15,'text-valign':'center','text-halign':'center','color':'#1d1d1f','min-zoomed-font-size':5}},
   {selector:'node.person.m',style:{'border-color':'#1565c0'}},
   {selector:'node.person.f',style:{'border-color':'#c2185b'}},
   {selector:'node.person.red',style:{'background-color':'#eeeeee','border-color':'#888','color':'#555'}},
   {selector:'node.person.cand',style:{'background-color':'#fff9c4','border-style':'dashed','border-color':'#b71c1c','border-width':2.5}},
   {selector:'node.person.dl',style:{'background-color':'#ffd54f','border-color':'#b71c1c','border-width':4,'border-style':'solid'}},
   {selector:'node.person.nbr',style:{'border-width':4,'border-color':'#e67e22'}},
   {selector:'node.person.sel',style:{'border-width':5,'border-color':'#0a58ff','overlay-color':'#0a58ff','overlay-opacity':0.12,'overlay-padding':6}},
   {selector:'node.person.hit',style:{'border-width':5,'border-color':'#00a86b','background-color':'#d9fbe9'}},
   {selector:'node.fam',style:{shape:'ellipse',width:9,height:9,'background-color':'#555','label':'data(label)','font-size':10,'color':'#555','text-valign':'bottom','text-margin-y':3,'min-zoomed-font-size':6}},
   {selector:'node[kind="cluster"]',style:{shape:'round-rectangle','background-color':'data(color)','background-opacity':0.55,'border-width':1.5,'border-color':'#999',
     label:'data(label)','text-valign':'top','text-halign':'center','font-size':34,'font-weight':'bold','color':'#333','text-margin-y':-6,'padding':28,'text-wrap':'none','compound-sizing-wrt-labels':'exclude'}},
   {selector:'node.sum',style:{shape:'round-rectangle',width:520,height:150,'background-color':'data(color)','background-opacity':0.9,'border-width':3,'border-color':'#888',
     label:'data(label)','text-wrap':'wrap','text-max-width':480,'text-valign':'center','text-halign':'center','font-size':26,'font-weight':'bold','color':'#222'}},
   {selector:'edge',style:{width:1.6,'line-color':'#222','curve-style':'taxi','taxi-direction':'vertical','taxi-turn':18,'taxi-turn-min-distance':6,'target-arrow-shape':'none','opacity':0.95}},
   {selector:'edge.probable',style:{'line-color':'#1f5fbf'}},
   {selector:'edge.possible',style:{'line-color':'#c0392b','line-style':'dashed','line-dash-pattern':[8,5],width:2.2,
     label:'data(lab)','font-size':12,'color':'#c0392b','text-wrap':'wrap','text-max-width':230,'text-background-color':'#fff','text-background-opacity':0.88,'text-background-padding':2,'min-zoomed-font-size':8,'text-rotation':'none'}},
   {selector:'edge.xl',style:{'curve-style':'unbundled-bezier','control-point-distances':[1],'control-point-weights':[0.5],'overlay-padding':8,width:2.2,'target-arrow-shape':'none','z-index':5,opacity:0.8}},
   {selector:'edge.xl[kind="parent?"]',style:{'target-arrow-shape':'triangle','arrow-scale':1.3,'target-arrow-color':'#c0392b'}},
   {selector:'edge.dl',style:{'line-color':'#b71c1c',width:5,opacity:1,'z-index':9}},
   {selector:'edge.pc,edge.ms',style:{'overlay-padding':5}},
   {selector:'edge.nolbl',style:{label:''}},
   {selector:'.hide',style:{display:'none'}},
   {selector:'.dim',style:{opacity:0.12}},
   {selector:'edge.hov',style:{width:4.5,'z-index':20}}
  ]
});
// cross-link edge curvature: alternate to separate parallel links
cy.edges('.xl').forEach(function(e,i){ e.style('control-point-distances',[ (i%2?1:-1)*(60+(i%5)*35) ]); });

// ---------- selection / details ----------
function plink(id){ var p=P[id]; if(!p) return ''; return '<a class="pl" data-id="'+id+'">'+esc(p.n)+'</a>'+(p.red?' <span class="badge priv">name only</span>':''); }
function gbadge(g){ return '<span class="badge '+g+'">'+g+'</span>'; }
function lyears(id){ var y=years(P[id]); return y && y!=='name only' ? ' <span style="color:#777">'+esc(y)+'</span>' : ''; }
var KIND = {'same?':'May be the same person as','sibling?':'May be a sibling of','kin?':'May be related to'};
function showPerson(id){
  var p = P[id]; if(!p) return;
  var h = '<h3>'+esc(p.n)+'</h3>';
  if(p.v) h += '<div class="v">'+esc(p.v)+'</div>';
  h += '<div style="margin:6px 0">';
  if(p.dir) h += '<span class="badge gold">Simon\'s direct line</span>';
  if(p.cand) h += '<span class="badge possible">candidate ancestor – identity unproven</span>';
  if(p.red) h += '<span class="badge priv">possibly living – details withheld</span>';
  h += '<span class="badge" style="background:'+(CL[p.cl].dark||'#666')+'">'+esc(CL[p.cl].label.split(':')[0])+'</span></div>';
  if(p.red){
    h += '<p style="color:#555">This person may be living, so only the name is shown on this public page.</p>';
  } else {
    h += '<table>';
    [['Born',p.b],['Baptised',p.bp],['Died',p.d],['Buried',p.bu]].forEach(function(r){ if(r[1]) h += '<tr><td>'+r[0]+'</td><td>'+fmtEv(r[1])+'</td></tr>'; });
    if(p.occ) h += '<tr><td>Occupation</td><td>'+esc(p.occ)+'</td></tr>';
    h += '<tr><td>Region</td><td>'+esc(CL[p.cl].label)+'</td></tr></table>';
    h += '<h4>Source &amp; certainty</h4><div class="src">'+esc(p.src||'—')+'</div>';
    if(p.note) h += '<div style="margin-top:6px;color:#333">'+esc(p.note)+'</div>';
  }
  var par = parentsOf[id]||[];
  if(par.length){
    h += '<h4>Parents</h4>';
    par.forEach(function(r){
      var f=r.f, ps=[]; if(f.h) ps.push(plink(f.h)); if(f.w) ps.push(plink(f.w));
      h += '<div class="rel">'+ps.join(' &amp; ')+' '+gbadge(r.g)+(r.why?'<div class="why">'+esc(r.why)+'</div>':'')+'</div>';
    });
  }
  var fs = famsOf[id]||[];
  if(fs.length){
    h += '<h4>Marriage'+(fs.length>1?'s':'')+' &amp; children</h4>';
    fs.forEach(function(f){
      var sp = (f.h===id)?f.w:f.h;
      h += '<div class="rel"><b>'+(sp?'with '+plink(sp):'(spouse unknown)')+'</b> '+(sp?gbadge(f.mg):'');
      if(f.m && !f.mr) h += '<br><span style="color:#555">m. '+fmtEv(f.m)+'</span>';
      if(f.ms && !f.mr) h += '<br><span style="font-size:12px;color:#555">'+esc(f.ms)+'</span>';
      if(f.note && !f.mr) h += '<div style="font-size:13px;color:#444">'+esc(f.note)+'</div>';
      if(f.k.length){
        h += '<div style="margin:4px 0 0 10px">';
        f.k.forEach(function(k){ h += '<div>• '+plink(k[0])+lyears(k[0])+(k[1]!=='proven'?' '+gbadge(k[1]):'')+(k[2]&&k[1]==='possible'?'<div class="why">'+esc(k[2])+'</div>':'')+'</div>'; });
        h += '</div>';
      }
      h += '</div>';
    });
  }
  var ls = linksOf[id]||[];
  if(ls.length){
    h += '<h4>Possible / hypothesised connections</h4>';
    ls.forEach(function(l){
      var other = (l.a===id)?l.b:l.a, lab;
      if(l.kind==='parent?') lab = (l.a===id)?'May be a parent of':'May be a child of';
      else lab = KIND[l.kind]||'May be connected to';
      h += '<div class="rel">'+lab+' '+plink(other)+lyears(other)+' '+gbadge(l.grade)+'<div class="why">'+esc(l.reason)+'</div></div>';
    });
  }
  $('pBody').innerHTML = h;
  $('panel').classList.add('open'); resizeSoon();
}
function showLink(li){
  var l = T.l[li]; var pa=P[l.a], pb=P[l.b];
  var h = '<h3>Connection</h3><div class="rel">'+plink(l.a)+'<br>'+(l.kind==='parent?'?'may be the parent of':(KIND[l.kind]||'may be connected to').toLowerCase())+'<br>'+plink(l.b)+'</div>'+
          '<div>'+gbadge(l.grade)+'</div><div class="why" style="font-size:14px;margin-top:8px">'+esc(l.reason)+'</div>';
  $('pBody').innerHTML = h; $('panel').classList.add('open'); resizeSoon();
}
var selId = null;
function clearSel(){ cy.nodes('.sel,.nbr').removeClass('sel nbr'); selId=null; }
function selectPerson(id, doFocus, noHash){
  var n = cy.getElementById(id); if(!n || n.empty()) return;
  var cn = n.data('parent'); if(cn){ var code = cn.slice(3); if(state.hidden[code]||state.collapsed[code]){ state.hidden[code]=false; state.collapsed[code]=false; applyClusters(); renderClusterList(); } }
  clearSel(); selId = id; n.addClass('sel');
  var nb = n.connectedEdges().connectedNodes().filter('.person').union(n.connectedEdges('.pc,.ms').connectedNodes().connectedEdges().connectedNodes('.person'));
  nb.not(n).addClass('nbr');
  showPerson(id);
  if(doFocus){ var z = Math.max(cy.zoom(), 0.9); cy.animate({center:{eles:n}, zoom:Math.min(z,1.3)}, {duration:350}); }
  if(!noHash) try{ history.replaceState(null,'','#p='+id); }catch(e){}
}
cy.on('tap','node.person',function(e){ selectPerson(e.target.id(), false); });
cy.on('tap','node[kind="cluster"]',function(e){ if(cy.zoom()<0.2 && e.target===cy.getElementById(e.target.id())){ fitTo(e.target); } });
cy.on('tap','node.sum',function(e){ var c=e.target.data('code'); state.collapsed[c]=false; applyClusters(); renderClusterList(); });
cy.on('tap','edge.xl',function(e){ showLink(e.target.data('li')); });
cy.on('tap',function(e){ if(e.target===cy){ clearSel(); closePanel(); } });
cy.on('tap','edge.pc.possible',function(e){ var d=e.target.data(); $('pBody').innerHTML='<h3>Possible parent link</h3><div class="rel">'+plink(e.target.target().id())+'</div><div>'+gbadge('possible')+'</div><div class="why" style="font-size:14px;margin-top:8px">'+esc(d.why||'')+'</div>'; $('panel').classList.add('open'); resizeSoon(); });
// hover tooltip on edges and nodes
var tip = $('tip');
function showTip(txt,e){ tip.textContent = txt; tip.style.display='block'; var x=e.originalEvent.clientX+14, y=e.originalEvent.clientY+14; tip.style.left=Math.min(x,window.innerWidth-320)+'px'; tip.style.top=y+'px'; }
cy.on('mouseover','edge.possible, edge.pc.possible',function(e){ e.target.addClass('hov'); var d=e.target.data(); showTip('possible: '+(d.why||''),e); });
cy.on('mouseout','edge',function(e){ e.target.removeClass('hov'); tip.style.display='none'; });
cy.on('mouseover','node.person',function(e){ var d=e.target.data(); showTip(d.full,e); });
cy.on('mouseout','node.person',function(){ tip.style.display='none'; });
$('pBody').addEventListener('click',function(e){ var a=e.target.closest('a.pl'); if(a){ selectPerson(a.dataset.id,true); } });
function closePanel(){ $('panel').classList.remove('open'); resizeSoon(); }
$('pClose').onclick = function(){ clearSel(); closePanel(); };
function resizeSoon(){ setTimeout(function(){ cy.resize(); },30); }

// ---------- clusters ----------
var state = {hidden:{}, collapsed:{}};
function applyClusters(){
  cy.batch(function(){
    T.cl.forEach(function(c){
      var cn = cy.getElementById('cl_'+c.code), kids = cn.descendants(), sum = cy.getElementById('cs_'+c.code);
      var hid = state.hidden[c.code], col = state.collapsed[c.code];
      if(hid){ cn.addClass('hide'); kids.addClass('hide'); sum.addClass('hide'); }
      else if(col){ cn.addClass('hide'); kids.addClass('hide'); sum.removeClass('hide'); }
      else { cn.removeClass('hide'); kids.removeClass('hide'); sum.addClass('hide'); }
    });
    applyLinkToggles();
  });
}
function applyLinkToggles(){
  var showPoss = $('tPoss').checked, showLbl = $('tLbl').checked;
  cy.edges('.possible').forEach(function(e){ if(showPoss) e.removeClass('hide'); else e.addClass('hide'); if(showLbl) e.removeClass('nolbl'); else e.addClass('nolbl'); });
}
function renderClusterList(){
  var h='';
  T.cl.forEach(function(c){
    h += '<div class="cl"><input type="checkbox" data-c="'+c.code+'" '+(state.hidden[c.code]?'':'checked')+' id="ck'+c.code+'"><span class="sw" style="background:'+c.color+'"></span>'+
         '<label for="ck'+c.code+'">'+esc(c.label)+' <span class="n">('+c.n+')</span></label>'+
         '<button data-go="'+c.code+'" title="Zoom to this region">⌖</button><button data-col="'+c.code+'" title="Collapse / expand">'+(state.collapsed[c.code]?'▸':'▾')+'</button></div>';
  });
  $('clist').innerHTML = h;
}
$('clist').addEventListener('change',function(e){ var c=e.target.dataset.c; if(c){ state.hidden[c]=!e.target.checked; applyClusters(); } });
$('clist').addEventListener('click',function(e){
  var b=e.target.closest('button'); if(!b) return;
  if(b.dataset.go){ var c=b.dataset.go; state.hidden[c]=false; state.collapsed[c]=false; applyClusters(); renderClusterList(); fitTo(cy.getElementById('cl_'+c)); if(window.innerWidth<900) $('drawer').classList.remove('open'); }
  if(b.dataset.col){ var c2=b.dataset.col; state.collapsed[c2]=!state.collapsed[c2]; state.hidden[c2]=false; applyClusters(); renderClusterList(); }
});
$('bAll').onclick=function(){ T.cl.forEach(function(c){state.hidden[c.code]=false;state.collapsed[c.code]=false;}); applyClusters(); renderClusterList(); };
$('bNone').onclick=function(){ T.cl.forEach(function(c){state.hidden[c.code]=true;}); applyClusters(); renderClusterList(); };
$('bCollapse').onclick=function(){ T.cl.forEach(function(c){state.hidden[c.code]=false;state.collapsed[c.code]=true;}); applyClusters(); renderClusterList(); fitAll(); };
$('tPoss').onchange=applyLinkToggles; $('tLbl').onchange=applyLinkToggles;
$('bMenu').onclick=function(){ $('drawer').classList.toggle('open'); resizeSoon(); };

function fitTo(eles,pad){ cy.animate({fit:{eles:eles.filter(':visible').length?eles.filter(':visible'):eles, padding:pad||40}},{duration:400}); }
function fitAll(){ cy.fit(cy.elements(':visible'), 30); }
$('bFit').onclick=function(){ clearDirect(); fitAll(); };

// ---------- direct line ----------
var directOn = false;
var dirEles = cy.nodes('.dl').union(cy.edges('.dl')).union(cy.nodes('.fam').filter(function(n){ return n.connectedEdges('.dl').length>0; }));
function clearDirect(){ if(!directOn) return; directOn=false; cy.elements().removeClass('dim'); $('bDirect').classList.remove('on'); }
$('bDirect').onclick=function(){
  if(directOn){ clearDirect(); return; }
  state.hidden['A']=false; state.collapsed['A']=false; applyClusters(); renderClusterList();
  directOn=true; $('bDirect').classList.add('on');
  cy.elements().addClass('dim'); dirEles.removeClass('dim'); dirEles.connectedEdges().removeClass('dim').filter(function(e){return !e.hasClass('dl');}).addClass('dim');
  dirEles.nodes('.person').connectedEdges('.xl').connectedNodes().removeClass('dim');
  fitTo(dirEles.nodes('.person'),60);
  // open the direct-line explanation
  var chain = T.p.filter(function(p){return p.dir;}).sort(function(a,b){ return (yr(a.b)||yr(a.bp)||'9999') > (yr(b.b)||yr(b.bp)||'9999') ? -1 : 1; });
  var h = '<h3>Simon\'s direct line</h3><div style="color:#555;margin-bottom:6px">Newest to oldest. Click a name for details.</div>';
  chain.forEach(function(p){ var g=''; var pr=parentsOf[p.id]; if(pr){ pr.forEach(function(r){ var fa=[r.f.h,r.f.w].some(function(x){return x&&P[x].dir;}); if(fa) g=r.g; }); }
    h += '<div class="rel">'+plink(p.id)+lyears(p.id)+(g?' '+gbadge(g):'')+'</div>'; });
  h += '<p style="font-size:12px;color:#666">The badge is the grade of the link from that person to the next older person in the line.</p>';
  $('pBody').innerHTML=h; $('panel').classList.add('open'); resizeSoon();
};

// ---------- search ----------
var idx = T.p.map(function(p){ return {id:p.id, key:fold(p.n+' '+(p.red?'':(p.v||''))), key2:fold([p.b,p.bp,p.d,p.bu,p.occ,CL[p.cl].label].join(' ').replace(/[\d-]+/g,' ')), p:p}; });
var res = $('results'), q = $('q'), act = -1, cur = [];
function doSearch(){
  var s = fold(q.value); act=-1;
  if(s.length<2){ res.style.display='none'; cy.nodes('.hit').removeClass('hit'); return; }
  var toks = s.split(' ');
  cur = idx.filter(function(r){ return toks.every(function(t){ return r.key.indexOf(t)>=0 || r.key2.indexOf(t)>=0; }); });
  cur.forEach(function(r){ r.nm = toks.every(function(t){ return r.key.indexOf(t)>=0; }) ? 0 : 1; });
  cur.sort(function(a,b){ return a.nm-b.nm || (a.p.dir?0:1)-(b.p.dir?0:1) || a.key.indexOf(toks[0])-b.key.indexOf(toks[0]); });
  cy.nodes('.hit').removeClass('hit');
  var h='';
  cur.slice(0,40).forEach(function(r,i){
    var p=r.p; h += '<div data-id="'+p.id+'" data-i="'+i+'">'+esc(p.n)+lyears(p.id)+'<small>'+esc(CL[p.cl].label.split(':')[0])+(p.v&&!p.red?' · '+esc(shortName(p.v,70)):'')+'</small></div>';
  });
  if(!cur.length) h='<div style="color:#777">No match</div>';
  else if(cur.length>40) h += '<div style="color:#777">+ '+(cur.length-40)+' more – type more letters</div>';
  res.innerHTML=h; res.style.display='block';
  cur.forEach(function(r){ cy.getElementById(r.id).addClass('hit'); });
}
q.addEventListener('input',doSearch);
q.addEventListener('keydown',function(e){
  var items = res.querySelectorAll('div[data-id]');
  if(e.key==='ArrowDown'){ act=Math.min(items.length-1,act+1); }
  else if(e.key==='ArrowUp'){ act=Math.max(0,act-1); }
  else if(e.key==='Enter'){ var el = items[Math.max(act,0)]; if(el) pick(el.dataset.id); return; }
  else if(e.key==='Escape'){ res.style.display='none'; return; }
  else return;
  items.forEach(function(el,i){ el.classList.toggle('act',i===act); }); e.preventDefault();
});
res.addEventListener('click',function(e){ var d=e.target.closest('div[data-id]'); if(d) pick(d.dataset.id); });
function pick(id){ res.style.display='none'; clearDirect(); selectPerson(id,true); if(window.innerWidth<900) $('drawer').classList.remove('open'); q.blur(); }
document.addEventListener('click',function(e){ if(!e.target.closest('#results') && e.target!==q) res.style.display='none'; });

// cluster titles scale with zoom so they stay readable in the overview
var lblRaf = 0;
function scaleTitles(){
  lblRaf = 0;
  var z = cy.zoom(), far = z < 0.3, fs = Math.max(34, Math.min(320, 13/z));
  cy.batch(function(){
    cy.nodes('[kind="cluster"]').forEach(function(n){
      var c = CL[n.data('code')];
      n.data('label', far ? c.short+' ('+c.n+')' : c.label+'  ('+c.n+')');
      n.style({'font-size':fs, 'text-margin-y':-6*Math.max(1,fs/34)});
    });
  });
}
cy.on('zoom', function(){ if(!lblRaf) lblRaf = requestAnimationFrame(scaleTitles); });
// ---------- init ----------
$('about').innerHTML = esc(T.meta.people)+' people · '+esc(T.meta.families)+' families · links: '+esc(T.meta.links)+'.<br>Built '+esc(T.meta.built)+
  '. Possibly-living people are shown by name only. Dates shown as written in the sources; "c." = circa. Spelling variants (Seltner/Söldner/Söllner…) are searched together.';
renderClusterList(); applyClusters();
if(window.innerWidth>=900) { $('drawer').classList.add('open'); }
cy.ready(function(){
  cy.resize(); fitAll(); scaleTitles();
  var m = /#p=([\w]+)/.exec(location.hash);
  if(m && P[m[1]]){ setTimeout(function(){ selectPerson(m[1],true,true); },100); }
  setTimeout(function(){ var h=$('hint'); if(h) h.style.display='none'; },9000);
});
window.addEventListener('resize',function(){ cy.resize(); });
window.__cy = cy; // for tests
})();
