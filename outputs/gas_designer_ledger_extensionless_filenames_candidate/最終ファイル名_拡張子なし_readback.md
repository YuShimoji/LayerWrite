# 最終ファイル名 拡張子なしreadback

通常生成名と「最終ファイル名」列の数式から`.png`の付加を除去した。ローカルAPI忠実モックによる結果であり、実Google Sheetsは未確認。

| 確認 | 結果 |
|---|---:|
| Ai初期名 | 23件、.png末尾0件 |
| 本番seed論理名 | 2430件、.png末尾0件 |
| Ai／Rena／Narumi一覧 | 各810件、表示上の.png末尾0件 |
| 最終名数式 | 2430件、.pngリテラル0件 |
| 旧.png付き直接追加 | 読取時に拡張子なしへ正規化 |
| 旧.png付き除外 | 拡張子なし生成名へ引き続き一致 |
| .jpg等の別拡張子 | 拒否 |

例：`ADVHead_Ai_SCHOOLUNIFORM_Default_1.png`から`ADVHead_Ai_SCHOOLUNIFORM_Default_1`へ変更した。Body／Headの要素順、件数、直接追加・除外の意味は変更していない。
