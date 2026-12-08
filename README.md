# SpeedCenter (`luci-app-speedcenter`)

面向 **OpenWrt / ImmortalWrt 25.12 (`apk`) & 24.10 (`opkg`)** 的现代化分线网络测速与常用网站延迟观测 LuCI 插件。  
采用紧凑驾驶舱布局、60fps 阻尼辉光双环仪表盘、国内外双路出口 IP 识别与单站点点击探测，一套前端同时支持 LuCI 内嵌（适配 Argon / Bootstrap 亮暗主题）与独立 WebUI。

---

## 一行命令极速安装（推荐）

SSH 登录路由器后，直接复制粘贴以下**一行命令**即可自动识别 `apk` / `opkg` 并安装最新 Release（纯脚本 `all` 包，**不区分 x86_64 / ARM64 / MIPS 架构**）：

```sh
sh -c 'set -e; D=/tmp/sc_inst; rm -rf "$D" && mkdir -p "$D"; M=$(curl -fsSL https://api.github.com/repos/ringer520/luci-app-speedcenter/releases/latest); command -v apk >/dev/null && E=apk || E=ipk; for p in speedcenter-common luci-app-speedcenter; do U=$(echo "$M"|grep -oE "https://[^\"]+$p[^\"]+\.$E"|head -n1); curl -fsSL -o "$D/$p.$E" "$U"; done; if [ "$E" = apk ]; then apk add --allow-untrusted "$D"/speedcenter-common.apk "$D"/luci-app-speedcenter.apk; else opkg install --force-reinstall "$D"/speedcenter-common.ipk "$D"/luci-app-speedcenter.ipk; fi; rm -rf "$D" /tmp/luci-indexcache* /tmp/luci-modulecache; /etc/init.d/rpcd restart; /etc/init.d/uhttpd restart; echo "SpeedCenter installed!"'
```

> 安装完成后刷新路由器 LuCI 页面，进入 **网络 → SpeedCenter** 即可使用。  
> **以后升级无需 SSH**：点击页面右上角更新图标或进入 **设置 → 版本与在线更新**，直接点击 **「一键更新」** 即可自动拉取 GitHub 最新版本并重启生效。

<details>
<summary>离线 / 手动安装包方式（点击展开）</summary>

