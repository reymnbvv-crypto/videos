> 【臨時文件】本檔案與所屬 `workspace/007-f1-2025-title-race/` 資料夾（含 `assets/`）僅供本支影片討論與製作追蹤使用，待使用者明確確認影片完成後即整份刪除。

# 影片製作計畫：007-f1-2025-title-race — F1 2025 賽季史詩爭冠積分演變

## 1. 基本規格（草案・待討論拍板）
- **影片 ID**：`007-f1-2025-title-race`
- **目前狀態**：`討論中`
- **畫面比例與時長**：`9:16`（`1080×1920`，`60fps`）· 時長待定（建議 `50–60s` 史詩精華版）
- **美學主題**：`cinema-dark` 基底＋夜賽賽道／F1 Telemetry 客製視覺語言（待確認）
- **人聲配音**：`無`（純視覺＋動態積分圖表＋賽事事件字卡＋史詩音樂與賽車音效）
- **背景音樂（BGM）**：預計於 `library/bgm/` 擴充全新「史詩競速交響」原創曲目（曲風與結構待討論拍板）

## 2. 進度追蹤
- [ ] 主題定位、時長、焦點範圍與分鏡結構定案
- [ ] BGM 曲庫擴充方向定案並完成離線雙引擎作曲入庫（`library/bgm/`）
- [ ] 賽車／決戰專屬程式合成音效擴充評估（`engine/audio.js`，視需求）
- [ ] 查證並建置 2025 F1 全 24 站精確積分 CSV 數據檔（`videos/007-f1-2025-title-race/assets/`）
- [ ] 外部素材清點（若決定搭配實景照片，經 `upload/` 整理；若採純向量數據動效則無需外部圖片）
- [ ] 實作 `videos/007-f1-2025-title-race/video.js`、`meta.json`、`subtitles.json` 並註冊 `videos/manifest.json`
- [ ] 通過 `scripts/verify.py --video 007-f1-2025-title-race` 零錯誤與 Contact Sheet 視覺自檢
- [ ] 使用者最終驗收確認 → 刪除 `workspace/007-f1-2025-title-race/`、建立 `videos/007-f1-2025-title-race/README.md` 並清理 `PROGRESS.md` 導航

## 3. 已查證之 2025 F1 賽季核心史實（來源：Formula1.com／Wikipedia）
- **終局車手榜**：
  1. **Lando Norris（McLaren #4）**：**423 分**，7 勝 → 生涯首座世界冠軍（僅領先 2 分！）
  2. **Max Verstappen（Red Bull #1）**：**421 分**，8 勝（全季最多勝，收官 3 連勝）→ 從荷蘭站後落後 **104 分**狂追至僅差 2 分
  3. **Oscar Piastri（McLaren #81）**：**410 分**，7 勝 → 曾連續領跑 **15 站**（R5–R19），荷蘭站後領先隊友 34 分、領先 Max 104 分
  4. **George Russell（Mercedes）**：319 分（2 勝：加拿大、新加坡）
  5. **Charles Leclerc（Ferrari）**：242 分；**Lewis Hamilton（Ferrari）**：156 分；**Kimi Antonelli（Mercedes 新人）**：150 分
