'use strict';
const $ = id => document.getElementById(id);
const STOP = new Set(('the a an and or of to in is are was were be been for on with as at by from this that it its ' +
  'hai hain ka ki ke ko mein me aur ya se par bhi nahi kya kab kahan kaun kaise kitna kitni hota hoti hoga ' +
  'you your we our they their he she his her not no yes if then than so such into about over under').split(' '));
const state = { chunks: [], idf: new Map(), vectors: [], indexed: false };

const SAMPLE = `ClipForge Agency — Client Handbook

Pricing Plans. ClipForge offers three monthly plans for creators. The Starter plan costs 2999 rupees per month and includes 12 short clips. The Growth plan costs 5999 rupees per month and includes 30 clips with captions and hooks. The Pro plan costs 9999 rupees per month and includes 60 clips, posting and scheduling, and priority support. New clients get 50 percent off in the first month on every plan.

Delivery Time. Standard delivery is same day for clips ordered before 6 pm. Pro plan clients get priority delivery within 6 hours. If a video is longer than two hours, delivery may take one extra day because transcription and rendering take more time.

Refund Policy. If we miss the promised delivery time by more than 24 hours, the client can ask for a full refund of that month. Refunds are processed within 5 working days to the original payment method. Completed and delivered clips are not refundable because editing work has already been done.

Revisions. Every plan includes two free revision rounds per clip. A revision can change captions, hook text, crop or clip start and end points. Extra revision rounds cost 199 rupees per clip.

Posting and Scheduling. Growth and Pro plans include posting clips to Instagram Reels and YouTube Shorts at the best time for the creator audience. The client must give account access or approve each post before publishing.

Copyright Rules. Clients must own the long video or have permission to reuse it. ClipForge does not clip copyrighted movies, TV shows or other creators content without written permission.`;

const SAMPLE_QS = ['Refund policy kya hai?', 'Pro plan mein kya milta hai?', 'Delivery kitne time mein hoti hai?', 'Revision free hai kya?'];

