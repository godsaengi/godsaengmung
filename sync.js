(()=>{
 const label=document.createElement('p');
 label.className='sidecopy';
 label.setAttribute('role','status');
 label.textContent='PostgreSQL 연결됨';
 $('progress').after(label);
 const local=store;
 let chain=Promise.resolve(),failed=false;
 store=function(a){
   local(a);
   const payload=a?{...a,id:crypto.randomUUID()}:null;
   chain=chain.then(async()=>{
     const r=await fetch('/api/answer',{method:'POST',headers:{'Content-Type':'application/json','X-Reset':a?'no':'yes'},body:JSON.stringify(payload),keepalive:true});
     if(!r.ok)throw Error();
     if(!a)failed=false;
     if(!failed)label.textContent=a?'PostgreSQL 저장 완료':'PostgreSQL 초기화 완료';
   }).catch(()=>{failed=true;label.textContent='서버 저장 실패 · 브라우저 기록을 확인하세요.'});
 };
})();
