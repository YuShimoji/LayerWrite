# LayerWrite 引き継ぎ

更新日: 2026-07-31

## 現在地

実API互換版の基線と全親候補を変更せず保存しています。最新候補では、素材リストの通常生成名と数式表示から`.png`付加を除去し、初期状態から拡張子なしの最終名を出力します。親のRangeList一括整形、本番seed、migration、recovery UX、表示調整、命名要素、差分、一覧件数は変更していません。

| 対象 | SHA-256 | 判定 |
|---|---|---|
| `src/character_asset_sheet_preview.gs` | `67E9C2EF818C9D1A3ABF472F7A667A037FE70375D1F42E81FF2B6ED95759619B` | 実機受入中の基線 |
| `tests/test_and_render.cjs` | `79DA9F6275EF67FF9783956682A048818121E90267B9FDCDE5D3F2B2238F76C4` | 基線モック |
| `candidates/direct-add/character_asset_sheet_direct_add_candidate.gs` | `D24A15CE2983FB91D901D0328D85071FEB9883EF9F9F3ED49E919C402BDADDCF` | 次候補、実機未確認 |
| `tests/test_and_render_direct_add_candidate.cjs` | `6885443A6201D96069EDF0EEDDA8C6283AEEB5267CFE54C0DA5718417C7E0378` | 次候補モック、115項目合格 |
| `candidates/bulk-definition/character_asset_sheet_bulk_definition_candidate.gs` | `070E965D5FA35E498AAA043341503781EA71CF7F5D8CBAE3EF34E65CFAB4945B` | 一括定義追加の後継候補、実機未確認 |
| `tests/test_and_render_bulk_definition_candidate.cjs` | `E42185D48BADA9DF5F8F007F2E567BFDB1B19B5DD46DF8362651610F45408446` | 後継候補モック、135項目合格 |
| `candidates/idempotent-bulk/character_asset_sheet_idempotent_bulk_candidate.gs` | `71874DCA9C1AF58266FAE1B836B57D80FA09BEE7E9AE9F192759AC3DA88FD42E` | 冪等一括登録の最新後継候補、実機未確認 |
| `tests/test_and_render_idempotent_bulk_candidate.cjs` | `9D892952ABBC9D770B1EE1933BEF07736D99E445AD3F8E3F9B9C237CDD4C50EC` | focused 46/46合格 |
| `candidates/designer-ledger/character_asset_sheet_designer_ledger_candidate.gs` | `4599A8D91B4254CB3A7BAB65D1A0EAB861775E01BC379B6997E971FFA4B8BBF0` | デザイナー引渡し用の最新候補、実機未確認 |
| `tests/test_and_render_designer_ledger_candidate.cjs` | `97676CDE2FB0F926B1D83E5DD3AF2280F7FF47120DA1806A1438A9893322D9AE` | focused 71/71合格 |
| `candidates/designer-ledger-production-seed/character_asset_sheet_designer_ledger_production_seed_candidate.gs` | `C1A69E8C8921CAEB8B9E98FB763CFA2A375C9E2C331EED02B66912989AD1BB12` | 本番seed入りの分離後継候補、実Google Sheets未確認 |
| `tests/test_and_render_designer_ledger_production_seed_candidate.cjs` | `58917859F9CD27DA4292EEE619B741C9C171CF27CF7E82A0FB1D08DBD4E990D5` | 親回帰181/181＋本番seed 40/40、focused 111/111合格 |
| `candidates/designer-ledger-production-seed-migration/character_asset_sheet_designer_ledger_production_seed_migration_candidate.gs` | `70A5B3E1CC22224DD9EBA7CB58B943127DA3C7A673A0971C4E9A976C13AD7F87` | 既存台帳を非破壊移行する分離後継候補、実Google Sheets未確認 |
| `tests/test_and_render_designer_ledger_production_seed_migration_candidate.cjs` | `61B81A22E7F690850E92D27414F74B45F658D896844FC124E80A79ABC765B255` | 親回帰181/181＋本番seed 40/40＋schema migration 28/28、合計249/249 |
| `candidates/designer-ledger-recovery-ux/character_asset_sheet_designer_ledger_recovery_ux_candidate.gs` | `F5BF8F83256C874C3E3F5CF0602D92FBB94EB08CEF6D7C4C6949943E86095CA6` | recovery UXの分離後継候補、実Google Sheets未確認 |
| `tests/test_and_render_designer_ledger_recovery_ux_candidate.cjs` | `14A0E6B19A95CF85B3C4BC7CD17E38F70FEB434028ADF752EE5DC185E73A902A` | 既存249/249＋recovery UX 16/16、合計265/265 |
| `candidates/designer-ledger-migration-merge-fix/character_asset_sheet_designer_ledger_migration_merge_fix_candidate.gs` | `5DA1A3317CFCBD24D70B627743F3729D814D3ED9B4D37B95F6EDBA5A7A9CFDB1` | migration結合修正の親候補、不変 |
| `candidates/designer-ledger-display-polish/character_asset_sheet_designer_ledger_display_polish_candidate.gs` | `8A0EC71CD2C033A3F4D7F2C5A77AA415B9AE0125A41E29B82FFFA651C954B856` | display polishの最新分離後継候補、実Google Sheets未確認・正本未統合 |
| `tests/test_and_render_designer_ledger_display_polish_candidate.cjs` | `14C15641C5DF46F9D13F594ACFAF22069039F7173886AA21E4CF900D87DE5CBF` | 既存285/285＋display polish 24/24、合計309/309 |
| `candidates/designer-ledger-batch-formatting/character_asset_sheet_designer_ledger_batch_formatting_candidate.gs` | `AB0CF7E55C5063C304ADC22DAA06B0AE0D2DA26F3BAB69F6D54EC8B143F16E3C` | 設定表一括描画の最新分離後継候補、実Google Sheets未確認・正本未統合 |
| `tests/test_and_render_designer_ledger_batch_formatting_candidate.cjs` | `8D9A75FA7C88364640461630FA3DC0BDADD11EF353E8296542EAF7D68CE70AA1` | 既存309/309＋一括描画10/10、合計319/319 |
| `candidates/designer-ledger-range-list-formatting/character_asset_sheet_designer_ledger_range_list_formatting_candidate.gs` | `C7076B202191481D8077246A893BE5227B2282DAADD98660176CB9B54F37E4BB` | 生成表示シートRangeList一括整形の最新分離後継候補、実Google Sheets未確認・正本未統合 |
| `tests/test_and_render_designer_ledger_range_list_formatting_candidate.cjs` | `5B08ABB863A312FD7EE9ED435703B1A70DB502DE948A13996C18D5FBEDA52FFA` | 既存319/319＋RangeList一括整形10/10、合計329/329 |
| `candidates/designer-ledger-extensionless-filenames/character_asset_sheet_designer_ledger_extensionless_filenames_candidate.gs` | `69F339EAB6C02FF8B120B0C96E061A4D98DE8B2600E773223DB24D5EE736D223` | 拡張子なし最終名の最新分離後継候補、実Google Sheets未確認・正本未統合 |
| `tests/test_and_render_designer_ledger_extensionless_filenames_candidate.cjs` | `6148B635A831C5DC5A96C41FBBAC529A5E677238BA12C05307A7DCEEDEF8DFB5` | 既存329/329＋拡張子なし10/10、合計339/339 |

