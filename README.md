# 蒙煤 H5 · 内蒙古煤炭交易中心移动演示

一个适合手机浏览的煤炭交易原型。你可以在销售、采购市场里筛选场次，在地图上选择矿点，再设置收货地，比较公路里程和运费。项目为独立演示，未接入真实交易或支付系统。

![矿区插画](mine.svg)

**[打开手机体验站](https://mengmei-h5-lab.youngbell128.chatgpt.site/)**　·　[查看本地模拟场次](market.json)　·　[查看另一个项目「煤婆」](https://github.com/suierchencolumbia/meipo-h5)

线上演示需要单独取得登录码。**查看源码或运行本地演示都不需要线上登录码。** 仓库只提供模拟行情和模拟新闻，线上数据、用户记录、生产密钥和真实访问码均未收录。

## 在电脑上运行

需要 Node.js 24 或更新版本。项目使用 Node 内置的 SQLite，无需安装第三方依赖。

```sh
git clone https://github.com/suierchencolumbia/mengmei-h5.git
cd mengmei-h5
npm test
npm start
```

打开 [http://127.0.0.1:3000/](http://127.0.0.1:3000/)，输入终端刚生成的 12 位**本地体验码**。每次启动都会换码，停止服务按 Ctrl+C。登录和数据接口由本地服务提供，直接打开 index.html 无法加载完整应用。

## 体验路径

1. 进入「煤炭交易」，切换销售和采购，尝试挂牌、整体竞价、非整体竞价与询价。支持按煤种、热值、硫分、价格和日期筛选。搜索 `DEMO-001` 可打开第一条演示挂牌。
2. 从「地图找煤」选择东胜区作为收货地，再点矿点的价格标记查看对应场次与路线。预置里程按普通公路规划，测算时应另行核实货车限行、限高、装车口和工厂入口。
3. 在「运费测算」中选挂牌、输入每吨公里运价，查看运费和到货价。公式为货物单价 + 运距 × 运价 + 其他费用，结果按元/吨展示。
4. 在「我的」里查看关注、最近浏览和模拟交易记录。周易日签仅供娱乐，与价格、排序及交易无关。

## 源码导览

| 文件 | 用途 |
| --- | --- |
| [index.html](index.html) · [main.js](main.js) · [style.css](style.css) | H5 入口、导航、数据加载和自适应布局 |
| [market.js](market.js) · [detail.js](detail.js) | 分类、搜索、筛选、倒计时与交易详情 |
| [map.js](map.js) · [routes.json](routes.json) | 矿点聚合、目的地、路线和里程 |
| [service.js](service.js) · [tools.js](tools.js) | 资讯、指数、演练、运费和日签 |
| [gate.html](gate.html) · [worker.js](worker.js) | 登录页、会话校验、限流和退出 |
| [server.mjs](server.mjs) · [local-db.mjs](local-db.mjs) · [schema.sql](schema.sql) | 本机服务、内存数据库及表结构 |
| [test.mjs](test.mjs) | 验证访问权限、数据加载、会话退出与限流 |
| [generate.py](generate.py) · [feed.json](feed.json) | 离线生成模拟场次、资讯和指数 |

仓库提供 56 笔虚构场次、8 个样例矿点和 8 组模拟指数。若希望倒计时适配其他演示日期，可在启动服务前运行 `python3 generate.py YYYY-MM-DD`，将日期替换为演示当天。此命令会重写本地 market.json 和 feed.json。矿名仅供地理定位，示例价格、数量、指标与业务信息不代表真实矿方报价。

## 数据与隐私

- 本地服务器仅监听 127.0.0.1。登录会话保存在内存中，关注、演练历史与收货地由当前浏览器保存。上线需独立配置凭据和持久化存储。请勿把线上登录码提交到代码、Issue 或 AI 对话。
- 预置路线可直接查看。自定义地点经确认后会向 OSRM 发送起终点坐标，打开高德路线也会带上起终点。请用示例坐标体验。
- [内蒙古煤炭交易中心](https://nmgctc.com.cn/) 的公开栏目用于业务参考。该项目不代表交易中心。
- 矿点参考 [Global Energy Monitor · Global Coal Mine Tracker](https://globalenergymonitor.org/projects/global-coal-mine-tracker/)，按区域筛选、匹配别名并转换格式，遵循 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。地理示意参考 [Natural Earth](https://www.naturalearthdata.com/) 与 DataV。
- 预置道路规划基于 © [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright) 和 [OSRM](https://project-osrm.org/)，采样于 2026 年 12 月 17 日。
- 黄历使用 [6tail/lunar-javascript](https://github.com/6tail/lunar-javascript)，保留 [MIT 许可](lunar.LICENSE)。
