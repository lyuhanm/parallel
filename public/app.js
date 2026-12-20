'use strict';
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ICONS={world:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18z"/>',book:'<path d="M12 5c-3-2-6-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1zM12 5v15"/>',users:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2c0-5 12-5 12 0v2M16 5a3 3 0 0 1 0 6M18 14c3 0 4 2 4 5"/>',sparkles:'<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5zM20 2v4M18 4h4"/>',bell:'<path d="M5 17h14l-2-3V9a5 5 0 0 0-10 0v5zM10 21h4"/>',help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 3c-1 1-1 2-1 2M12 17h.01"/>',arrow:'<path d="M4 12h16M14 6l6 6-6 6"/>',play:'<path d="m9 5 11 7-11 7z"/>',pause:'<path d="M8 5v14M16 5v14"/>',pin:'<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0z"/><circle cx="12" cy="10" r="2"/>',heart:'<path d="M20 5c-2-2-5-1-8 2-3-3-6-4-8-2-5 5 8 15 8 15s13-10 8-15z"/>',shield:'<path d="M12 3 3 6v6c0 5 9 9 9 9s9-4 9-9V6zM8 12l3 3 5-6"/>',coffee:'<path d="M4 9h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 10h3a3 3 0 0 1 0 6h-3M6 3v3M11 3v3M3 22h15"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1 1M18 18l1 1M5 19l1-1M18 6l1-1"/>',message:'<path d="M21 16V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v16l4-3h12a2 2 0 0 0 2-2zM7 8h10M7 12h7"/>',edit:'<path d="m15 4 5 5-11 11H4v-5zM12 7l5 5M15 4l2-2 5 5-2 2"/>',photo:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="1.5"/><path d="m3 17 5-5 4 4 4-6 5 7"/>',file:'<path d="M14 2H4v20h16V8zM14 2v6h6M8 12h8M8 16h8"/>',quiz:'<rect x="4" y="3" width="16" height="19" rx="2"/><path d="M9 3V1h6v2M8 9h8M8 13h8M8 17h5"/>',leaf:'<path d="M20 3C3 2 1 12 8 18S22 14 20 3zM6 20l10-11"/>',museum:'<path d="m3 8 9-5 9 5zM4 21h16M6 11v7M12 11v7M18 11v7"/>',check:'<path d="m5 12 4 4 10-10"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',send:'<path d="m3 3 19 9-19 9 4-9zM7 12h15"/>',reset:'<path d="M3 10a9 9 0 1 1 0 5M3 4v6h6"/>',locate:'<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',star:'<path d="m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/>'};
const icon=n=>`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]||ICONS.sparkles}</svg>`;
const interests=['咖啡','电影','散步','艺术','创业','编程','音乐','阅读','运动','摄影'];
const places=[
  {
    "id": "cantor",
    "name": "Cantor Arts Center",
    "cn": "坎特艺术中心",
    "lat": 37.43281,
    "lng": -122.17034,
    "kind": "museum",
    "theme": "艺术",
    "desc": "在雕塑与艺术之间，留一点时间给新的视角。",
    "action": "艺术漫游",
    "official": "https://museum.stanford.edu/visit",
    "category": "art",
    "activities": [
      "art",
      "painting",
      "pottery",
      "photo",
      "hobby"
    ],
    "region": "campus"
  },
  {
    "id": "oval",
    "name": "The Oval",
    "cn": "椭圆草坪",
    "lat": 37.43017,
    "lng": -122.16926,
    "kind": "leaf",
    "theme": "散步",
    "desc": "棕榈大道尽头，一块可以慢下来聊天的草坪。",
    "action": "草坪散步",
    "official": "https://campus-map.stanford.edu/",
    "category": "outdoors",
    "activities": [
      "walk",
      "picnic",
      "park",
      "garden",
      "jog",
      "yoga",
      "social"
    ],
    "region": "campus"
  },
  {
    "id": "quad",
    "name": "Main Quad",
    "cn": "主庭院",
    "lat": 37.42872,
    "lng": -122.16972,
    "kind": "museum",
    "theme": "摄影",
    "desc": "砂岩拱廊与红瓦屋顶，把偶遇变成一段校园故事。",
    "action": "拱廊摄影",
    "official": "https://campus-map.stanford.edu/",
    "category": "learning",
    "activities": [
      "class",
      "photo",
      "walk",
      "study"
    ],
    "region": "campus"
  },
  {
    "id": "green",
    "name": "Green Library",
    "cn": "格林图书馆",
    "lat": 37.42742,
    "lng": -122.16596,
    "kind": "book",
    "theme": "阅读",
    "desc": "从一本正在读的书，聊到彼此好奇的世界。",
    "action": "阅读交流",
    "official": "https://campus-map.stanford.edu/",
    "category": "learning",
    "activities": [
      "study",
      "reading",
      "project"
    ],
    "region": "campus"
  },
  {
    "id": "white",
    "name": "White Plaza",
    "cn": "怀特广场",
    "lat": 37.42473,
    "lng": -122.1706,
    "kind": "users",
    "theme": "音乐",
    "desc": "校园的交流广场，也是分身发现共同兴趣的起点。",
    "action": "音乐闲聊",
    "official": "https://tresidder.stanford.edu/white-plaza",
    "category": "social",
    "activities": [
      "social",
      "club",
      "music",
      "guitar",
      "photo"
    ],
    "region": "campus"
  },
  {
    "id": "coho",
    "name": "CoHo · Tresidder",
    "cn": "校园咖啡馆",
    "lat": 37.42364,
    "lng": -122.17089,
    "kind": "coffee",
    "theme": "咖啡",
    "desc": "在 Tresidder 的咖啡角，和新朋友交换一部喜欢的电影。",
    "action": "咖啡与电影",
    "official": "https://tresidder.stanford.edu/tresidder-memorial-union",
    "category": "social",
    "activities": [
      "cafe",
      "meal",
      "social",
      "movie"
    ],
    "region": "campus"
  },
  {
    "id": "church",
    "name": "Memorial Church",
    "cn": "纪念教堂",
    "lat": 37.42786,
    "lng": -122.17036,
    "kind": "museum",
    "theme": "文化",
    "category": "learning",
    "desc": "在纪念教堂展开一段虚拟校园相遇。分身可以从文化聊起，也可以自然延伸到其他话题。",
    "action": "文化交流",
    "official": "https://campus-map.stanford.edu/",
    "activities": [
      "art",
      "photo",
      "walk"
    ],
    "region": "campus"
  },
  {
    "id": "hoover",
    "name": "Hoover Tower",
    "cn": "胡佛塔",
    "lat": 37.42769,
    "lng": -122.16687,
    "kind": "museum",
    "theme": "历史",
    "category": "learning",
    "desc": "在胡佛塔展开一段虚拟校园相遇。分身可以从历史聊起，也可以自然延伸到其他话题。",
    "action": "历史交流",
    "official": "https://campus-map.stanford.edu/",
    "activities": [
      "photo",
      "travel",
      "walk"
    ],
    "region": "campus"
  },
  {
    "id": "bing",
    "name": "Bing Concert Hall",
    "cn": "宾音乐厅",
    "lat": 37.43282,
    "lng": -122.16648,
    "kind": "museum",
    "theme": "音乐",
    "category": "art",
    "desc": "在宾音乐厅展开一段虚拟校园相遇。分身可以从音乐聊起，也可以自然延伸到其他话题。",
    "action": "音乐交流",
    "official": "https://campus-map.stanford.edu/",
    "activities": [
      "music",
      "piano",
      "guitar",
      "class"
    ],
    "region": "campus"
  },
  {
    "id": "frost",
    "name": "Frost Amphitheater",
    "cn": "弗罗斯特露天剧场",
    "lat": 37.43054,
    "lng": -122.16515,
    "kind": "leaf",
    "theme": "演出",
    "category": "art",
    "desc": "在弗罗斯特露天剧场展开一段虚拟校园相遇。分身可以从演出聊起，也可以自然延伸到其他话题。",
    "action": "演出交流",
    "official": "https://campus-map.stanford.edu/",
    "activities": [
      "music",
      "dance",
      "photo",
      "walk"
    ],
    "region": "campus"
  },
  {
    "id": "rodin",
    "name": "Rodin Sculpture Garden",
    "cn": "罗丹雕塑花园",
    "lat": 37.43248,
    "lng": -122.17118,
    "kind": "museum",
    "theme": "艺术",
    "category": "art",
    "desc": "在罗丹雕塑花园展开一段虚拟校园相遇。分身可以从艺术聊起，也可以自然延伸到其他话题。",
    "action": "艺术交流",
    "official": "https://campus-map.stanford.edu/",
    "activities": [
      "art",
      "painting",
      "photo",
      "garden",
      "walk"
    ],
    "region": "campus"
  },
  {
    "id": "anderson",
    "name": "Anderson Collection",
    "cn": "安德森艺术馆",
    "lat": 37.43376567,
    "lng": -122.17078067,
    "kind": "museum",
    "theme": "艺术",
    "category": "art",
    "desc": "在安德森艺术馆展开一段虚拟校园相遇。分身可以从艺术聊起，也可以自然延伸到其他话题。",
    "action": "艺术交流",
    "official": "https://campus-map.stanford.edu/",
    "activities": [
      "art",
      "photo",
      "hobby"
    ],
    "region": "campus",
    "coordinateSource": "https://campus-map.stanford.edu/js/stan_cm_js.cfm"
  },
  {
    "id": "huang",
    "name": "Huang Engineering Center",
    "cn": "黄工程中心",
    "lat": 37.42743,
    "lng": -122.17495,
    "kind": "museum",
    "theme": "科技",
    "category": "learning",
    "desc": "在黄工程中心展开一段虚拟校园相遇。分身可以从科技聊起，也可以自然延伸到其他话题。",
    "action": "科技交流",
    "official": "https://campus-map.stanford.edu/",
    "activities": [
      "coding",
      "project",
      "study",
      "puzzle",
      "class"
    ],
    "region": "campus"
  },
  {
    "id": "dschool",
    "name": "Stanford d.school",
    "cn": "设计学院",
    "lat": 37.42661,
    "lng": -122.17212,
    "kind": "sparkles",
    "theme": "设计",
    "category": "learning",
    "desc": "在设计学院展开一段虚拟校园相遇。分身可以从设计聊起，也可以自然延伸到其他话题。",
    "action": "设计交流",
    "official": "https://campus-map.stanford.edu/",
    "activities": [
      "project",
      "class",
      "puzzle",
      "hobby"
    ],
    "region": "campus"
  },
  {
    "id": "knight",
    "name": "Knight Management Center",
    "cn": "奈特管理中心",
    "lat": 37.42959,
    "lng": -122.16374,
    "kind": "museum",
    "theme": "创业",
    "category": "learning",
    "desc": "在奈特管理中心展开一段虚拟校园相遇。分身可以从创业聊起，也可以自然延伸到其他话题。",
    "action": "创业交流",
    "official": "https://campus-map.stanford.edu/",
    "activities": [
      "project",
      "class",
      "study"
    ],
    "region": "campus"
  },
  {
    "id": "bookstore",
    "name": "Stanford Bookstore",
    "cn": "校园书店",
    "lat": 37.42478,
    "lng": -122.16945,
    "kind": "book",
    "theme": "阅读",
    "category": "social",
    "desc": "在校园书店展开一段虚拟校园相遇。分身可以从阅读聊起，也可以自然延伸到其他话题。",
    "action": "阅读交流",
    "official": "https://campus-map.stanford.edu/",
    "activities": [
      "shop",
      "reading",
      "shopping"
    ],
    "region": "campus"
  },
  {
    "id": "lake",
    "name": "Lake Lagunita",
    "cn": "拉古尼塔湖区",
    "lat": 37.42219,
    "lng": -122.17618,
    "kind": "leaf",
    "theme": "散步",
    "category": "outdoors",
    "desc": "在拉古尼塔湖区展开一段虚拟校园相遇。分身可以从散步聊起，也可以自然延伸到其他话题。",
    "action": "散步交流",
    "official": "https://campus-map.stanford.edu/",
    "activities": [
      "walk",
      "park",
      "picnic",
      "jog",
      "photo"
    ],
    "region": "campus"
  },
  {
    "id": "aoerc",
    "name": "AOERC",
    "cn": "户外活动与健身中心",
    "lat": 37.42446,
    "lng": -122.17964,
    "kind": "leaf",
    "theme": "运动",
    "category": "outdoors",
    "desc": "在户外活动与健身中心展开一段虚拟校园相遇。分身可以从运动聊起，也可以自然延伸到其他话题。",
    "action": "运动交流",
    "official": "https://campus-map.stanford.edu/",
    "activities": [
      "sport",
      "dance",
      "badminton",
      "yoga"
    ],
    "region": "campus"
  },
  {
    "id": "stadium",
    "name": "Stanford Stadium",
    "cn": "斯坦福体育场",
    "lat": 37.43442,
    "lng": -122.16084,
    "kind": "users",
    "theme": "运动",
    "category": "outdoors",
    "desc": "在斯坦福体育场展开一段虚拟校园相遇。分身可以从运动聊起，也可以自然延伸到其他话题。",
    "action": "运动交流",
    "official": "https://campus-map.stanford.edu/",
    "activities": [
      "sport",
      "tennis",
      "jog",
      "photo"
    ],
    "region": "campus"
  },
  {
    "id": "dish",
    "name": "The Dish",
    "cn": "大碟步道区域",
    "lat": 37.4092,
    "lng": -122.17374,
    "kind": "leaf",
    "theme": "徒步",
    "category": "outdoors",
    "desc": "在大碟步道区域展开一段虚拟校园相遇。分身可以从徒步聊起，也可以自然延伸到其他话题。",
    "action": "徒步交流",
    "official": "https://campus-map.stanford.edu/",
    "activities": [
      "hike",
      "jog",
      "walk",
      "travel",
      "photo"
    ],
    "region": "campus"
  },
  {
    "id": "paloalto",
    "name": "Downtown Palo Alto",
    "cn": "帕洛阿尔托市中心",
    "lat": 37.4437,
    "lng": -122.16494,
    "kind": "coffee",
    "theme": "城市生活",
    "category": "social",
    "desc": "在帕洛阿尔托市中心展开一段虚拟校园相遇。分身可以从城市生活聊起，也可以自然延伸到其他话题。",
    "action": "城市生活交流",
    "official": "https://campus-map.stanford.edu/",
    "activities": [
      "travel",
      "neighborhood",
      "shopping",
      "cafe",
      "meal",
      "social"
    ],
    "region": "paloalto"
  },
  {
    "id": "towncountry",
    "name": "Town & Country Village",
    "cn": "校园周边商业区",
    "lat": 37.43842,
    "lng": -122.1602,
    "kind": "coffee",
    "theme": "生活",
    "category": "social",
    "desc": "在校园周边商业区展开一段虚拟校园相遇。分身可以从生活聊起，也可以自然延伸到其他话题。",
    "action": "生活交流",
    "official": "https://campus-map.stanford.edu/",
    "activities": [
      "shopping",
      "neighborhood",
      "meal",
      "cafe"
    ],
    "region": "paloalto"
  },
  {
    "id": "evgr",
    "name": "EVGR",
    "cn": "EVGR 宿舍区",
    "lat": 37.426081,
    "lng": -122.157824,
    "kind": "museum",
    "category": "living",
    "theme": "宿舍",
    "desc": "EVGR 虚拟宿舍社区。分身按作息回房间休息，起床后再出发。",
    "action": "宿舍社区",
    "official": "https://evgr.stanford.edu/",
    "coordinateSource": "https://campus-map.stanford.edu/js/stan_cm_js.cfm (public EVGR housing service center landmark, not a room)",
    "activities": [
      "social",
      "club",
      "walk"
    ],
    "region": "campus"
  },
  {
    "id": "stanfordshopping",
    "name": "Stanford Shopping Center",
    "cn": "斯坦福购物中心",
    "lat": 37.443,
    "lng": -122.171,
    "kind": "coffee",
    "category": "social",
    "theme": "逛街",
    "desc": "沿着露天步道逛街，看看橱窗，找个地方歇歇脚。",
    "action": "逛街与小憩",
    "official": "https://www.simon.com/mall/stanford-shopping-center",
    "virtualArea": true,
    "activities": [
      "shopping",
      "shop",
      "neighborhood",
      "cafe"
    ],
    "region": "paloalto"
  },
  {
    "id": "calave",
    "name": "California Avenue",
    "cn": "加州大道街区",
    "lat": 37.426,
    "lng": -122.145,
    "kind": "coffee",
    "category": "social",
    "theme": "街区探索",
    "desc": "换一条街道散步，逛小店，寻找新的灵感。",
    "action": "小店漫游",
    "official": "https://www.cityofpaloalto.org/",
    "virtualArea": true,
    "activities": [
      "neighborhood",
      "shopping",
      "cafe",
      "travel",
      "karaoke"
    ],
    "region": "paloalto"
  },
  {
    "id": "burgess",
    "name": "Burgess Park",
    "cn": "伯吉斯公园",
    "lat": 37.453,
    "lng": -122.181,
    "kind": "leaf",
    "category": "outdoors",
    "theme": "公园",
    "desc": "在校园外的公园散步、野餐，或和朋友做轻松运动。",
    "action": "公园野餐",
    "official": "https://www.menlopark.gov/Parks/Burgess-Park",
    "virtualArea": true,
    "activities": [
      "park",
      "picnic",
      "sport",
      "jog",
      "walk"
    ],
    "region": "menlopark"
  },
  {
    "id": "menlopark",
    "name": "Downtown Menlo Park",
    "cn": "门洛帕克市中心",
    "lat": 37.452,
    "lng": -122.185,
    "kind": "coffee",
    "category": "social",
    "theme": "周边生活",
    "desc": "逛一逛邻近街区，找间虚拟练歌房，或和朋友小聚。",
    "action": "街区探索与唱歌",
    "official": "https://www.menlopark.gov/",
    "virtualArea": true,
    "activities": [
      "karaoke",
      "neighborhood",
      "shopping",
      "travel",
      "cafe"
    ],
    "region": "menlopark"
  },
  {
    "id": "mcmurtry",
    "name": "McMurtry Building",
    "cn": "麦克默特里艺术楼",
    "lat": 37.43254639,
    "lng": -122.17172275,
    "kind": "museum",
    "category": "art",
    "theme": "艺术工作室",
    "desc": "在工作室练习构图，试一张新的速写。",
    "action": "艺术工作室",
    "official": "https://campus-map.stanford.edu/?srch=mcmurtry",
    "coordinateSource": "https://campus-map.stanford.edu/js/stan_cm_js.cfm",
    "region": "campus",
    "activities": [
      "art",
      "painting",
      "pottery",
      "photo",
      "hobby"
    ]
  },
  {
    "id": "memaud",
    "name": "Memorial Auditorium",
    "cn": "纪念礼堂",
    "lat": 37.42904712,
    "lng": -122.16648401,
    "kind": "museum",
    "category": "art",
    "theme": "舞台与表演",
    "desc": "在礼堂的虚拟舞台前，发现一段新的表演灵感。",
    "action": "舞台与表演",
    "official": "https://campus-map.stanford.edu/?srch=memorial%20auditorium",
    "coordinateSource": "https://campus-map.stanford.edu/js/stan_cm_js.cfm",
    "region": "campus",
    "activities": [
      "music",
      "movie",
      "class",
      "photo",
      "travel"
    ]
  },
  {
    "id": "dinkelspiel",
    "name": "Dinkelspiel Auditorium",
    "cn": "丁克尔施皮尔礼堂",
    "lat": 37.42406648,
    "lng": -122.16987507,
    "kind": "museum",
    "category": "art",
    "theme": "音乐练习",
    "desc": "在虚拟练习室，慢慢练熟一小段旋律。",
    "action": "音乐练习",
    "official": "https://campus-map.stanford.edu/?srch=dinkelspiel",
    "coordinateSource": "https://campus-map.stanford.edu/js/stan_cm_js.cfm",
    "region": "campus",
    "activities": [
      "music",
      "piano",
      "guitar",
      "class",
      "hobby"
    ]
  },
  {
    "id": "gates",
    "name": "Gates Computer Science Building",
    "cn": "盖茨计算机楼",
    "lat": 37.43011014,
    "lng": -122.17341616,
    "kind": "book",
    "category": "learning",
    "theme": "编程与创作",
    "desc": "带着一个小问题，动手做出一点进展。",
    "action": "编程与创作",
    "official": "https://campus-map.stanford.edu/?srch=gates",
    "coordinateSource": "https://campus-map.stanford.edu/js/stan_cm_js.cfm",
    "region": "campus",
    "activities": [
      "coding",
      "project",
      "study",
      "class",
      "puzzle"
    ]
  },
  {
    "id": "y2e2",
    "name": "Y2E2 Environment and Energy Building",
    "cn": "环境与能源楼",
    "lat": 37.4281062,
    "lng": -122.1754824,
    "kind": "book",
    "category": "learning",
    "theme": "环境与科学",
    "desc": "从身边的环境问题开始，展开一次新的探索。",
    "action": "环境与科学",
    "official": "https://campus-map.stanford.edu/?srch=y2e2",
    "coordinateSource": "https://campus-map.stanford.edu/js/stan_cm_js.cfm",
    "region": "campus",
    "activities": [
      "class",
      "study",
      "project",
      "photo"
    ]
  },
  {
    "id": "sapp",
    "name": "Sapp Center",
    "cn": "萨普科学教学中心",
    "lat": 37.43065713,
    "lng": -122.17143743,
    "kind": "book",
    "category": "learning",
    "theme": "科学学习",
    "desc": "把好奇心带进虚拟课堂，记下一点新发现。",
    "action": "科学学习",
    "official": "https://campus-map.stanford.edu/?srch=sapp%20center",
    "coordinateSource": "https://campus-map.stanford.edu/js/stan_cm_js.cfm",
    "region": "campus",
    "activities": [
      "class",
      "study",
      "project",
      "hobby"
    ]
  },
  {
    "id": "spilker",
    "name": "Spilker Engineering Building",
    "cn": "斯皮尔克工程楼",
    "lat": 37.42879024,
    "lng": -122.1740029,
    "kind": "book",
    "category": "learning",
    "theme": "工程探索",
    "desc": "在安静的工程角落，继续自己的小实验。",
    "action": "工程探索",
    "official": "https://campus-map.stanford.edu/?srch=spilker",
    "coordinateSource": "https://campus-map.stanford.edu/js/stan_cm_js.cfm",
    "region": "campus",
    "activities": [
      "class",
      "study",
      "coding",
      "project"
    ]
  },
  {
    "id": "seq",
    "name": "Science and Engineering Quad",
    "cn": "科学与工程庭院",
    "lat": 37.4284685596,
    "lng": -122.174823475,
    "kind": "leaf",
    "category": "outdoors",
    "theme": "庭院漫步",
    "desc": "穿过开阔庭院，拍下光影，也让思路换口气。",
    "action": "庭院漫步",
    "official": "https://campus-map.stanford.edu/?srch=science%20and%20engineering%20quad",
    "coordinateSource": "https://campus-map.stanford.edu/js/stan_cm_js.cfm",
    "region": "campus",
    "activities": [
      "walk",
      "photo",
      "garden",
      "social",
      "travel"
    ]
  },
  {
    "id": "oldunion",
    "name": "Old Union",
    "cn": "老学生中心",
    "lat": 37.42520278,
    "lng": -122.17049992,
    "kind": "users",
    "category": "social",
    "theme": "兴趣与小聚",
    "desc": "到学生中心坐坐，继续兴趣小组里的点子。",
    "action": "兴趣与小聚",
    "official": "https://campus-map.stanford.edu/?srch=old%20union",
    "coordinateSource": "https://campus-map.stanford.edu/js/stan_cm_js.cfm",
    "region": "campus",
    "activities": [
      "club",
      "social",
      "cafe",
      "puzzle",
      "hobby"
    ]
  },
  {
    "id": "bechtel",
    "name": "Bechtel International Center",
    "cn": "贝克特尔国际中心",
    "lat": 37.42320545,
    "lng": -122.17242389,
    "kind": "users",
    "category": "social",
    "theme": "文化交流",
    "desc": "用一道家乡菜或一个小故事，认识不同的生活。",
    "action": "文化交流",
    "official": "https://campus-map.stanford.edu/?srch=bechtel%20international",
    "coordinateSource": "https://campus-map.stanford.edu/js/stan_cm_js.cfm",
    "region": "campus",
    "activities": [
      "club",
      "social",
      "class",
      "hobby"
    ]
  },
  {
    "id": "hume",
    "name": "Hume Center for Writing and Speaking",
    "cn": "休姆写作与演讲中心",
    "lat": 37.42694623,
    "lng": -122.16889253,
    "kind": "book",
    "category": "learning",
    "theme": "写作与表达",
    "desc": "改写一段文字，或练习把想法说得更清楚。",
    "action": "写作与表达",
    "official": "https://campus-map.stanford.edu/?srch=hume%20center",
    "coordinateSource": "https://campus-map.stanford.edu/js/stan_cm_js.cfm",
    "region": "campus",
    "activities": [
      "study",
      "reading",
      "project",
      "hobby"
    ]
  },
  {
    "id": "afdc",
    "name": "Arrillaga Family Dining Commons",
    "cn": "阿里拉加家庭餐厅",
    "lat": 37.4254046,
    "lng": -122.16406057,
    "kind": "users",
    "category": "social",
    "theme": "用餐",
    "desc": "好好吃一顿饭，给下午留一些精神。",
    "action": "用餐",
    "official": "https://campus-map.stanford.edu/?srch=arrillaga%20family%20dining",
    "coordinateSource": "https://campus-map.stanford.edu/js/stan_cm_js.cfm",
    "region": "campus",
    "activities": [
      "meal",
      "cafe",
      "social"
    ]
  },
  {
    "id": "ford",
    "name": "Ford Center",
    "cn": "福特运动中心",
    "lat": 37.428896,
    "lng": -122.16422176,
    "kind": "leaf",
    "category": "outdoors",
    "theme": "运动与舞蹈",
    "desc": "在虚拟运动空间练习动作，找到舒展的节奏。",
    "action": "运动与舞蹈",
    "official": "https://campus-map.stanford.edu/?srch=ford%20center",
    "coordinateSource": "https://campus-map.stanford.edu/js/stan_cm_js.cfm",
    "region": "campus",
    "activities": [
      "sport",
      "dance",
      "yoga",
      "badminton"
    ]
  },
  {
    "id": "maples",
    "name": "Maples Pavilion",
    "cn": "梅普尔斯体育馆",
    "lat": 37.42956913,
    "lng": -122.16053158,
    "kind": "leaf",
    "category": "outdoors",
    "theme": "运动",
    "desc": "来到体育馆活动身体，记录一点练习的进步。",
    "action": "运动",
    "official": "https://campus-map.stanford.edu/?srch=maples%20pavilion",
    "coordinateSource": "https://campus-map.stanford.edu/js/stan_cm_js.cfm",
    "region": "campus",
    "activities": [
      "sport",
      "badminton",
      "dance",
      "photo"
    ]
  },
  {
    "id": "sunkendiamond",
    "name": "Sunken Diamond",
    "cn": "下沉式棒球场",
    "lat": 37.43190371862069,
    "lng": -122.1585053066871,
    "kind": "leaf",
    "category": "outdoors",
    "theme": "球场活动",
    "desc": "绕球场走走，或练习一次接球与挥棒。",
    "action": "球场活动",
    "official": "https://campus-map.stanford.edu/?srch=sunken%20diamond",
    "coordinateSource": "https://campus-map.stanford.edu/js/stan_cm_js.cfm",
    "region": "campus",
    "activities": [
      "sport",
      "walk",
      "jog",
      "photo"
    ]
  },
  {
    "id": "arboretum",
    "name": "Stanford Arboretum",
    "cn": "斯坦福植物园",
    "lat": 37.4373796317,
    "lng": -122.162666428,
    "kind": "leaf",
    "category": "outdoors",
    "theme": "林间散步",
    "desc": "沿树影慢慢走，留意今天不一样的颜色。",
    "action": "林间散步",
    "official": "https://campus-map.stanford.edu/?srch=arboretum",
    "coordinateSource": "https://campus-map.stanford.edu/js/stan_cm_js.cfm",
    "region": "campus",
    "activities": [
      "walk",
      "garden",
      "photo",
      "picnic",
      "park",
      "jog"
    ]
  },
  {
    "id": "pnggarden",
    "name": "Papua New Guinea Sculpture Garden",
    "cn": "巴布亚新几内亚雕塑花园",
    "lat": 37.4248616,
    "lng": -122.1737209,
    "kind": "museum",
    "category": "art",
    "theme": "雕塑与速写",
    "desc": "在木雕之间转一圈，用速写留下一个新视角。",
    "action": "雕塑与速写",
    "official": "https://campus-map.stanford.edu/?srch=papua%20new%20guinea",
    "coordinateSource": "https://campus-map.stanford.edu/js/stan_cm_js.cfm",
    "region": "campus",
    "activities": [
      "art",
      "photo",
      "walk",
      "garden"
    ]
  },
  {
    "id": "redbarn",
    "name": "Stanford Red Barn",
    "cn": "斯坦福红谷仓",
    "lat": 37.42469032,
    "lng": -122.18443078,
    "kind": "leaf",
    "category": "outdoors",
    "theme": "周边探索",
    "desc": "绕红谷仓附近走走，把校园另一面的风景留下来。",
    "action": "周边探索",
    "official": "https://campus-map.stanford.edu/?srch=stanford%20red%20barn",
    "coordinateSource": "https://campus-map.stanford.edu/js/stan_cm_js.cfm",
    "region": "campus",
    "activities": [
      "walk",
      "photo",
      "travel",
      "garden"
    ]
  },
  {
    "id": "coupagreen",
    "name": "Coupa Café · Green Library",
    "cn": "格林图书馆咖啡角",
    "lat": 37.42664044,
    "lng": -122.16680791,
    "kind": "coffee",
    "category": "social",
    "theme": "用餐与小憩",
    "desc": "找一张桌子慢慢用餐，给今天留一点轻松的空隙。",
    "action": "用餐与小憩",
    "official": "https://campus-map.stanford.edu/",
    "coordinateSource": "https://campus-map.stanford.edu/js/stan_cm_js.cfm",
    "region": "campus",
    "activities": [
      "meal",
      "cafe",
      "social"
    ]
  },
  {
    "id": "coupay2e2",
    "name": "Coupa Café · Y2E2",
    "cn": "环境楼咖啡角",
    "lat": 37.428337,
    "lng": -122.175537,
    "kind": "coffee",
    "category": "social",
    "theme": "用餐与小憩",
    "desc": "找一张桌子慢慢用餐，给今天留一点轻松的空隙。",
    "action": "用餐与小憩",
    "official": "https://campus-map.stanford.edu/",
    "coordinateSource": "https://campus-map.stanford.edu/js/stan_cm_js.cfm",
    "region": "campus",
    "activities": [
      "meal",
      "cafe",
      "social"
    ]
  },
  {
    "id": "lakesidedining",
    "name": "Lakeside Dining",
    "cn": "湖畔餐厅",
    "lat": 37.424785,
    "lng": -122.176345,
    "kind": "coffee",
    "category": "social",
    "theme": "用餐与小憩",
    "desc": "找一张桌子慢慢用餐，给今天留一点轻松的空隙。",
    "action": "用餐与小憩",
    "official": "https://campus-map.stanford.edu/",
    "coordinateSource": "https://campus-map.stanford.edu/js/stan_cm_js.cfm",
    "region": "campus",
    "activities": [
      "meal",
      "cafe",
      "social"
    ]
  },
  {
    "id": "wilburdining",
    "name": "Wilbur Dining",
    "cn": "威尔伯餐厅",
    "lat": 37.423949,
    "lng": -122.163018,
    "kind": "coffee",
    "category": "social",
    "theme": "用餐与小憩",
    "desc": "找一张桌子慢慢用餐，给今天留一点轻松的空隙。",
    "action": "用餐与小憩",
    "official": "https://campus-map.stanford.edu/",
    "coordinateSource": "https://campus-map.stanford.edu/js/stan_cm_js.cfm",
    "region": "campus",
    "activities": [
      "meal",
      "cafe",
      "social"
    ]
  },
  {
    "id": "rinconada",
    "name": "Rinconada Park",
    "cn": "林科纳达公园",
    "lat": 37.4437395,
    "lng": -122.1409135,
    "kind": "leaf",
    "category": "outdoors",
    "theme": "周边探索",
    "desc": "在高大的树下散步、野餐，换一个角落看看城市。",
    "action": "周边探索",
    "official": "https://www.paloalto.gov/Departments/Community-Services/Parks-Open-Space-Golf-Division/Neighborhood-Parks/Rinconada-Park",
    "coordinateSource": "https://www.paloalto.gov/Departments/Community-Services/Parks-Open-Space-Golf-Division/Neighborhood-Parks/Rinconada-Park",
    "region": "paloalto",
    "virtualArea": true,
    "activities": [
      "park",
      "walk",
      "picnic",
      "yoga",
      "tennis",
      "photo",
      "jog"
    ]
  },
  {
    "id": "mitchellpark",
    "name": "Mitchell Park",
    "cn": "米切尔公园",
    "lat": 37.422,
    "lng": -122.113,
    "kind": "leaf",
    "category": "outdoors",
    "theme": "周边探索",
    "desc": "带本书到草坪坐坐，或沿公园步道活动身体。",
    "action": "周边探索",
    "official": "https://www.paloalto.gov/Departments/Community-Services/Parks-Open-Space-Golf-Division/Neighborhood-Parks/Mitchell-Park",
    "coordinateSource": "https://www.paloalto.gov/Departments/Community-Services/Parks-Open-Space-Golf-Division/Neighborhood-Parks/Mitchell-Park",
    "region": "paloalto",
    "virtualArea": true,
    "activities": [
      "park",
      "walk",
      "picnic",
      "yoga",
      "sport",
      "jog",
      "photo"
    ]
  },
  {
    "id": "paartcenter",
    "name": "Palo Alto Art Center",
    "cn": "帕洛阿尔托艺术中心",
    "lat": 37.4447,
    "lng": -122.1384,
    "kind": "museum",
    "category": "art",
    "theme": "周边探索",
    "desc": "换一间虚拟工作室，尝试新的材料和画法。",
    "action": "周边探索",
    "official": "https://www.paloalto.gov/Departments/Community-Services/Arts-Sciences/Palo-Alto-Art-Center",
    "coordinateSource": "https://www.paloalto.gov/Departments/Community-Services/Arts-Sciences/Palo-Alto-Art-Center",
    "region": "paloalto",
    "virtualArea": true,
    "activities": [
      "art",
      "painting",
      "pottery",
      "photo",
      "hobby"
    ]
  },
  {
    "id": "baylands",
    "name": "Baylands Nature Preserve",
    "cn": "湾地自然保护区",
    "lat": 37.4595,
    "lng": -122.106,
    "kind": "leaf",
    "category": "outdoors",
    "theme": "周边探索",
    "desc": "沿湿地步道散步，观察鸟影与水面的光。",
    "action": "周边探索",
    "official": "https://www.paloalto.gov/Departments/Community-Services/Parks-Open-Space-Golf-Division/Open-Space-Parks-Listing",
    "coordinateSource": "https://www.paloalto.gov/Departments/Community-Services/Parks-Open-Space-Golf-Division/Open-Space-Parks-Listing",
    "region": "paloalto",
    "virtualArea": true,
    "activities": [
      "hike",
      "travel",
      "park",
      "walk",
      "photo",
      "jog"
    ]
  },
  {
    "id": "shorelinelake",
    "name": "Shoreline Lake",
    "cn": "海岸线湖",
    "lat": 37.433,
    "lng": -122.088,
    "kind": "leaf",
    "category": "outdoors",
    "theme": "周边探索",
    "desc": "在湖边停一会儿，让一段小旅行多一点开阔的风景。",
    "action": "周边探索",
    "official": "https://www.mountainview.gov/whats-happening/discover-mv",
    "coordinateSource": "https://www.mountainview.gov/whats-happening/discover-mv",
    "region": "mountainview",
    "virtualArea": true,
    "activities": [
      "hike",
      "travel",
      "park",
      "walk",
      "picnic",
      "photo"
    ]
  },
  {
    "id": "castro",
    "name": "Castro Street",
    "cn": "卡斯特罗步行街",
    "lat": 37.3942,
    "lng": -122.079,
    "kind": "coffee",
    "category": "social",
    "theme": "周边探索",
    "desc": "逛步行街的小店，在虚拟练歌房试一首新歌。",
    "action": "周边探索",
    "official": "https://www.mountainview.gov/our-city/departments/public-works/roads-and-transportation/transportation-planning/castro-pedestrian-mall-feasibility-study",
    "coordinateSource": "https://www.mountainview.gov/our-city/departments/public-works/roads-and-transportation/transportation-planning/castro-pedestrian-mall-feasibility-study",
    "region": "mountainview",
    "virtualArea": true,
    "activities": [
      "travel",
      "shopping",
      "neighborhood",
      "cafe",
      "karaoke",
      "photo"
    ]
  },
  {
    "id": "bedwell",
    "name": "Bedwell Bayfront Park",
    "cn": "贝德韦尔滨海公园",
    "lat": 37.485,
    "lng": -122.176,
    "kind": "leaf",
    "category": "outdoors",
    "theme": "周边探索",
    "desc": "沿海湾步道走走，找一个能看远处的角落。",
    "action": "周边探索",
    "official": "https://menlopark.gov/Parks/Bedwell-Bayfront-Park",
    "coordinateSource": "https://menlopark.gov/Parks/Bedwell-Bayfront-Park",
    "region": "menlopark",
    "virtualArea": true,
    "activities": [
      "hike",
      "travel",
      "park",
      "walk",
      "jog",
      "photo"
    ]
  },
  {
    "id": "gamble",
    "name": "Gamble Garden",
    "cn": "甘布尔花园",
    "lat": 37.438,
    "lng": -122.151,
    "kind": "leaf",
    "category": "outdoors",
    "theme": "周边探索",
    "desc": "看看花圃的颜色，用一张速写记录今天。",
    "action": "周边探索",
    "official": "https://www.gamblegarden.org/",
    "coordinateSource": "https://www.gamblegarden.org/",
    "region": "paloalto",
    "virtualArea": true,
    "activities": [
      "garden",
      "walk",
      "photo",
      "art"
    ]
  }
];
const people=[
{id:'mira',name:'Mira',color:'#c4aa8b',shirt:'#eae2c5',hair:'#514d40',style:'bob',where:'CoHo 的电影话题',place:'coho',tags:['咖啡','电影','艺术'],bio:'收集电影里的小细节，也收集阳光下的咖啡角。',quote:'原来你也喜欢散场后一起聊聊电影。',evidence:'在演示对话中，你们都提到了咖啡、电影和慢节奏聊天。',boundary:'偏好先在线聊天，熟悉之后再考虑见面。'},
{id:'leo',name:'Leo',color:'#9daea4',shirt:'#cda36c',hair:'#976645',style:'curly',where:'The Oval 的散步途中',place:'oval',tags:['散步','摄影','咖啡','创业'],bio:'喜欢边走边聊，正在做一些还没有名字的小项目。',quote:'下次一起走走，也许会有一个新点子。',evidence:'在演示相遇中，你们都喜欢散步；他还聊到了摄影和校园项目。',boundary:'接受轻松的兴趣交流，暂不分享个人联系方式。'},
{id:'noah',name:'Noah',color:'#a5ad8a',shirt:'#8b9cac',hair:'#423f39',style:'short',where:'Green Library 的书架旁',place:'green',tags:['阅读','编程','电影'],bio:'读科幻，也写代码。喜欢听别人描述他们眼中的世界。',quote:'我们可以从一本书开始，慢慢聊。',evidence:'在演示对话中，他对你提到的电影主题产生了好奇。',boundary:'偏好文字聊天；分身不会透露他的日程。'}
];
const defaults={version:1,profile:{name:'Yuhan',bio:'喜欢咖啡、电影和散步。初见时有些安静，聊到感兴趣的话题会很投入。希望认识能自在聊天的朋友。',interests:['咖啡','电影','散步'],extro:42,curiosity:76,humor:60,outfit:'#8c9c76',photo:null,importSummary:null},paused:false,strangers:true,storyShare:false,excluded:[],friends:{},messages:{},episodes:[{id:18,title:'咖啡凉了，话题还没有结束',place:'coho',person:'mira',note:'你的分身在 CoHo 认识了 Mira。从一部电影聊起，发现彼此都喜欢慢慢认识一个人。',date:'2026.10.12',type:'sample'},{id:17,title:'在草坪上，遇见一个新点子',place:'oval',person:'leo',note:'一次轻松的校园漫步，把摄影、咖啡和一个未完成的想法串在了一起。',date:'2026.10.11',type:'sample'},{id:16,title:'一本书，打开了另一扇门',place:'green',person:'noah',note:'分身在书架旁和 Noah 交换了一份科幻书单，留下了继续聊下去的理由。',date:'2026.10.10',type:'sample'}],simStep:0,position:'white',unread:true};
let state;
try{const saved=JSON.parse(localStorage.getItem('parallel_stanford_v1')||'null');state=saved?.version===1?{...structuredClone(defaults),...saved,profile:{...defaults.profile,...saved.profile}}:structuredClone(defaults);}catch{state=structuredClone(defaults);}
let currentView='world',currentFilter='all',mapMode='street',mapZoom=15,mapCenter={lat:37.4281,lng:-122.16955},simulationBusy=false,quizIndex=0,quizAnswers=[],modalBeforeFocus=null;
const save=()=>{try{localStorage.setItem(window.ParallelStorageKey||'parallel_stanford_v1',JSON.stringify(state));}catch{toast('浏览器储存空间不足，请删除照片或导出后重置。');}};
const person=id=>people.find(p=>p.id===id)||people[0];
const place=id=>places.find(p=>p.id===id)||places[4];
const common=p=>p.tags.filter(t=>state.profile.interests.includes(t));
const visiblePeople=()=>people.filter(p=>!state.excluded.includes(p.id)).sort((a,b)=>common(b).length-common(a).length);
function avatar(p='me'){
if(p==='me'&&state.profile.photo)return `<img class="photo-custom" alt="你选择的头像" src="${esc(state.profile.photo)}">`;
const me=p==='me',o=me?{color:'#dce3c4',shirt:state.profile.outfit,hair:'#44463a',style:'short'}:typeof p==='string'?person(p):p;
const hair=o.style==='bob'?'<path d="M26 60C17 23 27 8 50 9c25 0 36 20 27 57l-15 9-25-3z" fill="HAIR"/>':o.style==='curly'?'<path d="M26 42c-7-3-6-11-1-14-3-7 5-14 10-12 0-8 12-12 17-5 6-6 16-1 16 6 10-1 15 9 10 15 4 6-1 13-6 12z" fill="HAIR"/>':'<path d="M26 44c-6-21 5-34 22-34l10-4-2 6c17-1 26 15 20 33l-6-12-5-6c-10 8-23 5-33 10z" fill="HAIR"/>';
return `<svg viewBox="0 0 100 112" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${me?'我的':esc(o.name||'角色的')}动漫分身"><circle cx="50" cy="52" r="49" fill="${o.color}"/><path d="M14 112V90c0-16 17-22 36-22s36 6 36 22v22z" fill="${o.shirt}"/>${o.style==='bob'?hair.replaceAll('HAIR',o.hair):''}<path d="M42 65h16v13c-4 6-12 6-16 0z" fill="#e8bea0"/><ellipse cx="50" cy="45" rx="23" ry="27" fill="#f2d0b1"/><ellipse cx="27" cy="48" rx="4" ry="6" fill="#efc6a6"/><ellipse cx="73" cy="48" rx="4" ry="6" fill="#efc6a6"/>${o.style!=='bob'?hair.replaceAll('HAIR',o.hair):'<path d="M27 35C28 12 70 12 75 37l-14-10-13 10-10-6z" fill="'+o.hair+'"/>'}<path d="M35 42h8M57 42h8" stroke="#65594a" stroke-width="1.6" stroke-linecap="round"/><ellipse cx="39" cy="48" rx="2.4" ry="3.1" fill="#49493a"/><ellipse cx="61" cy="48" rx="2.4" ry="3.1" fill="#49493a"/><circle cx="38.3" cy="47.2" r=".8" fill="#fff"/><circle cx="60.3" cy="47.2" r=".8" fill="#fff"/><ellipse cx="33" cy="55" rx="4.5" ry="2.2" fill="#eaaa91" opacity=".4"/><ellipse cx="67" cy="55" rx="4.5" ry="2.2" fill="#eaaa91" opacity=".4"/><path d="m48 52-1 5h3M44 62q6 4 12 0" fill="none" stroke="#b98b6c" stroke-width="1.2" stroke-linecap="round"/><path d="M34 74c8 13 24 13 32 0M28 91v21M72 91v21" fill="none" stroke="#627554" opacity=".27" stroke-width="2"/></svg>`;
}
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.classList.remove('show'),3300);}
function hydrateIcons(root=document){$$('[data-icon]',root).forEach(e=>e.innerHTML=icon(e.dataset.icon));}
function syncChrome(){['#miniAvatar','#headerAvatar'].forEach(s=>$(s).innerHTML=avatar());$('#miniName').innerHTML=`${esc(state.profile.name)}<small>${state.paused?'分身休息中':'分身已出发'} <i class="green-dot"></i></small>`;$('#episodeCount').textContent=state.episodes.length;$('#friendCount').textContent=visiblePeople().length;$('#notificationDot').hidden=!state.unread;}
function render(view=currentView){currentView=view;$('.nav-item.active')?.classList.remove('active');$(`.nav-item[data-nav="${view}"]`)?.classList.add('active');const names={world:'校园世界',stories:'每日故事',friends:'相遇的人',avatar:'我的分身'};$('#pageLabel').textContent=names[view];$('#page').innerHTML=({world:renderWorld,stories:renderStories,friends:renderFriends,avatar:renderAvatar})[view]();syncChrome();hydrateIcons();if(view==='world')renderMap();}
function episodeCard(e,index=0){const p=person(e.person);return `<article class="episode-card"><div class="episode-image ${index===1?'previous':index===2?'third':''}"><span class="episode-pill">${icon('book')} ${index===0?'你的最新一集':'平行人生 · 故事存档'}</span><span class="episode-number">EPISODE ${String(e.id).padStart(3,'0')}</span><span class="image-caption">Some conversations feel like sunshine.</span><span class="image-label">原创插画 · 演示场景</span></div><div class="episode-body"><div class="episode-meta">${esc(e.date)} · ${esc(place(e.place).name)} · 演示故事</div><h2>${esc(e.title)}</h2><p>${esc(e.note)}</p><div class="episode-bottom"><div class="inline-stats"><span>${icon('users')} 与 ${esc(p.name)} 的相遇</span><span>${icon('sparkles')} ${common(p).length} 个共同兴趣</span></div><button class="primary" data-action="story" data-id="${e.id}">看这一集 ${icon('arrow')}</button></div></div></article>`;}
function portraitCard(){return `<aside class="avatar-card"><div class="card-heading">另一个你 <span class="live-badge"><i></i>${state.paused?'休息中':'探索中'}</span></div><div class="portrait-scene"><div class="portrait-glow"></div><span class="portrait-spark a">✧</span><span class="portrait-spark b">✧</span><div class="avatar">${avatar()}</div></div><h3>${esc(state.profile.name)} 的平行分身</h3><p class="avatar-status">${state.paused?'正在休息，随时可以再出发。':'正在 '+esc(place(state.position).name)+' 探索'}</p><div class="avatar-tags">${state.profile.interests.slice(0,3).map(t=>`<span class="tag">${esc(t)}</span>`).join('')}</div><div class="card-divider"><div class="energy-row"><span>今天的社交节奏</span><span>${state.profile.extro<45?'慢慢认识':state.profile.extro<70?'自然自在':'主动探索'}</span></div><div class="energy-bar"><i style="width:${state.profile.extro}%"></i></div><div class="avatar-actions"><button class="text-button" data-nav="avatar">${icon('edit')} 调整我的分身</button><button class="text-button" data-action="pause">${icon(state.paused?'play':'pause')}${state.paused?'继续探索':'暂停探索'}</button></div></div></aside>`;}
function encounter(p){return `<article class="encounter-card"><div class="person-row"><span class="avatar">${avatar(p)}</span><div class="person-name">${p.name}<small>${p.where}</small></div><span class="match-label">${common(p).length} 个共同点</span></div><p>“${p.quote}”</p><div class="encounter-bottom"><span class="tag">${common(p).map(esc).join(' · ')||'新的兴趣'}</span><button data-action="person" data-id="${p.id}">认识一下 ${icon('arrow')}</button></div></article>`;}
function renderWorld(){return `<section class="greeting"><div><div class="eyebrow">YOUR PARALLEL LIFE</div><h1>晚上好，<span class="name">${esc(state.profile.name)}。</span></h1><p>你在忙，另一个你在遇见世界。</p></div><div class="date-box"><strong>10 月 12 日，星期一</strong><div>${icon('sun')} 斯坦福的秋日 · 演示日</div></div></section><div class="dashboard-top">${episodeCard(state.episodes[0])}${portraitCard()}</div><div class="dashboard-bottom"><section><div class="section-title"><h2>校园正在发生 <small>THE WORLD, IN LITTLE MOMENTS</small></h2><button class="text-button" data-action="simulate">${icon('play')}<span id="simulateLabel">${simulationBusy?'探索中…':'让分身走一轮'}</span></button></div><div class="map-card"><div class="map-shell ${mapMode==='street'?'street':''}" id="campusMap"><div class="map-layer"><svg class="map-art" id="mapArt" viewBox="0 0 900 550" preserveAspectRatio="none" aria-label="斯坦福校园地标插画示意地图"></svg><div class="map-tiles" id="mapTiles"></div><div class="map-overlay" id="mapOverlay"></div></div><div class="map-location">${icon('pin')} Stanford University</div><div class="map-toggles"><button data-action="mapMode" data-mode="illustration" class="${mapMode==='illustration'?'active':''}">插画</button><button data-action="mapMode" data-mode="street" class="${mapMode==='street'?'active':''}">真实街道</button></div><div class="map-north">N<span>↑</span></div><div class="map-controls"><button data-action="zoomIn" aria-label="放大地图">+</button><button data-action="zoomOut" aria-label="缩小地图">−</button><button data-action="recenter" aria-label="回到分身">${icon('locate')}</button></div><div class="map-scale">校园地标视图<span></span></div><div class="map-attribution" id="mapAttribution">地标位置近似 · 插画示意 · 不用于导航</div>${state.paused?'<div class="paused-overlay">分身已暂停探索</div>':''}</div><div class="map-footer"><span><i class="green-dot"></i><span id="mapStatus">演示世界 · ${visiblePeople().length+1} 个分身在这片校园</span></span><button data-action="place" data-id="${state.position}">${icon('pin')}前往 ${esc(place(state.position).name)} ${icon('arrow')}</button></div></div></section><section><div class="section-title"><h2>今天的相遇</h2><button class="text-button" data-nav="friends">全部 ${icon('arrow')}</button></div><div class="encounter-list">${visiblePeople().slice(0,3).map(encounter).join('')||'<div class="empty-state">你可以在分身设置中恢复演示。</div>'}<div class="encounter-note">${icon('shield')} 演示角色与对话。分身只迈出第一步，成为好友由真人双方决定。</div></div></section></div>`;}
function renderStories(){return `<div class="view-heading"><div><div class="eyebrow">A LIFE WORTH COMING BACK TO</div><h1>属于你的，每日一集。</h1><p>把相遇留下来，让关系有前情，也有下一集。</p></div><button class="secondary" data-action="simulate">${icon('sparkles')} 新的一段故事</button></div><div class="stats-strip"><div><strong>${state.episodes.length}</strong><span>段故事</span></div><div><strong>${visiblePeople().length}</strong><span>位相遇的人</span></div><div><strong>${Object.values(state.friends).filter(s=>s==='connected').length}</strong><span>位演示好友</span></div></div><div class="stories-grid">${state.episodes.map((e,i)=>episodeCard(e,i)).join('')}</div><div class="story-explainer">${icon('book')}<div><h3>故事应该来自相遇，也应该有据可查。</h3><p>上线后，每一集都应保留分身对话来源、时间与双方授权。当前全部内容为本地演示，插画用于表现气氛，不代表真实事件。</p></div></div>`;}
function renderFriends(){const list=visiblePeople().filter(p=>currentFilter==='all'||currentFilter==='connected'&&state.friends[p.id]==='connected'||currentFilter==='pending'&&state.friends[p.id]==='pending');return `<div class="view-heading"><div><div class="eyebrow">LET YOUR CIRCLES FIND EACH OTHER</div><h1>先相遇，再慢慢认识。</h1><p>共同兴趣是开场白，是否继续由你决定。</p></div><span class="badge-status">全部为演示角色</span></div><div class="filters"><button data-action="filter" data-filter="all" class="${currentFilter==='all'?'active':''}">所有相遇 · ${visiblePeople().length}</button><button data-action="filter" data-filter="pending" class="${currentFilter==='pending'?'active':''}">待确认</button><button data-action="filter" data-filter="connected" class="${currentFilter==='connected'?'active':''}">已成为好友</button></div><div class="friends-grid">${list.map(p=>`<article class="friend-card"><span class="avatar">${avatar(p)}</span><span class="match-label">${common(p).length} 个共同兴趣</span><h2>${p.name}</h2><small>${p.where}</small><p class="friend-bio">${p.bio}</p><div class="tags">${p.tags.map(t=>`<span class="tag ${common(p).includes(t)?'':'warm'}">${esc(t)}</span>`).join('')}</div><div class="evidence">${icon('message')} ${p.evidence}</div><button class="primary" data-action="${state.friends[p.id]==='connected'?'chat':state.friends[p.id]==='pending'?'person':'friendRequest'}" data-id="${p.id}">${state.friends[p.id]==='connected'?'进入聊天演示':state.friends[p.id]==='pending'?'查看待确认申请':'发送好友申请（演示）'} ${icon('arrow')}</button><button class="secondary" data-action="person" data-id="${p.id}">查看分身对话</button><p class="status-text">${state.friends[p.id]==='connected'?'已模拟双方同意':'真人双方确认后才开启聊天'}</p></article>`).join('')||`<div class="empty-state">${icon('leaf')}<h3>关系可以慢慢来。</h3><p>这里还没有${currentFilter==='pending'?'待确认的申请':'已成为好友的人'}，去相遇卡片迈出第一步吧。</p><button class="secondary" data-action="filter" data-filter="all">查看所有相遇</button></div>`}</div><div class="story-explainer">${icon('shield')}<div><h3>你的分身替你破冰，你替自己做决定。</h3><p>匹配依据来自你选择的兴趣，不代表关系质量的预测。原型支持模拟双向确认与聊天，不会联系真实用户。</p></div></div>`;}
function renderAvatar(){return `<div class="view-heading"><div><div class="eyebrow">A VERSION OF YOU, ON YOUR TERMS</div><h1>认识你，然后更像你。</h1><p>不用一次说清自己。边相遇、边校准，分身慢慢长成你的样子。</p></div></div><div class="avatar-editor"><aside class="avatar-preview-panel"><div class="portrait-scene"><div class="portrait-glow"></div><span class="portrait-spark a">✧</span><div class="avatar" id="editorPortrait">${avatar()}</div></div><h2>${esc(state.profile.name)}</h2><p>初见时${state.profile.extro<50?'稍微慢热':'主动一点'}，对世界保持好奇。<br>这是可调整的社交设定，不是人格诊断。</p><span class="field-label">为分身选一件喜欢的衣服</span><div class="outfit-options">${['#8c9c76','#cba477','#8c9dae','#c5988c'].map(c=>`<button class="outfit-option ${state.profile.outfit===c?'selected':''}" style="background:${c}" data-action="outfit" data-color="${c}" aria-label="衣服颜色 ${c}" aria-pressed="${state.profile.outfit===c}"></button>`).join('')}</div></aside><form id="avatarForm" class="editor-form"><section class="form-section"><h3>${icon('sparkles')} 分身的第一印象</h3><p class="form-description">先用自己的话描述你。系统不应承诺“完全复制你”，更好的目标是让你可以持续校准。</p><div class="form-row"><div class="field"><label for="profileName">你希望被怎样称呼</label><input id="profileName" name="name" maxlength="24" value="${esc(state.profile.name)}" required></div><div class="field"><label for="socialGoal">你希望遇见什么样的人</label><select id="socialGoal" name="goal"><option value="friends" ${state.profile.goal==='friends'?'selected':''}>自在聊天的朋友</option><option value="projects" ${state.profile.goal==='projects'?'selected':''}>一起做项目的伙伴</option><option value="activities" ${state.profile.goal==='activities'?'selected':''}>一起参加活动的搭子</option></select></div></div><div class="field"><label for="profileBio">用几句话，介绍真实的你</label><textarea id="profileBio" name="bio" maxlength="800">${esc(state.profile.bio)}</textarea></div><div class="field-label">让你聊得停不下来的话题</div><div class="interest-options">${interests.map(t=>`<button type="button" class="interest ${state.profile.interests.includes(t)?'selected':''}" data-action="interest" data-interest="${t}" aria-pressed="${state.profile.interests.includes(t)}">${t}</button>`).join('')}</div><div class="field"><label for="extro">社交节奏</label><input id="extro" name="extro" type="range" min="10" max="95" value="${state.profile.extro}"><div class="range-labels"><span>先听听，慢慢熟悉</span><span>主动开场，自在认识</span></div></div><div class="form-row"><div class="field"><label for="curiosity">探索意愿</label><input id="curiosity" name="curiosity" type="range" min="10" max="95" value="${state.profile.curiosity}"><div class="range-labels"><span>熟悉的地方</span><span>发现新话题</span></div></div><div class="field"><label for="humor">交流风格</label><input id="humor" name="humor" type="range" min="10" max="95" value="${state.profile.humor}"><div class="range-labels"><span>认真倾听</span><span>轻松幽默</span></div></div></div></section><section class="form-section"><h3>${icon('file')} 再多一点关于你</h3><p class="form-description">原型在浏览器中读取资料。照片仅作为头像预览，聊天文本只提取关键词；动漫化与 AI 人格提炼将在后续接入。</p><div class="source-grid"><button type="button" class="source-card" data-action="uploadPhoto">${icon('photo')}选择一张照片<small>本地预览 · 最大 1 MB</small></button><button type="button" class="source-card" data-action="importText">${icon('message')}导入聊天文本<small>TXT · 只分析兴趣词</small></button><button type="button" class="source-card" data-action="quiz">${icon('quiz')}三道轻问卷<small>校准社交偏好</small></button></div><input type="file" id="photoInput" accept="image/png,image/jpeg,image/webp" hidden><input type="file" id="textInput" accept=".txt,text/plain" hidden><div class="file-status">${state.profile.photo?'已选择本地照片 · ':''}${state.profile.importSummary?'已确认兴趣摘要：'+esc(state.profile.importSummary):'资料不上传服务器；聊天原文不保存。'}</div>${state.profile.photo?'<button type="button" class="text-button" data-action="removePhoto">恢复动漫头像</button>':''}</section><section class="form-section"><h3>${icon('shield')} 你来设定边界</h3><div class="toggle-row"><div><label for="pausedSetting">允许分身探索校园</label><small>仅在点击演示按钮后执行一轮；关闭即可暂停。</small></div><input id="pausedSetting" name="autonomy" class="toggle" type="checkbox" ${!state.paused?'checked':''}></div><div class="toggle-row"><div><label for="strangersSetting">允许认识新的分身</label><small>关闭后，演示仅与已确认的好友互动。</small></div><input id="strangersSetting" name="strangers" class="toggle" type="checkbox" ${state.strangers?'checked':''}></div><div class="toggle-row"><div><label for="storySetting">允许故事进入校园动态</label><small>偏好演示；正式发布仍应逐条征求所有参与者同意。</small></div><input id="storySetting" name="storyShare" class="toggle" type="checkbox" ${state.storyShare?'checked':''}></div><p class="permission-note">分身不发送真实消息、不分享联系方式、不代表你做承诺。不会采集真人位置。好友与线下邀约由你本人确认。</p></section><div class="editor-actions"><span class="local-caption">${icon('shield')} 仅保存在当前浏览器</span><button type="button" class="secondary" data-action="export">导出我的资料</button><button class="primary" type="submit">保存并校准分身 ${icon('check')}</button></div><div style="display:flex;justify-content:flex-end"><button type="button" class="danger-button" data-action="reset">删除本地资料并重置演示</button></div></form></div>`;}
function mercator(lat,lng,z){const size=256*2**z;const s=Math.sin(lat*Math.PI/180);return{x:(lng+180)/360*size,y:(.5-Math.log((1+s)/(1-s))/(4*Math.PI))*size};}
function screenPoint(lat,lng){const m=$('#campusMap'),c=mercator(mapCenter.lat,mapCenter.lng,mapZoom),p=mercator(lat,lng,mapZoom);return{x:p.x-c.x+m.clientWidth/2,y:p.y-c.y+m.clientHeight/2};}
function svgPoint(lat,lng){const p=screenPoint(lat,lng),m=$('#campusMap');return{x:p.x/m.clientWidth*900,y:p.y/m.clientHeight*550};}
function drawArt(){const art=$('#mapArt');if(!art)return;const pt=(lat,lng)=>{const p=svgPoint(lat,lng);return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;};const path=(coords,width=11)=>`<polyline points="${coords.map(c=>pt(...c)).join(' ')}" fill="none" stroke="#f9f8e9" stroke-width="${width+4}" stroke-linecap="round" stroke-linejoin="round"/><polyline points="${coords.map(c=>pt(...c)).join(' ')}" fill="none" stroke="#dddcc5" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const building=(lat,lng,w,h)=>{const p=svgPoint(lat,lng);return `<g transform="translate(${p.x},${p.y}) rotate(-12)"><rect x="${-w/2+3}" y="${-h/2+4}" width="${w}" height="${h}" rx="2" fill="#abb993" opacity=".22"/><rect x="${-w/2}" y="${-h/2}" width="${w}" height="${h}" rx="2" fill="#e0d5b7" stroke="#c3bf9e" stroke-width="1.3"/><rect x="${-w/2+3}" y="${-h/2+3}" width="${w-6}" height="${h-6}" rx="1" fill="#d3c6a7"/><path d="M${-w/2+2} 0h${w-4}" stroke="#c2b694" stroke-width="1"/></g>`;};
let s='<defs><pattern id="paper" width="8" height="8" patternUnits="userSpaceOnUse"><circle cx="1" cy="2" r=".6" fill="#cbd5b8" opacity=".28"/><circle cx="6" cy="6" r=".5" fill="#b9c8a6" opacity=".2"/></pattern><radialGradient id="grass"><stop stop-color="#d4dfb5"/><stop offset="1" stop-color="#e6edd8"/></radialGradient></defs><rect width="900" height="550" fill="#e8eedc"/><rect width="900" height="550" fill="url(#paper)"/>';
const lawn=svgPoint(37.43017,-122.16925);s+=`<g transform="translate(${lawn.x},${lawn.y}) rotate(-10)"><ellipse rx="74" ry="42" fill="#f2f0de" stroke="#d2d6b8"/><ellipse rx="63" ry="32" fill="url(#grass)"/><path d="M0-32V32M-63 0H63" stroke="#edf0d6" stroke-width="3"/></g>`;
s+=path([[37.4344,-122.1712],[37.4321,-122.1706],[37.4304,-122.1701],[37.4289,-122.1705],[37.4264,-122.1712],[37.4230,-122.1721]],11);
s+=path([[37.4356,-122.1677],[37.4320,-122.1685],[37.4311,-122.1689],[37.4304,-122.1691]],13);
s+=path([[37.4296,-122.174],[37.4292,-122.1710],[37.4289,-122.1693],[37.4285,-122.1666],[37.4281,-122.1638]],11);
s+=path([[37.4275,-122.1736],[37.4270,-122.1698],[37.4265,-122.1656]],8);
s+=path([[37.4258,-122.173],[37.4251,-122.1696],[37.4245,-122.1665]],8);
s+=path([[37.424,-122.1735],[37.4237,-122.1714],[37.4231,-122.1684],[37.4223,-122.1651]],9);
s+=path([[37.4286,-122.1674],[37.427,-122.1681],[37.4253,-122.1689],[37.4237,-122.1695]],8);
const quad=svgPoint(37.4285,-122.1694);s+=`<g transform="translate(${quad.x},${quad.y}) rotate(-12)"><rect x="-71" y="-47" width="142" height="94" rx="3" fill="#d4cbb0" stroke="#bab697"/><rect x="-56" y="-32" width="112" height="64" fill="#f1edd6" stroke="#c1ba9b"/><path d="M-70 0H70M0-45V45" stroke="#d9cfb0" stroke-width="8"/><rect x="-24" y="21" width="48" height="31" fill="#c6b896"/><path d="m-27 21 27-11 27 11" fill="#bda37e"/></g>`;
[[37.4329,-122.1704,59,33],[37.4324,-122.1664,57,36],[37.4312,-122.1668,44,31],[37.4302,-122.1724,53,22],[37.429,-122.1721,45,36],[37.4275,-122.1660,69,40],[37.4266,-122.1700,38,29],[37.426,-122.1715,46,32],[37.4257,-122.1687,61,36],[37.4249,-122.1716,42,26],[37.4244,-122.1688,55,38],[37.4238,-122.1709,65,36],[37.4231,-122.1680,46,29],[37.427,-122.1730,49,35],[37.4296,-122.1662,41,23],[37.424,-122.1669,48,32]].forEach(b=>s+=building(...b));
let seed=32;const rand=()=>{seed=(seed*16807)%2147483647;return(seed-1)/2147483646;};for(let i=0;i<85;i++){const x=rand()*920-10,y=rand()*580-15,r=4+rand()*8;if(Math.abs(x-quad.x)<86&&Math.abs(y-quad.y)<65||Math.abs(x-lawn.x)<82&&Math.abs(y-lawn.y)<47)continue;s+=`<ellipse cx="${x+3}" cy="${y+4}" rx="${r}" ry="${r*.66}" fill="#b4c195" opacity=".25"/><path d="M${x} ${y+5}v${r*.6}" stroke="#a7ad87" stroke-width="2"/><circle cx="${x}" cy="${y}" r="${r}" fill="${['#bccba2','#c9d4af','#b4c599','#c4d1a6'][i%4]}"/><circle cx="${x-r*.2}" cy="${y-r*.23}" r="${r*.6}" fill="#d0dbb7" opacity=".5"/>`;}
s+='<text x="62" y="515" fill="#b4c09f" font-family="Georgia,serif" font-style="italic" font-size="16">a small world of possibilities</text>';art.innerHTML=s;}
function renderMap(){if(!$('#campusMap'))return;drawArt();const overlay=$('#mapOverlay');let s='';places.forEach(p=>{const pos=screenPoint(p.lat,p.lng);s+=`<button class="place-pin" style="left:${pos.x}px;top:${pos.y}px" data-action="place" data-id="${p.id}" aria-label="探索 ${esc(p.name)}">${icon(p.kind)}</button><div class="map-label" style="left:${pos.x}px;top:${pos.y+7}px"><strong>${esc(p.name)}</strong></div>`;});const mine=place(state.position),mp=screenPoint(mine.lat+.0006,mine.lng-.0011);s+=`<button class="agent-pin mine" data-nav="avatar" style="left:${mp.x}px;top:${mp.y}px" aria-label="查看我的分身"><span class="pin-bubble">${state.paused?'休息一下 ☁':state.profile.extro<50?'先听听，再慢慢认识':'有趣的相遇，从这里开始'}</span><span class="avatar">${avatar()}</span><span class="pin-name">${esc(state.profile.name)} · 你</span></button>`;
visiblePeople().forEach(p=>{const pp=place(p.place),pos=screenPoint(pp.lat+.00055,pp.lng+.0009);s+=`<button class="agent-pin" style="left:${pos.x}px;top:${pos.y}px" data-action="person" data-id="${p.id}" aria-label="认识 ${p.name}"><span class="avatar">${avatar(p)}</span><span class="pin-name">${p.name}</span></button>`;});overlay.innerHTML=s;
if(mapMode==='street')drawTiles();$('#campusMap').classList.toggle('street',mapMode==='street');$('#mapAttribution').innerHTML=mapMode==='street'?'<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a> · 街道地图需联网':'地标位置近似 · 插画示意 · 不用于导航';}
function drawTiles(){ /* Replaced by web-app.js vector map. */ }
function openModal(title,content,extra=''){
 const backdrop=$('#modalBackdrop'),dialog=$('#modal');
 if(backdrop.hidden)modalBeforeFocus=document.activeElement;
 dialog.innerHTML=`<div class="modal-header"><h2 id="modalTitle">${title}</h2><button class="close-button" data-action="close" aria-label="关闭详情">×</button></div>${extra}<div class="modal-content">${content}</div>`;
 dialog.setAttribute('aria-labelledby','modalTitle');
 backdrop.hidden=false;
 document.body.style.overflow='hidden';
 hydrateIcons(dialog);
 dialog.scrollTop=0;
 dialog.querySelector('.close-button')?.focus({preventScroll:true});
}
function closeModal(){
 const backdrop=$('#modalBackdrop');
 if(backdrop.hidden)return;
 backdrop.hidden=true;
 document.body.style.overflow=$('.map-fullscreen')?'hidden':'';
 if(modalBeforeFocus?.isConnected)modalBeforeFocus.focus({preventScroll:true});
 modalBeforeFocus=null;
}
function storyDialogue(e,part=0){const p=person(e.person),isCoffee=e.place==='coho',topic=common(p)[0]||p.tags[0];let lines=part===0?[{who:'me',text:state.profile.extro<50?'我刚刚在这里坐了一会儿。你也喜欢 '+topic+' 吗？':'嗨！看起来我们都喜欢 '+topic+'，可以聊聊吗？'},{who:p.id,text:isCoffee?'是啊。尤其喜欢看完电影后，找个地方继续聊聊。':'喜欢！我觉得最有趣的是听听别人为什么喜欢它。'},{who:'me',text:state.profile.humor>65?'那我们可能有不少话题，咖啡都要等凉了。':'我也喜欢不用赶时间的交流，慢慢认识一个人。'}]:part===1?[{who:p.id,text:'对我来说，好朋友可以各忙各的，但总有一些共同话题。'},{who:'me',text:state.profile.curiosity>65?'听起来很自在。我也想尝试一些平时不会接触的新话题。':'我也喜欢在熟悉的兴趣里，慢慢聊得更深一点。'},{who:p.id,text:'那这次先交换一个推荐，之后是否继续，交给主人决定。'}]:[{who:'me',text:'今天聊得很开心。我会把这次相遇留在故事里，让我的主人看一看。'},{who:p.id,text:'我的主人也会决定是否加好友。我们就先在这里说再见。'}];return lines.map(l=>`<div class="dialogue ${l.who==='me'?'mine':''}"><span class="avatar">${avatar(l.who)}</span><div><small>${l.who==='me'?esc(state.profile.name)+' 的分身':p.name+' 的分身'} · 演示台词</small>${esc(l.text)}</div></div>`).join('');}
function openStory(id,part=0){const e=state.episodes.find(x=>x.id===Number(id))||state.episodes[0];openModal(esc(e.title),`<div class="story-date">EPISODE ${String(e.id).padStart(3,'0')} · ${esc(e.date)} · ${esc(place(e.place).name)}</div><div class="conversation-banner">这一集为模拟相遇。插画是场景演绎，对话由本地规则生成。</div><div class="replay-tabs">${['初次相遇','聊到共同点','把下一步留给你'].map((t,i)=>`<button class="${part===i?'active':''}" data-action="storyPart" data-id="${e.id}" data-part="${i}">${i+1}. ${t}</button>`).join('')}</div><div class="dialogue-list">${storyDialogue(e,part)}</div><div class="evidence-block"><b>${icon('sparkles')} 这次相遇留下了什么</b>${esc(e.note)}<br>你们的共同兴趣：${common(person(e.person)).map(esc).join('、')||'暂未发现，可以从新话题认识彼此'}。</div><p class="permission-note">来源：本地演示引擎 · 角色：虚构演示分身 · 未与真实用户发生互动。上线后应仅从获得双方授权的实际对话生成故事。</p><div class="modal-actions"><button class="secondary" data-action="calibrate" data-id="${e.id}">这句话像我吗？</button><button class="primary" data-action="person" data-id="${e.person}">认识 ${person(e.person).name} ${icon('arrow')}</button></div>`,`<div class="modal-cover"><span class="replay-caption">${icon('pin')} ${esc(place(e.place).name)} · 演示场景</span></div>`);}
function openPerson(id){const p=person(id),status=state.friends[id];openModal('一次相遇，很多可能。',`<div class="person-row"><span class="avatar">${avatar(p)}</span><div class="person-name">${p.name}<small>虚构演示分身 · ${p.where}</small></div><span class="match-label">${common(p).length} 个共同兴趣</span></div><p>${p.bio}</p><div class="avatar-tags" style="justify-content:flex-start">${p.tags.map(t=>`<span class="tag ${common(p).includes(t)?'':'warm'}">${t}</span>`).join('')}</div><div class="evidence-block"><b>为什么值得认识一下</b>${p.evidence}<br>根据你当前的兴趣设置，共同点为：${common(p).join('、')||'暂未发现'}。</div><div class="dialogue-list">${storyDialogue({person:p.id,place:p.place},0)}</div><p class="permission-note">对方的交流偏好：${p.boundary}<br>全部为演示内容，任何按钮都不会联系真实用户。</p>${status==='pending'?'<div class="conversation-banner">好友申请已在本地发起。真实产品需要对方本人确认。</div>':status==='connected'?'<div class="conversation-banner">已模拟双方确认，可以体验聊天流程。</div>':''}<div class="modal-actions"><button class="text-button" data-action="hidePerson" data-id="${p.id}">不想继续认识</button><button class="secondary" data-action="invite" data-id="${p.id}">一起玩的提案</button><button class="primary" data-action="${status==='connected'?'chat':status==='pending'?'acceptFriend':'friendRequest'}" data-id="${p.id}">${status==='connected'?'进入聊天演示':status==='pending'?'模拟对方同意':'发送好友申请（演示）'} ${icon('arrow')}</button></div>${status==='pending'?`<button class="text-button" data-action="cancelRequest" data-id="${p.id}">撤回申请</button>`:''}`);}
function openPlace(id){const p=place(id),near=visiblePeople().filter(n=>n.place===id);openModal(esc(p.name),`<div class="eyebrow">STANFORD · ${esc(p.cn)}</div><p>${p.desc}</p><div class="evidence-block"><b>${icon(p.kind)} ${p.action} · 虚拟活动提案</b>在这里，让分身围绕 ${p.theme} 开始一段轻松的交流。活动为演示，不代表校园正在举办的真实活动。</div><p>这里的演示分身：${near.map(n=>n.name).join('、')||'还没有，可以先让你的分身看看。'}</p><p class="support-links">校园地标参考：<a href="${p.official}" target="_blank" rel="noopener">斯坦福官方地点资料 ↗</a><br>坐标与插画为原型近似定位，不反映真人位置。</p><div class="modal-actions"><button class="secondary" data-action="close">再看看</button><button class="primary" data-action="visit" data-id="${p.id}" ${state.paused?'disabled':''}>让分身前往 ${icon('arrow')}</button></div>${state.paused?'<p class="permission-note">分身已暂停，请先开启探索。</p>':''}`);}
function friendRequest(id){state.friends[id]='pending';state.unread=true;save();render();openPerson(id);toast('已发起演示申请，等待模拟另一方本人确认。');}
function openChat(id){if(state.friends[id]!=='connected'){openPerson(id);return;}const p=person(id);openModal('与 '+p.name+' 的聊天演示',`<div class="conversation-banner">这里模拟“真人接管”流程。${p.name} 是虚构角色，回复由本地规则产生，没有消息发给真实用户。</div><div class="dialogue-list chat-log" id="chatLog">${(state.messages[id]||[]).map(m=>`<div class="dialogue ${m.who==='me'?'mine':''}"><span class="avatar">${avatar(m.who==='me'?'me':p)}</span><div><small>${m.who==='me'?'你':p.name+' · 模拟回复'}</small>${esc(m.text)}</div></div>`).join('')||`<div class="evidence-block">从你们共同喜欢的 ${common(p)[0]||p.tags[0]} 聊起吧。演示消息仅保存在此浏览器。</div>`}</div><form id="chatForm" data-person="${id}" class="chat-input"><input id="chatMessage" maxlength="400" autocomplete="off" placeholder="说声你好，聊聊共同的兴趣…" aria-label="聊天消息" required><button class="primary" aria-label="发送演示消息">${icon('send')}</button></form><p class="permission-note">消息只保存在当前浏览器，可在“我的分身”中导出或删除。</p>`);$('#chatMessage').focus();$('#chatLog').scrollTop=$('#chatLog').scrollHeight;}
function openInvite(id){const p=person(id);openModal('和 '+p.name+' 一起玩什么？',`<div class="conversation-banner">兴趣活动提案演示，不会发送邀请、预约场地或创建真实活动。</div><p>小小的共同体验，比一次没完没了的自我介绍更自然。</p><div class="choices" id="inviteChoices"><button class="choice selected" data-action="inviteChoice" data-activity="咖啡电影聊天">${icon('coffee')} 咖啡电影聊天</button><button class="choice" data-action="inviteChoice" data-activity="校园摄影漫步">${icon('photo')} 校园摄影漫步</button><button class="choice" data-action="inviteChoice" data-activity="十分钟交换书单">${icon('book')} 十分钟交换书单</button></div><div class="invite-result" id="inviteResult">当前提案：咖啡电影聊天<br>由你决定是否在线交流；线下时间和地点需要双方本人另行确认。</div><div class="modal-actions"><button class="primary" data-action="saveInvite" data-id="${id}">保存提案到本地 ${icon('check')}</button></div>`);}
function openGuide(){openModal('另一个你，让相遇先发生。',`<p>Parallel 把分身探索、每天一集故事、真人接管连成一个循环。以斯坦福校园为第一章。</p><div class="guide-grid"><div class="guide-step"><b>01 · 认识你</b><p>描述自己、选择兴趣、回答轻问卷，持续校准你的分身。</p></div><div class="guide-step"><b>02 · 在校园相遇</b><p>地点把共同兴趣聚到一起。自主性由你设置，随时能暂停。</p></div><div class="guide-step"><b>03 · 每天一集</b><p>将获准的真实互动整理成故事，保留来源，想象情节明确标注。</p></div><div class="guide-step"><b>04 · 本人接管</b><p>双方本人同意后，再进入聊天。把决定权留给真实的人。</p></div></div><p>这个版本已经可以体验完整交互，但使用本地规则、虚构角色与演示对话。关闭页面后不会在后台自主行动，也没有跨用户网络。</p><ul class="product-list"><li>性格应是可解释、可修改的偏好模型。</li><li>减少用户投入时间，同时增加真实、自在的关系。</li><li>从小范围兴趣活动开始，避免空荡的无限大地图。</li><li>衡量双方确认后的有意义互动，而非只追求 AI 聊天量。</li></ul><p class="support-links">地标参考：<a href="https://campus-map.stanford.edu/" target="_blank" rel="noopener">斯坦福校园地图</a> · <a href="https://tresidder.stanford.edu/tresidder-memorial-union" target="_blank" rel="noopener">Tresidder</a> · <a href="https://museum.stanford.edu/visit" target="_blank" rel="noopener">Cantor</a>。真实街道底图由 OpenStreetMap 提供，需要联网。本产品并非斯坦福官方应用。</p><div class="modal-actions"><button class="primary" data-action="close">回到我的平行人生 ${icon('arrow')}</button></div>`);}
function captureProfile(){const f=$('#avatarForm');if(!f)return;state.profile.name=$('#profileName').value.trim().slice(0,24)||'我';state.profile.bio=$('#profileBio').value.trim();state.profile.goal=$('#socialGoal').value;['extro','curiosity','humor'].forEach(k=>state.profile[k]=Number($('#'+k).value));state.paused=!$('#pausedSetting').checked;state.strangers=$('#strangersSetting').checked;state.storyShare=$('#storySetting').checked;}
async function simulate(target){if(simulationBusy){toast('分身正在探索，请稍等。');return;}if(state.paused){toast('分身正在休息，请先继续探索。');return;}let candidates=visiblePeople().filter(p=>state.strangers||state.friends[p.id]==='connected');if(!candidates.length){toast(state.strangers?'这里暂时没有可相遇的人，可以重置演示。':'已关闭认识新分身，请开启此偏好或先确认一位好友。');return;}simulationBusy=true;closeModal();const chosen=target?candidates.find(p=>p.place===target):null;const p=chosen||candidates[state.profile.curiosity>60?state.simStep%candidates.length:0];const destination=target?place(target):place(p.place);state.position=destination.id;render(currentView);if(currentView==='world'){$('#mapStatus').textContent='分身正在前往 '+destination.name+'…';}toast('分身出发了：'+destination.action);await new Promise(resolve=>setTimeout(resolve,1600));if(state.paused){simulationBusy=false;render();toast('探索已暂停，本轮未创建故事。');return;}const e={id:Math.max(...state.episodes.map(e=>e.id))+1,title:destination.id==='coho'?'一杯咖啡，又多了一个共同话题':destination.id==='oval'?'让散步的路，多一个同行的人':destination.id==='green'?'从一页书，聊到另一个世界':'在'+destination.cn+'，把偶遇留成故事',place:destination.id,person:p.id,note:`${state.profile.name} 的分身在 ${destination.name} 和 ${p.name} 进行了一段${state.profile.extro<50?'慢慢熟悉的':'主动开场的'}演示交流。${common(p).length?'共同兴趣是 '+common(p).join('、')+'。':'你们从新的话题开始认识彼此。'}`,date:'2026.10.12',type:'simulation'};state.episodes.unshift(e);state.episodes=state.episodes.slice(0,30);state.simStep++;state.unread=true;simulationBusy=false;save();render();toast('一轮演示结束，新的故事已加入“每日故事”。');}
const questions=[{title:'在校园聚会上，你更倾向于…',answers:[['先观察，等有共同话题再开口',{extro:28}],['和身边的人自然聊起来',{extro:55}],['主动认识几个新朋友',{extro:82}]]},{title:'遇见不熟悉的兴趣话题，你会…',answers:[['先回到自己熟悉的话题',{curiosity:32}],['听一听，再看是否想继续',{curiosity:60}],['问更多问题，发现新的爱好',{curiosity:88}]]},{title:'聊到有趣的事情，你通常…',answers:[['认真听，给一个真诚的回应',{humor:28}],['自然表达，偶尔开个小玩笑',{humor:55}],['用轻松的梗让大家笑起来',{humor:84}]]}];
function openQuiz(){const q=questions[quizIndex];openModal('让分身更懂你的节奏',`<div class="quiz-progress">${quizIndex+1} / ${questions.length} · 没有标准答案</div><p>${q.title}</p>${q.answers.map((a,i)=>`<button class="quiz-option" data-action="quizAnswer" data-answer="${i}">${a[0]} ${icon('arrow')}</button>`).join('')}<p class="permission-note">这是原型中的偏好校准，不是心理测评。你随时可以在滑杆中修改。</p>`);}
function notifications(){state.unread=false;save();syncChrome();openModal('校园里的新动态',`<div class="notification-row">${icon('book')} 最新一集：${esc(state.episodes[0].title)}<small>演示世界 · 在“每日故事”中查看来源与对话</small></div>${people.filter(p=>state.friends[p.id]==='pending').map(p=>`<div class="notification-row">${icon('users')} 与 ${p.name} 的好友申请待确认<small>你可以手动模拟对方同意，体验真人接管流程。</small></div>`).join('')}<div class="notification-row">${icon('shield')} 分身当前${state.paused?'已暂停':'可以探索'}<small>资料保存在当前浏览器，不会联系真实用户。</small></div><div class="modal-actions"><button class="primary" data-nav="stories">去看故事 ${icon('arrow')}</button></div>`);}
document.addEventListener('click',async event=>{const button=event.target.closest('button,a.brand');if(!button)return;if(button.matches('a.brand')){event.preventDefault();closeModal();render('world');return;}if(button.dataset.nav){captureProfile();closeModal();render(button.dataset.nav);history.replaceState(null,'','#'+button.dataset.nav);window.scrollTo({top:0,behavior:'smooth'});return;}const a=button.dataset.action,id=button.dataset.id;switch(a){
case 'close':closeModal();break;
case 'guide':openGuide();break;
case 'notifications':notifications();break;
case 'story':openStory(id);break;
case 'storyPart':openStory(id,Number(button.dataset.part));break;
case 'person':openPerson(id);break;
case 'place':openPlace(id);break;
case 'visit':closeModal();if(currentView!=='world')render('world');simulate(id);break;
case 'simulate':simulate();break;
case 'pause':state.paused=!state.paused;save();render();toast(state.paused?'分身已暂停探索。':'分身已准备好，点击“走一轮”即可探索。');break;
case 'mapMode':mapMode=button.dataset.mode;$$('.map-toggles button').forEach(b=>b.classList.toggle('active',b.dataset.mode===mapMode));renderMap();break;
case 'zoomIn':mapZoom=Math.min(20,mapZoom+1);renderMap();break;
case 'zoomOut':mapZoom=Math.max(0,mapZoom-1);renderMap();break;
case 'recenter':{const p=place(state.position);mapCenter={lat:p.lat,lng:p.lng};renderMap();break;}
case 'filter':currentFilter=button.dataset.filter;render('friends');break;
case 'friendRequest':friendRequest(id);break;
case 'acceptFriend':state.friends[id]='connected';save();render();openPerson(id);toast('已模拟双方本人同意，可以进入聊天演示。');break;
case 'cancelRequest':delete state.friends[id];save();render();openPerson(id);toast('本地演示申请已撤回。');break;
case 'chat':openChat(id);break;
case 'hidePerson':state.excluded.push(id);delete state.friends[id];delete state.messages[id];save();closeModal();render();toast('已从演示中隐藏此人。重置演示可以恢复。');break;
case 'invite':openInvite(id);break;
case 'inviteChoice':$$('.inviteChoices .selected').forEach(b=>b.classList.remove('selected'));$$('#inviteChoices .choice').forEach(b=>b.classList.toggle('selected',b===button));$('#inviteResult').innerHTML=`当前提案：${esc(button.dataset.activity)}<br>由你决定是否在线交流；线下时间和地点需要双方本人另行确认。`;break;
case 'saveInvite':{const choice=$('#inviteChoices .selected');state.proposals=state.proposals||[];state.proposals.push({person:id,activity:choice.dataset.activity,date:'2026.10.12'});save();closeModal();toast('活动提案已保存到本地，可通过导出资料查看。');break;}
case 'interest':captureProfile();{const t=button.dataset.interest;state.profile.interests=state.profile.interests.includes(t)?state.profile.interests.filter(x=>x!==t):[...state.profile.interests,t];save();render('avatar');}break;
case 'outfit':captureProfile();state.profile.outfit=button.dataset.color;save();render('avatar');break;
case 'calibrate':openModal('这句话，像你吗？',`<p>分身应该听你的反馈。选择后会调整交流节奏，也可以自己修改。</p><div class="choices"><button class="choice" data-action="feedback" data-feedback="same">挺像我的</button><button class="choice" data-action="feedback" data-feedback="quieter">我会更慢热一点</button><button class="choice" data-action="feedback" data-feedback="active">我会更主动一点</button></div><p class="permission-note">原型用本地规则调整滑杆，不会训练模型。</p>`);break;
case 'feedback':if(button.dataset.feedback==='quieter')state.profile.extro=Math.max(10,state.profile.extro-15);if(button.dataset.feedback==='active')state.profile.extro=Math.min(95,state.profile.extro+15);save();render();closeModal();toast('反馈已保存，下次演示会使用新的社交节奏。');break;
case 'uploadPhoto':captureProfile();$('#photoInput').click();break;
case 'removePhoto':captureProfile();state.profile.photo=null;save();render('avatar');break;
case 'importText':captureProfile();$('#textInput').click();break;
case 'quiz':captureProfile();quizIndex=0;quizAnswers=[];openQuiz();break;
case 'quizAnswer':quizAnswers.push(questions[quizIndex].answers[Number(button.dataset.answer)][1]);quizIndex++;if(quizIndex<questions.length)openQuiz();else{quizAnswers.forEach(a=>Object.assign(state.profile,a));save();closeModal();render('avatar');toast('问卷完成，分身的交流偏好已更新。');}break;
case 'applyImport':{const tags=(button.dataset.tags||'').split(',').filter(Boolean);state.profile.interests=Array.from(new Set([...state.profile.interests,...tags]));state.profile.importSummary=tags.join('、')||'未发现预设兴趣关键词';save();closeModal();render('avatar');toast('已保存确认的兴趣摘要，聊天原文未保存。');break;}
case 'export':captureProfile();{const blob=new Blob([JSON.stringify({...state,exportNote:'Parallel本地演示资料。角色、故事、对话均为虚构演示。'},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='parallel-my-data.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('本地资料已导出为 JSON 文件。');}break;
case 'reset':openModal('删除并重新开始？',`<p>这会删除当前浏览器里保存的照片、偏好、兴趣摘要、演示聊天和好友状态，再恢复默认演示。此操作无法撤销。</p><div class="modal-actions"><button class="secondary" data-action="close">保留资料</button><button class="primary" data-action="confirmReset">删除并重置</button></div>`);break;
case 'confirmReset':state=structuredClone(defaults);save();closeModal();currentFilter='all';render('world');toast('本地资料已删除，演示恢复到最初状态。');break;
}});
document.addEventListener('submit',event=>{if(event.target.id==='avatarForm'){event.preventDefault();captureProfile();save();render('avatar');toast('分身已校准，返回校园世界开始新的相遇。');}if(event.target.id==='chatForm'){event.preventDefault();const id=event.target.dataset.person,text=$('#chatMessage').value.trim();if(!text)return;state.messages[id]=state.messages[id]||[];state.messages[id].push({who:'me',text});const p=person(id),topic=p.tags.find(t=>text.includes(t))||common(p)[0]||p.tags[0];const reply=text.includes('你好')||text.toLowerCase().includes('hi')?'你好！很高兴从分身的故事里认识你。可以从我们都喜欢的 '+topic+' 聊起。':text.includes('见面')||text.includes('电话')||text.includes('微信')?'这是聊天流程演示，我不会交换真实联系方式或安排见面。我们可以先聊聊 '+topic+'。':'听起来很有意思！关于 '+topic+'，你最喜欢的是什么？我们可以慢慢聊。';state.messages[id].push({who:id,text:reply});state.messages[id]=state.messages[id].slice(-100);save();openChat(id);}});
document.addEventListener('change',async event=>{if(event.target.id==='photoInput'){const file=event.target.files?.[0];if(!file)return;if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>1024*1024){toast('请选择小于 1 MB 的 JPG、PNG 或 WebP 照片。');return;}const reader=new FileReader();reader.onload=()=>{state.profile.photo=reader.result;save();render('avatar');toast('照片已用于本地头像预览；尚未进行 AI 动漫化。');};reader.readAsDataURL(file);}if(event.target.id==='textInput'){const file=event.target.files?.[0];if(!file)return;if(file.size>2*1024*1024){toast('请选择小于 2 MB 的 TXT 文本。');return;}const text=await file.text(),aliases={'咖啡':['咖啡','coffee','cafe'],'电影':['电影','movie','film'],'散步':['散步','walk','hike'],'艺术':['艺术','art','museum'],'创业':['创业','startup','founder'],'编程':['编程','code','programming'],'音乐':['音乐','music','concert'],'阅读':['阅读','读书','book','reading'],'运动':['运动','sport','gym'],'摄影':['摄影','photo','camera']};const tags=interests.filter(t=>aliases[t].some(word=>text.toLowerCase().includes(word)));openModal('确认你的兴趣摘要',`<p>已在本地读取「${esc(file.name)}」。以下只根据预设关键词，不推断人格，也不上传或保存聊天原文。</p><div class="evidence-block"><b>发现的兴趣线索</b>${tags.map(t=>`<span class="tag">${t}</span>`).join(' ')||'没有发现预设的兴趣关键词。你可以手动填写。'}</div><p class="permission-note">文本 ${text.length.toLocaleString()} 个字符。确认后只保存这些兴趣标签；人物名字、联系方式和原文不保存。</p><div class="modal-actions"><button class="secondary" data-action="close">不保存</button><button class="primary" data-action="applyImport" data-tags="${tags.join(',')}">确认并加入兴趣 ${icon('check')}</button></div>`);event.target.value='';}});
$('#modalBackdrop').addEventListener('click',e=>{if(e.target===$('#modalBackdrop'))closeModal();});
document.addEventListener('keydown',e=>{
 if($('#modalBackdrop').hidden)return;
 if(e.key==='Escape'&&!e.isComposing){e.preventDefault();closeModal();return;}
 if(e.key!=='Tab')return;
 const items=$$('button,a[href],input,select,textarea,[tabindex]',$('#modal'))
  .filter(el=>el.tabIndex>=0&&!el.matches(':disabled')&&el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden');
 const first=items[0],last=items.at(-1);
 if(!items.includes(document.activeElement)||document.activeElement===(e.shiftKey?first:last)){
  e.preventDefault();
  (e.shiftKey?last:first)?.focus();
 }
});
let drag=null;
document.addEventListener('pointerdown',e=>{const m=e.target.closest('#campusMap');if(!m||m.dataset.vectorActive==='true'||e.target.closest('button,a'))return;drag={x:e.clientX,y:e.clientY,center:{...mapCenter}};m.setPointerCapture(e.pointerId);});
document.addEventListener('pointermove',e=>{if(!drag)return;const c=mercator(drag.center.lat,drag.center.lng,mapZoom),size=256*2**mapZoom,x=c.x-(e.clientX-drag.x),y=c.y-(e.clientY-drag.y);mapCenter.lng=x/size*360-180;mapCenter.lat=Math.atan(Math.sinh(Math.PI*(1-2*y/size)))*180/Math.PI;renderMap();});
document.addEventListener('pointerup',()=>drag=null);
let resizeTimer;window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>renderMap(),100);});
mapZoom=15;
const hash=location.hash.replace('#','');render(['world','stories','friends','avatar'].includes(hash)?hash:'world');
if('serviceWorker' in navigator && location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