基線は候補開発の開始時と終了時でSHA-256が一致しており、変更されていません。

## 最終ファイル名の拡張子なし候補

通常生成と素材リストH列の数式は、`ADVBody_...`／`ADVHead_...`の末尾に`.png`を付けません。初期セットアップ、一覧再生成、命名順序変更、本番seed移行のいずれでも同じ契約です。

| 対象 | 新しい扱い | 互換性 |
|---|---|---|
| 通常生成名 | 拡張子なし | 3人各810件、合計2,430件は不変 |
| 最終名数式 | `TEXTJOIN`の結果だけを表示 | `.png`リテラル0件 |
| 新しい直接追加 | 拡張子なしで保存・表示 | `.png`付き入力は保存時に外す |
| 既存の直接追加・除外 | 読取時に`.png`末尾を外して照合 | 旧個別対応の意味を維持 |
| `.jpg`等 | 拒否 | 禁止文字・空欄検査も維持 |

339/339のローカル検証で、初期23件、本番2,430件、3一覧の表示値・数式とも`.png`末尾0件を確認しました。ローカル画像も崩れなしですが、実Google Sheetsは未確認です。

## 生成表示シートのRangeList一括整形候補

前候補は設定データ範囲をまとめた一方、表示シートの見出しや説明表を作る`mergeAndStyle_`に、背景、文字、配置、折返し、罫線の表示ブロック単位呼び出しが残っていました。最新候補は生成シート内の同一書式範囲を収集し、描画の最後に`RangeList`で一括適用します。値、結合、色、表示内容、行列構造は不変です。

