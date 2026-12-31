const E = require('../src/engine.js');
function odd(m){const I=m.I,e=new Map();for(let k=0;k<m.ni;k+=3)for(let c=0;c<3;c++){const a=I[k+c],b=I[k+(c+1)%3];e.set(a+','+b,(e.get(a+','+b)||0)+1);}
let n=0;for(const [k,c] of e){const [a,b]=k.split(',');if(c!==1||e.get(b+','+a)!==1)n++;}return n;}
const W=120,D=120,F=12,s=[[8,8],[11.85,8],[11.85,11.85],[8,11.85]];
const mir=(p,sx,sy)=>p.map(([x,y])=>[sx?W-x:x,sy?D-y:y]);
const socks=[mir(s,0,0),mir(s,1,0),mir(s,1,1),mir(s,0,1)];
for(let k=1;k<=4;k++){const m=new E.MB();E.extrude(m,[[0,0],[W,0],[W,D],[0,D]],[[[F,F],[W-F,F],[W-F,D-F],[F,D-F]]].concat(socks.slice(0,k)),0,3);console.log(k,'sockets',odd(m), m.ni/3);}
