# 列表点开房源 · 底部按钮没被挡

手机上从 rentals.html 点开一套房，底部“短信 / 电话 / 预约看房”必须都点得到，右下角“联系我们”浮钮要自动往上让。

## How to get to it (user POV)

1. 打开 rentals.html，等页面加载完。
2. 点任意一套在租房源，看底部按钮条。

## Driving it with howzu-verify

`node tools/verify/howzu-verify.js run fab`

## Gotchas

- 一定要等浮钮第一次定位完（约 1 秒）再点开。12/19 前的 bug 就是浮钮只在打开网页时让位一次，直接打开 ?id= 链接看不出来。