| 初期セットアップのサービス操作 | 前候補 | 最新候補 | 変化 |
|---|---:|---:|---:|
| 全操作 | 4,333 | 3,675 | 15.2%減 |
| 背景 | 184 | 74 | 59.8%減 |
| 文字・配置・折返し | 1,082 | 434 | 59.9%減 |
| 罫線 | 174 | 65 | 62.6%減 |
| 値 | 179 | 179 | 不変 |
| 結合 | 934 | 934 | 不変 |

329/329のローカル検証、全管理シートの結合交差0、Ai／Rena／Narumi各810件、合計2,430件を確認しました。値179回と結合934回は整形ではなく、既存表示と原子性を維持するため順次処理のままです。実Google Sheetsの所要時間は未確認なので、次は空の検証用コピーで初期セットアップを1回だけ実行し、開始から完了までを計測してください。

## 初期セットアップ設定表の一括描画候補

`設定`データ部の値、背景色、文字色、配置、罫線を、セルごとの連続呼び出しからセクション単位の範囲書込へ変更しました。同じ本番seedを使うローカル互換モックでは、初期セットアップ全体のサービス操作が11,152回から4,333回へ61.1%減り、背景色・値・罫線・その他書式はそれぞれ80%以上減りました。

| 描画要素 | 変更前 | 変更後 | 契約 |
|---|---:|---:|---|
| 全サービス操作 | 11,152 | 4,333 | 61.1%減 |
| 背景色 | 943 | 184 | 80.5%減 |
| 値 | 938 | 179 | 80.9%減 |
| 罫線 | 933 | 174 | 81.4%減 |
| その他書式 | 5,630 | 1,082 | 80.8%減 |
| 結合 | 934 | 934 | 表示構造維持 |

結合はRange互換API上で個別のままです。319/319のローカル検証と診断画像は合格していますが、実Google Sheetsの所要時間は未確認です。次は空の検証用コピーで初期セットアップを1回実行し、開始から完了までを計測してください。

## デザイナー引渡し用の最新候補

通常表示する管理対象を `使い方`、`設定`、`命名ルール`、`差分確認`、`素材リスト_{Character}` に整理しました。無関係な既存シートは非表示化せず保全し、F個別対応、退避、旧一覧、失敗隔離は従来どおり通常操作から隠します。

| 追加・変更 | 制作フローへの効果 | ローカル結果 |
|---|---|---|
| Body／Head命名順序 | 黄色セルの1～5で可変要素だけを並べ替え、再生成時に反映 | 順序変更・復元・直接追加固定・古い除外名診断を確認 |
| 構造化差分 | 命名文字列ではなく定義キーで共通・固有・不足・OFFを比較 | ●／◆／×／–、2×2ブロック、動的キャラ列、詳細フィルターを確認 |
| 185件一括描画 | 素材ごとのセル操作を廃止し、値・数式・書式を一括適用 | 親18,268呼出し相当から172へ削減。値13、数式6、書式109は23件／185件で同数 |
| `使い方` | 初見の担当者が外部説明なしで定義登録からコピーまで辿れる | 4ステップ、用途別9手順、復旧、シート役割、特記事項を視覚分離 |

Ai初期23件、30表情時185件、冪等初回新規27／既存3、再実行既存30、直接追加23→24→23、個別除外、read-only診断、RangeList契約を維持しています。差分上段は表示名中心、内部構成キーは詳細一覧に保持し、ローカルのfocused検証は71/71合格です。

証跡は `outputs/gas_designer_ledger_candidate/` にあります。視覚証跡はすべてローカル診断用で、実Google Sheetsの画面証拠ではありません。

## 本番seed入り後継候補

