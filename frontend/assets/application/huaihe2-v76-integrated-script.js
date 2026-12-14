// ===== v7.6 右栏研究工作台与课堂导读 =====
function openHuaihe2JournalPdf(){const m=byId('huaihe2JournalModal'),f=byId('huaihe2JournalFrame');if(!m||!f)return;if(!f.src)f.src=gmPaperReader(f.dataset.pdf);m.classList.remove('hidden')}
function closeHuaihe2JournalPdf(){byId('huaihe2JournalModal')?.classList.add('hidden')}
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeHuaihe2JournalPdf()});
document.addEventListener('change',e=>{if(e.target?.id==='h2SourceConflict')saveHuaihe2Field('h2SourceConflict',e.target.value.trim())});
