// Placeholder board, 40 spaces, classic prices and rents. Names are placeholders.
window.FELIX_BOARD = {
 "name": "占位棋盘（40 格）",
 "version": 3,
 "currency": "币",
 "startMoney": 1500,
 "passStart": 200,
 "jailFine": 50,
 "maxJailTurns": 3,
 "mortgageRate": 0.5,
 "unmortgageRate": 0.6,
 "houseCost": 100,
 "maxHouses": 4,
 "spaces": [
  {
   "id": 0,
   "type": "start",
   "name": "起床",
   "en": "Wake up"
  },
  {
   "id": 1,
   "type": "property",
   "name": "做作业 1",
   "group": "A",
   "price": 60,
   "rent": [
    2,
    10,
    30,
    90,
    160,
    250
   ],
   "mortgage": 30,
   "houseCost": 50
  },
  {
   "id": 2,
   "type": "chest",
   "name": "宝箱",
   "en": "Chest"
  },
  {
   "id": 3,
   "type": "property",
   "name": "做作业 2",
   "group": "A",
   "price": 60,
   "rent": [
    2,
    10,
    30,
    90,
    160,
    250
   ],
   "mortgage": 30,
   "houseCost": 50
  },
  {
   "id": 4,
   "type": "tax",
   "name": "收入税",
   "en": "Tax",
   "amount": 200
  },
  {
   "id": 5,
   "type": "rail",
   "name": "出行 1",
   "price": 200,
   "mortgage": 100
  },
  {
   "id": 6,
   "type": "property",
   "name": "读书 1",
   "group": "B",
   "price": 100,
   "rent": [
    6,
    30,
    90,
    270,
    400,
    550
   ],
   "mortgage": 50,
   "houseCost": 50
  },
  {
   "id": 7,
   "type": "chance",
   "name": "机会",
   "en": "Chance"
  },
  {
   "id": 8,
   "type": "property",
   "name": "读书 2",
   "group": "B",
   "price": 100,
   "rent": [
    6,
    30,
    90,
    270,
    400,
    550
   ],
   "mortgage": 50,
   "houseCost": 50
  },
  {
   "id": 9,
   "type": "property",
   "name": "读书 3",
   "group": "B",
   "price": 120,
   "rent": [
    8,
    40,
    100,
    300,
    450,
    600
   ],
   "mortgage": 60,
   "houseCost": 50
  },
  {
   "id": 10,
   "type": "jail",
   "name": "路过（练琴室）",
   "en": "Just visiting"
  },
  {
   "id": 11,
   "type": "property",
   "name": "写中文 1",
   "group": "C",
   "price": 140,
   "rent": [
    10,
    50,
    150,
    450,
    625,
    750
   ],
   "mortgage": 70,
   "houseCost": 100
  },
  {
   "id": 12,
   "type": "utility",
   "name": "牙刷",
   "price": 150,
   "mortgage": 75
  },
  {
   "id": 13,
   "type": "property",
   "name": "写中文 2",
   "group": "C",
   "price": 140,
   "rent": [
    10,
    50,
    150,
    450,
    625,
    750
   ],
   "mortgage": 70,
   "houseCost": 100
  },
  {
   "id": 14,
   "type": "property",
   "name": "写中文 3",
   "group": "C",
   "price": 160,
   "rent": [
    12,
    60,
    180,
    500,
    700,
    900
   ],
   "mortgage": 80,
   "houseCost": 100
  },
  {
   "id": 15,
   "type": "rail",
   "name": "出行 2",
   "price": 200,
   "mortgage": 100
  },
  {
   "id": 16,
   "type": "property",
   "name": "弹钢琴 1",
   "group": "D",
   "price": 180,
   "rent": [
    14,
    70,
    200,
    550,
    750,
    950
   ],
   "mortgage": 90,
   "houseCost": 100
  },
  {
   "id": 17,
   "type": "chest",
   "name": "宝箱",
   "en": "Chest"
  },
  {
   "id": 18,
   "type": "property",
   "name": "弹钢琴 2",
   "group": "D",
   "price": 180,
   "rent": [
    14,
    70,
    200,
    550,
    750,
    950
   ],
   "mortgage": 90,
   "houseCost": 100
  },
  {
   "id": 19,
   "type": "property",
   "name": "弹钢琴 3",
   "group": "D",
   "price": 200,
   "rent": [
    16,
    80,
    220,
    600,
    800,
    1000
   ],
   "mortgage": 100,
   "houseCost": 100
  },
  {
   "id": 20,
   "type": "free",
   "name": "休息时间",
   "en": "Free time"
  },
  {
   "id": 21,
   "type": "property",
   "name": "刷牙洗脸 1",
   "group": "E",
   "price": 220,
   "rent": [
    18,
    90,
    250,
    700,
    875,
    1050
   ],
   "mortgage": 110,
   "houseCost": 150
  },
  {
   "id": 22,
   "type": "chance",
   "name": "机会",
   "en": "Chance"
  },
  {
   "id": 23,
   "type": "property",
   "name": "刷牙洗脸 2",
   "group": "E",
   "price": 220,
   "rent": [
    18,
    90,
    250,
    700,
    875,
    1050
   ],
   "mortgage": 110,
   "houseCost": 150
  },
  {
   "id": 24,
   "type": "property",
   "name": "刷牙洗脸 3",
   "group": "E",
   "price": 240,
   "rent": [
    20,
    100,
    300,
    750,
    925,
    1100
   ],
   "mortgage": 120,
   "houseCost": 150
  },
  {
   "id": 25,
   "type": "rail",
   "name": "出行 3",
   "price": 200,
   "mortgage": 100
  },
  {
   "id": 26,
   "type": "property",
   "name": "玩 1",
   "group": "F",
   "price": 260,
   "rent": [
    22,
    110,
    330,
    800,
    975,
    1150
   ],
   "mortgage": 130,
   "houseCost": 150
  },
  {
   "id": 27,
   "type": "property",
   "name": "玩 2",
   "group": "F",
   "price": 260,
   "rent": [
    22,
    110,
    330,
    800,
    975,
    1150
   ],
   "mortgage": 130,
   "houseCost": 150
  },
  {
   "id": 28,
   "type": "utility",
   "name": "牛奶",
   "price": 150,
   "mortgage": 75
  },
  {
   "id": 29,
   "type": "property",
   "name": "玩 3",
   "group": "F",
   "price": 280,
   "rent": [
    24,
    120,
    360,
    850,
    1025,
    1200
   ],
   "mortgage": 140,
   "houseCost": 150
  },
  {
   "id": 30,
   "type": "gotojail",
   "name": "去睡觉",
   "en": "Go to bed"
  },
  {
   "id": 31,
   "type": "property",
   "name": "洗澡 1",
   "group": "G",
   "price": 300,
   "rent": [
    26,
    130,
    390,
    900,
    1100,
    1275
   ],
   "mortgage": 150,
   "houseCost": 200
  },
  {
   "id": 32,
   "type": "property",
   "name": "洗澡 2",
   "group": "G",
   "price": 300,
   "rent": [
    26,
    130,
    390,
    900,
    1100,
    1275
   ],
   "mortgage": 150,
   "houseCost": 200
  },
  {
   "id": 33,
   "type": "chest",
   "name": "宝箱",
   "en": "Chest"
  },
  {
   "id": 34,
   "type": "property",
   "name": "洗澡 3",
   "group": "G",
   "price": 320,
   "rent": [
    28,
    150,
    450,
    1000,
    1200,
    1400
   ],
   "mortgage": 160,
   "houseCost": 200
  },
  {
   "id": 35,
   "type": "rail",
   "name": "出行 4",
   "price": 200,
   "mortgage": 100
  },
  {
   "id": 36,
   "type": "chance",
   "name": "机会",
   "en": "Chance"
  },
  {
   "id": 37,
   "type": "property",
   "name": "讲故事 1",
   "group": "H",
   "price": 350,
   "rent": [
    35,
    175,
    500,
    1100,
    1300,
    1500
   ],
   "mortgage": 175,
   "houseCost": 200
  },
  {
   "id": 38,
   "type": "tax",
   "name": "奢侈税",
   "en": "Tax",
   "amount": 100
  },
  {
   "id": 39,
   "type": "property",
   "name": "讲故事 2",
   "group": "H",
   "price": 400,
   "rent": [
    50,
    200,
    600,
    1400,
    1700,
    2000
   ],
   "mortgage": 200,
   "houseCost": 200
  }
 ]
};