function toast(msg){ const t=$('toast'); t.textContent=msg; t.classList.add('show'); clearTimeout(t._h); t._h=setTimeout(()=>t.classList.remove('show'),3200); }
function setStep(id){ ['stepDoc','stepChunk','stepIndex','stepRetrieve','stepAnswer'].forEach(s=>$(s).classList.toggle('active', s===id)); }
function tokenize(text){
  return text.toLowerCase().replace(/[^a-z0-9\u0900-\u097F\s]/g,' ').split(/\s+/)
    .filter(w=>w.length>2 && !STOP.has(w));
}
function chunkText(text, size){
  const words = text.replace(/\s+/g,' ').trim().split(' ').filter(Boolean);
  const overlap = Math.floor(size*0.2);
  const chunks=[];
  for(let i=0;i<words.length;i+=size-overlap){
    const slice=words.slice(i,i+size);
    if(slice.length<8 && chunks.length) break;
    chunks.push(slice.join(' '));
    if(i+size>=words.length) break;
  }
  return chunks;
}
function buildIndex(){
  const text=$('docInput').value.trim();
  if(text.split(/\s+/).length<30){ toast('Thoda bada document daalo bhai — kam se kam 30 words'); return; }
  setStep('stepChunk');
  const size=Number($('chunkSize').value);
  state.chunks=chunkText(text,size);
  // TF-IDF
  const df=new Map(); const chunkTokens=state.chunks.map(tokenize);
  chunkTokens.forEach(tokens=>{ new Set(tokens).forEach(w=>df.set(w,(df.get(w)||0)+1)); });
  state.idf=new Map();
  df.forEach((count,word)=>state.idf.set(word, Math.log(1+state.chunks.length/(1+count))+1));
  state.vectors=chunkTokens.map(tokens=>{
    const tf=new Map();
    tokens.forEach(w=>tf.set(w,(tf.get(w)||0)+1));
    const vec=new Map(); let norm=0;
    tf.forEach((count,word)=>{ const v=(count/tokens.length)*(state.idf.get(word)||1); vec.set(word,v); norm+=v*v; });
    norm=Math.sqrt(norm)||1;
    vec.forEach((v,word)=>vec.set(word,v/norm));
    return vec;
  });
  state.indexed=true;
  setStep('stepIndex');
  $('docStats').textContent=text.split(/\s+/).length+' words · '+state.chunks.length+' chunks · indexed ✅';
  renderChunks([]);
  toast('Document index ho gaya ✅ '+state.chunks.length+' chunks ready hain, ab sawaal poochho');
}
function renderChunks(hitIdx){
  const wrap=$('chunks'); wrap.innerHTML='';
  state.chunks.forEach((chunk,i)=>{
    const div=document.createElement('div');
    div.className='chunk'+(hitIdx.includes(i)?' hit':'');
    div.style.animationDelay=(i*40)+'ms';
    const b=document.createElement('b'); b.textContent='CHUNK '+(i+1)+(hitIdx.includes(i)?' · SOURCE ✓':'');
    div.append(b, document.createTextNode(chunk.length>260?chunk.slice(0,260)+'…':chunk));
    wrap.append(div);
  });
}
function retrieve(question, k){
  const tokens=tokenize(question);
  const tf=new Map(); tokens.forEach(w=>tf.set(w,(tf.get(w)||0)+1));
  const qvec=new Map(); let norm=0;
  tf.forEach((count,word)=>{ const v=(count/Math.max(tokens.length,1))*(state.idf.get(word)||0.4); qvec.set(word,v); norm+=v*v; });
  norm=Math.sqrt(norm)||1; qvec.forEach((v,word)=>qvec.set(word,v/norm));
  return state.vectors.map((vec,i)=>{
    let score=0;
    qvec.forEach((qv,word)=>{ if(vec.has(word)) score+=qv*vec.get(word); });
    return {i,score};
  }).sort((a,b)=>b.score-a.score).slice(0,k).filter(r=>r.score>0.02);
}
function bestSentences(chunk, question){
  const qwords=new Set(tokenize(question));
  const sentences=chunk.match(/[^.!?]+[.!?]+/g)||[chunk];
  return sentences.map(s=>{
    const words=tokenize(s);
    const hits=words.filter(w=>qwords.has(w)).length;
    return {s:s.trim(),hits};
  }).sort((a,b)=>b.hits-a.hits).slice(0,2).filter(x=>x.hits>0).map(x=>x.s);
}
function ask(question){
  if(!state.indexed){ toast('Pehle document chunk & index karo bhai'); return; }
  setStep('stepRetrieve');
  const results=retrieve(question,3);
  const box=$('answer'); box.innerHTML='';
  const h=document.createElement('h3'); h.textContent='💡 Jawab (document se)';
  box.append(h);
  if(!results.length){
    const p=document.createElement('p');
    p.textContent='Is document mein is sawaal ka jawab nahi mila bhai. Sawaal document ke shabdon mein poochh ke dekho.';
    box.append(p); setStep('stepAnswer'); return;
  }
  results.forEach(r=>{
    const sentences=bestSentences(state.chunks[r.i],question);
    const text=sentences.length?sentences.join(' '):state.chunks[r.i].slice(0,240)+'…';
    const p=document.createElement('p');
    p.append(document.createTextNode(text));
    const cite=document.createElement('span'); cite.className='cite';
    cite.textContent='Chunk '+(r.i+1)+' · '+Math.round(r.score*100)+'% match';
    p.append(cite); box.append(p);
    const bar=document.createElement('div'); bar.className='score-bar';
    const fill=document.createElement('i'); fill.style.width='0%';
    bar.append(fill); box.append(bar);
    requestAnimationFrame(()=>{ fill.style.width=Math.min(100,Math.round(r.score*160))+'%'; });
  });
  const src=document.createElement('p'); src.className='source';
  src.textContent='Sources: '+results.map(r=>'Chunk '+(r.i+1)).join(', ')+' — neeche document mein highlight kar diye hain.';
  box.append(src);
  renderChunks(results.map(r=>r.i));
  setStep('stepAnswer');
  const hist=document.createElement('div');
  const b=document.createElement('b'); b.textContent='Q: '+question;
  hist.append(b, document.createTextNode(' → Chunk '+results.map(r=>r.i+1).join(', ')+' se jawab mila'));
  $('history').prepend(hist);
}

$('indexBtn').addEventListener('click',buildIndex);
$('sampleBtn').addEventListener('click',()=>{
  $('docInput').value=SAMPLE; setStep('stepDoc');
  renderChips(SAMPLE_QS);
  buildIndex();
});
$('fileInput').addEventListener('change',e=>{
  const file=e.target.files[0]; if(!file) return;
  file.text().then(text=>{ $('docInput').value=text; setStep('stepDoc'); buildIndex(); });
});
$('askForm').addEventListener('submit',e=>{
  e.preventDefault();
  const q=$('question').value.trim(); if(!q) return;
  $('question').value=''; ask(q);
});
function renderChips(list){
  const wrap=$('chips'); wrap.innerHTML='';
  list.forEach(q=>{
    const b=document.createElement('button'); b.type='button'; b.textContent=q;
    b.addEventListener('click',()=>ask(q));
    wrap.append(b);
  });
}
$('docInput').addEventListener('input',()=>{
  const words=$('docInput').value.trim().split(/\s+/).filter(Boolean).length;
  $('docStats').textContent=words+' words · index karna baaki hai';
  setStep('stepDoc');
});
renderChips(SAMPLE_QS);
setStep('stepDoc');