空のGoogle Sheetsで初期セットアップを実行したときだけ、愛／怜奈／なるみを使用ONにし、本番マスターを構築します。既存の`設定`または`設定_案`を検出した場合は、従来どおり変更前に停止します。親候補や過去候補、実行用正本は変更していません。

| 初期データ・生成境界 | 本番seedの結果 | 制作フローへの意味 |
|---|---:|---|
| キャラクター | 3人、全員ON、編集対象Ai | 初回から3人分を別一覧として生成 |
| 表情 | ユニーク30、定義66、各22、3人共通16 | Wet表情を重複登録せずHead状態で展開 |
| 衣装 | ユニーク19、キャラ衣装27、各9 | 共通4・各固有5を定義上の不足候補として比較 |
| Wet | 3衣装×3人＝9組 | SCHOOLUNIFORM／NAKED／UNDERWEARだけをWet化 |
| Body | 各18、合計54 | 制服は耐久1～4の乾燥／Wet、UnderWear属性あり |
| 論理Head | 各792、合計2,376 | 12 Head状態×22表情×目パチ3 |
| 論理総数 | 各810、合計2,430 | 実際に必要な別ファイル名 |
| 物理Head制作 | 各660、合計1,980 | NAKED／UNDERWEARを乾燥・Wet別に共有 |
| 物理制作総数 | 2,034 | Body 54＋物理Head 1,980 |
| 参照共有差分 | 396 | 欠落ではなく別論理名。共有キーはファイル名へ入れない |

`UNDERWEAR`は衣装コード、`UnderWear`はSCHOOLUNIFORMの命名属性として分離しました。AiのSmugにある元資料の`※`は意味を推測せず使用ON、NarumiのNEGLIGEEは「保留・不要」を受けてWetなしです。全角`Anger２`は`Anger2`へ正規化し、日本語名が資料にない表情は出力コードを表示名にしています。

親のlegacy minimal 23件とperformance 185件は初期値ではなく独立fixtureとして維持しています。親回帰181/181と本番seed専用40/40、合わせて221/221がローカルで合格し、focusedは111/111です。各810件一覧は値13回・数式6回・行列構造変更0の範囲単位描画で、ローカル中央値は実Google Sheets速度の保証には使用しません。

証跡は `outputs/gas_designer_ledger_production_seed_candidate/` にあります。主要成果物は`verification.json`、`本番seed_件数内訳.json`、`参照共有_論理物理件数_readback.md`、`本番seed_データ正規化_readback.md`、3枚のローカル診断画像、`実Google Sheets_最終受入手順.md`です。

## schema migration後継候補

空台帳の「初期セットアップ」と、旧版・既存台帳の「本番初期値へ移行」を分離しました。設定シートにはDeveloper Metadataとして`designer_ledger_schema_version=production_seed_v1`を保存します。legacy minimal、designer-ledger、production-seed、unknown／破損を識別し、unknown／破損では退避後に推測移行しません。

移行はDocument Lock、同一スプレッドシート内退避、非表示一時設定、内部診断、件数検証、一時一覧生成、正式名切替の順で実行します。退避後・一時設定・一覧生成・正式名切替の4段階へ疑似障害を入れ、正式な設定・使い方・命名ルール・差分確認・素材リストの名前、内容、表示状態が戻ることを確認しました。

| 移行・復旧経路 | 対象 | 保証した結果 |
|---|---|---|
| 初期セットアップ | 管理対象シートがない空台帳 | 3人ON、3一覧、本番seedを新規作成 |
| 本番初期値へ移行 | legacy minimal／designer-ledger | 退避、動的容量、既存OFF・直接追加・除外・カスタム定義・命名順を保持 |
| 設定データを本番初期状態へ戻す | production-seed schema | 退避後、直接追加・除外を保持するか初期化するかを通常ボタンで選択 |
| 設定レイアウトを修復 | production-seed schemaのみ | 不足行、書式、結合、入力規則、非表示状態を修復。旧schemaは変更0で移行へ誘導 |

親候補相当の旧設定ではRena／Narumiが既存OFFのため、移行で無断ONに戻さずAi一覧だけを生成します。空台帳のfresh setupでは3人とも本番seedの新規値としてONです。同じproduction-seed版への再移行は新規0、補完0、値変更0、行挿入0、一覧再描画0でした。