1. 前往 [GitHub Releases](https://github.com/ringer520/luci-app-speedcenter/releases/latest) 下载 `speedcenter-common` 与 `luci-app-speedcenter`（25.12+ 选 `.apk`，24.10 及更早选 `.ipk`）。
2. 上传到路由器 `/tmp/` 后执行：
   - **ImmortalWrt / OpenWrt 25.12+ (`apk`)**：
     ```sh
     apk add --allow-untrusted /tmp/speedcenter-common_*.apk /tmp/luci-app-speedcenter_*.apk
     rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache && /etc/init.d/rpcd restart && /etc/init.d/uhttpd restart
     ```
   - **OpenWrt 24.10 (`opkg`)**：
     ```sh
     opkg install --force-reinstall /tmp/speedcenter-common_*.ipk /tmp/luci-app-speedcenter_*.ipk
     rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache && /etc/init.d/rpcd restart && /etc/init.d/uhttpd restart
     ```

</details>

---

## 核心特性

- **紧凑驾驶舱与精密辉光仪表盘**：60fps 阻尼双环表盘（外弧下载 / 内弧上传 / 发光彗星点 / 菱形配重指针），下载到上传无缝平滑回扫过渡，测速时自动进入 Focus Mode 折叠次要区域。
- **国内 / 国际分线测速与多节点选择**：
  - **国内直连 (`cn`)**：绕过透明代理直连国内千兆骨干镜像并发压测，支持 **自动选择 / 腾讯云 / 清华大学 TUNA / 阿里云**。
  - **国际路由 (`global`)**：支持 **自动最优 (Speedtest) / 香港 / 新加坡 / 日本东京 / 美国洛杉矶 / Cloudflare 全球 Anycast**，并在节点失败时自动切换兜底。
- **国内 / 国际双路出口 IP 常驻展示**：并发识别本机国内直连 WAN IP 与海外代理出口 IP 及归属地，点击徽章一键复制。
- **常用网站延迟 & 点击单卡独立探测**：将常用网站延迟融入概览首屏，点击任意网站卡片即可**仅探测该站点延迟**（其余卡片纹丝不动），附带历史波动微柱状图与超时明确标注。
- **网速单位一键切换 (`Mbps` ↔ `MB/s`)**：全站表盘、主速率卡、对比条、趋势曲线与历史表格实时联动换算。
- **在线一键更新**：支持自动检查 GitHub 最新 Release 并一键后台下载安装更新。
- **可视化延迟站点管理与持久化历史**：支持预设站点一键添加、行内增删改与图标实时预览；历史记录持久保存在 `/etc/speedcenter/history.jsonl`，支持交互式悬停趋势图、时间/区域双筛选、CSV/JSON 导出及二次确认一键清空。

---

## 卸载

- **ImmortalWrt / OpenWrt 25.12+ (`apk`)**：`apk del luci-app-speedcenter speedcenter-common`
- **OpenWrt 24.10 (`opkg`)**：`opkg remove luci-app-speedcenter speedcenter-common`
- 如需同时清除配置与历史记录：`rm -rf /etc/speedcenter /tmp/speedcenter /etc/config/speedcenter`

---

## 目录结构（OpenWrt feed 规范）

```text
speedcenter/
├── packages/
│   └── speedcenter-common/              # 后端：ubus/rpcd ucode + runner + UCI
│       ├── Makefile                     # package.mk
│       └── files/
│           ├── speedcenter.uc           # rpcd ucode 插件，暴露 ubus 对象与持久化历史读写
│           ├── speedcenter-run          # 独立后台执行器（POSIX sh）
│           ├── speedcenter.config       # 默认 UCI 配置（含 12 个常用国内/海外站点）
│           ├── speedcenter.init         # 定时测速 cron 同步
│           ├── servers-cn.example.json
│           └── servers-global.example.json
├── applications/
│   └── luci-app-speedcenter/            # 前端：LuCI 视图
│       ├── Makefile                     # luci.mk
│       ├── htdocs/luci-static/resources/
│       │   ├── speedcenter/
│       │   │   ├── util.js              # DOM/SVG 构建、单位换算、品牌/插件图标
│       │   │   ├── charts.js            # 60fps 双环指针表盘、Sparkline、历史趋势图
│       │   │   ├── views.js             # 概览、网站延迟、历史记录、设置（含可视化编辑器）
│       │   │   ├── app.js               # 状态树、动作分发、轮询与主题/单位切换
│       │   │   └── style.css            # 浅色/深色设计令牌与响应式布局
│       │   └── view/speedcenter/main.js # LuCI 视图加载器（带版本参数）与 RPC 适配
│       └── root/usr/share/
│           ├── luci/menu.d/...          # 菜单注册（网络分类）
│           └── rpcd/acl.d/...           # ubus 权限
├── preview/index.html                   # 浏览器可直接打开的交互原型（mock 数据）
├── standalone/index.html                # 独立 WebUI 外壳（走 /ubus + session 登录）
├── dist/                                # 已打包可安装文件（.apk / .ipk / .rsa.pub / 截图）
└── tools/                               # 打包、签名校验与 Playwright 自动化测试脚本
```

---

## 常见排查

1. **装完菜单未出现**：确认两个包均已安装（`apk info -e speedcenter-common luci-app-speedcenter`），执行 `rm -f /tmp/luci-indexcache* && rm -rf /tmp/luci-modulecache/* && /etc/init.d/rpcd restart && /etc/init.d/uhttpd restart`，并在浏览器 `Ctrl + F5`。
2. **国内测速是否受代理影响**：国内线路会自动通过直连骨干 CDN 压测，不会经过代理节点；如使用自定义 `cn_server_list` 配合 `librespeed`，请确保测速地址位于代理规则直连列表内。
3. **国际测速实际出口判断**：国际测速经由系统当前默认出站规则执行，测速时界面的 `连接 IP` 芯片会实时展示实际连接的服务端 IP，可直观判断是否命中代理出口或落入直连兜底规则。

---

## 本地构建与自动化验证

```sh
# 生成 .ipk 与已签名的 .apk（含当前构建时间戳，写入 dist/）
python tools/build_packages.py

# 校验包路径、菜单可见性与 APK v2 签名
python tools/package_layout_check.py
python tools/apk_verify.py

# Playwright 端到端 / 边界 / 独立 WebUI 联调测试
python tools/mock_ubus_server.py &
python tools/e2e_check.py
python tools/edge_check.py
python tools/standalone_check.py
```
