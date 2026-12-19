// Placeholder chance and chest decks. Text and amounts are placeholders.
window.FELIX_CARDS = {
  "chance": [
    { "id": "c1", "text": "占位：前进到起点，领取 200 币。", "action": { "type": "moveTo", "space": 0, "collectStart": true } },
    { "id": "c2", "text": "占位：前进到 地产 C1。", "action": { "type": "moveTo", "space": 13, "collectStart": false } },
    { "id": "c3", "text": "占位：前进到 地产 A1，经过起点时领取 200 币。", "action": { "type": "moveTo", "space": 1, "collectStart": true } },
    { "id": "c4", "text": "占位：前进 3 格。", "action": { "type": "moveBy", "steps": 3 } },
    { "id": "c5", "text": "占位：前进 5 格。", "action": { "type": "moveBy", "steps": 5 } },
    { "id": "c6", "text": "占位：收到 50 币。", "action": { "type": "pay", "amount": -50 } },
    { "id": "c7", "text": "占位：付 75 币。", "action": { "type": "pay", "amount": 75 } },
    { "id": "c8", "text": "占位：每位玩家给你 20 币。", "action": { "type": "payEach", "amount": -20 } },
    { "id": "c9", "text": "占位：你给每位玩家 20 币。", "action": { "type": "payEach", "amount": 20 } },
    { "id": "c10", "text": "占位：直接去监狱，不经过起点。", "action": { "type": "goToJail" } },
    { "id": "c11", "text": "占位：获得一张出狱卡。", "action": { "type": "getOutOfJail" } },
    { "id": "c12", "text": "占位：每栋房子付 25 币，每座酒店付 100 币。", "action": { "type": "repairs", "house": 25, "hotel": 100 } }
  ],
  "chest": [
    { "id": "k1", "text": "占位：前进到起点，领取 200 币。", "action": { "type": "moveTo", "space": 0, "collectStart": true } },
    { "id": "k2", "text": "占位：前往监狱探访（只是路过）。", "action": { "type": "moveTo", "space": 6, "collectStart": false } },
    { "id": "k3", "text": "占位：前进到 车站 4。", "action": { "type": "moveTo", "space": 23, "collectStart": false } },
    { "id": "k4", "text": "占位：收到 100 币。", "action": { "type": "pay", "amount": -100 } },
    { "id": "k5", "text": "占位：收到 200 币。", "action": { "type": "pay", "amount": -200 } },
    { "id": "k6", "text": "占位：付 50 币。", "action": { "type": "pay", "amount": 50 } },
    { "id": "k7", "text": "占位：付 100 币。", "action": { "type": "pay", "amount": 100 } },
    { "id": "k8", "text": "占位：每位玩家给你 10 币。", "action": { "type": "payEach", "amount": -10 } },
    { "id": "k9", "text": "占位：你给每位玩家 10 币。", "action": { "type": "payEach", "amount": 10 } },
    { "id": "k10", "text": "占位：直接去监狱，不经过起点。", "action": { "type": "goToJail" } },
    { "id": "k11", "text": "占位：获得一张出狱卡。", "action": { "type": "getOutOfJail" } },
    { "id": "k12", "text": "占位：每栋房子付 40 币，每座酒店付 115 币。", "action": { "type": "repairs", "house": 40, "hotel": 115 } }
  ]
};
