(function(){
'use strict';
var T = window.TREE, L = T.layout;
var $ = function(id){ return document.getElementById(id); };
var W = L.card[0], H = L.card[1];
var P = {}, CL = {}, parentsOf = {}, famsOf = {}, linksOf = {};
T.p.forEach(function(p){ P[p.id] = p; });
T.cl.forEach(function(c){ CL[c.code] = c; });
T.f.forEach(function(f){
  [f.h, f.w].forEach(function(x){ if(x) (famsOf[x] = famsOf[x] || []).push(f); });
  f.k.forEach(function(k){ (parentsOf[k[0]] = parentsOf[k[0]] || []).push({f:f, g:k[1], why:k[2]}); });
});
T.l.forEach(function(l, i){ l.i = i; (linksOf[l.a] = linksOf[l.a] || []).push(l); (linksOf[l.b] = linksOf[l.b] || []).push(l); });

function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
function fold(s){
  s = String(s || '').toLowerCase().replace(/ß/g,'ss').replace(/[öő]/g,'o').replace(/[üű]/g,'u').replace(/ä/g,'a');
  s = s.normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  s = s.replace(/oe/g,'o').replace(/ue/g,'u').replace(/ae/g,'a').replace(/ph/g,'f').replace(/y/g,'i').replace(/th/g,'t').replace(/ck/g,'k').replace(/tz/g,'z').replace(/sz/g,'s').replace(/([a-z])\1+/g,'$1');
  return s.replace(/[^a-z0-9 ]+/g,' ').replace(/\s+/g,' ').trim();
}
var MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function fmtEv(ev){
  if(!ev) return '';
  var i = ev.indexOf('@'), d = ev, pl = '';
  if(i >= 0){ d = ev.slice(0, i).trim(); pl = ev.slice(i + 1).trim(); }
  var m = /^(c\.|bef\.|aft\.)?(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?(.*)$/.exec(d);
  if(m) d = (m[1] ? m[1] + ' ' : '') + (m[4] ? parseInt(m[4], 10) + ' ' : '') + (m[3] ? MON[parseInt(m[3], 10) - 1] + ' ' : '') + m[2] + (m[5] || '');
  return esc(d) + (pl ? '<div class="place">' + esc(pl) + '</div>' : '');
}
function yr(ev){ var m = /(1[5-9]\d\d|20\d\d)/.exec(ev || ''); return m ? m[1] : ''; }
function years(p){
  if(p.red) return 'Private';
  var b = yr(p.b) || yr(p.bp), d = yr(p.d) || yr(p.bu), pre = (!p.b && p.bp) ? 'bp. ' : '';
  if(b && d) return pre + b + ' – ' + d;
  if(b) return (pre || 'b. ') + b;
  if(d) return 'd. ' + d;
  return '';
}

// ---------------------------------------------------------------- build the world
var world = $('world'), svg = $('svg'), cardsEl = $('cards'), vp = $('viewport');
var B = L.bounds; // [x0,y0,x1,y1]
svg.setAttribute('viewBox', B[0] + ' ' + B[1] + ' ' + (B[2] - B[0]) + ' ' + (B[3] - B[1]));
svg.style.left = B[0] + 'px'; svg.style.top = B[1] + 'px';
svg.setAttribute('width', B[2] - B[0]); svg.setAttribute('height', B[3] - B[1]);
var NS = 'http://www.w3.org/2000/svg';
function sv(tag, attrs, parent){ var e = document.createElementNS(NS, tag); for(var k in attrs) e.setAttribute(k, attrs[k]); (parent || svg).appendChild(e); return e; }
var gReg = sv('g', {}), gGuide = sv('g', {}), gFrame = sv('g', {}), gX = sv('g', {}), gEdge = sv('g', {}), gDl = sv('g', {}), gXm = sv('g', {});
var PADX = 70, PADT = 120, PADB = 60;
L.regions.forEach(function(r){
  var b = r.box, x = b[0] - PADX, y = b[1] - PADT, w = b[2] - b[0] + 2 * PADX, h = b[3] - b[1] + PADT + PADB;
  r.rect = [x, y, x + w, y + h];
  sv('rect', {x:x, y:y, width:w, height:h, rx:44, class:'reg' + (r.code === 'MAIN' ? ' main' : '')}, gReg);
  var t = sv('text', {x:x + 40, y:y + 64, class:'rtitle'}, gReg); t.textContent = r.title;
  var s = sv('text', {x:x + 40, y:y + 92, class:'rsub'}, gReg); s.textContent = r.n + (r.n === 1 ? ' person' : ' people') + (r.sub ? ' · ' + r.sub : '');
});
L.shelves.forEach(function(sh){
  L.ruler.forEach(function(rr){ if(rr.shelf !== L.shelves.indexOf(sh)) return; sv('line', {x1:sh.box[0] - 200, x2:sh.box[2] + 200, y1:rr.y, y2:rr.y, class:'guide'}, gGuide); });
});
var edgesOf = {};
(L.frames || []).forEach(function(fr){
  var b = fr.box;
  var r = sv('rect', {x:b[0], y:b[1], width:b[2] - b[0], height:b[3] - b[1], rx:16, class:'frame ' + fr.g + (fr.dl ? ' dl' : '')}, gFrame);
  fr.p.forEach(function(id){ (edgesOf[id] = edgesOf[id] || []); });
});
var RANK = {possible:0, probable:1, proven:2};
var HYPO = {same:1, kin:1, sib:1, plink:1};
L.paths.map(function(e, i){ return [e, i]; }).sort(function(a, b){
  var ea = a[0], eb = b[0];
  var ka = (HYPO[ea.t] ? 0 : 10) + (RANK[ea.g] || 0) + (ea.dl ? 20 : 0), kb = (HYPO[eb.t] ? 0 : 10) + (RANK[eb.g] || 0) + (eb.dl ? 20 : 0);
  return ka - kb || a[1] - b[1];
}).forEach(function(pair){
  var e = pair[0], el;
  if(e.ring) el = sv('circle', {cx:e.ring[0], cy:e.ring[1], r:7, class:'ring ' + e.g + ' ' + (e.t || '')}, gEdge);
  else el = sv('path', {d:e.d, class:'e ' + e.g + ' ' + e.t + (e.dl ? ' dl' : '') + (e.alt ? ' alt' : '') + (e.far ? ' far' : '')}, e.dl ? gDl : (HYPO[e.t] && (e.t === 'same' || e.t === 'kin') ? gX : gEdge));
  e.el = el;
  (e.p || []).forEach(function(id){ if(id) (edgesOf[id] = edgesOf[id] || []).push(el); });
});
L.xlinks.forEach(function(x){
  var l = T.l[x.i];
  if(!l) return;
  var stroke = null, far = false;
  L.paths.forEach(function(e){ if(e.i === x.i && e.el && e.el.tagName === 'path'){ stroke = e.el; far = !!e.far; } });
  if(far) return;
  var hit = sv('path', {d:x.d, class:'xhit'}, gX);
  var g = sv('g', {class:'xm', transform:'translate(' + x.mid[0] + ' ' + x.mid[1] + ')'}, gXm);
  sv('circle', {r:12}, g);
  var tx = sv('text', {}, g);
  tx.textContent = ({'same?':'≈', 'sibling?':'sib', 'parent?':'par', 'kin?':'kin'}[l.kind] || '?');
  if(tx.textContent.length > 1) tx.setAttribute('style', 'font-size:9px');
  function tip(ev){ if(stroke) stroke.classList.add('hl'); showTip(l.grade + ' · ' + kindText(l, l.a) + ' — ' + l.reason, ev); }
  function untip(){ if(stroke) stroke.classList.remove('hl'); hideTip(); }
  [hit, g].forEach(function(el){
    el.addEventListener('pointerenter', tip);
    el.addEventListener('pointerleave', untip);
    el.addEventListener('click', function(ev){ ev.stopPropagation(); if(!moved) showLink(x.i); });
  });
  if(stroke){ (edgesOf[l.a] = edgesOf[l.a] || []).push(stroke); (edgesOf[l.b] = edgesOf[l.b] || []).push(stroke); }
});
var cardEl = {};
var frag = document.createDocumentFragment();
var MEASURE = /[?&]measure=1/.test(location.search);
function evLine(lab, ev){
  if(!ev) return '';
  var i = ev.indexOf('@'), d = ev, pl = '';
  if(i >= 0){ d = ev.slice(0, i).trim(); pl = ev.slice(i + 1).trim(); }
  var m = /^(c\.|bef\.|aft\.)?(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?(.*)$/.exec(d);
  if(m) d = (m[1] ? m[1] + ' ' : '') + (m[4] ? parseInt(m[4], 10) + ' ' : '') + (m[3] ? MON[parseInt(m[3], 10) - 1] + ' ' : '') + m[2] + (m[5] || '');
  return '<div class="ev"><span class="lb">' + lab + '</span><span class="tx">' + esc(d) + (pl ? '<span class="pl">' + esc(pl) + '</span>' : '') + '</span></div>';
}
function keyFact(p){
  var L0 = p.life || [], pri = ['accomplishment','military','migration','property','residence','guild','education','event','hardship','newspaper','religion','other','family'];
  var best = null, bk = 1e9;
  L0.forEach(function(f){ var v = f.value || ''; if(!v || v.length > 120) return; var k = pri.indexOf(f.typ); if(k < 0) return; if(k < bk){ bk = k; best = f; } });
  return best;
}
function cardHTML(p){
  var h = '';
  if(p.fph && !p.red) h += '<img class="ph" src="' + esc(recUrl(p.fph)) + '" alt="" loading="lazy" decoding="async">';
  h += '<div class="nm">' + esc(p.n) + '</div>';
  if(p.red){ h += '<div class="pv">Possibly living · details withheld</div>'; return h; }
  if(p.v) h += '<div class="vr">' + esc(p.v) + '</div>';
  var evs = '';
  if(p.b) evs += evLine('b.', p.b); else if(p.bp) evs += evLine('bp.', p.bp);
  if(p.b && p.bp && !yr(p.b)) evs += evLine('bp.', p.bp);
  if(p.d) evs += evLine('d.', p.d); else if(p.bu) evs += evLine('bur.', p.bu);
  if(evs) h += '<div class="evs">' + evs + '</div>';
  if(p.occ) h += '<div class="oc">' + esc(p.occ) + '</div>';
  var kf = keyFact(p);
  if(kf) h += '<div class="kf">' + esc(kf.value) + '</div>';
  var ft = [];
  var ns = p.ns || 0;
  if(ns) ft.push('<span class="sc"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/></svg>' + ns + (ns === 1 ? ' source' : ' sources') + '</span>');
  if(p.cand) ft.push('<span class="cd">candidate ancestor</span>');
  if(p.dir) ft.push('<span class="dlt">direct line</span>');
  else if(p.sp) ft.push('<span class="dlt hyp">best-guess line</span>');
  if(ft.length) h += '<div class="ft">' + ft.join('') + '</div>';
  return h;
}
T.p.forEach(function(p){
  var d = document.createElement('div');
  d.className = 'card ' + (p.sx === 'M' ? 'm' : p.sx === 'F' ? 'f' : 'u') + (p.dir ? ' dl' : '') + (p.cand ? ' cand' : '') + (p.sp ? ' sp' : '') + (p.tw ? ' tw-' + p.tw : '') + (p.red ? ' red' : '') + (p.fph && !p.red ? ' hasph' : '');
  var ch = p.h || H;
  d.style.left = (p.x - W / 2) + 'px'; d.style.top = (p.y - ch / 2) + 'px'; d.style.width = W + 'px';
  if(!MEASURE) d.style.minHeight = ch + 'px';
  d.dataset.id = p.id;
  d.innerHTML = cardHTML(p);
  cardEl[p.id] = d; frag.appendChild(d);
});
(L.marrs || []).forEach(function(m){
  var d = document.createElement('div');
  var txt = '';
  if(m.ord) txt += '<span class="o">' + esc(m.ord) + '</span>';
  if(m.date || m.place) txt += '<svg class="k" viewBox="0 0 20 12" width="20" height="12" aria-label="married"><circle cx="7" cy="6" r="4.6"/><circle cx="13" cy="6" r="4.6"/></svg>' + (m.date ? '<b>' + esc(m.date) + '</b>' : '') + (m.place ? (m.date ? ' · ' : '') + esc(m.place) : '');
  else if(!m.ord) txt = '<svg class="k" viewBox="0 0 20 12" width="20" height="12" aria-label="married"><circle cx="7" cy="6" r="4.6"/><circle cx="13" cy="6" r="4.6"/></svg>';
  else txt += '<svg class="k" viewBox="0 0 20 12" width="20" height="12" aria-label="married"><circle cx="7" cy="6" r="4.6"/><circle cx="13" cy="6" r="4.6"/></svg>';
  if(m.g !== 'proven') txt += '<span class="g">' + m.g + ' marriage</span>';
  d.className = 'mpill ' + m.g + (m.dl ? ' dl' : '') + (!m.ord && !m.date && !m.place && m.g === 'proven' ? ' dot' : '');
  d.style.left = m.x + 'px'; d.style.top = m.y + 'px';
  d.innerHTML = txt;
  frag.appendChild(d);
});
(L.idents || []).forEach(function(m){
  var l = T.l[m.i]; if(!l) return;
  var d = document.createElement('div');
  d.className = 'ipill ' + m.g + (m.dl ? ' dl' : '');
  d.style.left = m.x + 'px'; d.style.top = m.y + 'px';
  d.innerHTML = '<b>≈</b> ' + (m.g === 'proven' ? 'same person' : m.g === 'probable' ? 'probably the same person' : 'possibly the same person');
  d.title = l.reason;
  d.dataset.i = m.i;
  d.addEventListener('pointerenter', function(ev){ showTip(l.grade + ' · ' + l.reason, ev); });
  d.addEventListener('pointerleave', hideTip);
  (edgesOf[m.a] = edgesOf[m.a] || []); (edgesOf[m.b] = edgesOf[m.b] || []);
  frag.appendChild(d);
});
cardsEl.appendChild(frag);

// ---------------------------------------------------------------- camera
var cam = {x:0, y:0, s:0.5}, MINS = 0.02, MAXS = 2.4;
var DBG = window.__dbg || {};
var dirty = false, lastApply = 0, rasterTimer = 0, anim = null, inertia = null;
function vw(){ return window.innerWidth; } function vh(){ return window.innerHeight; }
function panelW(){ return ($('panel').classList.contains('open') && vw() > 760) ? 424 : 0; }
function request(){ if(!dirty){ dirty = true; requestAnimationFrame(frame); } }
function frame(t){
  dirty = false;
  if(anim){ stepAnim(t); }
  if(inertia){ stepInertia(t); }
  world.style.transform = 'translate3d(' + cam.x.toFixed(2) + 'px,' + cam.y.toFixed(2) + 'px,0) scale(' + cam.s.toFixed(5) + ')';
  if(!DBG.noOverlay) updateOverlays();
  if(!moving){ moving = true; if(DBG.wc) world.style.willChange = 'transform'; }
  clearTimeout(rasterTimer); rasterTimer = setTimeout(settle, 160);
  if(anim || inertia) request();
}
var moving = false;
function settle(){ // no will-change while resting: measured smoother zoom and always-crisp text
  if(anim || inertia || ptrs.size){ rasterTimer = setTimeout(settle, 160); return; }
  moving = false; world.style.willChange = 'auto';
}
function zoomAt(cx, cy, factor){
  var ns = Math.max(MINS, Math.min(MAXS, cam.s * factor)); factor = ns / cam.s;
  cam.x = cx - (cx - cam.x) * factor; cam.y = cy - (cy - cam.y) * factor; cam.s = ns; request();
}
function stopMotion(){ anim = null; inertia = null; }
// smooth (animated) zoom for mouse wheel / buttons / keys
var zTarget = null;
function smoothZoom(cx, cy, factor){
  var base = anim && anim.kind === 'zoom' ? anim.s1 : cam.s;
  var s1 = Math.max(MINS, Math.min(MAXS, base * factor));
  var wx = (cx - cam.x) / cam.s, wy = (cy - cam.y) / cam.s;
  anim = {kind:'zoom', t0:performance.now(), dur:220, s0:cam.s, s1:s1, cx:cx, cy:cy, wx:wx, wy:wy}; request();
}
function flyTo(wx, wy, s1, dur){
  stopMotion();
  var s0 = cam.s, c0x = (vw() / 2 - panelW() / 2 - cam.x) / cam.s, c0y = (vh() / 2 - cam.y) / cam.s;
  anim = {kind:'fly', t0:performance.now(), dur:dur || 650, s0:s0, s1:Math.max(MINS, Math.min(MAXS, s1)), c0x:c0x, c0y:c0y, c1x:wx, c1y:wy}; request();
}
function ease(t){ return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
function stepAnim(t){
  var a = anim, k = Math.min(1, (t - a.t0) / a.dur), e = ease(k);
  if(a.kind === 'zoom'){
    var s = a.s0 * Math.pow(a.s1 / a.s0, 1 - Math.pow(1 - k, 3));
    cam.s = s; cam.x = a.cx - a.wx * s; cam.y = a.cy - a.wy * s;
  } else {
    var ls = Math.log(a.s0) + (Math.log(a.s1) - Math.log(a.s0)) * e;
    // gentle zoom-out in the middle of long flights
    var dist = Math.hypot(a.c1x - a.c0x, a.c1y - a.c0y) * Math.min(a.s0, a.s1);
    var bump = dist > vw() * 1.2 ? Math.log(Math.min(1, vw() * 1.2 / dist)) * Math.sin(Math.PI * e) : 0;
    cam.s = Math.exp(ls + bump);
    var cx = a.c0x + (a.c1x - a.c0x) * e, cy = a.c0y + (a.c1y - a.c0y) * e;
    cam.x = vw() / 2 - panelW() / 2 - cx * cam.s; cam.y = vh() / 2 - cy * cam.s;
  }
  if(k >= 1) anim = null;
}
function stepInertia(t){
  var i = inertia, dt = Math.min(40, t - (i.t || t)); i.t = t;
  cam.x += i.vx * dt; cam.y += i.vy * dt;
  var f = Math.pow(0.94, dt / 16.7); i.vx *= f; i.vy *= f;
  if(Math.abs(i.vx) < 0.01 && Math.abs(i.vy) < 0.01) inertia = null;
}
function fitBox(x0, y0, x1, y1, pad, maxS, dur){
  pad = pad == null ? 60 : pad;
  var w = vw() - panelW() - 2 * pad - 60, h = vh() - 2 * pad - 70;
  var s = Math.min(w / Math.max(1, x1 - x0), h / Math.max(1, y1 - y0), maxS || 1.2);
  if(dur === 0){
    cam.s = Math.max(MINS, Math.min(MAXS, s)); cam.x = (vw() - panelW()) / 2 + 30 - (x0 + x1) / 2 * cam.s; cam.y = vh() / 2 + 35 - (y0 + y1) / 2 * cam.s; request();
  } else flyTo((x0 + x1) / 2 - 30 / s, (y0 + y1) / 2 - 35 / s, s, dur);
}
function boxOf(ids){
  var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  ids.forEach(function(id){ var p = P[id], h2 = (p.h || H) / 2; x0 = Math.min(x0, p.x - W / 2); x1 = Math.max(x1, p.x + W / 2); y0 = Math.min(y0, p.y - h2); y1 = Math.max(y1, p.y + h2); });
  return [x0, y0, x1, y1];
}
function fitAll(dur){ var r = L.regions.map(function(r){ return r.rect; }); fitBox(Math.min.apply(0, r.map(function(b){return b[0];})), Math.min.apply(0, r.map(function(b){return b[1];})), Math.max.apply(0, r.map(function(b){return b[2];})), Math.max.apply(0, r.map(function(b){return b[3];})), 30, 1, dur); }
function fitMain(dur){ var r = L.regions[0].rect; fitBox(r[0], r[1], r[2], r[3], 20, 1, dur); }

// ---------------------------------------------------------------- input: wheel / trackpad / gestures / pointers
function isMouseWheel(e){
  if(e.deltaMode === 1 || e.deltaMode === 2) return true;
  return e.deltaX === 0 && Math.abs(e.deltaY) >= 50 && Math.abs(e.deltaY % 1) < 1e-6 && !e.shiftKey;
}
vp.addEventListener('wheel', function(e){
  e.preventDefault(); inertia = null; if(anim && anim.kind === 'fly') anim = null;
  hideTip();
  if(e.ctrlKey || e.metaKey){ // trackpad pinch (and ctrl/cmd + wheel)
    var dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    if(anim) anim = null;
    zoomAt(e.clientX, e.clientY, Math.exp(-dy * 0.0095));
  } else if(isMouseWheel(e)){
    smoothZoom(e.clientX, e.clientY, e.deltaY < 0 ? 1.28 : 1 / 1.28);
  } else {                   // two-finger scroll pans (OS supplies momentum)
    if(anim) anim = null;
    var dx = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX, dy2 = e.shiftKey && !e.deltaX ? 0 : e.deltaY;
    cam.x -= dx; cam.y -= dy2; request();
  }
}, {passive:false});
// Safari trackpad pinch
var gs0 = 1;
vp.addEventListener('gesturestart', function(e){ e.preventDefault(); gs0 = cam.s; });
vp.addEventListener('gesturechange', function(e){ e.preventDefault(); zoomAt(e.clientX, e.clientY, gs0 * e.scale / cam.s); });
vp.addEventListener('gestureend', function(e){ e.preventDefault(); });
var ptrs = new Map(), moved = false, downAt = null, samples = [], pinch0 = null;
vp.addEventListener('pointerdown', function(e){
  if(e.button !== 0 && e.pointerType === 'mouse') return;
  vp.setPointerCapture(e.pointerId); stopMotion();
  ptrs.set(e.pointerId, {x:e.clientX, y:e.clientY});
  if(ptrs.size === 1){ moved = false; downAt = {x:e.clientX, y:e.clientY, target:e.target}; samples = [{x:e.clientX, y:e.clientY, t:performance.now()}]; }
  if(ptrs.size === 2){ pinch0 = pinchState(); moved = true; }
});
function pinchState(){ var a = Array.from(ptrs.values()); return {d:Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), mx:(a[0].x + a[1].x) / 2, my:(a[0].y + a[1].y) / 2}; }
vp.addEventListener('pointermove', function(e){
  if(!ptrs.has(e.pointerId)) return;
  var prev = ptrs.get(e.pointerId); ptrs.set(e.pointerId, {x:e.clientX, y:e.clientY});
  if(ptrs.size === 1){
    if(!moved && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 5){ moved = true; vp.classList.add('panning'); hideTip(); }
    if(moved){ cam.x += e.clientX - prev.x; cam.y += e.clientY - prev.y; request(); }
    samples.push({x:e.clientX, y:e.clientY, t:performance.now()}); if(samples.length > 6) samples.shift();
  } else if(ptrs.size === 2 && pinch0){
    var st = pinchState();
    cam.x += st.mx - pinch0.mx; cam.y += st.my - pinch0.my;
    zoomAt(st.mx, st.my, st.d / Math.max(1, pinch0.d));
    pinch0 = st;
  }
});
function endPtr(e){
  if(!ptrs.has(e.pointerId)) return;
  ptrs.delete(e.pointerId);
  if(ptrs.size === 1){ pinch0 = null; var a = Array.from(ptrs.values())[0]; samples = [{x:a.x, y:a.y, t:performance.now()}]; return; }
  if(ptrs.size === 0){
    vp.classList.remove('panning');
    if(!moved && downAt){
      var c = downAt.target.closest && downAt.target.closest('.card');
      var ip = downAt.target.closest && downAt.target.closest('.ipill');
      if(ip){ clearSel(); showLink(+ip.dataset.i); }
      else if(c) select(c.dataset.id, false);
      else if(!(downAt.target.closest && downAt.target.closest('.xm,.xhit'))) { clearSel(); }
    } else if(samples.length > 1){
      var a0 = samples[0], a1 = samples[samples.length - 1], dt = a1.t - a0.t;
      if(dt > 0 && performance.now() - a1.t < 80){ inertia = {vx:(a1.x - a0.x) / dt, vy:(a1.y - a0.y) / dt, t:0}; if(Math.hypot(inertia.vx, inertia.vy) < 0.05) inertia = null; else request(); }
    }
    setTimeout(function(){ moved = false; }, 0);
  }
}
vp.addEventListener('pointerup', endPtr); vp.addEventListener('pointercancel', endPtr);
window.addEventListener('keydown', function(e){
  if(e.target.tagName === 'INPUT'){ if(e.key === 'Escape'){ e.target.blur(); $('results').style.display = 'none'; } return; }
  var cx = (vw() - panelW()) / 2, cy = vh() / 2;
  if((e.key === '!' || (e.code === 'Digit1' && e.shiftKey))){ fitAll(); e.preventDefault(); }
  else if(e.key === '+' || e.key === '='){ smoothZoom(cx, cy, 1.4); }
  else if(e.key === '-' || e.key === '_'){ smoothZoom(cx, cy, 1 / 1.4); }
  else if(e.key === 'f' || e.key === 'F' || (e.code === 'Digit2' && e.shiftKey)){ if(selId) focusPerson(selId, true); else fitMain(); }
  else if(e.key === '/'){ e.preventDefault(); $('q').focus(); }
  else if(e.key === 'Escape'){ clearSel(); closePanel(); if(directOn) toggleDirect(); }
  else if(e.key === '0' && (e.metaKey || e.ctrlKey)){ e.preventDefault(); smoothZoom(cx, cy, 1 / cam.s); }
  else if(e.key.indexOf('Arrow') === 0){ var d = 120; cam.x += e.key === 'ArrowLeft' ? d : e.key === 'ArrowRight' ? -d : 0; cam.y += e.key === 'ArrowUp' ? d : e.key === 'ArrowDown' ? -d : 0; request(); }
});
window.addEventListener('resize', function(){ buildMini(); request(); });

// ---------------------------------------------------------------- overlays: ruler, region labels, minimap, zoom %
var ruler = $('ruler'), rulerEls = [], simonRow = L.simonRow;
L.ruler.forEach(function(r){
  var d = document.createElement('div'); d.className = 't' + (r.row === simonRow ? ' simon' : '');
  var g = r.row - simonRow;
  d.innerHTML = (r.year - 15) + '–' + String(r.year + 14).slice(-2) + '<small>' + (g === 0 ? "Simon · Gen 0" : 'Gen ' + (g > 0 ? '+' : '−') + Math.abs(g)) + '</small>';
  ruler.appendChild(d); rulerEls.push(d);
});
var rl = $('rlabels'), rlEls = L.regions.map(function(r){ var d = document.createElement('div'); d.innerHTML = esc(r.short) + '<small>' + r.n + '</small>'; rl.appendChild(d); return d; });
var zPct = $('zPct'), rlW = {}, rlOrder = L.regions.map(function(r, i){ return i; }).sort(function(a, b){ return (L.regions[a].code === 'MAIN' ? -1e6 : 0) - (L.regions[b].code === 'MAIN' ? -1e6 : 0) || L.regions[b].n - L.regions[a].n; });
function nearShelf(){ var cy = (vh() / 2 - cam.y) / cam.s, best = 0, bd = 1e18; L.shelves.forEach(function(sh, i){ var m = (sh.box[1] + sh.box[3]) / 2, d = Math.abs(m - cy); if(d < bd){ bd = d; best = i; } }); return best; }
function updateOverlays(){
  var s = cam.s, H0 = vh();
  var step = s * L.rowh < 34 ? Math.ceil(34 / (s * L.rowh)) : 1;
  for(var i = 0; i < rulerEls.length; i++){
    var r = L.ruler[i], y = r.y * s + cam.y, el = rulerEls[i];
    var show = y > 70 && y < H0 - 10 && ((r.row - simonRow) % step === 0) && (s > 0.12 || r.shelf === nearShelf());
    if(show){ el.style.display = ''; el.style.transform = 'translateY(' + y.toFixed(1) + 'px) translateY(-50%)'; } else el.style.display = 'none';
  }
  var showRL = s < 0.3;
  rl.style.display = showRL ? '' : 'none';
  if(showRL){
    var boxes = [];
    rlOrder.forEach(function(i){
      var r = L.regions[i], x = (r.rect[0] + r.rect[2]) / 2 * s + cam.x, y = r.rect[1] * s + cam.y - 4;
      var w = rlW[i] || (rlW[i] = rlEls[i].offsetWidth || 120), bx = [x - w / 2 - 6, y - 22, x + w / 2 + 6, y];
      var ok = x > -200 && x < vw() + 200 && y > 60 && y < H0 && !boxes.some(function(b){ return bx[0] < b[2] && b[0] < bx[2] && bx[1] < b[3] && b[1] < bx[3]; });
      if(ok){ boxes.push(bx); rlEls[i].style.left = x + 'px'; rlEls[i].style.top = y + 'px'; }
      rlEls[i].style.visibility = ok ? 'visible' : 'hidden';
    });
  }
  zPct.textContent = Math.round(s * 100) + '%';
  drawMiniView();
}
// minimap
var mc = $('miniC'), mctx = mc.getContext('2d'), mbase = null, MW = 0, MH = 0, mk = 1, mox = 0, moy = 0;
var WB = (function(){ var r = L.regions.map(function(r){ return r.rect; }); return [Math.min.apply(0, r.map(function(b){return b[0];})) - 100, Math.min.apply(0, r.map(function(b){return b[1];})) - 100, Math.max.apply(0, r.map(function(b){return b[2];})) + 100, Math.max.apply(0, r.map(function(b){return b[3];})) + 100]; })();
function cssv(n){ return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }
function buildMini(){
  MW = vw() < 760 ? 150 : 236; mk = MW / (WB[2] - WB[0]); MH = Math.round((WB[3] - WB[1]) * mk);
  var dpr = window.devicePixelRatio || 1;
  mc.width = MW * dpr; mc.height = MH * dpr; mc.style.width = MW + 'px'; mc.style.height = MH + 'px';
  mbase = document.createElement('canvas'); mbase.width = mc.width; mbase.height = mc.height;
  var c = mbase.getContext('2d'); c.scale(dpr, dpr);
  c.fillStyle = cssv('--bg2'); c.fillRect(0, 0, MW, MH);
  L.regions.forEach(function(r){ c.fillStyle = r.code === 'MAIN' ? cssv('--accent-soft') : cssv('--card'); var b = r.rect; c.globalAlpha = .9; c.fillRect((b[0] - WB[0]) * mk, (b[1] - WB[1]) * mk, (b[2] - b[0]) * mk, (b[3] - b[1]) * mk); });
  c.globalAlpha = 1;
  T.p.forEach(function(p){ c.fillStyle = p.dir ? cssv('--accent') : cssv('--line'); c.fillRect((p.x - W / 2 - WB[0]) * mk, (p.y - (p.h || H) / 2 - WB[1]) * mk, Math.max(1, W * mk), Math.max(1, (p.h || H) * mk)); });
  mctx.setTransform(1, 0, 0, 1, 0, 0); drawMiniView();
}
function drawMiniView(){
  if(!mbase) return;
  var dpr = window.devicePixelRatio || 1;
  mctx.setTransform(1, 0, 0, 1, 0, 0); mctx.clearRect(0, 0, mc.width, mc.height); mctx.drawImage(mbase, 0, 0);
  mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  var x0 = (-cam.x / cam.s - WB[0]) * mk, y0 = (-cam.y / cam.s - WB[1]) * mk, w = vw() / cam.s * mk, h = vh() / cam.s * mk;
  mctx.strokeStyle = cssv('--accent'); mctx.lineWidth = 1.5; mctx.fillStyle = 'rgba(196,85,43,.08)';
  mctx.fillRect(x0, y0, w, h); mctx.strokeRect(x0, y0, w, h);
}
function miniJump(e){
  var r = mc.getBoundingClientRect(), wx = (e.clientX - r.left) / mk + WB[0], wy = (e.clientY - r.top) / mk + WB[1];
  stopMotion(); cam.x = vw() / 2 - wx * cam.s; cam.y = vh() / 2 - wy * cam.s; request();
}
var miniDrag = false;
mc.addEventListener('pointerdown', function(e){ miniDrag = true; mc.setPointerCapture(e.pointerId); miniJump(e); e.stopPropagation(); });
mc.addEventListener('pointermove', function(e){ if(miniDrag) miniJump(e); });
mc.addEventListener('pointerup', function(){ miniDrag = false; });
$('zIn').onclick = function(){ smoothZoom((vw() - panelW()) / 2, vh() / 2, 1.4); };
$('zOut').onclick = function(){ smoothZoom((vw() - panelW()) / 2, vh() / 2, 1 / 1.4); };

// ---------------------------------------------------------------- tooltip
var tip = $('tip');
function showTip(txt, e){ tip.textContent = txt; tip.style.display = 'block'; var x = Math.min(e.clientX + 14, vw() - 340), y = Math.min(e.clientY + 16, vh() - 80); tip.style.left = x + 'px'; tip.style.top = y + 'px'; }
function hideTip(){ tip.style.display = 'none'; }

// ---------------------------------------------------------------- selection & details panel
var selId = null, hlEls = [], relCards = [];
function plink(id){ var p = P[id]; if(!p) return ''; return '<a class="p" data-id="' + id + '">' + esc(p.n) + '</a>' + (years(p) && !p.red ? '<span class="yrs">' + esc(years(p)) + '</span>' : (p.red ? '<span class="yrs">private</span>' : '')); }
function gtag(g){ return '<span class="tag ' + g + '">' + g + '</span>'; }
function kindText(l, me){
  if(l.kind === 'parent?') return l.a === me ? 'may be a parent of' : 'may be a child of';
  return ({'same?':'may be the same person as', 'sibling?':'may be a sibling of', 'kin?':'may be related to'})[l.kind] || 'may be connected to';
}
function clearSel(){
  if(selId && cardEl[selId]) cardEl[selId].classList.remove('sel');
  hlEls.forEach(function(e){ e.classList.remove('hl'); }); relCards.forEach(function(c){ c.classList.remove('rel'); });
  hlEls = []; relCards = []; selId = null;
}
function related(id){
  var out = {};
  (parentsOf[id] || []).forEach(function(r){ [r.f.h, r.f.w].forEach(function(x){ if(x) out[x] = 1; }); });
  (famsOf[id] || []).forEach(function(f){ [f.h, f.w].forEach(function(x){ if(x && x !== id) out[x] = 1; }); f.k.forEach(function(k){ out[k[0]] = 1; }); });
  (linksOf[id] || []).forEach(function(l){ out[l.a === id ? l.b : l.a] = 1; });
  return Object.keys(out);
}
function select(id, fly){
  clearSel(); selId = id;
  var c = cardEl[id]; c.classList.add('sel');
  hlEls = edgesOf[id] || []; hlEls.forEach(function(e){ e.classList.add('hl'); });
  relCards = related(id).map(function(r){ return cardEl[r]; }).filter(Boolean); relCards.forEach(function(r){ r.classList.add('rel'); });
  showPerson(id);
  if(fly) focusPerson(id);
  try{ history.replaceState(null, '', '#p=' + id); }catch(e){}
}
function focusPerson(id, fit){
  var p = P[id];
  if(fit){ var b = boxOf([id].concat(related(id))); fitBox(b[0], b[1], b[2], b[3], 80, 1.1); }
  else flyTo(p.x, p.y, Math.max(0.9, Math.min(cam.s, 1.25)), 700);
}
function showPerson(id){
  var p = P[id], h = '';
  h += '<h2>' + esc(p.n) + '</h2>';
  if(p.v) h += '<div class="var">' + esc(p.v) + '</div>';
  h += '<div class="tags">' + (p.dir ? '<span class="tag dl">Simon\'s direct line</span>' : '') + (p.cand ? '<span class="tag possible">candidate ancestor · unproven</span>' : '') +
       (p.red ? '<span class="tag">possibly living · name only</span>' : '') + '<span class="tag">' + esc(CL[p.cl].short) + '</span></div>';
  if(p.red){ h += '<p style="color:var(--ink2)">This person may be living, so only the name is shown on this public page.</p>'; }
  else {
    var rows = [['Born', p.b], ['Baptised', p.bp], ['Died', p.d], ['Buried', p.bu]].filter(function(r){ return r[1]; });
    var facts = p.life || [], photos = p.photos || [];
    if(rows.length || p.occ || facts.length || photos.length){
      h += '<h4>Life</h4>';
      if(rows.length || p.occ){
        h += '<dl>';
        rows.forEach(function(r){ h += '<dt>' + r[0] + '</dt><dd>' + fmtEv(r[1]) + '</dd>'; });
        if(p.occ) h += '<dt>Occupation</dt><dd>' + esc(p.occ) + '</dd>';
        h += '</dl>';
      }
      if(facts.length){
        h += '<div class="facts">';
        facts.forEach(function(f){
          h += '<div class="fact">';
          h += '<div class="ft">' + esc(f.label || f.typ || '');
          if(f.date) h += '<span class="fdate">' + esc(f.date) + '</span>';
          if(f.conf && f.conf !== 'confirmed') h += ' <span class="tag ' + (f.conf === 'probable' || f.conf === 'possible' ? f.conf : '') + '">' + esc(f.conf) + '</span>';
          h += '</div>';
          if(f.value) h += '<div class="fval">' + esc(f.value) + '</div>';
          var bits = [];
          if(f.place) bits.push(esc(f.place));
          if(f.url) bits.push('<a href="' + esc(f.url) + '" target="_blank" rel="noopener noreferrer">' + (f.source ? esc(f.source) : 'Source') + '</a>');
          else if(f.source) bits.push(esc(f.source));
          if(bits.length) h += '<div class="fsrc">' + bits.join(' · ') + '</div>';
          h += '</div>';
        });
        h += '</div>';
      }
      if(photos.length){
        h += '<div class="life-photos recs">';
        photos.forEach(function(ph){
          h += '<div class="rec">';
          if(ph.title) h += '<div class="cite">' + esc(ph.title) + (ph.date ? ' · ' + esc(ph.date) : '') + '</div>';
          if(ph.img){
            h += '<figure data-full="' + esc(recUrl(ph.img)) + '"><img src="' + esc(recUrl(ph.th || ph.img)) + '" alt="" loading="lazy" decoding="async"></figure>';
            h += '<div class="cap">Click the image to enlarge</div>';
          }
          if(ph.cred || ph.src) h += '<div class="cap">' + esc(ph.cred || ph.src) + '</div>';
          if(ph.url) h += '<div style="margin-top:4px"><a href="' + esc(ph.url) + '" target="_blank" rel="noopener noreferrer">Open source</a></div>';
          h += '</div>';
        });
        h += '</div>';
      }
    }
    h += '<h4>Source</h4><div class="src">' + esc(p.src || '—') + '</div>';
    if(p.note) h += '<div class="note">' + esc(p.note) + '</div>';
    if(p.recs && p.recs.length){
      h += '<h4>Records</h4><div class="recs">';
      p.recs.forEach(function(r){
        h += '<div class="rec">';
        h += '<div class="cite">' + esc(r.cite || [r.typ, r.date, r.src].filter(Boolean).join(' · ')) + '</div>';
        if(r.url) h += '<div style="margin-top:4px"><a href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer">Open source</a></div>';
        if(r.img){
          h += '<figure data-full="' + esc(recUrl(r.img)) + '"><img src="' + esc(recUrl(r.th || r.img)) + '" alt="" loading="lazy" decoding="async"></figure>';
          h += '<div class="cap">Click the image to enlarge</div>';
        }
        h += '</div>';
      });
      h += '</div>';
    }
  }
  var par = parentsOf[id] || [];
  if(par.length){
    h += '<h4>Parents</h4>';
    par.forEach(function(r){ var f = r.f, ps = []; if(f.h) ps.push(plink(f.h)); if(f.w) ps.push(plink(f.w));
      h += '<div class="rel">' + ps.join('<br>') + '<div style="margin-top:5px">' + gtag(r.g) + '</div>' + (r.why ? '<div class="why">' + esc(r.why) + '</div>' : '') + '</div>'; });
  }
  var fs = famsOf[id] || [];
  if(fs.length){
    h += '<h4>' + (fs.length > 1 ? 'Marriages' : 'Marriage') + ' &amp; children</h4>';
    fs.forEach(function(f){
      var sp = f.h === id ? f.w : f.h;
      h += '<div class="rel">' + (sp ? plink(sp) + ' ' + gtag(f.mg) : '<span style="color:var(--mute)">Spouse unknown</span>');
      if(f.m && !f.mr) h += '<div style="margin-top:4px;color:var(--ink2)">Married ' + fmtEv(f.m) + '</div>';
      if(f.ms && !f.mr) h += '<div style="font-size:12.5px;color:var(--mute);margin-top:2px">' + esc(f.ms) + '</div>';
      if(f.note && !f.mr) h += '<div class="note">' + esc(f.note) + '</div>';
      if(f.k.length){ h += '<div class="kids">'; f.k.forEach(function(k){ h += '<div>' + plink(k[0]) + (k[1] !== 'proven' ? ' ' + gtag(k[1]) : '') + (k[2] && k[1] === 'possible' ? '<div class="why">' + esc(k[2]) + '</div>' : '') + '</div>'; }); h += '</div>'; }
      h += '</div>';
    });
  }
  var ls = linksOf[id] || [];
  if(ls.length){
    h += '<h4>Hypotheses</h4>';
    ls.forEach(function(l){ var o = l.a === id ? l.b : l.a; h += '<div class="rel"><span style="color:var(--ink2)">' + kindText(l, id).replace(/^./, function(c){ return c.toUpperCase(); }) + '</span> ' + plink(o) + ' ' + gtag(l.grade) + '<div class="why">' + esc(l.reason) + '</div></div>'; });
  }
  openPanel(h);
}
function showLink(i){
  var l = T.l[i];
  openPanel('<h2>Hypothesis</h2><div class="tags">' + gtag(l.grade) + '</div><div class="rel">' + plink(l.a) + '<div style="color:var(--ink2);margin:4px 0">' + kindText(l, l.a) + '</div>' + plink(l.b) + '</div><h4>Reasoning</h4><div class="src">' + esc(l.reason) + '</div>');
}
function openPanel(h){ $('pBody').innerHTML = h; $('pBody').parentNode.scrollTop = 0; $('panel').classList.add('open'); }
function closePanel(){ $('panel').classList.remove('open'); }
$('pClose').onclick = function(){ clearSel(); closePanel(); };
$('pBody').addEventListener('click', function(e){ var a = e.target.closest('a.p'); if(a){ select(a.dataset.id, true); return; }
  var fig = e.target.closest('figure[data-full]');
  if(fig){ openLightbox(fig.getAttribute('data-full')); }
});
function recUrl(u){ return (window.TREE_PHOTOS && window.TREE_PHOTOS[u]) || u; }
function openLightbox(src){
  var box = $('lightbox'); if(!box) return;
  var img = box.querySelector('img');
  img.src = src; box.hidden = false;
}
function closeLightbox(){ var box = $('lightbox'); if(!box) return; box.hidden = true; box.querySelector('img').src = ''; }
(function(){ var box = $('lightbox'); if(!box) return;
  box.addEventListener('click', function(e){ if(e.target === box || e.target.classList.contains('lb-close')) closeLightbox(); });
  window.addEventListener('keydown', function(e){ if(e.key === 'Escape' && box && !box.hidden){ closeLightbox(); e.stopPropagation(); } });
})();

// ---------------------------------------------------------------- direct line
var directOn = false;
function toggleDirect(){
  directOn = !directOn; $('bDirect').classList.toggle('on', directOn); world.classList.toggle('focus', directOn);
  if(!directOn) return;
  var ids = T.p.filter(function(p){ return p.dir; }).map(function(p){ return p.id; });
  var b = boxOf(ids); fitBox(b[0], b[1], b[2], b[3], 40, 0.9);
  var chain = ids.map(function(id){ return P[id]; }).sort(function(a, b){ return b.y - a.y; });
  var h = '<h2>Simon\'s direct line</h2><div class="var" style="font-style:normal">Newest to oldest · the tag is the grade of the link to the parents</div><div style="margin-top:10px">';
  chain.forEach(function(p){ var g = ''; (parentsOf[p.id] || []).forEach(function(r){ if([r.f.h, r.f.w].some(function(x){ return x && P[x].dir; })) g = r.g; });
    h += '<div class="rel">' + plink(p.id) + (g ? ' ' + gtag(g) : '') + '</div>'; });
  var cands = T.p.filter(function(p){ return p.cand; });
  if(cands.length){ h += '</div><h4>Candidate earlier ancestors (unproven)</h4>'; cands.forEach(function(p){ h += '<div class="rel">' + plink(p.id) + '</div>'; }); }
  openPanel(h);
}
$('bDirect').onclick = toggleDirect;
$('bFit').onclick = function(){ fitAll(); };
$('bLegend').onclick = function(){ $('legend').classList.toggle('open'); };
$('bTheme').onclick = function(){
  var t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = t; try{ localStorage.setItem('st-theme', t); }catch(e){}
  document.querySelector('meta[name=theme-color]').content = t === 'dark' ? '#15161a' : '#f2ede2';
  buildMini();
};

// ---------------------------------------------------------------- search
var idx = T.p.map(function(p){ return {p:p, k1:fold(p.n + ' ' + (p.red ? '' : p.v || '')), k2:fold([p.b, p.bp, p.d, p.bu, p.occ, p.place, CL[p.cl].label].join(' ').replace(/[\d-]+/g, ' '))}; });
var res = $('results'), q = $('q'), act = -1;
q.addEventListener('input', function(){
  var s = fold(q.value); act = -1;
  document.querySelectorAll('.card.hit').forEach(function(c){ c.classList.remove('hit'); });
  if(s.length < 2){ res.style.display = 'none'; return; }
  var toks = s.split(' ');
  var hits = idx.filter(function(r){ return toks.every(function(t){ return r.k1.indexOf(t) >= 0 || r.k2.indexOf(t) >= 0; }); });
  hits.forEach(function(r){ r.nm = toks.every(function(t){ return r.k1.indexOf(t) >= 0; }) ? 0 : 1; });
  hits.sort(function(a, b){ return a.nm - b.nm || (b.p.dir - a.p.dir) || a.k1.indexOf(toks[0]) - b.k1.indexOf(toks[0]); });
  var h = '';
  hits.slice(0, 30).forEach(function(r){ var p = r.p;
    h += '<div class="r" data-id="' + p.id + '"><b>' + esc(p.n) + (p.v && !p.red ? '<span class="v">' + esc(p.v) + '</span>' : '') + '</b><small>' + esc(years(p)) + (years(p) ? ' · ' : '') + esc(CL[p.cl].short) + '</small></div>'; });
  if(!hits.length) h = '<div class="none">No match</div>'; else if(hits.length > 30) h += '<div class="none">+ ' + (hits.length - 30) + ' more</div>';
  res.innerHTML = h; res.style.display = 'block';
  hits.forEach(function(r){ cardEl[r.p.id].classList.add('hit'); });
});
q.addEventListener('keydown', function(e){
  var items = res.querySelectorAll('.r');
  if(e.key === 'ArrowDown') act = Math.min(items.length - 1, act + 1);
  else if(e.key === 'ArrowUp') act = Math.max(0, act - 1);
  else if(e.key === 'Enter'){ var el = items[Math.max(act, 0)]; if(el) pick(el.dataset.id); return; }
  else return;
  items.forEach(function(el, i){ el.classList.toggle('act', i === act); }); e.preventDefault();
});
res.addEventListener('click', function(e){ var r = e.target.closest('.r'); if(r) pick(r.dataset.id); });
function pick(id){
  res.style.display = 'none'; q.blur();
  document.querySelectorAll('.card.hit').forEach(function(c){ c.classList.remove('hit'); });
  if(directOn) toggleDirect();
  select(id, true);
}
document.addEventListener('pointerdown', function(e){ if(!e.target.closest('#results') && e.target !== q) res.style.display = 'none'; });

// ---------------------------------------------------------------- init
if(vw() < 760) $('q').placeholder = 'Search';
$('sub').textContent = 'one-name family tree · ' + T.meta.people + ' people';
$('about').textContent = T.meta.links + '. Built ' + T.meta.built + '. Possibly-living people are shown by name only. Dates as written in the sources; c. = circa.';
buildMini();
var m = /#p=(\w+)/.exec(location.hash);
if(m && P[m[1]]){ var p0 = P[m[1]]; cam.s = 1; cam.x = vw() / 2 - p0.x; cam.y = vh() / 2 - p0.y; request(); setTimeout(function(){ select(m[1], true); }, 60); }
else if(vw() < 760){ var dIds = T.p.filter(function(p){ return p.dir; }).map(function(p){ return p.id; }); var db = boxOf(dIds); fitBox(db[0] - 60, db[1], db[2] + 260, db[3], 10, 0.75, 0); }
else fitMain(0);
setTimeout(function(){ $('hint').style.opacity = 0; }, 6000);
window.__tree = {cam:cam, request:request, fitAll:fitAll, select:select, P:P, L:L};
})();
