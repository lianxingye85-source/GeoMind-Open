/* Keep the lesson map, work in progress and scroll position mounted while reading. */
(() => {
  'use strict';
  let drawer, trigger;
  function close(restoreFocus = true) {
    if (!drawer || drawer.hidden) return;
    drawer.hidden = true;
    if (restoreFocus && trigger?.isConnected) trigger.focus({preventScroll:true});
  }
  function open() {
    if (Number(currentLesson) !== 6 || !window.GeoMindV45?.guard(6)) return;
    window.GeoMindFloatingAIV45?.close({restoreFocus:false});
    if (!drawer) {
      drawer = document.createElement('aside');
      drawer.id = 'case7ReadingDrawer';
      drawer.setAttribute('role','dialog');
      drawer.setAttribute('aria-labelledby','case7ReadingTitle');
      drawer.setAttribute('aria-modal','false');
      drawer.innerHTML = '<header><h2 id="case7ReadingTitle">调阅资料</h2><button type="button" aria-label="关闭资料，返回调查">关闭 ×</button></header><div class="case7-reading-list"></div>';
      const list = drawer.querySelector('.case7-reading-list');
      // Selected readings for this lesson.
      const guides = [
        ['胡焕庸的地缘战略思想及其时代价值','杜德斌等，《地理学报》，2022年。','选一个论点，查清作者、写作年代和引证，区分原著观点与后人的解读。','/assets/gm-guide-66.pdf'],
        ['钓鱼岛与琉球归属','褚静涛，2012年。','选一种历史材料，核对作者、年代和所指地点，再说明它能回答什么问题。','/assets/gm-guide-71.pdf']
      ];
      for (const [title,source,question,url] of guides) {
        const details = document.createElement('details');
        const label = document.createElement('summary');
        label.textContent = title;
        const citation = document.createElement('small');
        citation.textContent = source;
        const instruction = document.createElement('p');
        instruction.textContent = question;
        const link = document.createElement('a');
        link.href = url; link.target = '_blank'; link.rel = 'noopener';
        link.textContent = '打开研读 PDF ↗';
        const online = document.createElement('a');
        online.href = url.includes('guide-66') ? 'https://www.geog.com.cn/CN/10.11821/dlxb202202001' : 'https://www.aisixiang.com/data/125228.html';
        online.target = '_blank';online.rel = 'noopener noreferrer';online.textContent='查阅文章出处 ↗';
        details.append(label,citation,instruction,link,online); list.append(details);
      }
      drawer.insertAdjacentHTML("beforeend",'<button type="button" data-gm-library="6" style="margin:8px;padding:10px 18px;background:#17463b;color:ivory;border-radius:6px">本课全部图文</button>');
      drawer.querySelector('header button').onclick = () => close();
      document.body.append(drawer);
      document.addEventListener('keydown',event => {
        if (event.key === 'Escape' && !drawer.hidden) { event.preventDefault(); close(); }
      });
      document.addEventListener('click',event => {
        if (event.target.closest('[data-case43-go],[data-case43-action="hub"],[data-case43-action="home"],[data-case43-action="dispatch"],[data-case43-action="notes"],[data-case43-action="archive"]')) close(false);
      },true);
      const observer = new MutationObserver(() => {
        if (Number(currentLesson)!==6 || !document.getElementById('courseHub').classList.contains('hidden') || document.getElementById('platform').classList.contains('hidden') || !document.getElementById('page-teacher').classList.contains('hidden')) close(false);
      });
      for (const id of ['platform','courseHub','page-teacher']) observer.observe(document.getElementById(id),{attributes:true,attributeFilter:['class']});
    }
    trigger = document.activeElement; drawer.hidden = false;
    drawer.querySelector('header button').focus({preventScroll:true});
  }
  window.GeoMindReadingDrawer = {open,close};
})();
