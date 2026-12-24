// Home page upgrades: swipe / arrow keys / tilt for the books, active menu link, back to top
(()=>{const shelf=document.getElementById('books'),items=[...shelf.children];
const step=d=>{const i=items.findIndex(x=>x.getAttribute('aria-pressed')==='true'),n=(i+d+items.length)%items.length;items[n].click()};
addEventListener('keydown',e=>{if(!shelf.contains(document.activeElement))return;if(e.key==='ArrowRight')step(1);if(e.key==='ArrowLeft')step(-1)});
let x=null;shelf.addEventListener('pointerdown',e=>x=e.clientX);shelf.addEventListener('pointerup',e=>{if(x!==null&&Math.abs(e.clientX-x)>50)step(e.clientX<x?1:-1);x=null});
if(!matchMedia('(prefers-reduced-motion:reduce)').matches){
shelf.onpointermove=e=>{const r=shelf.getBoundingClientRect();shelf.style.setProperty('--ry',((e.clientX-r.left)/r.width-.5)*10+'deg');shelf.style.setProperty('--rx',(.5-(e.clientY-r.top)/r.height)*8+'deg')};
shelf.onpointerleave=()=>{shelf.style.removeProperty('--rx');shelf.style.removeProperty('--ry')}}
const links=[...document.querySelectorAll('nav a[href^="#"]')];
const spy=new IntersectionObserver(l=>l.forEach(e=>{if(e.isIntersecting)links.forEach(a=>a.classList.toggle('here',a.hash==='#'+e.target.id))}),{rootMargin:'-40% 0px -55%'});
document.querySelectorAll('#home,main section').forEach(s=>spy.observe(s));
const top=Object.assign(document.createElement('button'),{id:'top',type:'button',textContent:'↑',hidden:true});
top.setAttribute('aria-label','Back to top');top.onclick=()=>scrollTo({top:0});document.body.append(top);
addEventListener('scroll',()=>top.hidden=scrollY<600,{passive:true});})();
