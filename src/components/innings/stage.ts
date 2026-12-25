import * as T from 'three';
import {makeGround} from './ground';
import {makeDrive} from './drive';
import {makeMorning} from './morning';
import type {Match,Filter} from './model';

export function createStage(canvas:HTMLCanvasElement){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.8));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(36,1,.1,100);
  const sky=new T.HemisphereLight(0xfff3e1,0xaac0f9,1.98);
  const key=new T.DirectionalLight(0xffdeb1,2.15),rim=new T.DirectionalLight(0xb4e0ff,1.15);
  key.position.set(-5,9,6);rim.position.set(3,5,-8);key.castShadow=true;
  Object.assign(key.shadow.camera,{left:-9,right:9,bottom:-9,top:9,near:.1,far:38});
  key.shadow.mapSize.set(1024,1024);key.shadow.normalBias=.018;key.shadow.bias=-.0003;
  scene.add(sky,key,rim);
  const ground=makeGround();
  let room:ReturnType<typeof makeMorning>,drive:ReturnType<typeof makeDrive>,active:T.Group;
  let w=0,h=0;
  return (m:Match,i:number,t:number,time:number,filter:Filter,angle:number,still:boolean)=>{
    if(!canvas.clientWidth||!canvas.clientHeight)return;
    if(w!==canvas.clientWidth||h!==canvas.clientHeight){
      w=canvas.clientWidth;h=canvas.clientHeight;renderer.setSize(w,h,false);
      camera.aspect=w/h;camera.updateProjectionMatrix();
    }
    if(i===1)room??=makeMorning();
    if(i===2)drive??=makeDrive();
    const current=(i===1?room:i===2?drive:ground).group;
    if(current!==active){
      if(active)scene.remove(active);
      active=current;scene.add(current);
    }
    if(i===1)room.update(t,time,still);
    else if(i===2)drive.update(t,time,still);
    else ground.update(m,i,t,time,filter,still);
    const ease=t*t*(3-2*t);
    const [x,y,z,ay,span]=i===1?[8,7.55,12.7,1.48,14.1]:
      i===2?[9-ease*4,6-ease*1.7,13.1,1,16.4]:
      i===3?[7-ease*6,5+ease*4,15.6,1,16]:
      i===4?[.25,20.8,12.4,.66,17]:[3.8,9.3,16,.94,15.9];
    const target=new T.Vector3(0,ay,0);
    const offset=new T.Vector3(x,y-ay,z);
    const yaw=angle+(still?0:i===0?.074*Math.sin(time*.31):i===1?.115*(ease-.55):0);
    offset.applyAxisAngle(new T.Vector3(0,1,0),yaw);
    offset.setLength(Math.max(offset.length(),span/(2*Math.tan(Math.PI*.1)*camera.aspect)));
    if(i===3&&!still){
      // Follow the example delivery from beside the wicket, then open out to the oval.
      const k=T.MathUtils.smoothstep(t,.45,.97);
      offset.lerp(new T.Vector3(3.65,1.4,1.38).multiplyScalar(Math.max(1,1.25/camera.aspect)),1-k);
      target.lerp(new T.Vector3(0,.36,.3),1-k);
    }
    camera.position.copy(target).add(offset);camera.lookAt(target);
    renderer.render(scene,camera);
  };
}
