// Switch scenery only. The renderer, tree, photo frames and interaction state are owned by the host.
export function createThemeSwitcher({scene, sky, baseSnow, baseFloor, factories, resources, lite=false, reduceMotion=false}) {
  let key='classic', active=null;
  function classicVisible(on) {
    sky.enabled=on;
    baseSnow.visible=on;
    baseFloor.visible=on;
  }
  function reset() {
    if(active){
      scene.remove(active.object);
      active.dispose();
      active=null;
    }
    key='classic';
    classicVisible(true);
  }
  return {
    choose(value){
      const next=Object.prototype.hasOwnProperty.call(factories,value)?value:'classic';
      if(next===key)return key;
      reset();
      if(next==='classic')return key;
      let created;
      try {
        created=factories[next](resources,{lite});
        if(!created?.object)throw new Error('Theme needs a scene object.');
        scene.add(created.object);
        active=created;
        key=next;
        classicVisible(false);
      } catch {
        if(created?.object)scene.remove(created.object);
        created?.dispose?.();
        classicVisible(true);
      }
      return key;
    },
    frame(dt,time){active?.update(reduceMotion?0:dt,reduceMotion?0:time);},
    fall:()=>active?.object?.userData?.wpFall||null,
    dispose:reset,
  };
}
