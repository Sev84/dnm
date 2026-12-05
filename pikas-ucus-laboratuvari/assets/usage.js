/* Independent local inventory. Never submits new-variant traffic to the original counter. */
(() => {'use strict';
 const root=document.querySelector('[data-usage-inventory]'); if(!root)return;
 const status=root.querySelector('[data-usage-status]'), key='pikas.ucus.local-inventory.v1', sessionKey='pikas.ucus.local-session.v1';
 let data={visits:0,experiments:0}, session={visited:false,engaged:false}, persistent=true;
 try {data=JSON.parse(localStorage.getItem(key))||data;session=JSON.parse(sessionStorage.getItem(sessionKey))||session;if(!Number.isSafeInteger(data.visits)||!Number.isSafeInteger(data.experiments)||data.visits<0||data.experiments<0)data={visits:0,experiments:0};}catch{persistent=false;}
 function show(){root.querySelector('[data-usage-visits]').textContent=data.visits.toLocaleString('tr-TR');root.querySelector('[data-usage-experiments]').textContent=data.experiments.toLocaleString('tr-TR');const share=root.querySelector('[data-usage-share]');if(share)share.textContent=(data.visits?Math.round(100*data.experiments/data.visits):0)+'%';status.textContent='Yalnız bu tarayıcıdaki yerel oturumlar; kişi veya tüm kullanıcı sayısı değildir. Merkezi sayaç bağlı değil.'+(persistent?'':' Kalıcı depolama kapalı.');try{localStorage.setItem(key,JSON.stringify(data));sessionStorage.setItem(sessionKey,JSON.stringify(session));}catch{persistent=false;}}
 if(!session.visited){data.visits++;session.visited=true;}show();
 function mark(){if(!session.engaged){data.experiments++;session.engaged=true;show();}}
 document.querySelector('#phase').addEventListener('input',mark);document.querySelectorAll('[data-deg]').forEach(b=>b.addEventListener('click',mark));document.addEventListener('pikas:mic-analysis',mark);document.addEventListener('pikas:iot-sample',mark);
})();
