# HexHelper

HexHelper 是一个个人自用的《英雄联盟》海克斯大乱斗（ARAM Mayhem）海克斯选择助手。纯静态页面，克隆下来双击就能用，数据和图标都打包在仓库里，整个文件夹可以随便挪位置。

## 快速开始

- 本机：双击 `HexHelper.html`
- 新电脑：`git clone` 之后同样双击（数据与图标都在仓库里）
- 手机/临时：部署到 GitHub Pages（见下）

## 功能

- **首页**：默认「英雄梯度」，可切「英雄梯度 / 海克斯梯度」；更新公告在左上角 logo 右侧的铃铛入口；英雄按 T0–T5 分档（T0 = 前 5）、支持按定位筛选；海克斯按全局样本聚合胜率/选取（60/40）分档、支持品质筛选；点英雄进入攻略，点左上角 logo 回首页
- **更新公告**：左上角 logo 右侧的铃铛入口；每次运行「更新数据.bat」自动生成数据更新记录，并抓取 LoL Wiki 补丁页的 `ARAM: Mayhem` 段落，解析英雄/海克斯的明确数值改动；抓不到时只保留数据更新记录，不猜测
- **技能介绍**：攻略页右侧折叠卡，展示被动 + Q/W/E/R 的中文技能说明（Data Dragon 自动生成，保留完整机制说明；分被动/主动的技能会分段标注），方便快速认技能
- **布局**：宽屏三栏：左侧英雄卡（胜率 / 出装流派 / 备选出装 / 鞋子 / 召唤师技能 / 技能加点）→ 中间三选一与海克斯排行 → 右侧折叠栏（技能介绍 → 命运之武器 → 海克斯装备 → 乐队效果，点标题展开/收起）
- **乐队效果**：每局随机一个头牌乐队，当前版本共 13 个（Bit Rush / Cafe Cuties / Command Line / Debonair Zed / HEARTSTEEL / K/DA / La Ilusión / Maestro / Pentakill / Space Groove / The Bee Band / True Damage / Superfans），英文名后跟同字号中文名
- **173 个英雄**的海克斯数据：胜率、场次、选取率、相对英雄基准的增量
- **三选一推荐**：输入局内出现的三个海克斯，按当前数据范围（流派或全英雄）排序；右上角可切「稳健 / 均衡 / 搏上限」，分别按 AramMeta 置信下限、综合分、lift 排序
- **表格筛选**：海克斯排行可以按名字筛（中文/全拼/首字母），综合分不随筛选漂移
- **悬停看效果**：鼠标悬停海克斯名字/图标，直接浮出游戏内说明，不用切网站
- **搜索支持拼音/外号**：中文、全拼、首字母，外加常见俗称（`石头人` / `sts` → 墨菲特，`js` → 剑圣，`ny` → 女警），差一个字母也能容错；搜索框右侧保留最近 5 个访问过的英雄头像，点一下直接跳转
- **出装流派与备选出装**：每个英雄 1~5 套流派（法术/暴击/攻速/坦克…，数量随数据源变化），卡上显示核心装与胜率/选取率/收益，下面是最优出门装、鞋子顺位、召唤师技能和技能加点；每个流派下还展示最多 3 套备选完整出装（只显示图标，悬停看装备名；前三件来自独立统计的路线，后三件用当前流派 6 件套去重补齐，整套装备集合相同的不重复展示，源数据没有不同装备方案时该栏不显示；切换流派会同步更新）
- **按流派看海克斯**：右侧排行支持「跟随流派 / 全英雄」切换；跟随流派时，胜负/选取/综合分都用该流派的真实样本重算，切换左侧流派 tab 会自动更新
- **AramMeta 提升**：表格最右侧显示 AramMeta 的 lift（提升），悬停可看置信下限、胜率与样本；仅当前版本、全局口径
- **海克斯装备**：右侧折叠栏第 2 栏，列出金铲铲 / 沃格勒特的巫师帽 / 虚空献祭 / 终极九头蛇，以及对应的海克斯任务来源
- **命运定位卡**：右侧折叠栏第 1 栏，按战刺 / 法师 / 射手 / 坦克 / 辅助汇总各定位最常被推荐养成的命运装备（战士+刺客已合并为战刺；AramMeta 全局，多定位英雄重复计入；按装备适用定位过滤，不会出现法系帽/高血量肉装）
- **召唤师技能**：显示最优双召组合及胜率/选取率/收益
- **技能加点**：数据来自海斗一图流的推荐加点
- **综合分排序**：`胜率权重 × z(胜率/增量) + 其余 × z(选取率)`，权重可拖滑块调整
- **品质筛选**（棱彩 / 黄金 / 白银）、**小样本收缩**（防止几十场的极端胜率霸榜）、**只看 ≥3000 场**
- 英雄头像用 CommunityDragon（Riot 官方 CDN），海克斯图标用游戏内美术，均已下载到本地，离线可用
- **深色主题**：整站固定深色，没有浅色切换
- 深链接：`HexHelper.html#157` 定位亚索；`#home` 回英雄梯度首页；`?tab=augments` 打开海克斯梯度；`?tab=updates` 打开更新公告；`?q=ys` 预填英雄搜索；`?pick=gsbq,dtmf,mscq` 预填三选一；`?aug=gsbq` 预填表格筛选；`?build=crit` 指定出装流派；`?scope=build` 或 `?scope=all` 指定海克斯范围；`?risk=steady`、`?risk=upside` 指定排序偏好；`?rarity=all&sort=score&w=60` 指定筛选/排序/权重

