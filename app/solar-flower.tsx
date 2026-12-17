"use client";

import { useEffect, useRef } from "react";
import * as T from "three";

function flower() {
  const rotor = new T.Group();
  const silver = new T.MeshStandardMaterial({ color: 0xb3aea1, roughness: .32, metalness: .66 });
  const graphite = new T.MeshStandardMaterial({ color: 0x272727, roughness: .37, metalness: .48 });
  const arm = new T.Group();
  const rail = new T.Mesh(new T.BoxGeometry(.073, 1.85, .08), silver);
  rail.position.set(0, 1, -.07);
  arm.add(rail);

  // The photovoltaic strips step outwards from the spoke into a rounded rim.
  const outline = new T.Shape();
  outline.moveTo(-.04,.24);
  for (let row = 0; row < 15; row++) {
    const y = .24 + row * .11;
    const width = Math.floor(y * 5) * .048;
    outline.lineTo(-width,y);
    outline.lineTo(-width,y+.11);
  }
  outline.quadraticCurveTo(0,2.13,.432,1.89);
  for (let row = 14; row >= 0; row--) {
    const y = .24 + row * .11;
    const width = Math.floor(y * 5) * .048;
    outline.lineTo(width,y+.11);
    outline.lineTo(width,y);
  }
  outline.closePath();
  const plate = new T.ExtrudeGeometry(outline,{depth:.028,bevelSize:.006,bevelThickness:.006,bevelSegments:2});
  arm.add(new T.Mesh(plate,[graphite,silver]));
  const tracks: number[] = [];
  for(let col=-8;col<=8;col++){
    const x = col*.048;
    const start = .25 + .11 * Math.max(0,Math.ceil(((Math.abs(col)+1)/5-.24)/.11));
    tracks.push(x,start,.035,x,2.003-.64*x*x,.035);
  }
  for(let row=1;row<16;row++){
    const y=.24+row*.11, w=.048*Math.floor((y-.1)*5);
    tracks.push(-w,y,.035,w,y,.035);
  }
  const grid = new T.BufferGeometry();
  grid.setAttribute("position",new T.Float32BufferAttribute(tracks,3));
  arm.add(new T.LineSegments(grid,new T.LineBasicMaterial({color:0xaaa699,transparent:true,opacity:.22})));
  for(let i=0;i<12;i++){
    const petal=arm.clone();
    petal.rotation.z=i*Math.PI/6 + .11;
    rotor.add(petal);
  }
  const hub = new T.Mesh(new T.CylinderGeometry(.19,.25,.19,12),silver);
  hub.rotation.x=Math.PI/2;
  rotor.add(hub);
  for(let i=0;i<6;i++){
    const cap = new T.Mesh(new T.CylinderGeometry(.077,.099,.075,6),silver);
    const angle=i*Math.PI/3;
    cap.position.set(.115*Math.sin(angle),.115*Math.cos(angle),.114);
    cap.rotation.set(Math.PI/2,angle,.2);
    rotor.add(cap);
  }
  rotor.add(new T.Mesh(new T.SphereGeometry(.065,24,12),graphite).translateZ(.135));
  return rotor;
}

export default function SolarFlower() {
  const host=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const el=host.current!;
    const canvas=document.createElement("canvas");
    const context=canvas.getContext("webgl2",{antialias:true,alpha:true});
    if(!context) return;
    const renderer=new T.WebGLRenderer({canvas,context,antialias:true,alpha:true});
    renderer.setPixelRatio(Math.min(devicePixelRatio,2));
    el.appendChild(renderer.domElement);
    const scene=new T.Scene();
    const camera=new T.PerspectiveCamera(39,1,.1,30);
    const rotor=flower();
    const light=new T.PointLight(0xffe7bf,19);
    const rim=new T.DirectionalLight(0xfff7ea,3);
    rim.position.set(-4,4,2);
    scene.add(rotor,light,rim,new T.HemisphereLight(0xfff9ee,0x776f64,1.1));
    const resize=new ResizeObserver(()=>{
      camera.aspect=el.clientWidth/el.clientHeight;
      camera.position.z=6.5/Math.min(1,camera.aspect*1.12);
      camera.updateProjectionMatrix();
      renderer.setSize(el.clientWidth,el.clientHeight);
    });
    resize.observe(el);
    let x=-.38,y=.12;
    function aim(e:PointerEvent){
      x=e.clientX/innerWidth*2-1;
      y=e.clientY/innerHeight*2-1;
    }
    window.addEventListener("pointermove",aim);
    renderer.setAnimationLoop(()=>{
      rotor.rotation.y+=(x*.83-rotor.rotation.y)*.095;
      rotor.rotation.x+=(y*.7-rotor.rotation.x)*.095;
      light.position.set(x*3.5,-y*2.5,1.2);
      const label=el.querySelector("output")!;
      label.textContent=(90-Math.hypot(rotor.rotation.x,rotor.rotation.y)*180/Math.PI).toFixed(1)+"°";
      renderer.render(scene,camera);
    });
    return ()=>{
      window.removeEventListener("pointermove",aim);
      resize.disconnect();
      renderer.setAnimationLoop(null);
      scene.traverse(obj=>{
        if(obj instanceof T.Mesh || obj instanceof T.LineSegments){
          obj.geometry.dispose();
          for(const material of [obj.material].flat()) material.dispose();
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  },[]);
  return <div ref={host} className="sun-flower"><span><output/> Tilt<br/>Target: cursor</span></div>;
}
