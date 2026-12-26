/* SPDX-License-Identifier: Apache-2.0 */
/**
 * height-check.mjs — reads the assembly sheets of beams as the person at the bench does, from the marks on the paper alone (the open circle a row counts from, its ticks, its figures, the lines to the holes and the
 * words of the notes), and holds each figure against the holes of the model. Nothing of one-flange.js is used. For the word 'one' of sheet-says.js.
 *
 *   heightCheck({ D, G3 }) → { rowsOf(sheet) → [{ x, y0, at: [{ y, s }], ext }], check(name, x, sheets, setup, rep) → [holes looked at, those given in words] }      D: drawings.js, G3: geom.js; x: { built, marks };
 *                                         rep(name, mark, what) is called for a hole not given, a figure that is not true, and words on a word, on a line, on a circle or outside the frame
 */
export function heightCheck({ D, G3 }) {
const tb = D.KIT.textBox, near=(a, b, t)=>Math.abs(a-b)<=t;
function rowsOf(s) { const P=s.items.filter(q=>q.k==='path'&&!q.closed&&q.pts.length===2), T=s.items.filter(q=>q.k==='text'&&!q.rot), out=[];
  for (const c of s.items.filter(q=>q.k==='circle'&&near(q.r,.7,.001)&&!q.fill&&!q.hole)) { const [x, y0]=c.c, line=P.find(p=>near(p.pts[0][0], x,.01)&&near(p.pts[1][0], x,.01)&&Math.min(p.pts[0][1], p.pts[1][1])<=y0+.01&&Math.max(p.pts[0][1], p.pts[1][1])>=y0-.01&&p.w<.2&&!(p.dim)); if (!line) {out.push({bad:'no line', x, y0}); continue;}
    const ticks=P.filter(p=>near(p.w,.35,.001)&&near((p.pts[0][0]+p.pts[1][0])/2, x,.01)&&near(Math.abs(p.pts[1][0]-p.pts[0][0]),1.8,.01)).map(p=>(p.pts[0][1]+p.pts[1][1])/2).filter(y=>y>=Math.min(line.pts[0][1], line.pts[1][1])-.02&&y<=Math.max(line.pts[0][1], line.pts[1][1])+.02);
    const at=ticks.map(y=> {const lead=P.filter(p=>p.w<.2&&near(p.pts[0][1], y,.01)&&near(Math.abs(p.pts[0][0]-x),1,.01)), tx=lead.map(l=> {const [ex, ey]=l.pts[1], sg=Math.sign(ex-x); return T.find(t=>t.align===(sg>0?'left':'right')&&near(t.x, ex+sg*.5,.02)&&near(t.y+.36*t.h, ey,.02));}).find(Boolean); return {y, s:tx?.s};});
    const ext=P.filter(p=>p.w<.2&&near(p.pts[1][0], x,.01)&&near(p.pts[0][1], p.pts[1][1],.001)); out.push({x, y0, at, ext, line});}
  return out; }
const unit=(s)=>Number(s);
function check(name, x, l, setup, rep) { let n=0, words=0; const bottom=setup.heights==='bottom';
  for (const row of x.marks.assemblies) { const s=l.find(q=>q.id==='assembly:'+row.mark); if (!s) continue; const main=x.built.byId.get(row.ids[0]); if (main.type!=='beam'||x.built.forms?.of.get(main.member??main.id)?.kind==='truss') continue; const G=D.assemblyGeometry(x.built, x.marks, main.id), f=main.frame, h2=main.profile.depth/2, stacked=s.views.some(v=>v.id==='stack:F'), rows=rowsOf(s); if (!rows.length&&!/two/.test(name)) { const c=G.holes.some(h=>h.part===G.main); if (c) rep(name, row.mark,'NO ROWS'); }
    for (const r of rows) if (r.bad||r.at.some(q=>q.s===undefined&&!near(q.y, r.y0,.05))) rep(name, row.mark,'ROW WITHOUT FIGURE '+JSON.stringify(r.bad||r.at));
    const notes=l.filter(q=>q.id.startsWith('assembly:'+row.mark)).flatMap(q=>q.items.filter(t=>t.k==='text').map(t=>t.s)).join(' ').replace(/ +/g,' ');
    const vw=Object.fromEntries(s.views.map(v=>[v.id, v]));
    // every hole circle of the sheet, in the view that shows it face on
    const seenBy=(p, h)=> { const g=D.holeGeom(p, h), d=G3.sub(g.c, G3.toWorld(f,0,0,0, main.voff||0)), L=[G3.dot(d, f.x), G3.dot(d, f.u), G3.dot(d, f.v)], a=[G3.dot(g.axis, f.x), G3.dot(g.axis, f.u), G3.dot(g.axis, f.v)].map(Math.abs); return {L, a}; };
    for (const p of [main,...G.subs]) for (const h of p.holes) { const {L, a}=seenBy(p, h), k=a[1]>.99?'v':a[0]>.9999?'e':a[2]>.99&&p===main?'u':null; if (!k) { if (p===main) rep(name, row.mark,'hole at an angle'); continue; } n++;
      const want=k==='u'?null:bottom?L[2]+h2:h2-L[2], back=['C','L','LC','RHS'].includes(main.profile.kind), wu=k==='u'?(back?L[1]+main.profile.width/2:L[1]):null, val=k==='u'?wu:want;
      const views=stacked?(k==='v'?['stack:F']:k==='u'?null:Object.keys(vw).filter(q=>q.startsWith('sec'))):k==='v'?['front']:k==='u'?['top','bottom']:Object.keys(vw).filter(q=>/^(end|sec)/.test(q)); if (!views) continue;
      let ok=false, why=[];
      for (const id of views) { const v=vw[id]; if (!v) continue; const o=s.items.filter(q=>q.vw===id&&q.hole&&(q.k==='circle'||q.k==='path')); // its place on the paper by the view's own frame
        const cc=o.map(q=>q.k==='circle'?q.c:[(Math.min(...q.pts.map(r=>r[0]))+Math.max(...q.pts.map(r=>r[0])))/2, (Math.min(...q.pts.map(r=>r[1]))+Math.max(...q.pts.map(r=>r[1])))/2]);
        const [px, py]=toPaper(v, g3(f, main, L)); if (!cc.some(c=>near(c[0], px,.05)&&near(c[1], py,.05))) continue;
        for (const r of rows) { const t=r.at?.find(q=>near(q.y, py,.03)&&q.s!==undefined); if (!t) continue; const e=r.ext.find(q=>near(q.pts[0][1], py,.03)&&q.pts[0][0]!==r.x); if (!e) continue; const x0=e.pts[0][0], far=Math.abs(x0-px), from=cc.find(c=>near(c[1], py,.03)&&Math.abs(Math.abs(c[0]-x0))<h.d/2/1+3&&Math.abs(c[0]-x0)<4+1e-9||false); // it starts at a hole at this height of the same group
          const rr=4+(o[0]?.r?Math.max(...o.map(q=>q.r||0)):0), grp=far<rr||cc.some(c=>near(c[1], py,.03)&&Math.abs(c[0]-x0)<rr&&Math.abs(c[0]-px)*(scaleX(v))<800); if (!grp) continue; if (near(unit(t.s), Math.abs(val),.51)) ok=true; else why.push(t.s+' for '+val.toFixed(1)); } }
      if (why.length) rep(name, row.mark,'WRONG FIGURE '+why.join('; '));
      if (!ok) { const xs=Math.round(L[0]-G.ext[0][0]), hs=Math.round(Math.abs(val)), m=[...notes.matchAll(/(?:Holes(?: in the flange)?|holes|Agujeros(?: del patín)?|agujeros) (?:at|en) ([\d, ]+): (?:a )?([^.]+)/g)].some(q=>q[1].split(',').map(Number).includes(xs)&&[...q[2].matchAll(/\d+/g)].map(Number).includes(hs)); if (m) words++; else if (k==='e'||p!==main) { const own=/own drawing|on its own|propio plano|en su propio/.test(notes); rep(name, row.mark, (own?'(on its plate) ':'')+'PLATE HOLE NOT GIVEN '+k+' '+L.map(Math.round)+' '+p.profileName); } else rep(name, row.mark,'NOT GIVEN '+k+' '+L.map(Math.round)); }
      if (p===main&&k!=='e') { const xs=String(Math.round(L[0]-(stacked?0:G.ext[0][0]))); if (!s.items.some(q=>q.k==='text'&&q.rot&&q.s===xs)) rep(name, row.mark,'NO DISTANCE ALONG '+xs); }
    }
    // nothing on anything: the rows' words against every other word, line and circle; and inside
    const mine=new Set(rows.flatMap(r=>(r.at||[]).filter(q=>q.s!==undefined).map(q=>q))), T=s.items.filter(q=>q.k==='text'), B=q=> {const b=tb(q.s, q.x, q.y, q.h, q); return{x0:b.x0+.45, x1:b.x1-.45, y0:b.y0+.45+.2*q.h*(q.rot?0:1), y1:b.y1-.45-(q.rot?0:.2*q.h)};}, mt=(a, b)=>Math.min(a.x1, b.x1)-Math.max(a.x0, b.x0)>.05&&Math.min(a.y1, b.y1)-Math.max(a.y0, b.y0)>.05;
    for (const q of T) { const b=B(q); if (b.x0<10||b.y0<10||b.x1>s.w-10||b.y1>s.h-10) rep(name, row.mark,'OUTSIDE '+q.s); const isRow=rows.some(r=>r.at?.some(e=>e.s===q.s&&Math.abs(q.x-r.x)<8&&Math.abs(q.y-e.y)<6)); const mineC=q.rot&&q.dim&&rows.some(r=>r.at&&Math.abs(q.x-r.x)<3.6&&q.y<=Math.max(r.y0,...r.at.map(e=>e.y))&&q.y>=Math.min(r.y0,...r.at.map(e=>e.y))); if (!isRow&&!/^\(\d/.test(q.s)&&!mineC) continue;
      for (const o of T) if (o!==q&&mt(b, B(o))) rep(name, row.mark,'WORDS "'+q.s+'" on "'+o.s+'" '+(q.vw||''));
      for (const o of s.items) { if (o.k==='circle') { const dx=Math.max(b.x0-o.c[0],0, o.c[0]-b.x1), dy=Math.max(b.y0-o.c[1],0, o.c[1]-b.y1); if (Math.hypot(dx, dy)<o.r-.05) rep(name, row.mark,'"'+q.s+'" on a circle '+(q.vw||'')); continue;} if (o.k!=='path') continue; const pts=o.closed?[...o.pts, o.pts[0]]:o.pts; for (let i=1; i<pts.length; i++) if (cross(pts[i-1], pts[i], b)) { rep(name, row.mark,'"'+q.s+'" struck by a line w'+o.w+' '+(q.vw||'')+(o.mk?' '+o.mk:'')+(q.dim?' chain':'')); break; } } }
  } return [n, words]; }
const g3=(f, main, L)=>G3.toWorld(f, L[0], L[1], L[2], main.voff||0);
const cross=([ax, ay], [bx, by], b)=> {let s=0, e=1; for (const[v, d, lo, hi]of[[ax, bx-ax, b.x0, b.x1], [ay, by-ay, b.y0, b.y1]]) {if (Math.abs(d)<1e-9) {if (v<=lo||v>=hi)return false; continue;}const m=(lo-v)/d, n=(hi-v)/d; s=Math.max(s, Math.min(m, n)); e=Math.min(e, Math.max(m, n));}return e-s>1e-6;};
const scaleX=v=>1/Math.abs(v.bx??v.ax?.x??1);
function toPaper(v, w) { return v.toPaper?v.toPaper(w):[v.ax+v.bx*G3.dot(G3.sub(w, v.o), v.R), v.ay+v.by*G3.dot(G3.sub(w, v.o), v.U)]; }
  return { rowsOf, check };
}
