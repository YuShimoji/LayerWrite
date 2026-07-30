# 命名順序変更 readback

ローカルAPI忠実モックによる確認であり、実Google Sheetsの画面証跡ではない。

| 対象 | 変更前 | 変更後の例 | 復元 |
|---|---|---|---|
| Body | Character → Costume → Durability → UnderWear → Wet | `ADVBody_SCHOOLUNIFORM_Ai_4_UnderWear.png` | 正式名23/23一致 |
| Head | Character → HeadSet → Expression → Blink → Wet | `ADVHead_Default_Ai_SCHOOLUNIFORM_1.png` | 正式名23/23一致 |
| 直接追加 | 固定名 | `ADVFixed_Ai_Special.png`のまま | 変更なし |

- ADVBody／ADVHeadは先頭固定、.pngは末尾固定、区切りはアンダースコア。
- 各可変要素は1回だけ。順番重複、欠番、未登録トークンは一覧生成前に停止する。
- 命名順変更後も構造化差分キーは完全一致した。
- 旧順序の除外名は推測更新せず、簡易診断で「現在の定義から生成されない」と検出した。