原資料から直接確定する3人・表情30／66・衣装19／27・Wet 9と、生成規則から導くBody 54・Head 2,376・論理2,430・物理2,034・共有396を分けて記録しています。生成規則自体は変更していません。

証跡は `outputs/gas_designer_ledger_production_seed_migration_candidate/` にあります。`全検証結果.json`、`schema_migration_verification.json`、移行・競合・rollback・カスタム保持・権威境界のreadback、3枚のローカル診断画像、`実Google Sheets_schema migration受入手順.md`を含みます。ローカル証跡を実Google Sheets確認済みとは扱いません。

## recovery UX後継候補

schema migration、rollback、本番seed、命名・差分・参照共有のロジックは変更せず、復旧入口だけを局所修正しました。

| 操作 | 対象 | 変更後の安全境界 |
|---|---|---|
| 設定を本番初期状態へ戻す（個別対応を保持） | production schema | OK／キャンセルのみ。直接追加・除外を保持し、カスタム定義は本番seedへ戻す。退避を作り、一覧は自動削除・自動再生成しない |
| 設定を完全初期化（個別対応も削除） | production schema | 「完全初期化」の完全一致が必要。直接追加・除外・カスタム定義を初期化し、退避を作る。誤入力・キャンセル・閉じるは変更0 |
| 設定レイアウトを修復 | production schema | 従来どおり書式、結合、入力規則、不足行、上部UI、非表示状態を修復 |
| 設定レイアウトを修復 | legacy／designer-ledger | 確認、退避、描画、行追加へ進まず、例外0・変更0で「本番初期値へ移行」を案内 |

原資料から直接確定する表情30、キャラクター別表情定義66、衣装19、キャラクター・衣装27、Wet 9と、現在の生成規則から導くBody 54、Head 2,376、論理2,430、物理2,034、Head共有396を分けて記録しています。生成規則と本番seedは変更していません。

ローカル検証は既存249/249と追加16/16、合計265/265です。保持resetは直接追加・除外2件を保持し、完全初期化は個別対応0件・カスタム定義0件へ戻りました。完全初期化の誤入力・キャンセル・閉じるは退避0・変更0、旧schema修復案内はmutation 0・退避0・例外0でした。

証跡は `outputs/gas_designer_ledger_recovery_ux_candidate/` にあります。`全検証結果.json`、4本のrecovery readback、更新後の使い方画像、`実Google Sheets_最終受入手順.md`を含みます。

## migration merge fix後継候補

recovery UX候補のmigration、本番seed、命名、差分、参照共有、2種類のresetとschema別repairの意味論は変えず、「使い方」のtemporary-buildで起きた結合範囲衝突だけを後継候補へ分離修正しました。

| 比較点 | 衝突した旧計画 | migration merge fix |
|---|---|---|
| 用途別手引き | 13件目が55～57行 | 項目数×3行から終了行を計算 |
| シートの役割 | 57行固定で用途末尾と重複 | 用途終了＋3行から開始 |
| 重要な注意 | 固定位置 | シートの役割終了＋3行から開始 |
| 結合検査 | 寛容なモックが部分交差を許容 | 描画計画時と結合直前に非同一交差を拒否 |
| temporary-build | 例外前の一時使い方が表示され得る | 完成・診断終了まで非表示 |

修正前の`A55:B57`／`C55:F57`／`G55:H57`と`A57:H58`は交差3件として厳格モックで例外になりました。修正後は13用途で用途終了57・役割開始60・注意開始72、14用途で60・63・75、12用途で54・57・69へ追従します。「使い方」を含む生成管理7シートの非同一結合交差は0件です。

使い方描画途中と描画完了直後の疑似障害では、正式設定・素材リスト・直接追加・除外・正式名切替が不変でした。今回作成した一時2枚だけを非表示で隔離し、過去の失敗一時シート、退避、無関係シートは保持しました。同じ移行の再実行は既存契約どおり変更0で安全停止します。

親265/265と今回focused 20/20、合計285/285がローカル実Google Sheets互換モックで合格しています。親recovery UX GASのSHA-256は`F5BF8F83256C874C3E3F5CF0602D92FBB94EB08CEF6D7C4C6949943E86095CA6`のままです。後継GASは`5DA1A3317CFCBD24D70B627743F3729D814D3ED9B4D37B95F6EDBA5A7A9CFDB1`、検証コードは`C249E328ECFD54B2DD01017A88514F8DFD66F3903A45C84E65CBA448230DE703`です。

