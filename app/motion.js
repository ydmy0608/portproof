'use client';

import { useGSAP } from '@gsap/react';
import gsap from 'gsap';

gsap.registerPlugin(useGSAP);

export function usePortMotion(scope, report, selection) {
  useGSAP(() => {
    const motion = gsap.matchMedia();
    motion.add('(prefers-reduced-motion: no-preference)', () => {
      const root = scope.current;
      if (!root) return;
      const scene = root.querySelector('.hero-scene');
      const timeline = gsap.timeline({defaults:{ease:'power3.out'}});
      if (scene) timeline.fromTo(scene, {scale:1.06}, {scale:1,duration:1.65,clearProps:'transform'}, 0);
      timeline.from(root.querySelectorAll('[data-arrive]'), {
        y:16, autoAlpha:0, duration:.7, stagger:.11, clearProps:'transform,opacity,visibility',
      }, .08);
    }, scope);
    return () => motion.revert();
  }, {scope});

  useGSAP(() => {
    if (!report) return;
    const motion = gsap.matchMedia();
    motion.add('(prefers-reduced-motion: no-preference)', () => {
      const entries = scope.current?.querySelectorAll('[data-report-entry]');
      if (entries?.length) gsap.from(entries, {
        y:5, opacity:.66, stagger:{each:.035, amount:.16},
        duration:.32, ease:'power2.out', clearProps:'transform,opacity',
      });
    }, scope);
    return () => motion.revert();
  }, {scope, dependencies:[report], revertOnUpdate:true});

  useGSAP(() => {
    if (!report || selection === undefined) return;
    const motion = gsap.matchMedia();
    motion.add('(prefers-reduced-motion: no-preference)', () => {
      const targets = scope.current.querySelectorAll('[data-evidence] mark, [data-evidence] .missing');
      if (targets.length) gsap.fromTo(targets, {opacity:.43}, {opacity:1,duration:.28,clearProps:'opacity'});
    }, scope);
    return () => motion.revert();
  }, {scope,dependencies:[report,selection],revertOnUpdate:true});
}