## 使用

1. 双击「HexHelper.html」，默认进入「英雄梯度」首页。
2. 首页顶部可切「英雄梯度 / 海克斯梯度」，更新公告点左上角铃铛图标：
   - 英雄梯度：按 T0–T5 展示全部英雄（T0 = 排名前 5），可按「全部 / 战士 / 刺客 / 法师 / 射手 / 坦克 / 辅助」筛选；点击英雄进入对应攻略
   - 更新公告：点左上角铃铛，查看最近的数据更新记录、样本量、数据源说明，以及自动抓取/可补录的英雄和海克斯平衡改动
   - 海克斯梯度：按全英雄样本聚合的胜率/选取综合排序分档（T0–T5），可按棱彩/黄金/白银筛选；悬停海克斯可看效果说明
   - 点击左上角 logo 随时回到首页
3. 顶部搜索框选英雄：输入中文 / 全拼 / 首字母 / 外号（如 ys、yasuo、石头人、js），边输入边预览，↑↓ 切换，回车确认。
4. 左侧是一张英雄卡：胜率/选取率/场次、出装流派（可切换，含核心装与收益）、备选出装（只显示图标，每个流派最多 3 套完整六件套备选，随流派切换）、最优出门装、鞋子顺位、最优召唤师技能、技能加点；展开还能看出门装/推荐装和玩法。
5. 中间是三选一与海克斯排行：
   - 三选一：输入局内出现的三个海克斯（中文 / 全拼 / 首字母，逗号或空格分隔），自动排序，第一个就是推荐；右上角可切「稳健 / 均衡 / 搏上限」
   - 推荐：综合分前三
   - 排行表：可按品质筛选、按名字筛、调权重、开关小样本收缩；上方可切换「跟随流派 / 全英雄」，默认跟随当前出装流派
   - 提升列：AramMeta 的 lift/置信下限（悬停看样本、胜率；仅当前版本、全局口径）
   - 表格右上角的「筛选海克斯」也支持首字母；鼠标悬停海克斯名字/图标会浮出效果说明，手机点一下也能看
6. 右侧是可折叠栏：第 1 栏「命运之武器」按战刺/法师/射手/坦克/辅助汇总各定位最常被推荐养的命运装备；第 2 栏「海克斯装备」列出金铲铲 / 沃格勒特的巫师帽 / 虚空献祭 / 终极九头蛇及任务来源；第 3 栏「乐队效果」列出当前 13 个头牌乐队的作用。点标题可以展开/收起。
7. 排行表上方可以切换排序（综合分 / 胜率 / 选取率）、按品质筛选、调「胜率权重」、开关「增量 Δ」「收缩」「大样本」。

## 目录结构