証跡は`outputs/gas_designer_ledger_migration_merge_fix_candidate/`にあります。`migration_merge_fix_verification.json`、結合衝突・動的行計算・temporary-build原子性・本番seed回帰のreadback、実機受入手順、次工程へ渡す単一Promptを含みます。実Google Sheetsは未操作・未確認で、正式正本にも未統合です。

## display polish後継候補

migration、本番seed、命名、差分判定、参照共有、recovery UXの意味論は維持し、利用者向け表示と安全な反映入口を調整しました。

| 調整点 | 実装後 | 実務上の効果 |
|---|---|---|
| 「使い方」の文言 | 基本操作／操作一覧／シート構成／運用上の注意、4つの短い操作文へ置換 | 機械生成的な誘導語を減らし、「最終ファイル名」列を使う手順を先に読める |
| 差分確認の列契約 | 左A～E、右H～L。Ai／Rena／Narumiは左右とも各150px | Body・Head・表情でキャラクター列が均等になり、下段集計の描画に影響されない |
| 表示シートを更新 | 非表示一時「使い方」「差分確認」を完成・診断してから原子的に切替 | 本番seed再投入、migration、reset、退避なしで既存台帳へ表示だけを反映できる |
| migration結合検査 | 結合ごとの`getMergedRanges()`をメモリ上の計画検査へ変更し、完成後監査を維持 | AiのみONの旧台帳fixtureで読取リスク895回からシート単位5回へ縮小 |

表示更新の成功時は設定・定義・使用ON/OFF・直接追加・除外・命名ルール・素材リスト・無関係シート・退避枚数が変更0でした。正式名切替時の疑似障害では旧「使い方」「差分確認」を復元し、legacy schemaは変更0で移行へ案内しました。

親285/285と今回focused 24/24、合計309/309がローカル実Google Sheets互換モックで合格しています。新しい4枚のローカル画像では、文言置換、Ai／Rena／Narumiの均等幅、2×2配置、表示名・判定の折り返しを目視しました。実Google Sheetsの所要時間と列幅の実効表示は未確認です。

証跡は`outputs/gas_designer_ledger_display_polish_candidate/`にあります。`display_polish_verification.json`、文言・列グリッド・表示更新不変範囲・migration結合検査性能のreadback、4枚の視覚証跡、実機受入手順、次工程へ渡す単一Promptを含みます。

全候補・検証・成果物はfeature branch `codex/designer-ledger-display-polish-candidate`へ反映した。実装commitは`fdddd4fc0ebb99e90f60c69df04e1ca658a9b8a8`。既定branch`master`への直接push、PR、repository設定変更、正式正本化、実Google Sheets操作は行っていない。最終の文書commitとremote parityは完了報告のSHAを正とする。

## 基線に含まれる完成済み範囲

- 正式シート名は `設定` と `素材リスト_{キャラクターコード}`。
- 一覧は常に1素材1行。
- AiはBody 5件／Head 18件／合計23件。
- HeadはDefault／Smile2／Sadが各6件。
- `UnderWear`が正式トークン。
- キャラクター別一覧、無効キャラクターの非表示・再利用。
- キャラクター定義複製、定義行の空き枠再利用／満杯時2行挿入。
- 個別除外。
- read-only簡易診断。
- データ初期化とレイアウト修復の責務分離。
- 空シートからの初期セットアップ。
- Range／RangeListの実API互換。RangeListに`setDataValidation()`はない。

## 親候補で追加した範囲

- 「素材管理 → 個別対応 → 任意ファイル名を1件追加」。
- 編集対象キャラクターをM5から取得し、未選択・すべて・未登録なら変更前停止。
- F個別対応へ `直接追加 / 完成ファイル名 / キャラクター / 使用` を保存。
- 登録直後は一覧を自動再生成しない。
- 再生成で種別「個別追加」の1行を対象キャラクターへ追加。
- 中間列は`—`、最終ファイル名は入力値と完全一致、生成式なし。
- Body／Head／個別追加／合計を区別。
- 使用解除で消え、再有効化で復元。
- 空欄、禁止文字、改行、非PNG、生成名との完全一致、使用中直接追加との完全一致、標準形式の別キャラクター名を拒否。
- 類似名は許可。
- 直接追加と個別除外の同名矛盾を診断。

