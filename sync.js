(()=>{
 const label=document.createElement('p');label.className='sidecopy';label.setAttribute('role','status');
 label.textContent='SQLite에 학습 기록을 저장해요.';$('progress').after(label);
 const local=store;let chain=Promise.resolve(),failed=false;
 store=function(a){local(a);const payload=a?{...a,id:crypto.randomUUID()}:null;
 chain=chain.then(async()=>{const r=await fetch('/api/answer',{method:'POST',headers:{'Content-Type':'application/json','X-Reset':a?'no':'yes'},body:JSON.stringify(payload),keepalive:true});if(!r.ok)throw Error();
 if(!a)failed=false;if(!failed)label.textContent=a?'SQLite에 풀이를 저장했어요.':'학습 기록을 초기화했어요.';
 }).catch(()=>{failed=true;label.textContent='서버 저장에 실패했어요. 이 브라우저의 기록은 유지돼요.'});};
 fetch('/health').then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>label.textContent=`SQLite 연결됨 · ${d.questions}문제`).catch(()=>{label.textContent='서버에 연결되지 않아 브라우저에만 저장돼요.'});
})();
