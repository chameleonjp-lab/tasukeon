const deviceSounds = {
  fork:'water',vat:'water',vent:'steam',valve:'water',pipe:'water',sluice:'water',porthole:'water',glass:'water',
  hourglass:'wind',hatch:'machine',slope:'support',net:'support',tray:'support',plant:'wind',lattice:'support',
  ice:'ice',sandbags:'support',beam:'support',post:'support',curtain:'wind',barrels:'support',supply:'support',
  balance:'support',wool:'support',slab:'support',weights:'support',rail:'machine',belt:'machine',fan:'wind',
  trolley:'machine',rotor:'machine',shutter:'machine',ladder:'support',bridge:'support',switch:'machine',winch:'machine',
  windmill:'wind',brake:'machine',pins:'machine',rope:'support',gauge:'steam',magnet:'machine',gear:'machine',lift:'machine',
  mirror:'bell',receiver:'bell',shell:'bell',gong:'bell',lamps:'bell',key:'bell',ring:'water',boat:'water',screen:'machine',
};

export function deviceState(game) {
  const {state:s,stage}=game;
  if(stage.world) {
    const seen=new Set();
    const devices=stage.world.props.flatMap(([kind,key],i,props)=>{
      if(!key || seen.has(key)) return [];
      seen.add(key);
      return [{kind,value:s.values[key]??0,at:props.length>1?i/(props.length-1)*2-1:0}];
    });
    // A marked control may have no separate 3D prop (e.g. the key in 23).
    for(const {key,x,board} of stage.controls) {
      if(x===undefined || seen.has(key)) continue;
      seen.add(key);
      const at=2*(game.boards[board].x+x+.5)/game.width-1;
      devices.push({kind:key==='key'?'key':'switch',value:s.values[key]??0,at});
    }
    return devices;
  }
  switch(stage.id){
    case '12': return [{kind:'balloon',value:s.balloons,at:0}];
    case '25': return s.switches.map((value,i)=>({kind:'switch',value,at:i-1}));
    case '31': return s.supports.map((value,i)=>({kind:'post',value,at:i*2-1}));
    case '42': return [{kind:'heat',value:s.valves,at:-.7}];
    default: return [];
  }
}

export function handFeedback(game,before,after,groups) {
  const count=groups.reduce((sum, group)=>sum+group.length,0);
  const changed=after.filter(({value},i)=>value!==before[i]?.value);
  const device=changed.find(({value})=>value>0) ?? changed[0];
  const earlyRescue=game.stage.id==='01'&&game.result?.won?'water':
    game.stage.id==='42'&&game.result?.won?'support':null;
  const tone=earlyRescue ?? (device ? deviceSounds[device.kind] ?? device.kind : null);
  return {count,tone,at:device?.at ?? 0};
}

export function footstep(stage) {
  const {theme,field}=stage.world ?? {};
  if(theme==='snow') return 'stepSnow';
  if(['boat','dock','lift','twin','rooms','gondola'].includes(field) ||
    ['forest','harbor','mill'].includes(theme) || ['12','42'].includes(stage.id)) return 'stepWood';
  return 'stepStone';
}
