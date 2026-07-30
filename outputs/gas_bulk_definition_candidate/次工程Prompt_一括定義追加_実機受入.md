# 次工程Prompt：一括定義追加後継候補の実Google Sheets統合受入

## 対象

- 基線正本: src/character_asset_sheet_preview.gs
- 親候補: candidates/direct-add/character_asset_sheet_direct_add_candidate.gs
- 後継候補: candidates/bulk-definition/character_asset_sheet_bulk_definition_candidate.gs
- 親候補SHA-256: D24A15CE2983FB91D901D0328D85071FEB9883EF9F9F3ED49E919C402BDADDCF
- 後継候補SHA-256: 070E965D5FA35E498AAA043341503781EA71CF7F5D8CBAE3EF34E65CFAB4945B

後継候補だけに、HtmlService内蔵モーダルによるBody／Head／表情／目パチ／キャラクターの一括定義追加を実装済み。基線と親候補は変更していない。後継候補はローカル検証済みだが実Google Sheets未確認であり、正式運用版と宣言しない。

## 受入

検証用Google Sheetsのコピー1冊で、成果物「実Google Sheets受入手順.md」の6手順だけを実施する。

1. 初期セットアップまたは既存設定の読込。
2. AiへSmile1、Anger２、Cryを表情の1列貼付で一括追加。
3. 登録直後は一覧が変わらず、設定にSmile1／Anger2／Cry、Ai、✓が入ることを確認。
4. 一覧再生成で各表情が通常／Wet×目パチ1～3の6件へ展開。
5. 任意ファイル名直接追加を1件登録し、再生成で増加、使用解除で復元。
6. 簡易診断が問題なしで、RangeList TypeErrorと実行時エラーがない。

## 合否後

- PASS: 後継候補SHAを再確認し、ユーザー承認後にだけ実行用正本化する。
- FAIL: 基線と親候補には戻さず、後継候補だけを修正する。エラー文、操作、対象セクション、入力TSV、変更有無を記録する。
- SHA不一致: 自動統合せず差分監査を先に行う。

## 維持条件

- Ai正式23件、Body 5／Head 18、Default／Smile2／Sad各6、UnderWearを維持。
- 直接追加23→24→23、個別除外、初期セットアップ、データ初期化、レイアウト修復、read-only診断を維持。
- RangeList.setDataValidationは正本・モックとも0件。
- 一括追加は全件検証後、空き枠予約、最大1回の行挿入、連続範囲setValuesで保存する。
- Drive、リネーム、画像検査、PSD、CLIP STUDIOへ拡張しない。

完了報告では実機PASS/FAIL、確認した一括件数、目パチ展開数、直接追加の増減、診断結果、現在SHA、正本化可否を明記する。
