# 有空调筛选

租客在租房列表点“有空调”，只看写明能制冷的房源；没写的单独列一段；详情“房屋信息”固定有“空调”一栏。

## Sub-features

- 列表筛选按钮“有空调”（js/filter.js FEAT.ac）
- 详情和 rent/ 独立页“空调”一栏：有 / 没有 / 待确认（js/listing-page.js airText）
- “待确认”时，“一键问清”的短信自动带上空调

## How to get to it (user POV)

1. 打开 rentals.html，点筛选行“有空调”。
2. 点开一套，看“房屋信息”的“空调”。

## Driving it with howzu-verify

`node tools/verify/howzu-verify.js run aircon`

## Gotchas

- 只写暖气（heating、地暖）不算有空调。
- 不写“符合节能标准”之类的合规结论。
- 两个文件各有一份识别规则，tools/test-filter.js 会核对两边结论一致。
