// The same voices render the score and the short, original game sounds.
export const voices = {
  kalimba:{wave:'sine',overtones:[[2.78,.21],[5.1,.08]],attack:.006,release:1.25},
  mallet:{wave:'sine',overtones:[[4,.22],[9,.04]],attack:.004,release:.84},
  flute:{wave:'sine',overtones:[[2,.17],[3,.13]],attack:.038,release:1.15},
  pluck:{wave:'triangle',overtones:[[2,.24],[3,.11]],attack:.006,release:.82},
  glass:{wave:'sine',overtones:[[2.01,.35],[3.02,.13]],attack:.009,release:.78},
  wood:{wave:'sine',overtones:[[3.87,.34]],attack:.004,release:.29},
  round:{wave:'sine',overtones:[[2,.20]],attack:.012,release:.72},
  reed:{wave:'triangle',overtones:[[2,.13]],attack:.015,release:.60},
  air:{wave:'triangle',overtones:[],attack:.090,release:1},
  brush:{noise:true,filter:'highpass',filterHz:4100,attack:.004,release:.32},
  wind:{noise:true,filter:'bandpass',filterHz:940,attack:.03,release:.80},
  rock:{noise:true,filter:'lowpass',filterHz:550,attack:.004,release:.66},
  drum:{wave:'sine',slide:-19,overtones:[],attack:.004,release:.72},
};

const note=(voice,note,length,gain,delay=0,slide)=>({voice,note,length,gain,delay,slide});
const phrase=(voice,pitches,gain,interval,length)=>pitches.map((n,i)=>note(voice,n,length,gain,i*interval));

export function soundEffect(name,accent=0) {
  switch(name) {
    case 'sample': return phrase('kalimba',[60,64,67,72],.15,.107,.43);
    case 'menu': return phrase('mallet',[72,79],.12,.049,.14);
    case 'start': return phrase('wood',[60,67,72,79],.17,.085,.17);
    case 'resume': return phrase('glass',[67,74],.13,.085,.19);
    case 'grab': return [note('mallet',58,.105,.15,0,9),note('brush',73,.065,.033)];
    case 'slide': return [note('mallet',[60,62,64,67,69,72,69,67][accent%8],.066,.086,0,2),note('brush',66,.04,.023)];
    case 'blocked': return [note('rock',44,.082,.105),note('wood',52,.085,.15,0,-6)];
    case 'release': return phrase('wood',[59],.10,0,.069);
    case 'miss': return [note('wood',61,.092,.16),note('round',48,.18,.12,.066,-5)];
    case 'combo': return [...phrase('kalimba',[67,72,76,79,84],.146,.041,.30),
      note('round',48,.39,.16),note('brush',72,.16,.059)];
    case 'clear': {
      const pitches=accent>=6?[74,79,83,86,91]:[74,79,83];
      return [...phrase('kalimba',pitches,.135,.042,.26),note('round',55,.19,.13,0,5)];
    }
    case 'alarm': return [note('reed',61,.16,.16),note('reed',57,.19,.16,.21),note('drum',37,.14,.13)];
    case 'water': return [note('wind',55,.54,.15),note('round',56,.18,.125,0,16),note('round',69,.24,.11,.089,13)];
    case 'steam': return [note('wind',76,.35,.21),note('brush',75,.19,.09,.06)];
    case 'wind': return [note('wind',64,.38,.24),note('air',56,.33,.12,.075,5)];
    case 'machine': return [note('rock',41,.15,.21),...phrase('wood',[54,66],.15,.078,.15)];
    case 'ice': return [note('brush',79,.10,.12),...phrase('glass',[81,90],.13,.054,.14)];
    case 'support': return [note('rock',50,.145,.20),note('drum',38,.22,.15,.062),note('wood',60,.12,.12,.12)];
    case 'bell': return phrase('glass',[66,78,85],.16,.082,.29);
    case 'balloon': return [note('wind',76,.21,.13),note('round',57,.28,.17,.02,13),note('glass',79,.16,.12,.19)];
    case 'heat': return [note('rock',42,.16,.14),note('wind',68,.30,.17,.04),note('reed',50,.19,.10,.055,-8)];
    case 'stepWood': return [note('wood',48+accent*2,.071,.095),note('rock',46,.056,.10)];
    case 'stepSnow': return [note('brush',65,.083,.095),note('rock',39,.064,.07)];
    case 'stepStone': return [note('rock',42,.063,.095),note('wood',57+accent*2,.061,.078)];
    case 'win': return [...phrase('kalimba',[60,64,67,72,76,79],.155,.089,.49),
      ...phrase('round',[48,55,60],.14,.22,.61),note('flute',84,.68,.10,.52)];
    case 'arrive': return [...phrase('glass',[72,77,81,84],.17,.082,.34),...phrase('wood',[53,60],.13,.20,.31)];
    case 'lose': return [note('drum',43,.29,.24),...phrase('reed',[57,53,47],.14,.15,.27)];
    default: return [];
  }
}