Fは既存4論理列を維持しています。従来の`replacement`列は、除外行では備考、直接追加行では対象キャラクターコードとして扱います。既存除外データを移動・削除しません。

## 後継候補で追加した範囲

- メニューを「定義を追加」へ整理し、Body／Head／表情／目パチ／キャラクターをまとめて追加できる。
- GAS内蔵のHtmlServiceモーダルへ複数行TSVを貼り付ける。別HTMLファイルは不要。
- 表情はTSVに加えて1列のコード一覧を貼り付けられ、参照名と出力コードを同じ値で完成させる。
- 全角英数字はNFKCで正規化する。提供された`Anger２`は`Anger2`として保存する。
- 全入力を先に検証し、不正行・バッチ内重複・既存使用中定義との重複が1件でもあれば変更0件で停止する。
- 空き枠をまとめて予約し、不足行は一度だけ挿入、連続範囲ごとに一度の`setValues()`で書き込む。
- 保存途中に失敗した場合は、追加値・挿入行・入力規則・結合・表示状態をロールバックする。
- 旧1件追加関数は互換用として内部に残すが、通常メニューには表示しない。
- 登録直後には一覧を再生成せず、内容確認後に既存の再生成操作で反映する。

## 最新後継候補で変更した意味論

- 論理キーは、表情＝キャラクター＋出力コード、Body＝キャラクター＋衣装コード＋耐久＋下着＋Wet、Head＝キャラクター＋Headセット＋Wet、目パチ＝出力番号、キャラクター＝出力コード。
- 完全一致・使用中は「既存」として変更せず成功する。
- 完全一致・未使用は同じ行の使用だけをONにし、「再有効化」とする。
- 安定キーが一意に一致する休眠行は、既存の非空値を保持しながら不足値を補完する。
- 非空値の矛盾、同じキーの複数行、一意に選べない休眠行だけを原子的停止条件にする。
- 1列表情の既存参照名は保持し、新規だけ参照名＝コードとする。
- 成功表示は入力／新規／再有効化／補完／既存／エラーの内訳を返す。
- 使用OFFキャラクターとHead定義0を通知し、「定義は入ったが依頼用ボードへ何も出ない」状態を案内する。

提供された30件はAiへそのまま適用できる。初回は新規27／既存3、同じ入力の再実行は新規0／既存30でシート変更0。Rena／Narumiにも同じ30件を適用でき、Aiへ混入しない。

## ローカル結果

- 後継候補の回帰135/135合格。
- Ai 23 → 直接追加有効24 → 無効23 → 再有効24。
- Ai正式名23/23、Body 5、Head 18を維持。
- Rena直接追加1件、Ai混入0件。
- `UnderWear` 5件、`Underwear` 0件。
- 直接追加後の簡易診断は問題なし・read-only。
- RangeList.setDataValidationはGAS 0件、モック実装0件。負例はTypeError。
- 直接追加の空きF枠登録は5セル変更、背景・罫線・結合・全シートclearは0回。
- 初期セットアップ、データ初期化、レイアウト修復、既存個別除外、無関係シート保全も合格。
- Aiへ表情7件を空き枠だけで登録し、行挿入0回・値書込1回。Renaへ同じ7件を登録してAi混入0件。
- 空き枠満杯後の表情20件は40物理行を1回だけ挿入し、値書込1回、全体再描画0回。
- 提供30件の1列貼り付けは30/30登録し、`Anger２`を`Anger2`へ正規化。
- Body／Head／目パチ／キャラクターの一括追加、不正行・重複・保存途中失敗の原子停止も合格。
- 冪等化focused検証46/46合格。
- Ai全30件初回は新規27／既存3、値書込1回・行挿入1回。
- 同じ30件の再実行は既存30、値変更0・行挿入0。
- 未使用Smile1だけを再有効化し、他29件は既存扱い。
- 参照名だけの休眠表情行を同じ行で補完し、二重行0。
- Ai／Rena／Narumiは各30表情、キャラクター間混入0。
- Aiの30表情はHead 180件へ展開し、Body 5件と合わせて依頼用ボード185件。旧正式名23/23を保持。
- 直接追加23→24→23、簡易診断read-only、RangeList API、無関係シート保全を維持。

