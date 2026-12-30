# 碰个面 · 上海离线版

直接双击 **碰个面.html**。所有脚本、插画和路线数据均已内嵌，不用安装依赖、启动服务或配置地图密钥。转给同学时只需这一个文件。

1. 点两个人的出发地，可搜索 22 个上海高校校区或 415 个地铁站。没有收录门牌地址时选附近地铁站。
2. 各自选择地铁或打车。搭地铁时可选步行或骑行，点到站时间旁边的铅笔修改分钟数。切换出发地或接驳方式后会重新估算。
3. 设定共同出发时间。40 个候选地点支持购物商场、美食街、特色街区和美式餐饮筛选。美式餐饮是商圈偏好标签，店铺营业情况请另行确认。
4. 查看路线可比较两人预计到达时刻、分段用时和换乘方向。复制约饭计划后可自行发给同学。浏览器禁用剪贴板时会显示可手动复制的文本。收藏保存在当前浏览器本地。移动文件或更换浏览器后可能无法保留。

## 计算与限制

- 每人的路线独立计算，再比较同一约定地点的到达时间。综合分为较长用时 + 1.6 × 时间差 + 1.5 × 两人换乘总次数，越小越靠前。也可优先按时间差或较长用时排序。
- 地铁采用线路与站点组成的图，用 Dijkstra 算法找最短时间。站间用时取相邻车站同方向首末班时刻差的中位数，缺失的 7 个区间按距离估算。包含 1 至 18 号线及浦江线，不含磁浮和市域机场线。部分同名或站外换乘未建连接。支线分别建图，列车终点方向仅供参考。
- 普通进站候车计 5 分钟，换乘含候车通常计 7 分钟，部分长通道计 10 分钟，同线支线换乘计 5 分钟。步行时间为预设值，骑行默认按步行时间的 34% 向上取整并加 2 分钟。目的地有不同下车站时，各自选择到达同一地点更快的方案。
- 打车采用校区或地铁站近似坐标、目的地附近站点、直线距离乘 1.32 加末段修正。7:30–9:30 和 17:00–19:00 按 21 公里/小时，其他时段按 30 公里/小时，加 5 分钟候车与 2 分钟步行。未按真实路网规划，跨江和远郊线路偏差可能较大。
- 所有结果按分钟四舍五入。未接入实时交通、首末班校验、实时店铺营业信息或任意地址解析。夜间提示仅作粗略提醒。出发前请核对实际路线和时间。
- 默认例子为 18:00 从复旦邯郸和华理徐汇出发，各步行 10 和 12 分钟接地铁。来福士广场的估算分别为 49 和 48.5 分钟，显示均约 18:49 到达。两人不一定能同时抵达。

## 维护

在仓库根目录用 Node.js 运行以下命令。普通使用无需执行。

- `node scripts/build-data.cjs` 从 data/shanghai 中的两份数据重建 public/offline/metro.js。
- `node scripts/pack.cjs` 将 public/offline/index.html、样式、脚本及 SVG 打包为碰个面.html。
- `node tests/check.cjs` 验证候选地点、全起点路线连续性、环线、支线、出行组合、排序、跨日、打包内容和默认样例。

离线版源码位于 public/offline。地点、标签、到站时间和入口见 places.js，计算见 planner.js，交互见 ui.js。图形由 logo.svg、skyline.svg、art.js 绘制，地点插画为示意。

## 资料来源

- [高德上海地铁站序及位置数据](https://map.amap.com/service/subway?_1637543408188&srhdata=3100_drw_shanghai.json) 用于 network.json。
- [上海地铁公开时刻资料整理](https://github.com/madneal/subway-shanghai/tree/master/src/data) 的 [stationInfo.json](https://raw.githubusercontent.com/madneal/subway-shanghai/master/src/data/stationInfo.json) 用于 times.json。
- [复旦大学交通指南](https://newsroom.fudan.edu.cn/_s3/2025/0630/c31a146130/page.psp)、[上海高校轨道交通攻略](https://www.jfdaily.com/sgh/detail?id=4048320)。
- [上海文旅商场指南](https://www.meet-in-shanghai.net/cn/news/shop-without-leaving-the-subway-an-excellent-summer-escape-in-shanghai-434071/)、[上海市商务委新天地介绍](https://sww.sh.gov.cn/swdt/20250630/11beace4ee5243d2a3c8f9e0e050b2ee.html)、[凯德上海来福士广场](https://www.capitaland.com/cn/zh/shop/malls-listing/rafflescityshanghai-copy.html)。

所用数据为本地开发快照，未做持续更新。正式上线前需核对数据授权、地点与路线，接入有使用许可的地图服务。
