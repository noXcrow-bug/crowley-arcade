/* Merryfield: every number and name you might want to change lives here. */
(function (G) {
'use strict';
const MF = G.MF = G.MF || {};

/* Rides. w,d: footprint in tiles. cap: seats. dur: seconds per ride. exc/int/nau: excitement, intensity, nausea (0-10).
   run: upkeep a month. rel: how dependable (0-100). theme: scenery set that lifts it the most. */
MF.RIDES = [
 {id:'carousel', name:'Golden Carousel', cat:'gentle', w:3,d:3, cost:520,  cap:16,dur:14, exc:2.9,int:1.0,nau:0.8, run:18, rel:96, theme:'garden', col:['#e8504a','#ffd25e','#fdf3e0'], desc:'Prancing horses under a striped canopy. Everyone likes it, nobody screams.'},
 {id:'honeypots',name:'Honey Pots',      cat:'gentle', w:3,d:3, cost:620,  cap:18,dur:12, exc:3.6,int:3.2,nau:4.6, run:22, rel:94, theme:'garden', col:['#f3a72e','#fff0c2','#6fae4e'], desc:'Spin your own honey pot round a giant beehive.'},
 {id:'slide',    name:'Lighthouse Slide',cat:'gentle', w:2,d:2, cost:380,  cap:8, dur:10, exc:2.7,int:1.6,nau:0.9, run:10, rel:99, theme:'harbour',col:['#e8504a','#ffffff','#3f8fc4'], desc:'Climb the lighthouse, then ride a mat round and round to the bottom.'},
 {id:'wheel',    name:'Big Sky Wheel',   cat:'gentle', w:4,d:2, cost:1080, cap:20,dur:22, exc:4.2,int:1.4,nau:1.0, run:28, rel:95, theme:'garden', col:['#3aa6a0','#ffd25e','#ffffff'], desc:'A slow turn above the treetops. Best at sunset.'},
 {id:'engine',   name:'Little Engine',   cat:'gentle', w:5,d:3, cost:880, cap:12,dur:20, exc:3.3,int:1.1,nau:0.7, run:20, rel:95, theme:'garden', col:['#2f7d5b','#ffd25e','#c8413a'], desc:'A puffing steam train on its own loop of track, tunnel included.'},
 {id:'bumpers',  name:'Bumper Bugs',     cat:'gentle', w:4,d:3, cost:1000, cap:12,dur:18, exc:4.6,int:3.0,nau:1.4, run:26, rel:91, theme:'space',  col:['#7c5bc4','#ffd25e','#3f4a63'], desc:'Beetle-shaped bumper cars. Politeness is not required.'},
 {id:'manor',    name:'Crooked Manor',   cat:'gentle', w:4,d:4, cost:1520, cap:16,dur:20, exc:5.0,int:3.1,nau:0.9, run:30, rel:94, theme:'spooky', col:['#6a5a8c','#9ad15e','#3b3350'], desc:'A walk through a leaning old house where the furniture has opinions.'},
 {id:'balloon',  name:'Lookout Balloon', cat:'gentle', w:3,d:3, cost:1360, cap:10,dur:20, exc:4.7,int:1.8,nau:1.0, run:26, rel:96, theme:'garden', col:['#e8504a','#ffd25e','#3f8fc4'], desc:'A tethered balloon that lifts guests high enough to see the whole park.'},
 {id:'swings',   name:'Sky Swings',      cat:'thrill', w:3,d:3, cost:1200, cap:16,dur:15, exc:5.2,int:4.2,nau:3.4, run:32, rel:93, theme:'garden', col:['#3f8fc4','#ffd25e','#ffffff'], desc:'Chairs on long chains, flying out wider the faster it turns.'},
 {id:'ship',     name:'Storm Ship',      cat:'thrill', w:4,d:2, cost:1400, cap:20,dur:16, exc:5.5,int:4.8,nau:4.4, run:34, rel:92, theme:'harbour',col:['#8a4b2c','#ffd25e','#c8413a'], desc:'A swinging longboat that leaves your stomach at the top.'},
 {id:'octo',     name:'Whirly Squid',    cat:'thrill', w:4,d:4, cost:1680, cap:16,dur:16, exc:5.7,int:5.2,nau:5.0, run:38, rel:89, theme:'harbour',col:['#d9558a','#ffd25e','#5c3b7c'], desc:'Eight arms, sixteen screaming guests, one very pleased squid.'},
 {id:'tumbler',  name:'Tumbledown',      cat:'thrill', w:4,d:2, cost:2160, cap:18,dur:15, exc:6.2,int:6.6,nau:6.3, run:44, rel:87, theme:'space',  col:['#f0803c','#3f4a63','#ffd25e'], desc:'Two arms and a bench that forgets which way is up.'},
 {id:'rocket',   name:'Comet Ring',      cat:'thrill', w:4,d:4, cost:2480, cap:20,dur:16, exc:6.4,int:6.2,nau:5.4, run:46, rel:88, theme:'space',  col:['#2f4a8c','#6fe0d8','#ffd25e'], desc:'A ring of comets that spins flat, then tips up on its edge.'},
 {id:'plunge',   name:'Thunder Plunge',  cat:'thrill', w:3,d:3, cost:2720, cap:16,dur:16, exc:6.7,int:6.9,nau:4.0, run:46, rel:88, theme:'winter', col:['#c8413a','#dfe6ee','#ffd25e'], desc:'A slow climb, a long pause, and then no floor.'},
 {id:'pendulum', name:'Giant Pendulum',  cat:'thrill', w:5,d:4, cost:3360, cap:24,dur:18, exc:7.2,int:7.6,nau:6.6, run:58, rel:86, theme:'space',  col:['#3aa6a0','#f0803c','#dfe6ee'], desc:'A spinning ring on the end of a very long swing.'},
 {id:'bboats',   name:'Paddle Ducks',    cat:'water',  w:4,d:4, cost:1120, cap:10,dur:20, exc:4.0,int:2.0,nau:0.8, run:24, rel:94, theme:'harbour',col:['#ffd25e','#f0803c','#4fb3d9'], desc:'Steer a grumpy rubber duck around a pond full of other grumpy rubber ducks.'},
 {id:'flume',    name:'Beaver Falls',    cat:'water',  w:8,d:4, cost:3680, cap:16,dur:24, exc:6.6,int:4.6,nau:2.4, run:56, rel:90, theme:'harbour',col:['#8a5a34','#4fb3d9','#6fae4e'], desc:'Ride a hollow log up the lift and down one enormous splash.', wet:1},
 {id:'junior', style:'kid', top:2.1, inv:0,   name:'Dragonfly',       cat:'coaster',w:7,d:4, cost:1650, cap:12,dur:20, exc:5.4,int:3.8,nau:2.2, run:44, rel:92, theme:'garden', col:['#3aa6a0','#ffd25e','#e8504a'], desc:'A first coaster: quick little dips and no nasty surprises.'},
 {id:'wood', style:'wood', top:4.6, inv:0,     name:'Rumblewood',      cat:'coaster',w:12,d:6,cost:4100, cap:20,dur:28, exc:7.6,int:6.4,nau:3.6, run:82, rel:87, theme:'winter', col:['#a8713f','#c8413a','#ffd25e'], desc:'A big rattling timber coaster with hill after hill.'},
 {id:'loops', style:'steel', top:5.5, inv:2,    name:'Night Heron',     cat:'coaster',w:12,d:7,cost:5900,cap:20,dur:26, exc:8.6,int:8.2,nau:5.0, run:110,rel:85, theme:'space',  col:['#5c3b9c','#6fe0d8','#ffd25e'], desc:'Steel track, a stomach-dropping first fall and two full loops.'}
];

/* Stalls and services. sells: which need it meets. good: what a guest feels it's worth. unit: what it costs you. */
MF.STALLS = [
 {id:'burger', name:'Burger Barn',     cat:'food',  cost:260, price:3.5, worth:4.4, unit:1.2, food:55, thirst:-12, run:10, litter:1, item:'burger', col:['#c8413a','#ffd25e']},
 {id:'fries',  name:'Curly Fries',     cat:'food',  cost:220, price:2.5, worth:3.2, unit:0.7, food:38, thirst:-15, run:8,  litter:1, item:'fries',  col:['#ffd25e','#c8413a']},
 {id:'pizza',  name:'Pizza Oven',      cat:'food',  cost:320, price:4,   worth:5.0, unit:1.5, food:62, thirst:-10, run:12, litter:1, item:'pizza',  col:['#2f7d5b','#fdf3e0']},
 {id:'popcorn',name:'Popcorn Cart',    cat:'food',  cost:180, price:2,   worth:2.8, unit:0.4, food:24, thirst:-14, run:7,  litter:1, item:'popcorn',col:['#e8504a','#ffffff']},
 {id:'floss',  name:'Candy Clouds',    cat:'food',  cost:180, price:2,   worth:2.8, unit:0.4, food:18, happy:6,    run:7,  litter:1, item:'floss',  col:['#f08cb8','#ffffff']},
 {id:'ice',    name:'Ice Cream Hut',   cat:'food',  cost:200, price:2.5, worth:3.2, unit:0.7, food:22, thirst:8, happy:5, run:8, litter:0, item:'ice', hot:1, col:['#8fd6e8','#f08cb8']},
 {id:'lemon',  name:'Lemonade Stand',  cat:'drink', cost:180, price:2,   worth:2.9, unit:0.4, thirst:62, run:7,  litter:1, item:'cup', hot:1, col:['#ffe45e','#6fae4e']},
 {id:'cocoa',  name:'Cocoa Kettle',    cat:'drink', cost:180, price:2,   worth:2.6, unit:0.4, thirst:48, happy:4, run:7,  litter:1, item:'cup', cold:1, col:['#7a4a2c','#fdf3e0']},
 {id:'balloons',name:'Balloon Seller', cat:'shop',  cost:160, price:2,   worth:3.0, unit:0.5, happy:12, run:6, item:'balloon', col:['#e8504a','#3f8fc4']},
 {id:'hats',   name:'Silly Hats',      cat:'shop',  cost:220, price:4,   worth:5.4, unit:1.4, happy:10, run:8, item:'hat', col:['#7c5bc4','#ffd25e']},
 {id:'plush',  name:'Plush Shop',      cat:'shop',  cost:300, price:6,   worth:7.6, unit:2.4, happy:14, run:10, item:'plush', col:['#d9558a','#fdf3e0']},
 {id:'brolly', name:'Umbrella Stand',  cat:'shop',  cost:180, price:3,   worth:3.2, unit:1.0, happy:2, run:6, item:'umbrella', col:['#3f8fc4','#ffd25e']},
 {id:'toilet', name:'Washrooms',       cat:'service',cost:240,price:0,   worth:0.7, unit:0,   run:12, col:['#fdf3e0','#3aa6a0']},
 {id:'aid',    name:'First Aid',       cat:'service',cost:280,price:0,   worth:1.5, unit:0,   run:14, col:['#ffffff','#e8504a']},
 {id:'atm',    name:'Cash Machine',    cat:'service',cost:320,price:0,   worth:0,   unit:0,   run:8,  col:['#2f7d5b','#ffd25e']},
 {id:'info',   name:'Map Kiosk',       cat:'service',cost:220,price:0.5, worth:1.4, unit:0.2, happy:4, run:8, item:'map', col:['#3f8fc4','#ffffff']}
];

/* Scenery. b: beauty. set: theme. prop:1 sits on a path tile. tall blocks nothing, it only looks tall. */
MF.SCENERY = [
 {id:'oak',name:'Oak',set:'garden',cost:14,b:2.0},{id:'maple',name:'Maple',set:'garden',cost:16,b:2.2},{id:'pine',name:'Pine',set:'winter',cost:12,b:1.8},
 {id:'birch',name:'Birch',set:'garden',cost:14,b:2.0},{id:'cherry',name:'Cherry tree',set:'garden',cost:24,b:3.0},{id:'palm',name:'Palm',set:'harbour',cost:20,b:2.2},
 {id:'cactus',name:'Cactus',set:'harbour',cost:10,b:1.4},{id:'bush',name:'Bush',set:'garden',cost:6,b:1.0},{id:'hedge',name:'Hedge',set:'garden',cost:8,b:1.0},
 {id:'roses',name:'Rose bed',set:'garden',cost:12,b:2.4},{id:'tulips',name:'Tulip bed',set:'garden',cost:12,b:2.4},{id:'topiary',name:'Topiary rabbit',set:'garden',cost:45,b:4.2},
 {id:'rock',name:'Rocks',set:'winter',cost:6,b:0.9},{id:'fountain',name:'Fountain',set:'garden',cost:140,b:8},{id:'statue',name:'Founder statue',set:'garden',cost:110,b:6},
 {id:'arch',name:'Light arch',set:'garden',cost:60,b:4,lit:1},{id:'flag',name:'Bunting pole',set:'garden',cost:10,b:1.6},
 {id:'grave',name:'Crooked stone',set:'spooky',cost:12,b:1.6},{id:'deadtree',name:'Gnarled tree',set:'spooky',cost:18,b:2.0},{id:'pumpkin',name:'Glowing pumpkin',set:'spooky',cost:16,b:2.2,lit:1},{id:'cauldron',name:'Bubbling cauldron',set:'spooky',cost:55,b:4.4,lit:1},
 {id:'barrel',name:'Barrels',set:'harbour',cost:8,b:1.3},{id:'anchor',name:'Anchor',set:'harbour',cost:26,b:2.8},{id:'mast',name:'Ship mast',set:'harbour',cost:60,b:4.6},{id:'crab',name:'Giant crab',set:'harbour',cost:48,b:4.2},
 {id:'mooncrystal',name:'Moon crystals',set:'space',cost:24,b:2.8,lit:1},{id:'dish',name:'Radar dish',set:'space',cost:40,b:3.6},{id:'rocketship',name:'Toy rocket',set:'space',cost:75,b:5.2},{id:'planet',name:'Floating planet',set:'space',cost:65,b:5.0,lit:1},
 {id:'lolly',name:'Lollipop',set:'candy',cost:18,b:2.6},{id:'cane',name:'Candy cane',set:'candy',cost:18,b:2.6},{id:'cupcake',name:'Giant cupcake',set:'candy',cost:55,b:4.6},{id:'gummy',name:'Gumdrops',set:'candy',cost:14,b:2.0},
 {id:'snowman',name:'Snowman',set:'winter',cost:22,b:2.8},{id:'icecrystal',name:'Ice spikes',set:'winter',cost:26,b:3.0,lit:1},{id:'cabin',name:'Snowy cabin',set:'winter',cost:70,b:5.0,lit:1},
 {id:'bench',name:'Bench',set:'path',cost:12,b:0.3,prop:1},{id:'bin',name:'Bin',set:'path',cost:10,b:0,prop:1},{id:'lamp',name:'Lamp',set:'path',cost:16,b:0.8,prop:1,lit:1},{id:'planter',name:'Flower tub',set:'path',cost:14,b:1.8,prop:1}
];
MF.PACKS = [{name:'Small and friendly',s:['kid']},{name:'Tight and twisty',s:['mouse','spin']},{name:'Timber and mine trains',s:['wood','mine']},{name:'Loops and corkscrews',s:['steel']},{name:'Hanging and winged',s:['hang','wing']},{name:'Fast and tall',s:['fast','tall']},{name:'Sleds and splashes',s:['bob','wet']}];
MF.SETS = {garden:'Garden',harbour:'Harbour',spooky:'Spooky',space:'Space',candy:'Candy',winter:'Winter',path:'Path items'};
MF.PATHS = [{name:'Flagstone',c:['#d9c8a8','#c2ad88']},{name:'Red brick',c:['#c9775a','#ad5d44']},{name:'Slate',c:['#8f9bab','#77849a']},{name:'Boardwalk',c:['#c1935f','#a87a49']},{name:'Candy tile',c:['#f7c6d8','#fdf3f6']},{name:'Meadow gravel',c:['#cfc7a4','#bdb48e']}];
MF.GROUNDS = [{name:'Grass',c:'#7fbf5a'},{name:'Sand',c:'#ecd59a'},{name:'Earth',c:'#a97c52'},{name:'Rock',c:'#9a9a9c'},{name:'Snow',c:'#d9e4ed'},{name:'Moor',c:'#6f8a5a'},{name:'Red desert',c:'#d98a55'},{name:'Clover',c:'#5aa865'}];

MF.STAFF = {
 sweeper:{name:'Sweeper',pay:30,hire:20,desc:'Cleans litter and sick, and empties bins.'},
 mechanic:{name:'Mechanic',pay:46,hire:30,desc:'Repairs rides and checks them before they break.'},
 entertainer:{name:'Entertainer',pay:34,hire:20,desc:'Cheers up guests, above all the ones stuck in queues.'},
 guard:{name:'Guard',pay:34,hire:20,desc:'Stops grumpy guests smashing benches and lamps.'}
};
MF.ADS = [
 {id:'leaflet',name:'Leaflets in town',cost:150,months:2,mult:1.2,desc:'A few more visitors.'},
 {id:'kids',name:'Family week',cost:260,months:2,mult:1.25,who:'kid',desc:'Brings families who like gentle rides.'},
 {id:'thrill',name:'Thrill club offer',cost:300,months:2,mult:1.25,who:'teen',desc:'Brings teens who want fast rides.'},
 {id:'radio',name:'Radio jingle',cost:480,months:3,mult:1.45,desc:'The tune gets stuck in the whole county\u2019s head.'}
];
MF.RESEARCH = [{name:'Off',cost:0,rate:0},{name:'Small',cost:60,rate:1},{name:'Normal',cost:130,rate:1.9},{name:'Full steam',cost:240,rate:3}];

MF.LEVELS = {
 relaxed:{name:'Relaxed',age:'Ages 6 and up',cash:1.6,wallet:1.3,need:.75,brk:.5,time:1.5,desc:'Richer guests, sturdier rides and lots of time.'},
 classic:{name:'Classic',age:'Ages 9 and up',cash:1,wallet:1,need:1,brk:1,time:1,desc:'The way it\u2019s meant to be played.'},
 tycoon:{name:'Tycoon',age:'Ages 12 to adult',cash:.75,wallet:.85,need:1.15,brk:1.4,time:.85,desc:'Tight money, fussy guests and rides that sulk.'}
};

/* Parks. goal types: guests, rating, value, income (ride income in a month), thrills (rides at 6+ excitement), loan (pay it all back). by: months. */
MF.PARKS = [
 {id:'meadow', name:'Merryfield Meadow', size:48, land:'meadow', seed:11, cash:6500, loan:5000, by:16, start:3,
  goals:[{t:'guests',n:200},{t:'rating',n:620}], open:['carousel','slide','honeypots','swings','ship','caterpillar','bumble'], blurb:'Grandpa\u2019s old field, a few trees and a good road into town. The perfect first park.'},
 {id:'maple', name:'Maple Hollow', size:52, land:'maple', seed:23, cash:7000, loan:7000, by:20, start:8,
  goals:[{t:'guests',n:220},{t:'rating',n:600}], open:['carousel','engine','bumpers','swings','manor','molehill','hayloft'], blurb:'Rolling hills and red leaves. Work with the slopes or flatten them, if you can afford to.'},
 {id:'cove', name:'Pebble Cove', size:56, land:'cove', seed:37, cash:8000, loan:8000, by:22, start:5,
  goals:[{t:'income',n:1300},{t:'rating',n:600}], open:['slide','ship','bboats','octo','wheel','duckling','puddle','boardwalk'], blurb:'Three small islands. Paths turn into boardwalks over the water, so spread out.'},
 {id:'gulch', name:'Dusty Gulch', size:56, land:'gulch', seed:41, cash:8000, loan:10000, by:24, start:4,
  goals:[{t:'loan'},{t:'guests',n:240}], open:['honeypots','swings','bumpers','tumbler','junior','lantern','pickaxe'], blurb:'A gold-rush town with no gold left. The bank wants every penny of its loan back.'},
 {id:'moor', name:'Moonlit Moor', size:56, land:'moor', seed:59, cash:8500, loan:10000, by:26, start:9,
  goals:[{t:'thrills',n:6},{t:'rating',n:650}], open:['manor','carousel','ship','octo','balloon','snail','laundry'], blurb:'Mist, old stones and visitors who want to be scared silly.'},
 {id:'frost', name:'Frostbell Pass', size:60, land:'frost', seed:67, cash:9500, loan:12000, by:28, start:10,
  goals:[{t:'guests',n:380},{t:'rating',n:680}], open:['wheel','engine','plunge','junior','swings','toboggan','porridge'], blurb:'A snowy mountain shelf where flat ground is precious and cocoa sells itself.'},
 {id:'lake', name:'Lantern Lake', size:64, land:'lake', seed:73, cash:10000, loan:15000, by:32, start:4,
  goals:[{t:'value',n:40000},{t:'rating',n:700}], open:['balloon','bboats','octo','rocket','wheel','otter','ribbon'], blurb:'A wide lake with a ring of land around it. Build something the postcards will want.'},
 {id:'crater', name:'Ember Crater', size:64, land:'crater', seed:89, cash:10000, loan:20000, by:36, start:1,
  goals:[{t:'guests',n:520},{t:'thrills',n:9},{t:'rating',n:750}], open:['plunge','rocket','tumbler','pendulum','junior','crumbs','sneeze','pretzel'], blurb:'Somebody has to build a theme park in a sleeping volcano. It\u2019s you.'},
 {id:'sandbox', name:'Sandbox', size:64, land:'meadow', seed:0, cash:1e6, loan:0, by:0, start:4, goals:[], open:'all', blurb:'Everything unlocked, all the money you like and no goal but your own.'}
];

MF.NAMES = 'Ava,Liam,Noor,Mateo,Ruby,Owen,Priya,Theo,Maya,Felix,Isla,Jonah,Zoe,Kofi,Lena,Hugo,Amara,Eli,Nina,Oscar,Freya,Dev,Clara,Tomas,Sadie,Arlo,Mei,Rafi,Ivy,Leo,Aisha,Finn,Rosa,Sam,Hana,Milo,Greta,Jude,Lola,Emre,Pearl,Ned,Yuki,Cora,Abel,Willa,Kai,Dora,Marcus,Elsie'.split(',');
MF.SURN = 'Abbott,Bell,Chen,Dube,Ellis,Fraser,Gagnon,Hart,Ito,Jansen,Khan,Lopez,Moss,Nguyen,Okafor,Pratt,Quinn,Roy,Singh,Tran,Usher,Vance,Webb,Young,Zeller,Bouchard,Clarke,Dhillon,Marsh,Penner'.split(',');
MF.MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

/* What guests say. {r} is a ride or stall name. good: 1 happy, -1 a complaint, 0 neutral. */
MF.SAY = {
 fun:['{r} was brilliant!',1], again:['I want to go on {r} again!',1], great:['What a beautiful park',1], clean:['This park is so clean',1], deal:['{r} was great value',1],
 full:['That hit the spot',1], lights:['Everything looks magical at night',1], fire:['Fireworks!',1], perform:['That entertainer made my day',1],
 hungry:['I\u2019m hungry and can\u2019t find any food',-1], thirsty:['I\u2019m thirsty and can\u2019t find a drink',-1], loo:['I need a washroom!',-1], tired:['My feet hurt. Where are the benches?',-1],
 sick:['I feel sick',-1], litter:['There\u2019s litter everywhere',-1], puke:['Somebody was sick on this path. Yuck',-1], queue:['I waited too long for {r}',-1], qfull:['The line for {r} is too long',-1],
 price:['{r} costs too much',-1], cheap:['{r} is a bargain',1], tame:['{r} looks too tame for me',0], scary:['{r} looks too scary for me',0], nothing:['There\u2019s nothing new for me to ride',-1],
 broken:['{r} broke down while I was waiting',-1], rain:['I\u2019m getting soaked',-1], skint:['I\u2019ve run out of money',0], home:['I\u2019m going home now. What a day!',1], homesad:['I\u2019m going home. That was no fun',-1],
 smash:['Someone has smashed this up',-1], gate:['The gate price is too steep',-1], bland:['This part of the park is a bit bare',-1], hot:['It\u2019s so hot. I need something cold',-1]
};
})(typeof globalThis !== 'undefined' ? globalThis : window);
