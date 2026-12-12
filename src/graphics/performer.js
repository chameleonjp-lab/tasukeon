import { TAU, clamp, ease, mix } from './mesh.js';
import { strideLength } from './chameleon.js';

// Pace on the current platform while watching the relevant part of the stage.
const gestures = {
  home: t => ({look:-.23, tilt:.12, gesture:1.24+.64*Math.sin(t*4.9)}),
  drain: t => ({look:-.41+.31*Math.sin(t*1.35),tilt:-.28+.29*Math.cos(t*1.9),gesture:.55+.41*Math.sin(t*2.3)}),
  well: t => ({look:-.25+.30*Math.sin(t*1.35),tilt:.37+.27*Math.sin(t*2.0),gesture:.66+.43*Math.cos(t*2.6)}),
  depot: t => ({look:-.69+.23*Math.cos(t*1.65),tilt:-.20+.13*Math.sin(t*2.7),gesture:.49+.35*Math.sin(t*2.35)}),
  hall: t => ({look:-.26-.23*Math.sin(t*1.7),tilt:.45+.19*Math.cos(t*2.5),guard:.49+.33*Math.sin(t*2.2)}),
  canyon: t => ({look:-.24+.15*Math.sin(t*1.5),tilt:.17*Math.cos(t*2.6),guard:.45+.37*Math.sin(t*3.6)}),
};

// Ease into and out of the walk, with a steady pace in the middle.
export function walkProgress(value,start,end=1) {
  const t = clamp((value-start)/(end-start));
  const ramp = .16;
  if (t<ramp) return t*t/(2*ramp*(1-ramp));
  if (t>1-ramp) return 1-(1-t)**2/(2*ramp*(1-ramp));
  return (t-ramp/2)/(1-ramp);
}

export function createPerformer(character) {
  let groundX, groundZ, heading, anchorX, anchorZ;
  let start = null, stride = 0, walk = 0, directionX = 1, directionZ = 0;
  let attention = 0, boardLook = 0, boardTilt = 0, idleOffset = 0;

  return (f,{
    x,y,z=0,size=.80,angle=-.38,action,pace=0,rideX=0,rideZ=0,crouch=0,step=0,exitX=x,exitZ=z,retreat=null,
  }) => {
    const t = f.time;
    const blend = 1-Math.exp(-12*f.dt);
    const ending = f.won || f.failed;
    const failure = f.failed ? (f.outcome ?? 0) : 0;
    const paceAngle = t*.23*TAU;
    const cell = f.game?.drag?.cell;
    const tracking = !ending && !f.reduced && !!cell;
    attention = f.reduced ? 0 : mix(attention,Number(tracking),blend);
    if (!ending && !f.reduced) {
      const paceTarget=pace*(1-Math.cos(paceAngle))*.5*(1-.85*attention);
      idleOffset=f.snap?paceTarget:mix(idleOffset,paceTarget,blend);
    }
    const retreatStep = f.failed && retreat ? walkProgress(failure,.12) : 0;
    const enteringResult = ending && !start;
    if (enteringResult) start = {x:groundX ?? x+idleOffset,z:groundZ ?? z};
    let nextX = x+idleOffset, nextZ = z;
    if (ending) {
      // Keep the last displayed place, including a step away from the centre of the ledge.
      nextX = f.won ? mix(start.x,exitX,step) : start.x+(retreat?.[0] ?? 0)*retreatStep;
      nextZ = f.won ? mix(start.z,exitZ,step) : start.z+(retreat?.[1] ?? 0)*retreatStep;
    }

    const dx = nextX-(groundX ?? nextX), dz = nextZ-(groundZ ?? nextZ);
    const distance = Math.hypot(dx,dz);
    const anchorSpeed = Math.hypot(x-(anchorX??x),z-(anchorZ??z))/Math.max(f.dt,.001);
    anchorX=x;
    anchorZ=z;
    const movingToSafety=f.won || (f.game?.phase==='playing' && anchorSpeed>.23);
    const groundSpeed = distance/Math.max(f.dt,.001);
    if (distance>1e-5) {
      const direction = Math.abs(dx)>1e-5 ? Math.sign(dx) : Math.sign(dz);
      const previous=Math.floor(stride*2/strideLength+.5);
      stride += direction*distance/size;
      const landing=Math.floor(stride*2/strideLength+.5);
      if(movingToSafety && f.dt>0 && landing!==previous && groundSpeed>.26) f.cue?.('step',Math.abs(landing%2));
      directionX = dx/distance*direction;
      directionZ = dz/distance*direction;
    }
    walk = mix(walk,clamp(groundSpeed/.26),blend);
    if (f.reduced && !ending) walk=0;
    groundX=nextX;
    groundZ=nextZ;

    const glance = (1-ease(f.run/.25))*(1-ease(failure/.56));
    const idleHeading = f.reduced ? 0 : -.27*Math.sin(paceAngle)*glance;
    const towardsCamera = f.reduced ? 0 : ease((step-.75)/.25)*-.65;
    const walkingHeading=f.won && step<.90 ? Math.atan2(-directionZ,directionX)*ease(walk)*.62 : 0;
    heading ??= angle;
    if (!enteringResult && (!f.reduced || ending)) {
      heading = mix(heading,angle+idleHeading+towardsCamera+walkingHeading,blend);
    }
    character.root.rotation.y = heading;
    const floor=typeof y==='function'?y(groundX+rideX):y;
    character.root.position.set(groundX+rideX,floor-.015*size,groundZ+rideZ);
    character.root.scale.setScalar(size);

    if (tracking) {
      boardLook = mix(boardLook,-.70 + (cell.x+.5)/f.game.width*.76,blend);
      boardTilt = mix(boardTilt,-.29-(cell.y+.5)/f.game.height*.26,blend);
    }
    const gesture = gestures[action](t);
    const strength=f.response ?? 0;
    const reactionLook=ending?0:(f.reactLook ?? 0)*clamp(strength)*.73;
    const idle = f.reduced ? 0 : glance*(1-attention*.80);
    const relief = f.won ? ease((step-.91)/.09) : 0;
    const celebration = f.reduced ? relief*.23 : relief*(.62+.23*Math.sin(t*6.1));
    character.pose({
      time:t,walk,stride,
      directionX:directionX*Math.cos(heading)-directionZ*Math.sin(heading),
      directionZ:directionX*Math.sin(heading)+directionZ*Math.cos(heading),
      danger:f.progress,defeat:ease(failure),celebration,
      look:(gesture.look ?? 0)*idle+boardLook*attention+reactionLook,
      tilt:(gesture.tilt ?? 0)*idle+boardTilt*attention,
      gesture:(gesture.gesture ?? 0)*idle*.74+.42*attention,
      guard:(gesture.guard ?? 0)*idle+.21*attention,crouch,
      response:strength*(1-relief*.65),reactAge:f.reactAge,attention,
    });
  };
}
