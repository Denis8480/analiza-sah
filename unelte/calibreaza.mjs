// Potrivește regulile de rating (PANTA și precizia așteptată din app/analiza.js) pe baza publică Lichess (CC0).
// Descarcă luni .pgn.zst de pe database.lichess.org într-un folder: node unelte/calibreaza.mjs folder
import {createReadStream,readdirSync} from 'node:fs';import {createZstdDecompress} from 'node:zlib';import {createInterface} from 'node:readline';
import {precizieMutare,sansa} from '../app/analiza.js';
const D=process.argv[2],B={},P=[];let h={},n=0;
const med=v=>v.reduce((a,b)=>a+b,0)/v.length,ab=v=>{const m=med(v);return Math.sqrt(med(v.map(x=>(x-m)**2)))};
for(const f of readdirSync(D).filter(x=>x.endsWith('.zst'))){
 for await(const l of createInterface(createReadStream(D+'/'+f).pipe(createZstdDecompress()))){
  if(l[0]==='['){const m=l.match(/^\[(\w+) "(.*)"/);if(m){if(m[1]==='Event')h={};h[m[1]]=m[2]}continue}
  if(!l.includes('%eval')||/Bullet/i.test(h.Event))continue;
  const w=+h.WhiteElo,b=+h.BlackElo,rez={'1-0':1,'0-1':0,'1/2-1/2':.5}[h.Result];if(!w||!b||rez===undefined)continue;
  const ev=[...l.matchAll(/%eval (#?)(-?[\d.]+)/g)].map(x=>x[1]?{mat:+x[2]}:{cp:Math.round(+x[2]*100)});if(ev.length<30)continue;n++;
  if(Math.abs(w-b)<150){const q=Math.round((w+b)/400)*200;const t=B[q]??=[];for(let i=12;i<ev.length;i+=6)if(ev[i].cp!==undefined&&Math.abs(ev[i].cp)<1000)t.push([ev[i].cp,rez]);}
  const s=[sansa({cp:20}),...ev.map(sansa)],F=Math.max(2,Math.min(8,Math.floor(s.length/10)));
  for(const c of [0,1]){const p=[],g=[];for(let i=1;i<s.length;i++){if((i-1)%2!==c)continue;p.push(precizieMutare(Math.max(0,c?s[i]-s[i-1]:s[i-1]-s[i])));const st=Math.max(0,Math.min(i-F+1,s.length-F));g.push(Math.max(.5,Math.min(12,ab(s.slice(st,st+F)))))}
   const a=(p.reduce((x,y,i)=>x+y*g[i],0)/g.reduce((x,y)=>x+y,0)+p.length/p.reduce((x,y)=>x+1/Math.max(1,y),0))/2;P.push([c?b:w,a]);}
 }}
console.log('partide',n);
for(const q of Object.keys(B)){const t=B[q];let best=[1e18];for(let k=.001;k<.008;k+=.0001){let L=0;for(const[c,r]of t){const p=1/(1+Math.exp(-k*c));L-=r*Math.log(p)+(1-r)*Math.log(1-p)}if(L<best[0])best=[L,k]}console.log('rating',q,'poz',t.length,'k',best[1].toFixed(4))}
const G={};for(const[r,a]of P)(G[Math.round(r/200)*200]??=[]).push(a);for(const q in G)console.log('precizie',q,G[q].length,med(G[q]).toFixed(1),'abatere',ab(G[q]).toFixed(1));
