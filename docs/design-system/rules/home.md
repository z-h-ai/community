# 首页版型
适用 community 首页。花火给出信息顺序，community 提供品牌、数据、可达操作，统计单位沿用实际 reader 口径。

| ID；参考 | 迁移规则 | 验收 |
|---|---|---|
| HOME-01；index.html::SLIDES、go、mark、restart；assets/style.css::.slide | 首屏四种责任：社群与加入入口、近期活动与活动入口、投稿举例、成员/组织与参与入口。使用 community 实体，CTA 链到真实路由。允许在 empty 场景收起依赖缺失实体的帧，保留介绍/发现，动态调整控制数量。 | full 逐帧检查标题、控件、目标与对象 ID；减少动画时停止自动轮播；empty 不会将 undefined 送入详情路由。 |
| HOME-02；index.html::stats、whyTitle、wall、past、joinTitle | 轮播后呈现社区指标与价值说明、精选投稿、往期活动、加入说明/FAQ。保留原有 community 资源的可达入口；首页移出的内容记去向。 | 在完整 DOM 或可访问树中验证所有区块与次序；滚到最后展开 FAQ。旧首页只换色应被检测失败。 |
| HOME-03；index.html::.wall、WALL；assets/style.css::.work.big .cover | 可公开精选取前五，排序字段和并列处理使用已登记的 community fixture 契约。桌面三列 1.3:1:1，16px 间距，主卡跨两行；≤900px 两列、首卡跨整行；无数据用空态，部分数据不补假卡。 | full 测量首卡与副卡矩形位置、核对五条 ID；partial/empty 检查计数和可达路由；错误首卡、整墙五个等宽等高卡均失败。 |
