import {publicServices,selectServices} from './services-data.js';
const services=publicServices;
const search=document.querySelector('#search'),category=document.querySelector('#category'),cards=document.querySelector('#cards');
for(const c of [...new Set(services.map(s=>s.category))].sort()){const o=document.createElement('option');o.value=c;o.textContent=c;category.append(o)}
function render(){const results=selectServices(services,{query:search.value,category:category.value});cards.replaceChildren();document.querySelector('#count').textContent=results.length+' of '+services.length+' public services';for(const s of results){const article=document.createElement('article');article.className='card';const h=document.createElement('h2');h.textContent=s.name;const type=document.createElement('small');type.textContent=s.category+' · '+s.lifecycle;const p=document.createElement('p');p.textContent=s.purpose;const health=document.createElement('p');health.className='health';health.textContent='Health: not monitored';article.append(h,type,p,health);cards.append(article)}}
search.addEventListener('input',render);category.addEventListener('change',render);render();
