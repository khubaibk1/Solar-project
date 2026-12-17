// Seconds on the original 24 fps film. Chapter changes and title changes are independent.
export const chapters = [
  [0,"First light","A 12-petal solar flower that follows the sun."],
  [1.67,"Assembly","Twelve petals come together around the hub."],
  [5.92,"Tracking","The cursor takes the sun’s place:\nmove it, and the flower turns to follow."],
  [7.67,"Follows the sun","SUN turns to the sun on two axes."],
  [12.67,"Light to energy","Light becomes current and runs from the tip of every petal to the hub."],
  [19.67,"Power home","The energy goes into the house: the lamps along\nthe path, the porch, the windows floor by floor."],
  [24.08,"Night","At night SUN lies face to the sky\nand waits for the morning."],
  [26.67,"Mark","Power your home with your own sun."],
] as const;

export const stops = [0,5.25,7.12,10.42,19,23,25.54,28.65];
export const titles = [
  [4.53,7.98,"Inspired by the sun"],
  [9.03,12.89,"It follows the sun"],
  [18.35,21.59,"Your own sun"],
  [21.59,24.31,"Solar energy\nfor your home"],
  [24.31,26.97,"Built for Earth."],
] as const;

export const clamp = (n:number)=>Math.max(0,Math.min(1,n));
export const pad = (n:number)=>String(n).padStart(2,"0");
export const chapterAt = (time:number)=>chapters.reduce<number>((n,[start],i)=>time>=start?i:n,0);

// [film time, local minutes since midnight, solar elevation, battery percentage]
const samples = [
  [0,372,-3.2,0],[7.67,372,-3.2,0],[7.75,374,-2.6,0],
  [8.25,390,.4,0],[8.75,402,2.9,1],[9.25,449,12.1,4],[9.75,521,25.3,13],
  [10.25,611,38.5,29],[10.75,711,45.4,48],[11.25,811,40.4,68],
  [11.75,905,28,84],[12.25,975,14.9,95],[12.5,1000,10.3,98],
  [12.75,1000,10.3,100],[19.67,1000,10.3,100],[19.95,1070,-3.6,100],
  [24.08,1070,-3.6,100],[24.35,1102,-10.2,100],[26.67,1102,-10.2,100],
  [26.95,1116,-13.1,100],[30,1116,-13.1,100],
];

export function readings(time:number){
  const next = samples.findIndex(row=>row[0]>time);
  const i = next<0?samples.length-1:Math.max(1,next);
  const a=samples[i-1], b=samples[i];
  const fraction=clamp((time-a[0])/(b[0]-a[0]));
  const value=(key:number)=>a[key]+(b[key]-a[key])*fraction;
  return { minutes:Math.round(value(1)), altitude:value(2), charge:Math.round(value(3)) };
}

export function counter(time:number){
  if(time>=1.75 && time<6.1){
    return ["Petals in place",[2.42,2.68,2.99,3.45,3.73,4.22].filter(t=>time>=t).length*2,"/12"] as const;
  }
  if(time>=10.73 && time<12.97){
    const f=clamp((time-10.73)/1.02);
    return ["Efficiency",Math.round(94*f*f*(3-2*f)),"%"] as const;
  }
  if(time>=15.3 && time<19.76){
    return ["Petals lit",1+Math.round(11*clamp((time-16.8)/1.04)),"/12"] as const;
  }
}
