# SnapFrame — Chrome 应用商店上架与变现指南

这是一个 **零服务器成本、100% 本地运行、最小权限极速过审** 的 Chrome 网页截图美化与隐私打码插件（Manifest V3），全球程序员、自媒体、独立开发者和办公人群每天都在 Chrome 应用商店搜这类工具。

## 打包好的发布文件
运行 `./scripts/build_dist.sh` 后，会生成：
* `dist/snapframe-chrome-store.zip` —— 直接上传 Chrome Web Store 的最终安装包。
* `store-assets/promo-440x280.png` —— 商店宣传图。
* `STORE_LISTING.md` —— 已写好的英文商店标题、简介、权限说明（直接复制粘贴）。
* `PRIVACY_POLICY.md` —— 隐私政策文本。

---

## 本地立即试用（10 秒）
1. 打开 Chrome，地址栏输入 `chrome://extensions/`。
2. 右上角打开 **开发者模式（Developer mode）**。
3. 点击 **加载已解压的扩展程序（Load unpacked）**，选择本文件夹即可！点击插件图标或按 `Alt+Shift+S` 立即截屏并美化。

---

## 上架到 Chrome Web Store（全球自然搜索流量）
1. 注册开发者账号：访问 `https://chrome.google.com/webstore/devconsole`（需一次性支付 **$5** 给 Google）。
2. 点击 **Add new item**，上传 `dist/snapframe-chrome-store.zip`。
3. 把 `STORE_LISTING.md` 里的英文介绍和权限说明直接粘贴到表单中，上传 `store-assets/promo-440x280.png` 及 1~2 张 Studio 截图。
4. 提交审核（因只申请了 `activeTab` + `storage` 两个最小安全权限，通常 1~3 天即可通过上架）。

---

## 变现配置（修改 `src/config.js` 即可生效）
1. **无感联盟推荐位（最推荐，用户无需向你付费）**：
   * 在 Studio 侧边栏底部内置了一个符合 Chrome 政策的推荐卡片（`MONETIZATION.sponsorCard`，绝不污染第三方网页）。
   * 去注册高佣金海外 SaaS 联盟（例如 **Vercel / Hostinger / DigitalOcean / NordVPN / Notion / Canva Affiliate**），把你的推广链接和文案填到 `src/config.js` 里，用户免费用插件顺手点工具，你自动赚美元佣金。
2. **可选 Pro 买断制（高客单价加餐）**：
   * 在 **Lemon Squeezy**（`https://www.lemonsqueezy.com/`，全球免税代收，支持 License Key）建一个 $9.9 终身版商品，勾选生成 License Key。
   * 把商品结账链接填进 `src/config.js` 的 `proCheckoutUrl`，用户付款后把 Key 粘贴到插件里即可自动验证解锁 **3x 4K 超清导出 + 自定义品牌水印**！