詳細は以下です。

- `outputs/gas_idempotent_bulk_candidate/focused_verification.json`
- `outputs/gas_idempotent_bulk_candidate/Ai全30件_初回処理_readback.md`
- `outputs/gas_idempotent_bulk_candidate/Ai全30件_再実行_readback.md`
- `outputs/gas_idempotent_bulk_candidate/休眠行再利用_readback.md`
- `outputs/gas_idempotent_bulk_candidate/競合時変更0件_readback.md`
- `outputs/gas_idempotent_bulk_candidate/依頼用ボード_UX監査.md`
- `outputs/gas_idempotent_bulk_candidate/実Google Sheets_最終統合受入手順.md`

## 次に行う判断

1. 親migration候補とrecovery UX候補は変更せず、merge fix後継候補を検証用Google Sheetsコピーへ反映する。
2. 正式「設定」とAi 23件一覧、退避、失敗済み一時シートを残したまま「本番初期値へ移行」を1回実行する。
3. 結合エラー非再発、完了前の一時使い方非表示、正式切替、個別対応・無関係シート保持、使い方の視認性を読み戻す。
4. PASS時だけ後継SHAを再確認し、ユーザー承認後に正本化を判断する。失敗済み一時シートの整理は成功確認前に行わない。

次工程は人間による実機確認です。短い手順は`outputs/gas_designer_ledger_migration_merge_fix_candidate/実Google Sheets_最終受入手順.md`にあります。

## 実機未確認

- `使い方`、`命名ルール`、`差分確認`の実シート表示、行高、列幅、プルダウン、フィルター
- 命名順変更後の実数式再計算と、元順序へ戻した際の23/23復元
- Ai 30表情から185件一覧を生成する実行時間と、逐次描画が見えないこと
- 差分確認の横スクロール、記号・色・折返しの視認性
- 冪等モーダル、toast、直接追加、簡易診断、権限承認
- 本番seed初期セットアップの3一覧・差分確認を含む実行時間
- 各810行の先頭・末尾、NAKED／UNDERWEAR共有表示、設定360行の実シート視認性

ローカル証跡を実Google Sheets証跡とは呼ばないこと。

## 履歴の要点

1. 2系統だった命名台帳を単一GASへ統合。
2. Ai 17件からSadを追加して23件へ拡張。
3. キャラクター別シート、コンパクト表示、診断を追加。
4. `_案`を除去し正式シート名へ安全移行。
5. 詳細表示を廃止し1素材1行へ固定。
6. Ai定義複製、設定省スペース化、局所定義追加を追加。
7. 初期化とレイアウト修復を分離し、通常初期化の全体描画を廃止。
8. RangeList API誤用を修正し、空シートからの初期セットアップを追加。
9. 任意ファイル名直接追加を分離候補として実装。
10. 直接追加候補を親に、一括定義追加を分離後継候補として実装。
11. 一括定義追加候補を親に、完全一致スキップと休眠行再利用を行う冪等後継候補を実装。
12. 冪等後継候補を親に、命名順序、構造化差分、185件一括描画、初見向け利用ガイドを備えたデザイナー引渡し候補を実装。
13. デザイナー引渡し候補を親に、3人・30表情・19衣装・Wet条件とHead参照共有を初期セットアップへ入れた本番seed後継候補を分離実装。
14. 本番seed候補を親に、既存台帳の非破壊schema migration、動的容量、競合停止、原子的切替・rollback、schema別repair／resetを備えた後継候補を分離実装。
15. schema migration候補を親に、保持reset／完全初期化の分離、強い確認、旧schema修復の正常案内終了を備えたrecovery UX後継候補を分離実装。
16. recovery UX候補を親に、「使い方」の固定57行衝突を動的レイアウトへ置換し、結合事前検査、厳格モック、temporary-build中の一時使い方非表示を備えたmigration merge fix後継候補を分離実装。

元の参照Google Sheets IDは `1dhnZFfwcZZzbD6gXt_gwu8c74VybbItemjFHwPUleqM`。自動で変更しない。
