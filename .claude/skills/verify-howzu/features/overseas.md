# 人在国外 · 免费约看

房源页点“✈️ 人在国外？免费约看房”，到留学生专区的表单。自管房源（data/listings.json 在租、非中介授权）只留联系方式就能提交，**不能出现报价或收费**：维州 RTA s.51(2) 不准向租客收看房费（CAV Penalties 页）。

## How to get to it (user POV)
1. 房源页中部点“✈️ 人在国外？免费约看房 ›”。
2. 填微信号或邮箱，点“免费约看房”。

## Driving it with howzu-verify
`node tools/verify/howzu-verify.js run overseas`
- 存的是 kind=求租需求（描述带房源编号），不是“代看房”。
- 漏斗事件：inspect:open-own → inspect:start-own → inspect:book-own，另记 lead-send:<id>（算询盘）。

## Gotchas
- 中介授权、个人发布和外站房源仍走原来的“预约代看房，先报价”，价格未定（ROADMAP F10、F11）。
