# migration rollback readback

| 疑似障害段階 | 正式名復元 | 正式内容復元 | 退避を表示・前面化 | 失敗隔離数 |
|---|---|---|---|---:|
| after-backup | OK | OK | OK | 0 |
| temporary-settings | OK | OK | OK | 1 |
| temporary-guide-draw | OK | OK | OK | 2 |
| temporary-guide | OK | OK | OK | 2 |
| temporary-lists | OK | OK | OK | 5 |
| name-switch | OK | OK | OK | 5 |

退避後、一時設定構築、一覧生成、正式名切替の各段階で、元の設定・使い方・命名ルール・差分確認・Ai一覧の名前、内容、表示状態を直接比較した。部分移行状態は残していない。
