'use client';

// Spring and drawing adapted from Bencho Checklist © Lorenzo Cabra, MIT.
// https://github.com/cabralorenzo/bencho/tree/main/blocks/checklist
import {useEffect,useRef,useState} from 'react';

const springOf = (tune: number) => ({
  /* stiffness: how hard it is pulled toward the target */
  k: 0.08 + (tune / 100) * 0.16,
  /* decay, per frame: how much of the velocity survives */
  d: 0.62 + (tune / 100) * 0.2,
});

/* Units matter. The snap threshold is absolute, so a caller
   works in pixels or in 0..100 — a spring driven over 0..1
   would be "settled" before it had visibly moved. */
function useSpring(target: number, tune = 50, instant = false) {
  const [at, setAt] = useState(target);
  const cur = useRef(target);
  const vel = useRef(0);
  const raf = useRef(0);

  useEffect(() => {
    if (instant) {
      cur.current = target;
      vel.current = 0;
      setAt(target);
      return;
    }
    const { k, d } = springOf(tune);
    let prev = 0;
    const tick = (t: number) => {
      const dt = prev ? clamp((t - prev) / 16.67, 0, 2.5) : 1;
      prev = t;
      vel.current += (target - cur.current) * k * dt;
      vel.current *= Math.pow(d, dt);
      cur.current += vel.current * dt;
      if (Math.abs(target - cur.current) < 0.02 && Math.abs(vel.current) < 0.02) {
        cur.current = target;
        vel.current = 0;
        setAt(target);
        raf.current = 0;
        return;
      }
      setAt(cur.current);
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf.current);
      raf.current = 0;
    };
  }, [target, tune, instant]);

  return at;
}

/* Read once, the way the wheel and the pill nav do. A
   preference, not a live input. */


const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));



export function EvidenceCheck({checked,onChange}: {checked:boolean;onChange:()=>void}) {
  const [still,setStill]=useState(true);
  useEffect(() => {
    const media=window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync=()=>setStill(media.matches);
    sync();
    media.addEventListener('change',sync);
    return ()=>media.removeEventListener('change',sync);
  },[]);
  const t=useSpring(checked?100:0,50,still)/100;
  const held=clamp(t,0,1);
  return <label className="evidence-check">
    <input type="checkbox" checked={checked} onChange={onChange}/>
    <span className="evidence-box" aria-hidden="true">
      <span style={{transform:`scale(${t})`}}/>
      <svg viewBox="0 0 24 24"><path d="M6 12.4 L10.3 16.7 L18 7.6" pathLength={1} strokeDasharray={1} strokeDashoffset={1-held}/></svg>
    </span>
    <span>标记此条已审阅</span>
  </label>;
}