```
HexHelper.html          主页面（入口，双击它）
index.html             跳转页（GitHub Pages 根路径用）
hextech_icon.svg               站点 logo / favicon
data/                   生成数据目录（脚本更新，勿手改）
  data.js              基础数据文件
  builds.js            出装流派 + 各流派的海克斯样本
  ameta.js             AramMeta 提升/置信下限（仅聚合结果）
  boots.js             AramMeta 鞋子对比
  destiny.js           AramMeta 命运之武器推荐
  augment-text.js      海克斯效果说明
  announcements.js     更新公告（脚本生成，balance 可手动补录）
  hero-skills.js       被动与 Q/W/E/R 技能说明（Data Dragon 中文）
icons/                 图标（champions/ 173 张，skills/ 865 张，augments/ 242 张，items/ 197 张，spells/ 34 张；少数无原画的海克斯用通用图标兜底）
vendor/                第三方资源（pinyin-pro 拼音库、MiSans 字体，均本地自托管）
scripts/                数据更新与自检脚本
  update-data.js       数据更新入口（Node 18+）
  fetch-icons.js       图标下载脚本
  fetch-text.js        海克斯说明抓取脚本
  fetch-skills.js      英雄技能说明抓取脚本
  fetch-balance-notes.js 从 LoL Wiki 补丁页抓取平衡改动
  fetch-builds.js      出装流派抓取脚本
  fetch-ameta.js       AramMeta 提升数据抓取脚本
  fetch-boots.js       AramMeta 鞋子对比抓取脚本
  fetch-destiny.js     AramMeta 命运之武器抓取脚本
  check-data.js        数据自检（流派/说明/备选三件套/图标/版本完整性）
更新数据.bat           双击更新（Windows）
更新数据-定时.bat      给计划任务用的版本
THIRD_PARTY_NOTICES.md 第三方数据/素材来源与许可说明
_hd_update/            更新缓存（压缩包缓存 3 天，可随时删）
```

## 更新数据

1. **本机手动**：双击 `更新数据.bat`。需要 Node 18+；首次会下载约 22MB 数据包并补齐图标，最后跑一遍自检。更新成功后会同步生成 `data/announcements.js`、`data/hero-skills.js`，并尝试抓取本期 LoL Wiki 的平衡改动；首页「更新公告」可直接看到数据更新记录、数据源说明和削弱/增强条目。
2. **版本大更新**：先删掉整个 `_hd_update/` 再运行，避免 3 天缓存导致版本号没变；跑完按 `Ctrl+F5` 刷新。
3. **定时更新（可选）**：把 `更新数据-定时.bat` 加进 Windows 计划任务，见下。

自检会检查英雄 / 海克斯 / 流派 / 备选核心三件套 / 图标 / AramMeta / 公告 / 海克斯说明 / 技能说明等覆盖；大部分外部数据源失败时页面仍可用，只是对应模块为空或偏旧。

> 目前仓库没有配置 GitHub Actions 自动更新；要自动更新需自己加 workflow，或使用下面的计划任务。

### 设置每周自动更新（可选）

用管理员命令提示符：

```bat
schtasks /Create /TN "HexHelper数据更新" /TR "\"<项目目录>\更新数据-定时.bat\"" /SC WEEKLY /D MON /ST 09:00 /F
```

- 路径按实际位置改；`/D MON` 是每周一，`/ST 09:00` 是早上 9 点
- 手动触发一次：`schtasks /Run /TN "HexHelper数据更新"`
- 删除任务：`schtasks /Delete /TN "HexHelper数据更新" /F`
- 日志：`_hd_update\update.log`

### 需要手动维护的部分

- 乐队列表和效果：`HexHelper.html` 里的 `BANDS` 数组（当前 13 个乐队，Riot 改机制时手动改）
- 新增英雄/海克斯后自检报缺时，补图标或等下一次更新
- 平衡改动：`fetch-balance-notes.js` 会自动抓 LoL Wiki 的 `ARAM: Mayhem`；解析失败或要修正时，在 `data/announcements.js` 的 `balance` 数组补入 `{ patch, name, category: "hero"|"augment", change: "nerf"|"buff"|"adjust", detail }`，手动条目不会丢
- Wiki 改版、版本页对不上或新名字没有映射时，公告页只显示数据更新记录，不会编造削弱/增强削弱/增强

