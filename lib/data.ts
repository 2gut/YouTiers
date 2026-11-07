const images = {
  mace: 'https://images.unsplash.com/photo-1607513746994-51f730a44832?auto=format&fit=crop&w=1400&q=85',
  forest: 'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1400&q=85',
  arena: 'https://images.unsplash.com/photo-1519608487953-e999c86e7455?auto=format&fit=crop&w=1400&q=85',
  stone: 'https://images.unsplash.com/photo-1511497584788-876760111969?auto=format&fit=crop&w=1400&q=85',
}

export const modes = [
  { slug:'mace', name:'Mace', short:'MACE', players:'1,284', tests:'96', color:'#f59e0b', image:images.mace, desc:'Точный тайминг, вертикальный бой и контроль каждого удара.' },
  { slug:'spear-mace', name:'Spear Mace', short:'SPEAR', players:'684', tests:'52', color:'#ef7255', image:images.arena, desc:'Новая арена для тех, кто владеет копьём и булавой.' },
  { slug:'sword', name:'Sword', short:'SWORD', players:'2,418', tests:'186', color:'#63b3ed', image:images.stone, desc:'Классический ближний бой. Решают дистанция и хладнокровие.' },
  { slug:'axe', name:'Axe', short:'AXE', players:'1,126', tests:'84', color:'#a78bfa', image:images.forest, desc:'Щит, топор и точный расчёт момента для атаки.' },
  { slug:'uhc', name:'UHC', short:'UHC', players:'1,206', tests:'98', color:'#4ade80', image:images.forest, desc:'Стратегия выживания и мастерство ближнего боя.' },
  { slug:'smp', name:'SMP', short:'SMP', players:'936', tests:'72', color:'#38bdf8', image:images.mace, desc:'Проверь механику в честном бою на привычной арене.' },
  { slug:'npot', name:'NPOT', short:'NPOT', players:'936', tests:'72', color:'#fb7185', image:images.arena, desc:'Бескомпромиссный бой. Подготовка встречает реакцию.' },
  { slug:'op', name:'OP', short:'OP', players:'548', tests:'41', color:'#fbbf24', image:images.stone, desc:'Сбалансируй экипировку и докажи своё превосходство.' },
  { slug:'suhc', name:'SUHC', short:'SUHC', players:'2,418', tests:'186', color:'#d97706', image:images.mace, desc:'Чистая механика. Решают тайминг, дистанция и хладнокровие.' },
  { slug:'vanilla', name:'Vanilla', short:'VANILLA', players:'402', tests:'31', color:'#86efac', image:images.forest, desc:'Базовый Minecraft PvP без дополнительных правил.' },
  { slug:'creeper', name:'Creeper', short:'CREEPER', players:'318', tests:'24', color:'#a3e635', image:images.arena, desc:'Взрывная скорость и точность в каждом столкновении.' },
  { slug:'dsmp', name:'DSMP', short:'DSMP', players:'269', tests:'18', color:'#c084fc', image:images.stone, desc:'Соревновательный формат для опытных игроков.' },
]

export const tiers = [
  {name:'HT1',label:'#f59e0b'}, {name:'LT1',label:'#fbbf24'},
  {name:'HT2',label:'#a3e635'}, {name:'LT2',label:'#4ade80'},
  {name:'HT3',label:'#38bdf8'}, {name:'LT3',label:'#818cf8'},
  {name:'HT4',label:'#f472b6'}, {name:'LT4',label:'#2dd4bf'},
  {name:'HT5',label:'#c084fc'}, {name:'LT5',label:'#34d399'},
]
