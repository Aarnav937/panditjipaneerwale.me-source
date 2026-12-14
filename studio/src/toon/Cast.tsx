import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import '../ad/fonts';
import {Character} from './rig';
import {PANDIT, idle, pose, walk} from './anim';
import {Defs} from './sets';

// Character sheet for approvals: close-up portrait + full-body poses.
export const Cast: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: 'radial-gradient(90% 60% at 50% 30%, #fbe9cf, #d9b48a)'}}>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920">
        <Defs />
        {/* portrait */}
        <Character look={PANDIT} pose={pose(idle(f, 1), {x: 540, y: 2080, s: 2.7, turn: 0.18, smile: 0.9, blink: 0, look: 0.1})} />
        <rect x={0} y={1000} width={1080} height={920} fill="rgba(251,233,207,0.94)" />
        <Character look={PANDIT} pose={pose(idle(f, 1), {x: 210, y: 1800, s: 1.05, turn: 0.5, smile: 0.7, shF: 20, elF: 30})} />
        <Character look={PANDIT} pose={pose(idle(f, 2), walk(f / 26), {x: 540, y: 1800, s: 1.05, turn: 0.55, smile: 0.5})} />
        <Character look={PANDIT} pose={pose(idle(f, 3), {x: 860, y: 1800, s: 1.05, face: -1, turn: 0.3, smile: 0.9, mouth: 0.6, brow: 0.6, shF: 150, elF: 20})} />
      </svg>
    </AbsoluteFill>
  );
};
