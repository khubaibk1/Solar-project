"use client";

import dynamic from "next/dynamic";
import { SolarFrame, type ScrubRenderer } from "./solar-frame";
import { useEffect, useRef, useState } from "react";
import { chapters, chapterAt, clamp, counter, pad, readings, stops, titles } from "./solar-timeline";

const SolarFlower = dynamic(()=>import("./solar-flower"),{ssr:false});
const FPS = 24;
const LAST_FRAME = 30 - 1 / FPS;
const RESPONSE = 15;
const MAX_SPEED = 4;

export function SolarStory(){
  const video=useRef<HTMLVideoElement>(null);
  const renderScrub=useRef<ScrubRenderer|null>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  const [time,setTime]=useState(0);
  const [paused,setPaused]=useState(false);
  const [muted,setMuted]=useState(true);
  const [interactive,setInteractive]=useState(false);
  const [order,setOrder]=useState(false);
  const touch=useRef(0);
  const remainder=useRef(0);
  const motion=useRef<{target:number; position:number; velocity:number} | null>(null);
  const index=chapterAt(time);
  const [start,name,description]=chapters[index];
  const progress=clamp((time-start)/((chapters[index+1]?.[0]??30)-start));
  const {charge,minutes,altitude}=readings(time);
  const metric=counter(time);
  const title=titles.find(([from,to])=>time>=from && time<to);
  const end=index===7;
  const tracking=index===2;

  function seek(to:number){
    const media=video.current!;
    remainder.current=0;
    motion.current=null;
    renderScrub.current?.(null);
    media.pause();
    media.currentTime=to;
    setTime(to);
    setPaused(true);
    setInteractive(false);
  }
  function toggle(){
    const media=video.current!;
    if (motion.current) seek(motion.current.position);
    remainder.current=0;
    setInteractive(false);
    if(media.paused){
      if(media.currentTime>=29.9) media.currentTime=0;
      void media.play().catch(()=>setPaused(true));
    }else media.pause();
  }
  function sound(){
    const media=video.current!;
    media.muted=!media.muted;
    setMuted(media.muted);
  }
  function scrub(delta:number){
    if (!delta) return;
    const media=video.current!;
    if (!motion.current) {
      media.pause();
      setInteractive(false);
      const position=Math.min(LAST_FRAME,media.currentTime+remainder.current);
      motion.current={target:position,position,velocity:0};
    }
    const state=motion.current;
    const next=Math.max(0,Math.min(LAST_FRAME,state.target+delta));
    // Reverse immediately, without having to scroll back through queued momentum.
    if ((state.target-state.position)*delta<0) {
      state.target=Math.max(0,Math.min(LAST_FRAME,state.position+delta));
      state.velocity=0;
    } else {
      // Keep a long fling from continuing for seconds after the gesture ends.
      state.target=Math.max(state.position-1.8,Math.min(state.position+1.8,next));
    }
  }

  useEffect(()=>{
    const media=video.current!;
    const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
    if(reduced) seek(7.12);
    else void media.play().catch(()=>setPaused(true));
    let frame=0;
    let last=performance.now();
    function tick(now:number){
      const dt=Math.min((now-last)/1000, .05);
      last=now;
      const state=motion.current;
      if(!state && !media.seeking) setTime(Math.floor(media.currentTime*FPS)/FPS);
      if (state) {
        // Critically damped motion runs independently of the decoder and refresh rate.
        const distance=state.target-state.position;
        const decay=Math.exp(-RESPONSE*dt);
        const impulse=state.velocity-RESPONSE*distance;
        const step=distance-(distance-impulse*dt)*decay;
        state.velocity=Math.max(-MAX_SPEED,Math.min(MAX_SPEED,(state.velocity-RESPONSE*impulse*dt)*decay));
        state.position+=Math.max(-MAX_SPEED*dt,Math.min(MAX_SPEED*dt,step));
        const settled=reduced || Math.abs(state.target-state.position)<.5/FPS;
        const position=settled?state.target:state.position;
        const nextFrame=Math.min(719,Math.round(position*FPS));
        setTime(nextFrame/FPS);
        if (settled) {
          renderScrub.current?.(null);
          if (Math.floor(media.currentTime*FPS)!==nextFrame) media.currentTime=(nextFrame+.01)/FPS;
          remainder.current=position-media.currentTime;
          motion.current=null;
        } else if (!renderScrub.current?.(position) && !media.seeking &&
                   nextFrame!==Math.floor(media.currentTime*FPS)) {
          // Use the film while the first preview pack loads.
          media.currentTime=(nextFrame+.01)/FPS;
        }
      }
      frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
    function key(e:KeyboardEvent){
      if(dialog.current?.open || e.metaKey || e.ctrlKey || e.altKey) return;
      const current=chapterAt(media.currentTime);
      if(["ArrowRight","ArrowDown","PageDown"].includes(e.key)) seek(stops[Math.min(7,current+1)]);
      else if(["ArrowLeft","ArrowUp","PageUp"].includes(e.key)) seek(stops[Math.max(0,current-1)]);
      else if(e.key==="Home") seek(0);
      else if(e.key==="End") seek(stops[7]);
      else if(e.key.toLowerCase()==="m") sound();
      else if(e.key===" " && !(e.target instanceof HTMLButtonElement)) toggle();
      else return;
      e.preventDefault();
    }
    window.addEventListener("keydown",key);
    return ()=>{cancelAnimationFrame(frame);window.removeEventListener("keydown",key)};
  },[]);

  function openContact(preorder:boolean){
    if (motion.current) seek(motion.current.position);
    else video.current?.pause();
    setOrder(preorder);
    dialog.current?.showModal();
  }
  return <main className="sun-site relative isolate overflow-hidden" data-chapter={index}
    onWheel={e=>{
      if(dialog.current?.open || e.ctrlKey) return;
      const unit=e.deltaMode===1 ? 24 : e.deltaMode===2 ? innerHeight : 1;
      scrub(Math.max(-180,Math.min(180,e.deltaY*unit))*.0045);
    }}
    onTouchStart={e=>{touch.current=e.touches[0].clientY}}
    onTouchMove={e=>{
      const y=e.touches[0].clientY;
      if(!dialog.current?.open && e.touches.length===1) scrub((touch.current-y)*3.5/innerHeight);
      touch.current=y;
    }}
    onPointerMove={e=>{
      if(!tracking || dialog.current?.open || motion.current || e.pointerType==="touch") return;
      e.currentTarget.style.setProperty("--light-x",e.clientX+"px");
      e.currentTarget.style.setProperty("--light-y",e.clientY+"px");
      if(e.clientY>innerHeight*.15 && e.clientY<innerHeight*.85 &&
        (e.movementX || e.movementY) && !interactive){
        video.current?.pause();
        setInteractive(true);
      }
    }}>
    <video ref={video} className="sun-film" src="/sun-motion.mp4" poster="/sun-first.jpg" muted={muted} playsInline loop preload="auto"
      onPlay={()=>setPaused(false)} onPause={()=>setPaused(true)} aria-hidden="true"/>
    <SolarFrame video={video} renderScrub={renderScrub}/>
    {tracking && interactive && <SolarFlower/>}
    <div className="sun-shade"/>
    <div className="sun-crosses" aria-hidden="true"><i/><i/><i/><i/></div>
    <header className="flex items-center justify-between">
      <button className="sun-brand flex items-center" onClick={()=>{seek(0);toggle()}} aria-label="Replay SUN"><i/>SUN<sup>™</sup></button>
      <nav className="flex items-center" aria-label="Solar flower">
        {["Design","Technology","Energy","Contact"].map((label,i)=>
          <button key={label} aria-current={(index<3?0:index<5?1:index<7?2:3)===i?"step":undefined}
            onClick={()=>seek(stops[[1,3,5,7][i]])}>{label}</button>)}
        {time<26.9 && <button className="sun-cta" style={{backgroundImage:"linear-gradient(to right,#ffca6e "+charge+"%,#f5f4ea "+charge+"%)"}} onClick={()=>openContact(true)}>Pre-order</button>}
      </nav>
    </header>
    {end && time>=27.48 && time<29.58 && <section className="sun-end flex flex-col items-center text-center"
      style={{opacity:clamp((29.58-time)*4)}}>
      <h1>SUN<sup>®</sup></h1>
      <p style={{opacity:clamp((time-27.8)*4)}}>{description}</p>
      {time>=28.03 && <div className="flex items-center gap-6"><button className="sun-cta" onClick={()=>openContact(true)}>Pre-order</button>
      <button onClick={()=>openContact(false)}>Contact ›</button></div>}
    </section>}
    <section className="sun-copy">
      {title && <h1 key={title[2]} style={{opacity:clamp((title[1]-time)*4)}}>{title[2]}</h1>}
      {!end && <p key={name}>{description}</p>}
    </section>
    {metric && <aside key={metric[0]}>{metric[0]}
      <div><b key={metric[1]}>{metric[1]}</b><span>{metric[2]}</span></div>
    </aside>}
    <footer className="flex items-center justify-between">
      <div className="flex items-center">
        <div className="sun-dots flex items-center">
          {chapters.map(([,label],i)=><button key={label} aria-label={label} title={label} aria-current={index===i?"step":undefined}
            onClick={()=>seek(stops[i])}><i style={{transform:"scaleX("+(index===i?Math.max(.04,progress):index>i?1:0)+")"}}/></button>)}
        </div>
        <button className="sun-chapter" onClick={toggle} aria-label={paused?"Play":"Pause"}>{pad(index)} <span key={name}>{name}</span></button>
      </div>
      <div className="sun-play flex items-center gap-4">
        <button onClick={index===0 && !paused?()=>scrub(1.8):toggle}>{paused?"Play ▷":index===0?"Scroll ↓":"Pause Ⅱ"}</button>
        <button onClick={sound} aria-label={muted?"Enable sound":"Mute sound"} title="Sound (M)">
          <svg viewBox="0 0 24 24" width="17" height="17" stroke="currentColor" fill="none" strokeWidth="1.6"><path d="M3 9h4l5-4v14l-5-4H3Z"/><path d={muted?"m16 9 6 6m0-6-6 6":"M15 8q4 4 0 8m3-11q7 7 0 14"}/></svg>
        </button>
      </div>
      <div className="sun-info flex"><span>{Math.floor(minutes/60)%12||12}:{pad(minutes%60)} {minutes>=720?"PM":"AM"}</span><span>Sun <b>{altitude.toFixed(1)}°</b></span><span>Charge <b>{charge} %</b></span></div>
    </footer>
    <dialog ref={dialog} className="m-auto" onClick={e=>{if(e.target===dialog.current)dialog.current.close()}}>
      <article><button className="float-right" aria-label="Close" onClick={()=>dialog.current?.close()}>✕</button>
        <h2>{order?"Pre-order SUN":"Contact"}</h2>
        <p>SUN® is a concept by Fantik Studio®. {order?"This portfolio demo doesn’t take orders.":"Get in touch with the design studio."}</p>
        <a href="mailto:hello@fantik.studio">hello@fantik.studio ↗</a>
        <a href="https://dribbble.com/shots/27837478-solar-energy-3d-website-sun" target="_blank" rel="noreferrer">Original design and motion ↗</a>
      </article>
    </dialog>
  </main>
}
