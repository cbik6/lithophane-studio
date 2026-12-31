const E = require('../src/engine.js'); const D = require('./defaults.js');
function odd(m){const I=m.I,e=new Map();for(let k=0;k<m.ni;k+=3)for(let c=0;c<3;c++){const a=I[k+c],b=I[k+(c+1)%3];e.set(a+','+b,(e.get(a+','+b)||0)+1);}
const out=[];for(const [k,n] of e){const [a,b]=k.split(',');if(n!==1||e.get(b+','+a)!==1)out.push([+a,+b,n,e.get(b+','+a)]);}return out;}
const P=(m,i)=>[m.P[i*3].toFixed(2),m.P[i*3+1].toFixed(2),m.P[i*3+2].toFixed(2)].join(' ');
let r=E.G.tree.build(Object.assign({},D.tree.classic,{clamp:false,topHole:false}),{},1.0);
console.log('tree plain', odd(r.parts[0].mesh).map(([a,b,n,m])=>P(r.parts[0].mesh,a)+' -> '+P(r.parts[0].mesh,b)+' x'+n+' rev'+m));
const m=new E.MB(); const W=120,D2=120,F=12;
E.extrude(m,[[0,0],[W,0],[W,D2],[0,D2]],[[[F,F],[W-F,F],[W-F,D2-F],[F,D2-F]],[[8,8],[11.8,8],[11.8,11.8],[8,11.8]]],0,3);
console.log('ring+1 socket', odd(m).length);
