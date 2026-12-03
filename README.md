# 马原刷题（PWA）

1723 道题的离线刷题页，支持 iOS 添加到主屏幕。

## 仓库结构

- `index.html` / `style.css` / `app.js` 前端
- `data1.js` `data2.js` `data3.js` 题库（分三块，顺序加载）
- `manifest.json` / `sw.js` PWA 清单与离线缓存
- `icons/` 180 与 192 图标

## 部署

仓库 Settings → Pages → Source 选 "Deploy from a branch"，Branch 选 `main`，目录选 `/(root)`，保存后即由 `https://<user>.github.io/mayuan-quiz/` 提供。

## 数据

进度存在浏览器 localStorage（`mayuan.pwa.v1`），清理网站数据会丢失。