## 公司 ↔ 家里 同步

公司电脑首次推送：

```bash
cd <项目目录>
git init
git add -A
git commit -m "init: HexHelper"
git branch -M main
git remote add origin https://github.com/<你的用户名>/<仓库名>.git
git push -u origin main
```

家里电脑：

```bash
git clone https://github.com/<你的用户名>/<仓库名>.git
cd <仓库名>
start HexHelper.html
```

日常同步：

```bash
git pull                                            # 拉取另一台电脑推送的数据
git add -A && git commit -m "update" && git push    # 本地有改动时
```

## 可选：部署到 GitHub Pages

仓库 → Settings → Pages → Source 选 `Deploy from a branch` → 分支 `main`、目录 `/ (root)` → 保存。
访问 `https://<用户名>.github.io/<仓库名>/`，`index.html` 会自动跳到主页面，手机也能用。

注意：免费 Pages 需要公开仓库；数据是 CC BY-NC 4.0，图标版权归 Riot，公开前请自行确认。

## 常见问题

- 打开是“内置示例 · 未找到 data/data.js”：先运行「更新数据.bat」。
- 更新失败：检查网络；GitHub 慢的话可重试，或手动把仓库压缩包放到 `_hd_update\aramhex-data.zip` 再运行脚本。
- `node` 找不到：安装 Node 18+，或改 `更新数据.bat` 里的 `set "NODE=..."` 兜底路径。
- 版本号没变：删掉整个 `_hd_update` 再更新。
- 图标显示成首字/通用图标：说明这张图标没下载到（个别新海克斯暂时官方没有图标），重新运行「更新数据.bat」会补齐；不影响数据。
- 数据只统计部分对局，胜率和选择只是相关关系，不是因果；样本少的别当真。

## 数据与图标来源

- 数据：[aramhex-data](https://github.com/czgreat/aramhex-data)（CC BY-NC 4.0，非官方统计，部分对局样本）
- 备选出装：前三件来自 aramhex-data 的 `core_builds.json`（可能沿用上一期统计，页面会显示截止时间）；后三件用海斗一图流当前流派的 6 件套去重补齐，仅用于补齐组合，完整组合没有独立胜率统计
- 海克斯「提升」列：[AramMeta](https://arammeta.com/?ref=haidou-helper)（仅当前版本；按条款在页面标注 Data: AramMeta，不转载原始表）
- 鞋子对比：同样来自 AramMeta 英雄详情（前 3 双，全局口径）
- 命运之武器：AramMeta `destinyItem`（主选/备选及 lift）
- 英雄头像：CommunityDragon（Riot 官方资源 CDN）
- 海克斯图标：游戏内美术资源（经 aramgg 图标 CDN 获取；个别缺图用 haidoubang 的图标表补，仍缺则用通用图标兜底）
- 海克斯说明：aramgg 海克斯列表页；其中「重型 / 力量 / 鞭挞 / 厄运」4 条在 aramgg 缺说明，补充自 [ARAMKit](https://aramkit.cn) 公开页面（版权归 Riot Games）
- 英雄技能说明：Data Dragon 中文 `championFull.json`（被动与 Q/W/E/R 文本）
- 统计存在样本偏差，胜率与“是否选它”只是相关关系，不代表因果

## 版权、隐私与风险

- 页面是纯静态页面，不收集、不上传任何使用数据，没有统计或广告脚本。
- 公开仓库时，git 提交记录里的作者名和邮箱会一起公开；上传前先检查 `git config user.name` / `user.email`，必要时改用 GitHub noreply 邮箱并重写历史。
- 游戏图标、名称和部分文本版权归 Riot Games；本项目是非官方、非商业粉丝项目，未获 Riot 认可或授权，存在被要求下架的可能。
- 数据来自 aramhex-data、AramMeta 等第三方，按各自条款使用；本仓库只做聚合整理，不保证准确性，也不构成官方数据。
- 第三方来源、许可和素材归属详见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
- 如果权利人认为本仓库内容侵权，请联系仓库所有者删除。

## 免责

非官方工具，与 Riot Games、腾讯无关；仅个人参考使用，请勿商用或二次分发数据。
