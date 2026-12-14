(function(){
  const previousEnterPlatformV78=enterPlatform;
  enterPlatform=function(role,name){
    previousEnterPlatformV78(role,name);
    if(role==='student'){setTimeout(function(){const hub=byId('courseHub');if(hub){hub.classList.remove('hidden');hub.style.display='';}byId('courseReturnBtn')?.classList.add('hidden');if(typeof renderCourseHubV48==='function')renderCourseHubV48();},120);}
  };
  const previousOpenCourseHubV78=openCourseHub;
  openCourseHub=function(){const r=previousOpenCourseHubV78();const hub=byId('courseHub');if(hub){hub.classList.remove('hidden');hub.style.display='';}byId('courseReturnBtn')?.classList.add('hidden');if(typeof renderCourseHubV48==='function')renderCourseHubV48();return r;};
})();
