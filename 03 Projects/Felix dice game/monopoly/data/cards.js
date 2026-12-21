// Placeholder cards, 20 chance (机会) and 20 chest (宝箱). Text and amounts are placeholders to refine from notes.
//
// HOW THEY WERE CHOSEN
// Bank: 100 chance and 100 chest candidates written out in the scratch file
//   /tmp/claude-0/s/690335850936/scratchpad/card_bank.json (chance) and
//   /tmp/claude-0/s/690335850936/scratchpad/chest_bank.json (chest).
// Rubric (score 0-10): fun for a child 0-4 (surprise, a laugh, a move) +
//   clear in one line 0-3 + sensible amount for this board (property 60-400, start pays 200) 0-2 +
//   variety 0-1 (adds a new kind of card). Gates: no card aimed at a named child, no trademarks,
//   every moveTo points to a real id on the 40-space board.
// Kept per deck: 20. Family cards: 1 takeHalfRichest + 1 giveHalfPoorest per deck (4 in total, the cap).
// Variety caps per deck: moveTo 6, moveBy 3, pay 6, payEach 4, repairs 2, goToJail 1, getOutOfJail 2.
// Bedtime (空间 30) is sent with goToJail, not moveTo 30, so it uses the normal jail path.
//
// Chance kept (score, candidate id in the bank):
//   c1 8 family takeHalfRichest (ch81)      c2 8 family giveHalfPoorest (ch84)
//   c3 9 moveTo 0 collect 200 (ch01)        c4 8 moveTo 35 collect (ch03)
//   c5 8 moveTo 20 rest (ch07)              c6 8 pay -100 (ch47)
//   c7 8 payEach -20 (ch60)                 c8 8 getOutOfJail (ch78)
//   c9 7 moveTo 5 collect (ch02)            c10 7 moveTo 39 (ch04)
//   c11 7 payEach -15 (ch62)                c12 7 repairs 25/100 (ch70)
//   c13 7 goToJail (ch75)                   c14 7 getOutOfJail (ch79)
//   c15 6 moveTo 31 collect (ch05)          c16 6 moveBy 5 (ch31)
//   c17 6 pay -50 (ch46)                    c18 6 pay -150 (ch48)
//   c19 5 pay 80 (ch51, payer)              c20 5 moveBy -3 (ch38)
// Chest kept (score, candidate id in the bank):
//   k1 7 family takeHalfRichest (k017)      k2 7 family giveHalfPoorest (k018)
//   k3 8 getOutOfJail (k001)                k4 8 pay -100 (k002)
//   k5 8 payEach -10 (k008)                 k6 8 moveTo 0 collect (k013)
//   k7 7 pay -50 (k003)                     k8 7 goToJail (k011)
//   k9 7 payEach 20 (k016, payer)           k10 7 payEach -15 (k027)
//   k11 7 getOutOfJail (k061)               k12 6 pay -20 (k004)
//   k13 6 moveTo 20 rest (k007)             k14 6 payEach 10 (k009, payer)
//   k15 6 repairs 40/115 (k010)             k16 6 moveTo 10 (k012)
//   k17 6 pay -200 (k014)                   k18 6 moveTo 31 collect (k019)
//   k19 6 moveTo 35 collect (k039)          k20 5 pay 50 (k005, payer)
//
// Family cards only act when state.rules.familyRules is true; otherwise the log says so.
window.FELIX_CARDS = {
 "chance": [
  { "id": "c1", "text": "家庭规则：最有钱的人把一半的币交给银行。", "action": { "type": "takeHalfRichest" } },
  { "id": "c2", "text": "家庭规则：最穷的人从银行拿到一半的币。", "action": { "type": "giveHalfPoorest" } },
  { "id": "c3", "text": "闹钟响了！前进到起床，领取 200 币。", "action": { "type": "moveTo", "space": 0, "collectStart": true } },
  { "id": "c4", "text": "去坐飞机！经过起点领取 200 币。", "action": { "type": "moveTo", "space": 35, "collectStart": true } },
  { "id": "c5", "text": "去休息时间，在沙发上玩一会儿。", "action": { "type": "moveTo", "space": 20, "collectStart": false } },
  { "id": "c6", "text": "生日红包：收到 100 币。", "action": { "type": "pay", "amount": -100 } },
  { "id": "c7", "text": "今天的小主厨：每位玩家给你 20 币。", "action": { "type": "payEach", "amount": -20 } },
  { "id": "c8", "text": "拿到一张出狱卡，可以早点起床。", "action": { "type": "getOutOfJail" } },
  { "id": "c9", "text": "去坐校车！经过起点领取 200 币。", "action": { "type": "moveTo", "space": 5, "collectStart": true } },
  { "id": "c10", "text": "跳去小兔故事！", "action": { "type": "moveTo", "space": 39, "collectStart": false } },
  { "id": "c11", "text": "猜谜赢了：每位玩家给你 15 币。", "action": { "type": "payEach", "amount": -15 } },
  { "id": "c12", "text": "玩具修理日：每栋房子付 25 币，每座酒店付 100 币。", "action": { "type": "repairs", "house": 25, "hotel": 100 } },
  { "id": "c13", "text": "今天没睡午觉，直接去睡觉格（不经过起点）。", "action": { "type": "goToJail" } },
  { "id": "c14", "text": "妈妈给你一张出狱卡，保存好。", "action": { "type": "getOutOfJail" } },
  { "id": "c15", "text": "去泡泡浴，经过起点领取 200 币。", "action": { "type": "moveTo", "space": 31, "collectStart": true } },
  { "id": "c16", "text": "前进 5 格。", "action": { "type": "moveBy", "steps": 5 } },
  { "id": "c17", "text": "找到 50 币的零钱。", "action": { "type": "pay", "amount": -50 } },
  { "id": "c18", "text": "压岁钱：收到 150 币。", "action": { "type": "pay", "amount": -150 } },
  { "id": "c19", "text": "买一本新书，付 80 币。", "action": { "type": "pay", "amount": 80 } },
  { "id": "c20", "text": "后退 3 格，倒着数回去。", "action": { "type": "moveBy", "steps": -3 } }
 ],
 "chest": [
  { "id": "k1", "text": "家庭规则：最富有的玩家把一半的币交给银行。", "action": { "type": "takeHalfRichest" } },
  { "id": "k2", "text": "家庭规则：最穷的玩家拿到一半的币。", "action": { "type": "giveHalfPoorest" } },
  { "id": "k3", "text": "出狱卡：今天很早睡，获得一张出狱卡。", "action": { "type": "getOutOfJail" } },
  { "id": "k4", "text": "压岁钱：收到 100 币。", "action": { "type": "pay", "amount": -100 } },
  { "id": "k5", "text": "每位玩家给你 10 币，因为你很有礼貌。", "action": { "type": "payEach", "amount": -10 } },
  { "id": "k6", "text": "去起床，领取 200 币。", "action": { "type": "moveTo", "space": 0, "collectStart": true } },
  { "id": "k7", "text": "赢了比赛，收到 50 币。", "action": { "type": "pay", "amount": -50 } },
  { "id": "k8", "text": "今天不听话，直接去睡觉。", "action": { "type": "goToJail" } },
  { "id": "k9", "text": "生日派对：你给每位玩家 20 币。", "action": { "type": "payEach", "amount": 20 } },
  { "id": "k10", "text": "每位玩家给你 15 币，你读了很多书。", "action": { "type": "payEach", "amount": -15 } },
  { "id": "k11", "text": "收到一张出狱卡，今天的功课做完了。", "action": { "type": "getOutOfJail" } },
  { "id": "k12", "text": "帮忙整理房间，收到 20 币。", "action": { "type": "pay", "amount": -20 } },
  { "id": "k13", "text": "去休息时间，在沙发上玩一会儿。", "action": { "type": "moveTo", "space": 20, "collectStart": false } },
  { "id": "k14", "text": "你给每位玩家 10 币，分享糖果。", "action": { "type": "payEach", "amount": 10 } },
  { "id": "k15", "text": "玩具修理：每栋房子付 40 币，每座酒店付 115 币。", "action": { "type": "repairs", "house": 40, "hotel": 115 } },
  { "id": "k16", "text": "去练琴室（只是路过）。", "action": { "type": "moveTo", "space": 10, "collectStart": false } },
  { "id": "k17", "text": "奖状！收到 200 币。", "action": { "type": "pay", "amount": -200 } },
  { "id": "k18", "text": "去泡泡浴，经过起点领取 200 币。", "action": { "type": "moveTo", "space": 31, "collectStart": true } },
  { "id": "k19", "text": "妈妈给你一个大大的拥抱，每位玩家付给你 10 币。", "action": { "type": "payEach", "amount": -10 } },
  { "id": "k20", "text": "交书本费，付 50 币。", "action": { "type": "pay", "amount": 50 } }
 ]
};
