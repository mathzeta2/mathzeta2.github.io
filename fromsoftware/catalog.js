const games = [
 {
  id:'elden', title:'艾尔登法环', en:'Elden Ring', year:2022, genre:'开放世界动作 RPG',
  lead:'黄金律法破碎，赐福再度照向褪色者。|穿过雾海，踏上交界地，走向黄金树的光芒。',
  platform:'PS4 / PS5 / Xbox One / Xbox Series X|S / PC',
  theme:'黄金树下的岔路',
  story:'艾尔登法环破碎后，半神各自夺取了碎片。战争没有带来新的王。如今，被放逐的褪色者重新看见赐福的光，回到这片由黄金树笼罩的土地。',
  play:'走出漂流墓地，远处就是史东薇尔城。你可以顺着赐福的指引上山，也可以骑着托雷特绕往南方。那些看似不起眼的矿坑和小径，往往藏着改变下一场战斗的东西。',
  note:'走进城后，试着从屋顶往下看。辽阔原野把选择铺在地平线上，而这座城把岔路叠在了你的脚下。',
  captions:['雾海彼端的褪色者','黄金树下的交界地','月下的飞龙','幽影之地 · 黄金树幽影'],
  url:'https://www.eldenring.jp/',film:'UhD0_MM4fnU', tone:'#efca80',x:68.6, y:45, h:85, focus:50, key:73.42
 },
 {
  id:'ds3', title:'黑暗之魂 III', en:'Dark Souls III', year:2016, genre:'动作角色扮演',
  lead:'初火将熄，钟声响彻洛斯里克。|无火的余灰从墓地醒来，踏上寻回薪王的旅途。',
  platform:'PS4 / Xbox One / PC',
  theme:'钟响之后',
  story:'传火的钟声唤醒了历代薪王，王座却依旧空着。作为没能成为薪柴的余灰，你要走入那些交汇在洛斯里克的国度，寻找不愿归位的王者。',
  play:'节奏比前两作更快。许多敌人会在连续攻势中突然停顿，等你提前翻滚。学会看清最后一下的时机，往往能比一味拉开距离走得更远。',
  note:'从高墙俯望远处的尖塔，记住它们的位置。几个小时后再回头看，才能辨认出自己是沿着哪一段山脊走来的。',
  captions:['薪火的余烬','高墙之上','绘画世界的风雪','幽蓝的魔法'],
  url:'https://www.darksouls.jp/detail_ds3.html',film:'_zDZYrIUgKE',tone:'#f3ad57',x:65,y:46,h:98,focus:52,key:65.41
 },
 {
  id:'blood', title:'血源诅咒', en:'Bloodborne', year:2015, genre:'动作角色扮演',
  lead:'兽化病在古都雅南的窄巷里蔓延。|今夜，猎人循着钟声，寻找血疗背后的秘密。',
  platform:'PS4', theme:'猎杀之夜的回声',
  story:'为寻求血疗而来的异乡人，在一间空荡荡的诊所醒来。雅南的住户躲进家中，街上的人群围着熊熊燃烧的火堆，远处传来野兽的吼声。',
  play:'受伤后的一小段时间里，迎上去反击可以夺回部分生命。于是，撤退的本能总要和反击的机会较量。贴近对手时，闪避也会变成迅捷的侧步。',
  note:'沿街寻找挂着红灯的门窗。隔着一道门，有人会托付心愿，有人只留下笑声。随着夜色加深，记得回去听听。',
  captions:['雅南的长夜','路灯下的街巷','雾中的遭遇','尖塔与猎人'],
  url:'https://www.playstation.com/zh-hans-hk/games/bloodborne/',film:'G203e1HhixY',tone:'#b2d2ef',x:48,y:45,h:88,focus:72,key:55
 },
 {
  id:'sekiro', title:'只狼：影逝二度', en:'Sekiro', sub:'Shadows Die Twice',year:2019, genre:'动作冒险',
  lead:'战国末年的苇名，秋叶与初雪一同飘落。|失去左臂的忍者再度起身，追寻被夺走的主人。',
  platform:'PS4 / Xbox One / PC',theme:'听见交锋的节拍',
  story:'北方小国苇名面临覆灭。背负不死之力的皇子被囚禁，效忠于他的忍者「狼」则在荒寺中醒来。为了履行守护的誓言，狼再次出发。',
  play:'交锋围绕「躯干」展开。进攻和准确的弹开都会使对手逐步失去平衡。僵持时，听清金属碰撞的声音，能帮你分辨攻守交换的那一刻。',
  note:'抬头寻找屋檐和树枝。钩绳把战场延伸到半空，从高处看清守卫的位置，山路和城墙就有了另一种走法。',
  captions:['守护皇子的忍者','屋脊上的红叶','越过苇名的群山','落叶间的交锋'],
  url:'https://www.sekiro.jp/',film:'rXMX4YJ7Lks',tone:'#efab79',x:49,y:46,h:96,focus:72,key:98
 },
 {
  id:'ac6', title:'装甲核心 VI', full:'机战佣兵 VI 境界天火',en:'Armored Core VI',sub:'Fires of Rubicon',year:2023, genre:'机甲动作',
  lead:'卢比孔 3 的废墟下，珂若尔再次被发现。|以独立佣兵的身份接下委托，在企业间选择立场。',
  platform:'PS4 / PS5 / Xbox One / Xbox Series X|S / PC',theme:'从机库开始的战斗',
  story:'一场大火曾将行星和周边星系化为焦土。半个世纪后，曾引发灾难的物质珂若尔重新现身。代号 621 的强化人潜入封锁线，开始为不同势力执行委托。',
  play:'每次出击前都能重新组装机体。更换腿部会改变跳跃和滞空的方式，改变发电机则会影响机动的节奏。同一座工厂，沿地面穿行和从上空俯冲是两场完全不同的任务。',
  note:'留心简报中委托方的名字。随着任务推进，互相冲突的请求会摆在面前，你的选择将决定故事走向。',
  captions:['待命的机体','工业区的爆燃','机库的红光','珂若尔的余焰'],
  url:'https://www.armoredcore.net/vi_firesofrubicon/index.html',film:'kQJb8He0pYA',tone:'#aecad1',x:67,y:44,h:93,focus:50,key:49
 },
 {
  id:'night',title:'黑夜君临', full:'艾尔登法环 黑夜君临',en:'Nightreign',sub:'Elden Ring',year:2025,genre:'合作生存动作',
  lead:'夜雨步步逼近，留给渡夜者的只有三天。|飞越宁姆韦德，与同伴赶在第三夜迎战黑夜王。',
  platform:'PS4 / PS5 / Xbox One / Xbox Series X|S / PC',theme:'决胜第三夜',
  story:'这部独立作品把交界地熟悉的风貌化为一场限时远征。渡夜者从空中降落，白昼里四处探索，夜雨则不断收紧可以停留的范围。',
  play:'每位渡夜者都有自己的能力。你可以独自出发，也可以与一至两位同伴同行。每局的据点分布都有变化，时间只够走访其中一部分。',
  note:'落地前先看好整条路线。远方那座藏着战利品的城堡值得绕路吗？夜幕迫近时，赶回同伴身边或许更有价值。',
  captions:['夜雨将至','飞越宁姆韦德','渡夜者的合击','紫色天幕'],
  url:'https://nightreign.eldenring.jp/',film:'AWrXpJQBJF0',tone:'#a9b3ff',x:68,y:43,h:87,focus:50,key:82.41
 },
 {
  id:'ds1',title:'黑暗之魂',en:'Dark Souls',year:2011,genre:'动作角色扮演',
  lead:'背负黑暗之环的不死人，来到古老的罗德兰。|沿着篝火与钟声，探寻不死诅咒的源头。',
  platform:'PS3 / Xbox 360 / PC',theme:'走回那团熟悉的火',
  story:'初火逐渐衰弱，不死人的诅咒在人世蔓延。逃离北方不死院之后，你来到传火祭祀场。有人告诉你，有两口钟等着被敲响，一口在上，一口在下。',
  play:'篝火能让人恢复补给，也会让许多敌人重现。背着积攒的魂走进未知，还是返回刚刚经过的篝火？旅途不断把这个选择交给你。',
  note:'第一次乘升降梯回到祭祀场时，试着在脑中拼一下走过的路。上下重叠的城区通过一扇门、一架梯子重新连在了一起。',
  captions:['不死人的朝圣','石室里的篝火','远方的城墙','大厅中的对峙'],
  url:'https://www.darksouls.jp/detail_ds1.html',film:'P3Z43rU-1HY',tone:'#fa975e',x:69,y:44,h:91,focus:50,key:61.74
 },
 {
  id:'ds2',title:'黑暗之魂 II',en:'Dark Souls II',year:2014,genre:'动作角色扮演',
  lead:'记忆正从不死人的心中一点点消失。|从海边的如蜜启程，前往传说能解开诅咒的王国。',
  platform:'PS3 / Xbox 360 / PC',theme:'海风吹过如蜜',
  story:'被诅咒的人越过漩涡，来到一个连名字也快要被遗忘的国度。海边的如蜜收留了许多漂泊者，聚落之外，不同的道路通向彼此迥异的遗迹。',
  play:'从如蜜可以往多个方向出发。一路探索会遇见搬来聚落的旅人和商贩，而每一次死亡又会一点点压低生命上限，让远行多了一层代价。',
  note:'回到如蜜，先别急着离开。听海浪和音乐交叠，再去看看崖边、老屋和深坑旁多了哪些面孔。',
  captions:['白雾中的旅人','熔铁城的天光','火把与竖井','林间的魔法'],
  url:'https://www.darksouls.jp/detail_ds2.html',film:'CbxKjNqxEsY',tone:'#cbcbc2',x:66,y:43,h:91,focus:50,key:87.31
 },
 {
  id:'demon',title:'恶魔之魂',en:'Demon’s Souls',year:2009,genre:'动作角色扮演',
  platform:'PS3 原版',theme:'雾门另一侧的留言',
  lead:'浓雾吞没了柏雷塔尼亚，灵魂成了恶魔的食粮。|以灵魂之躯踏入楔之神殿，在拱心石之间穿行。',
  story:'国王唤醒了古老的魔兽，浓雾从王国向外扩散。闯入雾中的冒险者殒命后，在楔之神殿醒来。几块巨大的拱心石通往被恶魔占据的各片土地。',
  play:'本展介绍的是 2009 年的 PS3 原作。它曾让陌生玩家在彼此的世界留下讯息与血迹。人影在走廊中一闪而过，你只能看见上一位旅人的最后几步。',
  note:'观察神殿和关卡之间的往返。每个区域都从各自的入口展开，这和后来《黑暗之魂》里能步行绕回起点的结构很不一样。',
  captions:['失落的骑士','光束穿过高塔','城垛下的对手','王城的石桥'],
  url:'https://www.fromsoftware.jp/ww/detail.html?csm=070',film:'fvvb9PsYn3o',tone:'#c0c6c8',x:57,y:43,h:96,focus:61,key:58.27
 },
 {
  id:'dusk',title:'黄昏之血',en:'The Duskbloods',year:2027,plan:'预计 2027 年 3 月 18 日',genre:'多人动作',
  platform:'Nintendo Switch 2',theme:'月下的临时同盟',
  lead:'人类的时代走向黄昏，血族应召而来。|在不同时代交错的战场上，争夺传说中的初始之血。',
  story:'被称作「黄昏血族」的人们因特殊的血液获得超常能力。在人类历史将尽的时刻，他们受召前往争夺初始之血的舞台。',
  play:'根据已公开的介绍，每场最多有八名玩家在线参与。场上既有强大的敌人，也有各怀目的的其他玩家。短暂结盟有时会带来独行无法获得的机会。',
  note:'留意预告中人物移动的高度。屋顶、街巷和钟楼之间，追逐与逃脱都能从空中展开。具体内容以正式发售版本为准。',
  captions:['血月之下','飞越钟楼','短暂的交会','黄昏中的城堡'],
  url:'https://www.theduskbloods.jp/',film:'qZuKlmlkROI',tone:'#e78282',x:67,y:43,h:87,focus:50,key:69.3
 },
 {
  id:'vigil',title:'装甲核心新作',full:'ARMORED CORE PRISONER’S VIGIL',en:'Armored Core',sub:'Prisoner’s Vigil',year:2027,plan:'预计 2027 年',genre:'机甲动作',
  platform:'PS5 / Xbox Series X|S / PC',theme:'人造太阳下的囚徒',
  lead:'高墙封住了天空，人造太阳掌管昼夜。|一名被征入劳役部队的囚犯，坐进了机体驾驶舱。',
  story:'封闭的世界中，政府控制着决定昼夜的人造太阳。玩家将以囚犯的身份进入劳役部队，驾驶亲手组装的机体，在铁壁之内执行任务。',
  play:'官方介绍强调了更丰富的机体组装与立体机动。数百种零件带来不同的组合，还可以在线雇用另一位玩家作为僚机，两人一同出击。',
  note:'看预告时，可以把目光从机体移到环境上。光线所及之处与周围的黑暗，透露出这颗太阳在世界中的位置。具体内容以正式发售版本为准。',
  captions:['铁壁之间','远方的人造太阳','蓝色推进光','劳役部队的机库'],
  url:'https://www.armoredcore.net/',film:'F5d_0lerlL8',tone:'#e1b48a',x:61,y:45,h:93,focus:57,key:46.25
 }
];