- **終局車隊榜**：McLaren **833 分**（提前 6 站於新加坡衛冕，隊史第 10 冠）｜Mercedes 469｜Red Bull 451｜Ferrari 398
- **核心轉折事件軸**：
  - **R1 澳洲**：雨戰混戰，Norris 奪勝（25 分）終結 Verstappen 自 2022 西班牙站起連霸榜首紀錄；Piastri 滑出草皮僅 P9（2 分）。
  - **R2–R5 中國→沙烏地**：Piastri 反彈連奪巴林、沙烏地，第 5 站登頂榜首，展開連續 15 站領跑；同期中國站 Ferrari 衝刺奪冠後正賽雙車 DSQ、Red Bull 換將（Tsunoda 接替 Lawson）。
  - **R10 加拿大**：木瓜內戰爆發！第 67 圈 Norris 追撞隊友 Piastri 退賽，Piastri 領先拉大至 +22 分。
  - **R12 英國銀石**：Norris 主場首勝（Piastri 安全車前違規罰 10 秒）；賽後 Red Bull 領隊 Christian Horner 結束 20 年任期離職。
  - **R15 荷蘭贊德沃特（最大分水嶺）**：Piastri 奪生涯首座大滿貫（309 分）；Norris 第 65 圈漏油冒煙退賽（275 分，-34）；Verstappen 雖獲 P2 仍落後高達 **-104 分**（205 分）。
  - **R16–R19 蒙札→巴庫→新加坡→奧斯汀**：Verstappen 蒙札大勝反攻；R17 巴庫 Piastri 排位撞牆＋正賽起跑搶跑後第 1 圈撞牆 DNF；R18 新加坡 McLaren 提前衛冕車隊冠；R19 奧斯汀衝刺賽雙麥拉倫第 1 彎出局，Verstappen 衝刺＋正賽全拿，分差急縮至 -40 分。
  - **R20 墨西哥 & R21 巴西**：R20 Norris 領先 30 秒大勝，以 1 分差重奪榜首；R21 巴西 Norris 雙冠拉開 +24 分，Verstappen Q1 出局從維修區起跑狂飆奪 P3 保命。
  - **R22 拉斯維加斯（核彈轉折）**：Verstappen 奪冠；原居 P2/P4 的 Norris 與 Piastri 因底板磨耗低於 9mm **雙雙遭 FIA 取消資格（Double DSQ）**，Verstappen 積分追平 Piastri（366 分），距 Norris（390 分）僅 24 分。
  - **R23 卡達**：第 7 圈安全車出動，McLaren 策略大失誤未進站，Verstappen 奪生涯第 70 勝反超 Piastri 升第 2，分差逼近至 **-12 分**。
  - **R24 阿布達比終戰**：自 2010 年來首度三強決戰最終站（408 vs 396 vs 392）；Verstappen 桿位奪第 8 勝、Piastri P2，Norris 頂住壓力死守關鍵 P3 頒獎台，以 **423 vs 421（+2 分）** 加冕！

## 4. 外部素材清點（`assets/`）
- 目前無（待確認採純程式碼 Telemetry／向量動效，或另行由 `upload/` 放入實景圖）。

## 5. 分鏡與視覺構想草案（建議 55–60s・6 幕）
| 分鏡 (`chapter`) | 畫面構想與動態重點 | 字幕／事件字卡重點 | 預計秒數 |
| :--- | :--- | :--- | :--- |
| `01-lights-out` | 五盞紅燈逐一亮起熄滅＋引擎光軌衝刺；三強戰車代表色匯聚、揭示「24 站・15 年首度三強終戰・僅差 2 分」懸念 | 2025 F1｜一場寫進歷史的三強爭冠戰 | 0–6s |
| `02-papaya-rise` | R1–R10 動態積分曲線推進；Norris 雨戰破冰 → Piastri R5 登頂領跑 → R10 加拿大木瓜內戰碰撞震動特效 | 澳洲雨戰揭幕 → Piastri 登頂 → 加拿大內戰碰撞 | 6–16s |
| `03-zandvoort-abyss` | R11–R15 推進至荷蘭分水嶺；曲線定格放大：Piastri 309 大滿貫、Norris 爆缸白煙 (-34)、Verstappen 落入 **-104 分絕壁** | 荷蘭站分水嶺：看似塵埃落定的 104 分鴻溝 | 16–25s |
| `04-comeback-begins` | R16–R21 切換高張力追擊模式；巴庫 Piastri DNF 紅警、奧斯汀雙麥出局、墨西哥 Norris 1 分反超、巴西 Max 維修區殺上 P3 速度線 | 巴庫失誤、奧斯汀混戰，四屆冠軍展開絕地反撲 | 25–37s |
| `05-double-shock` | R22–R23 史詩轉折爆發：拉斯維加斯 **DOUBLE DSQ** 紅色掃描印章（積分條瞬間縮回）＋卡達安全車策略失誤，差距驟縮 `-104 → -24 → -12` | 賭城雙車失格、卡達策略失算：分差只剩 12 分 | 37–47s |
| `06-abu-dhabi-crown` | R24 阿布達比終戰方格旗衝線；三條積分柱最後決戰定格 `423 / 421 / 410`，史詩總結三強銘文收尾 | 8 勝追擊、15 站領跑，最終 2 分定江山：Norris 首冠 | 47–58s |

## 6. 討論決策紀錄
- 2026-11-30：建立製作計畫工作區，完成 2025 F1 賽季完整官方史實查證並擬定初版討論方案（時長、焦點、視覺風格、BGM 曲庫擴充方案），待與使用者逐項討論拍板。
