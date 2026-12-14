# Water Plant 3D · 智慧水处理厂

基于 **Three.js + React + TypeScript + Vite** 的交互式三维水处理厂可视化，演示从原水到城市管网供水的完整工艺流程。

## 工艺流程

1. 取水与提升（Intake & Pump）
2. 混凝反应（Coagulation）
3. 沉淀池（Sedimentation）
4. 过滤池（Filtration）
5. 消毒接触（Disinfection）
6. 清水池（Clear Well）
7. 送水泵房（Distribution）

## 交互

- 拖拽旋转 / 滚轮缩放相机
- 点击构筑物或左侧工序，查看该工序的原理与设计参数
- 自动旋转、水流播放/暂停、重置视角
- 沿管道流动的水流粒子与运转中的搅拌/刮泥设备

## 本地开发

```bash
npm install
npm run dev      # http://localhost:3000
npm run build
npm run lint
```

## 部署

`main` 分支推送后，`.github/workflows/deploy.yml` 自动执行类型检查、构建，并通过官方 Pages Action 发布到 GitHub Pages。

在线地址：https://hana-ame.github.io/water-plant-3d/
