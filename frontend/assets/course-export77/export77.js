/* One teacher export entry for the eight published courses. */
(() => {
'use strict';
if (window.GeoMindCourseExport77) return;
const byId = id => document.getElementById(id);
const titles = ['第一','第二','第三','第四','第五','第六','第七','第八'].map(n => n+'课时');
const descriptions = [
  '作答、讨论记录和人口分布图上的笔画',
  '作答、小组讨论和 PK 逐题记录',
  '作答、江苏与安徽的分区图和历史坐标',
  '初划、修订、讨论分享图和原始作答',
  '作答、历史版本、二维路线图与三维定版',
  '作答、讨论、前后判断和路线图',
  '作答、调查简报和分底图还原的标记',
  '作答、诊断过程、讨论和海峡标记图'
];
const courseKey = () => byId('teacherCourseFilter')?.value;
function eligible() {
  if (typeof currentRole === 'undefined' || currentRole !== 'teacher') return 0;
  if (!byId('page-teacher') || byId('page-teacher').classList.contains('hidden')) return 0;
  return window.GeoMindCourseRegistry.find(item => item.key === courseKey() && !item.extension)?.id || 0;
}
const encoder = new TextEncoder();
const yieldUI = () => new Promise(resolve => setTimeout(resolve, 0));
const crcTable = Uint32Array.from({length:256}, (_, value) => {
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});
async function crc32(bytes) {
  let crc = 0xffffffff;
  for (let start = 0; start < bytes.length; start += 1048576) {
    if (start) await yieldUI();
    const end = Math.min(start + 1048576, bytes.length);
    for (let i = start; i < end; i++) crc = crcTable[(crc ^ bytes[i]) & 255] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function validName(name) {
  if (!name || typeof name !== 'string' || name.length > 1000 || /[\\\x00-\x1f:]/.test(name) ||
      name.split('/').some(part => !part || part === '.' || part === '..')) {
    throw Error('无效的导出路径');
  }
}
function header(size) {
  const bytes = new Uint8Array(size);
  return {bytes, view:new DataView(bytes.buffer)};
}
async function compactText(bytes) {
  if (bytes.length < 2048 || !window.CompressionStream) return bytes;
  try {
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    const packed = new Uint8Array(await new Response(stream).arrayBuffer());
    if (packed.length < bytes.length) return packed;
  } catch {
    // Older browsers can always store the original bytes in the same ZIP.
  }
  return bytes;
}
class ZipWriter {
  parts = [];
  central = [];
  offset = 0;
  names = new Set();
  async add(name, value) {
    validName(name);
    if (this.names.has(name)) throw Error('文件名重复：' + name);
    const filename = encoder.encode(name);
    const picture = value instanceof Blob || value instanceof Uint8Array;
    const bytes = value instanceof Blob ? new Uint8Array(await value.arrayBuffer()) :
      value instanceof Uint8Array ? value :
      encoder.encode(typeof value === 'string' ? value : JSON.stringify(value, null, 2));
    const packed = picture ? bytes : await compactText(bytes);
    const method = packed === bytes ? 0 : 8;
    const size = bytes.length, storedSize = packed.length;
    if (filename.length > 65535 || this.names.size >= 65535 ||
        size > 0xffffffff || this.offset + 30 + storedSize + filename.length > 0xffffffff) {
      throw Error('超出 ZIP 容量，请分批导出');
    }
    const crc = await crc32(bytes);
    const local = header(30), central = header(46);
    local.view.setUint32(0, 0x04034b50, true);
    central.view.setUint32(0, 0x02014b50, true);
    central.view.setUint16(4, 20, true);
    // The corresponding fields in the central directory start two bytes later.
    for (const [view, base] of [[local.view, 4], [central.view, 6]]) {
      view.setUint16(base, 20, true);
      view.setUint16(base + 2, 0x800, true); // UTF-8 names
      view.setUint16(base + 4, method, true);
      view.setUint16(base + 8, 33, true);
      view.setUint32(base + 10, crc, true);
      view.setUint32(base + 14, storedSize, true);
      view.setUint32(base + 18, size, true);
      view.setUint16(base + 22, filename.length, true);
    }
    central.view.setUint32(42, this.offset, true);
    this.parts.push(local.bytes, filename, value instanceof Blob ? value : packed);
    this.central.push(central.bytes, filename);
    this.offset += local.bytes.length + filename.length + storedSize;
    this.names.add(name);
  }
  finish() {
    const size = this.central.reduce((sum, part) => sum + part.byteLength, 0);
    if (this.offset + size + 22 > 0xffffffff) throw Error('超出 ZIP 容量');
    const end = header(22);
    end.view.setUint32(0, 0x06054b50, true);
    end.view.setUint16(8, this.names.size, true);
    end.view.setUint16(10, this.names.size, true);
    end.view.setUint32(12, size, true);
    end.view.setUint32(16, this.offset, true);
    return new Blob([...this.parts, ...this.central, end.bytes], {type:'application/zip'});
  }
}
const BASEMAPS=new Set(['/assets/lesson6-r75/jiangsu-hd.jpg','/assets/lesson8-r70/maps/east-asia.svg','/assets/2359e9fdbe520909fea4.png','/assets/23741e7206399ec84a94.jpg','/assets/08844fb9c048abfcc47b.png']);
const LINE_COLORS={sea:'#a85a25',river:'#256e82',split:'#6f5791',unknown:'#666666'};
const LINE_LABELS={sea:'东向入海',river:'南向入江',split:'我建议的分流',unknown:'旧版绘线（原类型见坐标文件）'};
const MARK_COLORS={strait:'#b33c32',alternative:'#386db0',node:'#2b8458',storage:'#2563eb',east:'#0f766e',south:'#f97316',barrier:'#7c3aed',missing:'#b98bff',observe:'#b39200',unknown:'#666666'};
const MARK_LABELS={strait:'研究海峡',alternative:'替代方向',node:'关联港口',storage:'调蓄节点',east:'东向通道',south:'南向联系',barrier:'地势约束',missing:'缺失数据',observe:'观察标记',unknown:'旧版标记'};
function coordinate(value){if(typeof value!=='number'||!Number.isFinite(value)||value<0||value>1)throw Error('绘图坐标无效，原始记录未被修改');return value}
function validateDrawing(drawing){validName(drawing.name);if(!drawing.name.endsWith('.png')||!BASEMAPS.has(drawing.basemap))throw Error('无法确定学生绘图对应的底图');if(drawing.viewport&&(drawing.viewport.fit!=='contain'||drawing.viewport.width!==1000||drawing.viewport.height!==640))throw Error('旧版绘图视口无效');if(!Array.isArray(drawing.lines)||!Array.isArray(drawing.marks))throw Error('绘图结构无效');for(const line of drawing.lines){if(!LINE_COLORS[line.type]||!Array.isArray(line.points)||line.points.length<1)throw Error('绘线结构无效');for(const point of line.points){coordinate(point.x);coordinate(point.y)}}for(const mark of drawing.marks){if(!MARK_COLORS[mark.type])throw Error('地图标记类型无效');coordinate(mark.x);coordinate(mark.y)}}
function textLines(ctx,text,width){const result=[];let line='';for(const paragraph of String(text??'').split('\n')){for(const char of paragraph){if(line&&ctx.measureText(line+char).width>width){result.push(line);line=char}else line+=char}result.push(line);line=''}return result}
function drawCanvas(canvas,image,drawing){validateDrawing(drawing);const sourceWidth=image.naturalWidth,sourceHeight=image.naturalHeight,width=drawing.viewport?.width||sourceWidth,height=drawing.viewport?.height||sourceHeight;if(!sourceWidth||!sourceHeight||sourceWidth>10000||sourceHeight>10000)throw Error('底图尺寸无效');const ctx=canvas.getContext('2d');if(!ctx)throw Error('浏览器无法生成PNG');const font=Math.max(22,Math.round(width/65)),pad=Math.round(width*.018);ctx.font=`${font}px Microsoft YaHei, sans-serif`;const heading=textLines(ctx,`${drawing.username} · 账号版本 ${drawing.epoch} · ${drawing.label}${drawing.note?'\n'+drawing.note:''}`,width-2*pad),top=pad*2+heading.length*Math.ceil(font*1.5),legendParts=[...new Set(drawing.lines.map(l=>l.type))].map(k=>({text:LINE_LABELS[k],color:LINE_COLORS[k]}));drawing.marks.forEach((m,i)=>legendParts.push({text:`${i+1} ${m.label||MARK_LABELS[m.type]}`,color:MARK_COLORS[m.type]}));const cols=Math.max(1,Math.floor(width/350)),rows=Math.ceil(legendParts.length/cols),bottom=rows*Math.ceil(font*1.8)+pad*2;canvas.width=width;canvas.height=top+height+bottom;ctx.fillStyle='#fffdf5';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.font=`${font}px Microsoft YaHei, sans-serif`;ctx.textBaseline='top';ctx.fillStyle='#183e35';heading.forEach((line,i)=>ctx.fillText(line,pad,pad+i*Math.ceil(font*1.5)));if(drawing.viewport){const scale=Math.min(width/sourceWidth,height/sourceHeight),w=sourceWidth*scale,h=sourceHeight*scale;ctx.drawImage(image,(width-w)/2,top+(height-h)/2,w,h)}else ctx.drawImage(image,0,top,width,height);ctx.lineCap='round';ctx.lineJoin='round';for(const line of drawing.lines){ctx.lineWidth=Math.max(5,width/300);ctx.strokeStyle=LINE_COLORS[line.type];if(line.points.length===1){ctx.beginPath();ctx.arc(line.points[0].x*width,top+line.points[0].y*height,ctx.lineWidth/2,0,Math.PI*2);ctx.fillStyle=LINE_COLORS[line.type];ctx.fill();continue}ctx.beginPath();line.points.forEach((p,i)=>ctx[i?'lineTo':'moveTo'](p.x*width,top+p.y*height));ctx.stroke()}drawing.marks.forEach((m,i)=>{const x=m.x*width,y=top+m.y*height,r=Math.max(17,width/80);ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=MARK_COLORS[m.type];ctx.fill();ctx.lineWidth=2;ctx.strokeStyle='white';ctx.stroke();ctx.fillStyle='white';ctx.font=`bold ${Math.round(r*1.15)}px Microsoft YaHei, sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(i+1),x,y)});ctx.textAlign='left';ctx.textBaseline='top';ctx.font=`${font}px Microsoft YaHei, sans-serif`;legendParts.forEach((item,i)=>{const x=pad+(i%cols)*(width/cols),y=top+height+pad+Math.floor(i/cols)*Math.ceil(font*1.8);ctx.fillStyle=item.color;ctx.fillRect(x,y+font*.2,font,font*.6);ctx.fillStyle='#183e35';ctx.fillText(item.text,x+font*1.4,y)});return canvas}
async function loadImage(path,signal){
 if(!BASEMAPS.has(path))throw Error('底图地址无效');
 const local=new AbortController(),abort=()=>local.abort();signal.addEventListener('abort',abort,{once:true});
 const timer=setTimeout(abort,20000);let href,decodeTimer;
 try{
  const response=await fetch(path,{credentials:'same-origin',cache:'no-store',signal:local.signal});
  if(!response.ok)throw Error('底图加载失败：'+path+'（HTTP '+response.status+'）');
  const blob=await response.blob();if(!blob.type.startsWith('image/'))throw Error('底图返回了错误的文件类型');
  href=URL.createObjectURL(blob);const image=new Image();image.src=href;
  await Promise.race([image.decode(),new Promise((_,reject)=>{decodeTimer=setTimeout(()=>reject(Error('底图解码超时')),20000)})]);
  if(signal.aborted)throw new DOMException('Aborted','AbortError');return image;
 }finally{clearTimeout(timer);clearTimeout(decodeTimer);signal.removeEventListener('abort',abort);if(href)URL.revokeObjectURL(href)}
}
async function renderPNG(drawing,image){const canvas=document.createElement('canvas');try{drawCanvas(canvas,image,drawing);const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('PNG生成失败')),'image/png'));return blob}finally{canvas.width=canvas.height=1}}
function saveBlob(blob,name){const href=URL.createObjectURL(blob),a=document.createElement('a');a.href=href;a.download=window.GeoMindExportName(name);document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),60000)}
let panel, current, running;
function status(message, state = '') {
  panel.dataset.state = state;
  panel.querySelector('[role=status]').textContent = message;
  for (const copy of document.querySelectorAll('[data-course-export-copy]')) {
    if (copy.getClientRects().length) copy.textContent = message;
  }
}
function ensureActive(job) {
  if (running !== job || job.controller.signal.aborted || eligible() !== job.course) {
    throw new DOMException('已取消', 'AbortError');
  }
}
async function request(job, path, body, format = 'json') {
  ensureActive(job);
  const signal = job.controller.signal;
  const local = new AbortController();
  const abort = () => local.abort();
  signal.addEventListener('abort', abort, {once:true});
  const timeout = setTimeout(abort, 300000);
  try {
    const options = {credentials:'same-origin', cache:'no-store', signal:local.signal};
    if (body) {
      options.method = 'POST';
      options.headers = {'Content-Type':'application/json'};
      options.body = JSON.stringify(body);
    }
    const response = await fetch(path, options);
    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      const error = Error(result.error?.message || result.error || '无法读取作业（HTTP ' + response.status + '）');
      error.status = response.status;
      throw error;
    }
    const mime = response.headers.get('Content-Type') || '';
    if (!mime.includes('application/' + format)) throw Error('服务器返回的文件类型不正确');
    const data = format === 'json' ? await response.json() : await response.blob();
    ensureActive(job);
    return data;
  } catch (error) {
    if (local.signal.aborted && !signal.aborted) throw Error('服务器响应超时，请重试');
    throw error;
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener('abort', abort);
  }
}
function checkFailure(job, error) {
  ensureActive(job);
  if ([401, 403].includes(error.status)) throw error;
}
function recordName(value) {
  return String(value || '未命名').replace(/[\\/<>:"|?*\x00-\x1f]/g, '_').replace(/[. ]+$/g, '_').slice(0, 96);
}
async function courseRecords(job) {
  const {course, key} = job;
  if (course === 4) return request(job, '/api/lesson4/teacher/summary?light=1');
  if (course === 5) return request(job, '/api/lesson5/teacher/summary');
  const result = await request(job, '/api/teacher/course-students54', {course:key, known:{}, export:true});
  if (result.course !== key || result.roster?.length !== result.students?.length) {
    throw Error('课时或名单不完整，请刷新后重试');
  }
  return result;
}
async function studentPictures(job, zip, folder, record, report) {
  const {course, key} = job;
  if (course === 5) return window.GeoMindLesson5.exportPictures(record);
  const maps = window.GeoMindMapExport54;
  const pictures = maps.descriptors(course === 4 ? record.payload : record.data, key);
  if (course !== 4) return pictures;
  try {
    const discussion = await request(job, '/api/lesson4/teacher/discussion/' + encodeURIComponent(record.username));
    await zip.add(folder + '小组讨论.json', discussion);
    for (const room of discussion.rooms) {
      for (const message of room.messages) {
        if (message.username === record.username && message.vector) {
          pictures.push({name:'讨论分享-' + message.id, render:() => maps.renderVector(message.vector)});
        }
      }
    }
  } catch (error) {
    checkFailure(job, error);
    report.failures.push({student:record.username, item:'小组讨论', error:error.message});
  }
  return pictures;
}
async function exportClass(job) {
  const {course, key} = job;
  const {students} = await courseRecords(job);
  if (!Array.isArray(students)) throw Error('未能读取学生名单');
  if (!students.length) throw Error('本课还没有学生记录');
  const report = {course:key, exportedAt:new Date().toISOString(), students:[], failures:[], warnings:[]};
  const zip = new ZipWriter();
  let count = 0;
  for (const [i, summary] of students.entries()) {
    ensureActive(job);
    const name = summary.username;
    const folder = String(i + 1).padStart(3, '0') + '_' + recordName(name) + '/';
    const message = '正在整理第 ' + (i + 1) + ' / ' + students.length + ' 份作业';
    status(message + '…');
    try {
      const record = course === 4 || course === 5 ?
        await request(job, '/api/lesson' + course + '/teacher/student/' + encodeURIComponent(name) + '?export=1') : summary;
      if (record.username !== name) throw Error('学生记录与名单不一致');
      await zip.add(folder + '作业数据.json', record);
      const pictures = await studentPictures(job, zip, folder, record, report);
      let png = 0;
      for (const [j, item] of pictures.entries()) {
        ensureActive(job);
        status(message + '，绘图 ' + (j + 1) + ' / ' + pictures.length);
        const stem = folder + String(j + 1).padStart(2, '0') + '_' + recordName(item.name);
        if (item.warning) report.warnings.push({student:name, item:item.name, warning:item.warning});
        if (item.actions) {
          await zip.add(stem + '_坐标.json', {path:item.path, basemap:item.src, width:item.w, height:item.h, actions:item.actions});
        }
        try {
          await zip.add(stem + '.png', await item.render());
          count++;
          png++;
        } catch (error) {
          checkFailure(job, error);
          report.failures.push({student:name, item:item.name, error:error.message});
          if (item.transparent) {
            try { await zip.add(stem + '_透明笔画.png', await item.transparent()); }
            catch (fallback) { report.failures.push({student:name, item:item.name, error:fallback.message}); }
          }
        }
        await yieldUI();
      }
      report.students.push({username:name, folder, png, expected:pictures.length});
    } catch (error) {
      checkFailure(job, error);
      report.failures.push({student:name, error:error.message});
    }
    await yieldUI();
  }
  ensureActive(job);
  if (!report.students.length && zip.names.size === 0) throw Error(report.failures[0]?.error || '尚未读取到作业');
  report.totalPNG = count;
  const rows = [['学生账号', '记录目录', '已生成 PNG', '预计 PNG'],
    ...report.students.map(row => [row.username, row.folder, row.png, row.expected])];
  await zip.add('作业索引.csv', '\ufeff' + rows.map(row => row.map(window.GeoMindSpreadsheet.csvCell).join(',')).join('\r\n'));
  await zip.add('导出核对清单.json', report);
  await zip.add('阅读说明.txt', titles[course-1] + ' · ' + descriptions[course-1] +
    '\n按学生目录查看作业数据。JSON 保留原始记录，绘图按已保存的底图与笔画还原。没有笔画时不生成空白 PNG。' +
    '\n作业索引按账号列出图片数量，失败项目和底图提示详见导出核对清单。');
  return {blob:zip.finish(), count:report.students.length, png:count,
    failures:report.failures.length, warnings:report.warnings.length};
}
async function exportManifest(job) {
  const {course} = job;
  const data = await request(job, course === 6 ? '/api/course-export77/6' : '/api/course-export76/8');
  if (Number(data.course) !== course || !Array.isArray(data.entries) || !Array.isArray(data.drawings)) {
    throw Error('服务器未返回当前课时的完整记录');
  }
  const zip = new ZipWriter(), images = new Map(), successful = [], failed = [];
  for (const [i, entry] of data.entries.entries()) {
    ensureActive(job);
    if (typeof entry.text !== 'string') throw Error('导出文字记录缺失，请改用原始数据');
    if (i % 8 === 0) {
      status('正在打包记录 ' + (i + 1) + ' / ' + data.entries.length);
      await yieldUI();
    }
    await zip.add(entry.name, entry.text);
    entry.text = null; // Do not keep a second uncompressed copy of each workbook.
  }
  for (const [i, drawing] of data.drawings.entries()) {
    ensureActive(job);
    status('正在生成绘图 ' + (i + 1) + ' / ' + data.drawings.length);
    try {
      validateDrawing(drawing);
      if (!images.has(drawing.basemap)) {
        images.set(drawing.basemap, loadImage(drawing.basemap, job.controller.signal));
      }
      const image = await images.get(drawing.basemap);
      ensureActive(job);
      await zip.add(drawing.name, await renderPNG(drawing, image));
      const {name, username, epoch, label, basemap, viewport, note} = drawing;
      successful.push({name, username, epoch, label, basemap, viewport, note});
    } catch (error) {
      checkFailure(job, error);
      failed.push({name:drawing?.name, username:drawing?.username, error:error.message, drawing});
    }
    await yieldUI();
  }
  const missing = (Number(data.counts?.unrenderedDrawings) || 0) + failed.length;
  await zip.add('export-result77.json', {version:'R77', course, exportedAt:data.exportedAt,
    counts:data.counts, pngCreated:successful.length, pngUnrendered:missing, drawings:successful,
    warnings:data.warnings || [], imageFailures:failed});
  if (failed.length) await zip.add('PNG生成失败清单.json', failed);
  await zip.add('导出结果说明.txt', '本次生成 ' + successful.length + ' 张 PNG，未还原 ' + missing +
    ' 项绘图。文字、讨论和历史记录见 all-data.json，图片与版本对应关系见 drawings-index.csv。' +
    (missing ? '\n请核对 export-result77.json 及异常清单。未还原项的原始坐标仍在数据包中。' : ''));
  return {blob:zip.finish(), count:data.counts?.students, png:successful.length,
    failures:missing, warnings:data.warnings?.length || 0};
}
function setBusy(value) {
  panel.setAttribute('aria-busy', String(value));
  for (const button of document.querySelectorAll('[data-course-export-action], .teacher-answers-v11 button[onclick^="exportTeacher"]')) button.disabled = value;
  byId('course-export77-cancel').hidden = !value;
}
async function office(kind) {
  sync();
  if (running || !current) return;
  const job = {course:current, key:courseKey(), controller:new AbortController()};
  running = job;
  setBusy(true);
  const label = kind === 'excel' ? 'Excel' : 'Word';
  try {
    status('正在整理本课回答…');
    window.toast?.('正在生成 ' + label + ' 文件…');
    await window.GeoMindServerBridge.fetchTeacherStudents(false, false, true);
    ensureActive(job);
    const rows = window.exportRowsV49().filter(row => row.course === job.key);
    if (job.course === 5) {
      const {students} = await courseRecords(job);
      for (const student of students) {
        const record = await request(job, '/api/lesson5/teacher/student/' + encodeURIComponent(student.username));
        rows.push(...window.GeoMindLesson5.answerRows(record));
      }
    }
    if (!rows.length) {
      const note = '本课暂无文字回答。绘图和过程记录可从全班作业 ZIP 中查看。';
      status(note);
      window.toast?.(note);
      return;
    }
    const formatted = rows.map(row => ({...row, time:formatTime(row.time)}));
    const blob = await window.GeoMindOffice[kind](formatted);
    ensureActive(job);
    saveBlob(blob, titles[current - 1] + (kind === 'excel' ? '_学生回答明细.xlsx' : '_学生回答汇总.docx'));
    const note = label + ' 已开始下载，共 ' + rows.length + ' 条回答。';
    status(note, 'done');
    window.toast?.(note);
  } catch (error) {
    if (running !== job) return;
    const note = job.controller.signal.aborted ? '已取消导出。' :
      error.name === 'AbortError' ? '数据刷新超时，请重新导出。' : '导出未完成。' + error.message;
    status(note, 'error');
    window.toast?.(note);
  } finally {
    if (running === job) {
      running = null;
      setBusy(false);
    }
  }
}
async function download(textOnly = false, expectedCourse) {
  sync();
  if (running) return;
  if (!current || (expectedCourse && expectedCourse !== current)) {
    window.toast?.('请重新选择需要导出的课时');
    return;
  }
  const course = current, title = titles[course-1];
  const job = {course, key:courseKey(), controller:new AbortController()};
  running = job;
  setBusy(true);
  status('正在读取' + title + '全班记录…');
  try {
    if (textOnly) {
      const format = textOnly === 'json' ? 'json' : 'zip';
      const path = course === 6 ? '/api/course-export77/6' : '/api/lesson8/export75';
      const data = await request(job, path + '?format=' + format, null, format);
      const file = format === 'json' ? new Blob([JSON.stringify(data)], {type:'application/json'}) : data;
      if (file.size < 2) throw Error('服务器返回了空文件');
      ensureActive(job);
      saveBlob(file, title + '_原始数据_' + Date.now() + '.' + format);
      status('已开始下载原始数据。完整绘图请选“导出全班作业”。', 'done');
      return;
    }
    const result = (course === 6 || course === 8) ? await exportManifest(job) : await exportClass(job);
    ensureActive(job);
    const pending = result.failures ? '_待核查' : '';
    saveBlob(result.blob, title + '_全班作业' + pending + '_' + Date.now() + '.zip');
    const size = result.blob.size < 1048576 ? Math.ceil(result.blob.size / 1024) + ' KB' :
      (result.blob.size / 1048576).toFixed(1) + ' MB';
    let note = '已开始下载 ' + size + '，含 ' + result.count + ' 份学生记录';
    if (course !== 2 || result.png) note += '、' + result.png + ' 张 PNG';
    if (result.failures) note += '。有 ' + result.failures + ' 项未完成，请核对包内清单';
    if (result.warnings) note += '。有 ' + result.warnings + ' 条记录提示';
    status(note + '。', result.failures ? 'warning' : 'done');
  } catch (error) {
    if (running !== job) return;
    if (error.name === 'AbortError') {
      status('已取消。可以重新导出。');
    } else {
      const help = [401, 403].includes(error.status) ? '请重新登录教师账号。' :
        error instanceof TypeError ? '请检查网络后重试。' : error.message;
      status('导出未完成。' + help, 'error');
    }
  } finally {
    if (running === job) {
      running = null;
      setBusy(false);
    }
  }
}
function cleanup() {
  if (running) {
    running.controller.abort();
    setBusy(false);
    running = null;
  }
  panel?.remove();
  panel = null;
  current = 0;
}
function control(id, label, action, cancel = false) {
  const button = document.createElement('button');
  button.id = 'course-export77-' + id;
  button.type = 'button';
  button.textContent = label;
  if (cancel) button.hidden = true;
  else button.dataset.courseExportAction = '';
  button.addEventListener('click', action);
  return button;
}
function sync() {
  const course = eligible();
  if (panel && (course !== current || !panel.isConnected)) cleanup();
  if (!course) return;
  const host = byId('page-teacher');
  if (!panel) {
    current = course;
    panel = document.createElement('section');
    panel.id = 'course-export77';
    panel.setAttribute('aria-label', '作业导出');
    const summary = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = titles[course - 1] + ' · 作业导出';
    const message = document.createElement('p');
    message.dataset.export77Status = '';
    message.setAttribute('role', 'status');
    message.setAttribute('aria-live', 'polite');
    message.textContent = descriptions[course - 1];
    summary.append(title, message);
    const actions = document.createElement('div');
    actions.className = 'export-actions';
    actions.append(control('download', '导出全班作业 ZIP', () => download(false, course)));
    if (course === 6 || course === 8) {
      actions.append(control('text', '仅文字与坐标', () => download(true, course)));
    }
    if (course === 8) actions.append(control('json', '原始 JSON', () => download('json', course)));
    actions.append(control('cancel', '取消导出', () => running?.controller.abort(), true));
    panel.append(summary, actions);
  }
  if (host.firstElementChild !== panel) host.prepend(panel);
}
function init() {
  const host = byId('page-teacher');
  if (host) new MutationObserver(sync).observe(host, {attributes:true, attributeFilter:['class'], childList:true});
  document.addEventListener('change', event => {
    if (['teacherCourseFilter','teacherQuickCourseV11'].includes(event.target?.id)) sync();
  });
  window.addEventListener('geomind-cache-scope', cleanup);
  window.addEventListener('geomind-role-ready', sync);
  window.addEventListener('pagehide', cleanup);
  window.addEventListener('pageshow', sync);
  // The original course chooser also supports programmatic changes without a DOM event.
  setInterval(sync, 500);
  sync();
}
window.GeoMindCourseExport77 = {version:'R77', refresh:sync, download, office, zip:() => new ZipWriter()};
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once:true});
else init();
})();
