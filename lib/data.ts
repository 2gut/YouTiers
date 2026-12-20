const images = {
  forest: 'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1400&q=85',
}

export const modes = [
  { slug:'vanilla', name:'Vanilla', short:'VANILLA', players:'402', tests:'31', color:'#86efac', image:images.forest, desc:'Базовый Minecraft PvP без дополнительных правил.' },
]

export const tiers = [
  {name:'HT1',label:'#f59e0b'}, {name:'LT1',label:'#fbbf24'},
  {name:'HT2',label:'#a3e635'}, {name:'LT2',label:'#4ade80'},
  {name:'HT3',label:'#38bdf8'}, {name:'LT3',label:'#818cf8'},
  {name:'HT4',label:'#f472b6'}, {name:'LT4',label:'#2dd4bf'},
  {name:'HT5',label:'#c084fc'}, {name:'LT5',label:'#34d399'},
]
