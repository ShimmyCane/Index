// Placeholder cards. Text and amounts are placeholders to refine from notes.
window.FELIX_CARDS = {
 "chance": [
  {
   "id": "c1",
   "text": "占位：前进到起点，领取 200 币。",
   "action": {
    "type": "moveTo",
    "space": 0,
    "collectStart": true
   }
  },
  {
   "id": "c2",
   "text": "占位：前进到 写一个字。",
   "action": {
    "type": "moveTo",
    "space": 11,
    "collectStart": false
   }
  },
  {
   "id": "c3",
   "text": "占位：前进到 做数学题，经过起点时领取 200 币。",
   "action": {
    "type": "moveTo",
    "space": 1,
    "collectStart": true
   }
  },
  {
   "id": "c4",
   "text": "占位：前进 3 格。",
   "action": {
    "type": "moveBy",
    "steps": 3
   }
  },
  {
   "id": "c5",
   "text": "占位：前进 5 格。",
   "action": {
    "type": "moveBy",
    "steps": 5
   }
  },
  {
   "id": "c6",
   "text": "占位：收到 50 币。",
   "action": {
    "type": "pay",
    "amount": -50
   }
  },
  {
   "id": "c7",
   "text": "占位：付 75 币。",
   "action": {
    "type": "pay",
    "amount": 75
   }
  },
  {
   "id": "c8",
   "text": "占位：每位玩家给你 20 币。",
   "action": {
    "type": "payEach",
    "amount": -20
   }
  },
  {
   "id": "c9",
   "text": "占位：你给每位玩家 20 币。",
   "action": {
    "type": "payEach",
    "amount": 20
   }
  },
  {
   "id": "c10",
   "text": "占位：直接去监狱，不经过起点。",
   "action": {
    "type": "goToJail"
   }
  },
  {
   "id": "c11",
   "text": "占位：获得一张出狱卡。",
   "action": {
    "type": "getOutOfJail"
   }
  },
  {
   "id": "c12",
   "text": "占位：每栋房子付 25 币，每座酒店付 100 币。",
   "action": {
    "type": "repairs",
    "house": 25,
    "hotel": 100
   }
  },
  {
   "id": "c13",
   "text": "占位：找到一只小袜子，收到 30 币。",
   "action": {
    "type": "pay",
    "amount": -30
   }
  },
  {
   "id": "c14",
   "text": "占位：今天很乖，每位玩家给你 10 币。",
   "action": {
    "type": "payEach",
    "amount": -10
   }
  },
  {
   "id": "c15",
   "text": "占位：忘了刷牙，付 40 币给每位玩家。",
   "action": {
    "type": "payEach",
    "amount": 40
   }
  },
  {
   "id": "c16",
   "text": "占位：前进到 小船澡，经过起点时领取 200 币。",
   "action": {
    "type": "moveTo",
    "space": 33,
    "collectStart": true
   }
  },
  {
   "id": "c17",
   "text": "占位：后退三步。",
   "action": {
    "type": "moveBy",
    "steps": -3
   }
  },
  {
   "id": "c18",
   "text": "占位：去睡觉（直接去睡觉格）。",
   "action": {
    "type": "moveTo",
    "space": 30,
    "collectStart": false
   }
  },
  {
   "id": "c19",
   "text": "占位：修理玩具，付 25 币 每栋房子、100 币 每座旅馆。",
   "action": {
    "type": "repairs",
    "house": 25,
    "hotel": 100
   }
  },
  {
   "id": "c20",
   "text": "占位：拿到一张出狱卡。",
   "action": {
    "type": "getOutOfJail"
   }
  }
 ],
 "chest": [
  {
   "id": "k1",
   "text": "占位：前进到起点，领取 200 币。",
   "action": {
    "type": "moveTo",
    "space": 0,
    "collectStart": true
   }
  },
  {
   "id": "k2",
   "text": "占位：前往练琴室（只是路过）。",
   "action": {
    "type": "moveTo",
    "space": 10,
    "collectStart": false
   }
  },
  {
   "id": "k3",
   "text": "占位：前进到 坐地铁。",
   "action": {
    "type": "moveTo",
    "space": 25,
    "collectStart": false
   }
  },
  {
   "id": "k4",
   "text": "占位：收到 100 币。",
   "action": {
    "type": "pay",
    "amount": -100
   }
  },
  {
   "id": "k5",
   "text": "占位：收到 200 币。",
   "action": {
    "type": "pay",
    "amount": -200
   }
  },
  {
   "id": "k6",
   "text": "占位：付 50 币。",
   "action": {
    "type": "pay",
    "amount": 50
   }
  },
  {
   "id": "k7",
   "text": "占位：付 100 币。",
   "action": {
    "type": "pay",
    "amount": 100
   }
  },
  {
   "id": "k8",
   "text": "占位：每位玩家给你 10 币。",
   "action": {
    "type": "payEach",
    "amount": -10
   }
  },
  {
   "id": "k9",
   "text": "占位：你给每位玩家 10 币。",
   "action": {
    "type": "payEach",
    "amount": 10
   }
  },
  {
   "id": "k10",
   "text": "占位：直接去监狱，不经过起点。",
   "action": {
    "type": "goToJail"
   }
  },
  {
   "id": "k11",
   "text": "占位：获得一张出狱卡。",
   "action": {
    "type": "getOutOfJail"
   }
  },
  {
   "id": "k12",
   "text": "占位：每栋房子付 40 币，每座酒店付 115 币。",
   "action": {
    "type": "repairs",
    "house": 40,
    "hotel": 115
   }
  },
  {
   "id": "k13",
   "text": "占位：拿到一颗星星贴纸，收到 50 币。",
   "action": {
    "type": "pay",
    "amount": -50
   }
  },
  {
   "id": "k14",
   "text": "占位：帮忙收拾玩具，收到 20 币。",
   "action": {
    "type": "pay",
    "amount": -20
   }
  },
  {
   "id": "k15",
   "text": "占位：牙膏用完了，付 30 币。",
   "action": {
    "type": "pay",
    "amount": 30
   }
  },
  {
   "id": "k16",
   "text": "占位：今天读了很多书，每位玩家付给你 15 币。",
   "action": {
    "type": "payEach",
    "amount": -15
   }
  },
  {
   "id": "k17",
   "text": "占位：去练琴室坐一会儿（只是路过）。",
   "action": {
    "type": "moveTo",
    "space": 10,
    "collectStart": false
   }
  },
  {
   "id": "k18",
   "text": "占位：前进到 起床，领取 200 币。",
   "action": {
    "type": "moveTo",
    "space": 0,
    "collectStart": true
   }
  },
  {
   "id": "k19",
   "text": "占位：去睡觉，直接去睡觉格。",
   "action": {
    "type": "goToJail"
   }
  },
  {
   "id": "k20",
   "text": "占位：找到一双拖鞋，前进 4 格。",
   "action": {
    "type": "moveBy",
    "steps": 4
   }
  }
 ]
};
