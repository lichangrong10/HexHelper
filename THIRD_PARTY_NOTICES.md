# 第三方数据、素材与许可说明

本仓库是个人、非官方、非商业的 ARAM: Mayhem 粉丝项目，与 Riot Games、腾讯无关，也未获得 Riot Games 的认可、赞助或授权。

## 数据

- **aramhex-data**：`data/data.js` 的基础英雄/海克斯统计整理自 [czgreat/aramhex-data](https://github.com/czgreat/aramhex-data)，原项目采用 **CC BY-NC 4.0**（署名—非商业性使用 4.0 国际）。本仓库在其基础上做了字段整理、聚合和展示层加工；原始数据版权归原作者，使用请遵守非商业条款并保留署名。
- **AramMeta**：`data/ameta.js`（海克斯提升）、`data/boots.js`（鞋子对比）、`data/destiny.js`（命运之武器/定位汇总）来自 [AramMeta](https://arammeta.com/?ref=haidou-helper) 的公开聚合结果。页面和 README 均标注 `Data: AramMeta`；不转载原始明细表，仅展示聚合后的参考值。具体使用限制以 AramMeta 站点条款为准。
- **海斗一图流**：`data/builds.js` 的出装流派、出门装、技能加点等整理自 [haidou.zhishitft.cn](https://haidou.zhishitft.cn) 的公开页面。
- **海克斯说明**：`data/augment-text.js` 为游戏内海克斯效果说明的整理，来自 aramgg 公开海克斯列表页；其中「重型 / 力量 / 鞭挞 / 厄运」4 条在 aramgg 缺少说明，补充自 [ARAMKit](https://aramkit.cn) 的公开海克斯页面。版权归 Riot Games。
- **平衡改动**：`data/announcements.js` 的自动平衡条目解析自 [LoL Wiki](https://wiki.leagueoflegends.com/en-us/ARAM:_Mayhem) 的补丁页 `ARAM: Mayhem` 段落；只截取数值改动并附来源链接，具体以官方公告为准。
- **英雄技能说明**：`data/hero-skills.js` 的被动与 Q/W/E/R 文本来自 [Data Dragon](https://developer.riotgames.com/docs/lol#data-dragon) 中文 `championFull.json`，仅做截断和展示层整理，版权归 Riot Games。

统计数据是历史对局的关联结果，存在样本偏差，不代表因果，也不保证单场胜负。

## 游戏素材

- 英雄头像、海克斯图标、装备图标、技能图标、召唤师技能图标等来自 Riot Games 的游戏资源，通过 CommunityDragon、Data Dragon、aramgg、haidoubang 等渠道获取并下载到本地。
- 这些素材的版权归 Riot Games, Inc. 所有；本仓库仅用于非商业的粉丝工具展示，不主张对素材的所有权。
- 如果 Riot Games 或权利人要求，仓库所有者会删除相关素材或内容。

## 文本与乐队信息

- 乐队列表与效果整理自 [League of Legends Wiki](https://wiki.leagueoflegends.com/en-us/ARAM:_Mayhem#Headliners)，按其许可与署名要求使用；本仓库只做中文摘要。
- 中文名参考了公开攻略和社区资料；如与官方译名不一致，以官方为准。

## 字体与开源库

- **pinyin-pro**：MIT License，许可证文件见 `vendor/pinyin-pro.LICENSE.txt`。
- **MiSans**：小米开源字体，许可证见 `vendor/mi-sans/LICENSE.pdf`。
- 其他代码为本项目自己的实现。

## 隐私

- 页面是纯静态页面，不包含统计、广告或用户追踪脚本，不会收集或上传使用数据。
- GitHub 仓库的提交记录会公开作者姓名和邮箱；如需隐藏，请使用 GitHub noreply 邮箱，并注意历史提交仍可能保留旧信息。

## 免责

本项目仅供个人学习与参考，请勿用于商业用途或二次分发受版权保护的数据与素材。使用本工具产生的任何决策与后果由使用者自行承担。
