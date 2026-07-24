import fs from "node:fs/promises";
import path from "node:path";
import { SpreadsheetFile, Workbook } from "@oai/artifact-tool";

const root = "C:/Users/PLANNER007/Documents/レイヤーカンプ書き出し";
const outputDir = path.join(root, "outputs/clipstudio_naming_google_sheet");
const previewDir = path.join(root, ".tmp/sheets_naming/previews");
const outputPath = path.join(outputDir, "ギャルサバ_差分命名台帳_暫定.xlsx");
const OUTPUT_CAPACITY = 6000;

await fs.mkdir(outputDir, { recursive: true });
await fs.mkdir(previewDir, { recursive: true });

const workbook = Workbook.create();
const guide = workbook.worksheets.add("使い方");
const settings = workbook.worksheets.add("設定");
const characters = workbook.worksheets.add("キャラクター");
const headStates = workbook.worksheets.add("Head衣装状態");
const expressions = workbook.worksheets.add("表情");
const blinks = workbook.worksheets.add("目パチ");
const headOutputs = workbook.worksheets.add("完成名一覧");
const body = workbook.worksheets.add("Body差分");
const exceptions = workbook.worksheets.add("例外");

const colors = {
  header: "#E5E7EB",
  title: "#F3F4F6",
  input: "#FFF7D6",
  formula: "#EAF2F8",
  note: "#F8FAFC",
  border: "#D1D5DB",
  confirmed: "#E8F5E9",
  pending: "#FFF3E0",
};

function styleHeader(sheet, range) {
  sheet.getRange(range).format = {
    fill: colors.header,
    font: { bold: true, color: "#111827" },
    borders: { preset: "outside", style: "thin", color: colors.border },
    verticalAlignment: "center",
    wrapText: true,
  };
}

function styleTitle(sheet, range) {
  sheet.getRange(range).format = {
    fill: colors.title,
    font: { bold: true, color: "#111827", size: 16 },
    borders: { preset: "outside", style: "thin", color: colors.border },
    verticalAlignment: "center",
  };
}

function setWidths(sheet, widths) {
  for (const [column, width] of Object.entries(widths)) {
    sheet.getRange(`${column}:${column}`).format.columnWidthPx = width;
  }
}

// 使い方
guide.mergeCells("A1:F1");
guide.getRange("A1").values = [["CLIP STUDIO 差分命名台帳（暫定）"]];
styleTitle(guide, "A1:F1");
guide.getRange("A3:B9").values = [
  ["項目", "運用ルール"],
  ["参照名", "現在のレイヤー名・レイヤーカンプ名・日本語の呼び名をそのまま残します。変更しません。"],
  ["出力コード", "最終ファイル名に使う半角英数字コードです。未決定なら空欄のままにします。"],
  ["生成順", "出力コードが確定した行だけ、1から連番を付けます。未命名行は空欄で構いません。"],
  ["完成名一覧", "生成順が付いたキャラ・Head衣装状態・表情・目パチの全組み合わせを自動展開します。"],
  ["濡れHead", "現時点では制服だけを別状態として登録しています。Body側の濡れ対象とは分けて管理します。"],
  ["目パチ", "参照名は目明き0/1/2を維持し、既存命名規則に合わせて出力番号を1/2/3にしています。"],
];
styleHeader(guide, "A3:B3");
guide.getRange("A4:A9").format = { fill: colors.note, font: { bold: true }, wrapText: true };
guide.getRange("B4:B9").format = { wrapText: true, verticalAlignment: "top" };

guide.getRange("A11:C17").values = [
  ["外部ツールのモード", "入力", "処理"],
  ["整理のみ", "衣装・表情・目パチまで合成済みの完成PNG", "完成名への改名、フォルダー分け、寸法・透過・欠落検査だけを行います。"],
  ["部品合成", "肩上衣装、表情、目パチ等の同一サイズ透明PNG", "固定の重ね順で1枚の完成Headを生成します。アトラス化はしません。"],
  ["EXレイヤーカンプ", "EXで書き出した完成PNG", "CLIP STUDIO内の見た目を維持し、外部ツールは整理と検査を行います。"],
  ["PSD＋Photoshop", "PRO/EXから保存したレイヤー付きPSD", "Photoshopスクリプトで指定レイヤーを表示し、完成PNGを書き出します。"],
  ["PSD外部描画", "ラスター中心のレイヤー付きPSD", "外部PSDレンダラーでPNG化します。代表画像とのピクセル比較を必須にします。"],
  ["推奨", "EXまたはPSD＋Photoshop", "PSD外部描画は、代表画像の比較合格後に対象を広げます。"],
];
styleHeader(guide, "A11:C11");
guide.getRange("A12:C17").format = { wrapText: true, verticalAlignment: "top" };
guide.getRange("A19:F22").values = [
  ["現在の前提", "内容", null, null, null, null],
  ["Body", "各衣装・身体状態を1回だけ出力し、表情・目パチでは増やしません。", null, null, null, null],
  ["Head", "肩から上の衣装を含み、Head衣装状態×表情×目パチ3段階で増えます。", null, null, null, null],
  ["出力上限", `${OUTPUT_CAPACITY}件。設定タブの完成Head数が上限を超えた場合は、外部生成ツール側で拡張します。`, null, null, null, null],
];
guide.mergeCells("B19:F19");
guide.mergeCells("B20:F20");
guide.mergeCells("B21:F21");
guide.mergeCells("B22:F22");
styleHeader(guide, "A19:F19");
guide.getRange("A20:A22").format = { fill: colors.note, font: { bold: true } };
guide.getRange("B20:F22").format = { wrapText: true };

guide.getRange("A24:C26").values = [
  ["進行項目", "状態", "内容"],
  ["初回テスト分の命名確定", "完了", "Body 5件＋Head 12件（全17件）。Underwear表記へ訂正済み。"],
  ["書き出し自動化", "設計中", "EXレイヤーカンプ経路とPSD経路を共通基盤で両対応。"],
];
styleHeader(guide, "A24:C24");
guide.getRange("A25:A26").format = { fill: colors.note, font: { bold: true }, wrapText: true };
guide.getRange("B25").format = { fill: colors.confirmed, font: { bold: true, color: "#166534" }, horizontalAlignment: "center" };
guide.getRange("B26").format = { fill: colors.pending, font: { bold: true, color: "#92400E" }, horizontalAlignment: "center" };
guide.getRange("C25:C26").format = { wrapText: true, verticalAlignment: "top" };

setWidths(guide, { A: 210, B: 520, C: 430, D: 90, E: 90, F: 90 });
guide.getRange("1:1").format.rowHeightPx = 32;

// キャラクター
characters.getRange("A1:D4").values = [
  ["生成順", "参照名", "出力コード", "状態"],
  [1, "Ai", "Ai", "確定"],
  [2, "Rena", "Rena", "確定"],
  [3, "Narumi", "Narumi", "確定"],
];
styleHeader(characters, "A1:D1");
characters.getRange("A2:C21").format.fill = colors.input;
characters.getRange("D2:D21").format.fill = colors.formula;
characters.freezePanes.freezeRows(1);
setWidths(characters, { A: 80, B: 160, C: 160, D: 100 });

// Head衣装状態
headStates.getRange("A1:G1").values = [["生成順", "参照名", "出力コード", "濡れ", "状態", "元画像・カンプ参照", "備考"]];
const headSeed = [
  [1, "制服", "SCHOOLUNIFORM", "なし", null, "", "既存の命名例から確定"],
  [2, "制服（濡れ）", "SCHOOLUNIFORM", "Wet", null, "", "Headの濡れ差分は制服のみ、という最新補足を暫定採用"],
  [null, "全裸", "", "なし", null, "", "出力コード未決定"],
  [null, "下着", "", "なし", null, "", "出力コード未決定"],
  [null, "ウェイトレス", "", "なし", null, "", "出力コード未決定"],
  [null, "ナース", "", "なし", null, "", "出力コード未決定"],
  [null, "ネグリジェ", "", "なし", null, "", "出力コード未決定"],
  [null, "逆バニー", "", "なし", null, "", "出力コード未決定"],
  [null, "私服", "", "なし", null, "", "出力コード未決定"],
  [null, "貝殻ビキニ", "", "なし", null, "", "出力コード未決定"],
  [null, "天使", "", "なし", null, "", "出力コード未決定"],
  [null, "水着", "", "なし", null, "", "ユーザー例示。貝殻ビキニと別衣装か要確認"],
];
headStates.getRange(`A2:G${headSeed.length + 1}`).values = headSeed;
const headStateFormulas = [];
for (let row = 2; row <= 31; row++) {
  headStateFormulas.push([`=IF($B${row}="","",IF($C${row}="","要命名",IF($A${row}="","コード確定・順番待ち","確定")))`]);
}
headStates.getRange("E2:E31").formulas = headStateFormulas;
styleHeader(headStates, "A1:G1");
headStates.getRange("A2:D31").format.fill = colors.input;
headStates.getRange("E2:E31").format.fill = colors.formula;
headStates.getRange("F2:G31").format.wrapText = true;
headStates.getRange("D2:D31").dataValidation = { rule: { type: "list", values: ["なし", "Wet"] } };
headStates.freezePanes.freezeRows(1);
setWidths(headStates, { A: 80, B: 175, C: 190, D: 85, E: 145, F: 220, G: 340 });

// 表情
expressions.getRange("A1:F1").values = [["生成順", "参照名", "出力コード", "状態", "元画像・カンプ参照", "備考"]];
expressions.getRange("A2:F4").values = [
  [1, "通常", "Default", null, "", "既存の命名例から確定"],
  [null, "怒り", "", null, "", "ユーザー例示。正式な表情一覧・コード待ち"],
  [null, "笑い", "", null, "", "ユーザー例示。正式な表情一覧・コード待ち"],
];
const expressionFormulas = [];
for (let row = 2; row <= 51; row++) {
  expressionFormulas.push([`=IF($B${row}="","",IF($C${row}="","要命名",IF($A${row}="","コード確定・順番待ち","確定")))`]);
}
expressions.getRange("D2:D51").formulas = expressionFormulas;
styleHeader(expressions, "A1:F1");
expressions.getRange("A2:C51").format.fill = colors.input;
expressions.getRange("D2:D51").format.fill = colors.formula;
expressions.getRange("E2:F51").format.wrapText = true;
expressions.freezePanes.freezeRows(1);
setWidths(expressions, { A: 80, B: 175, C: 190, D: 145, E: 230, F: 340 });

// 目パチ
blinks.getRange("A1:F4").values = [
  ["生成順", "参照名", "出力番号", "状態", "見た目", "備考"],
  [1, "目明き0", 1, "確定", "開き", "参照名0を維持し、現行命名規則の1へ対応"],
  [2, "目明き1", 2, "確定", "半目", "参照名1を維持し、現行命名規則の2へ対応"],
  [3, "目明き2", 3, "確定", "閉じ", "参照名2を維持し、現行命名規則の3へ対応"],
];
styleHeader(blinks, "A1:F1");
blinks.getRange("A2:C4").format.fill = colors.input;
blinks.getRange("D2:F4").format.wrapText = true;
blinks.freezePanes.freezeRows(1);
setWidths(blinks, { A: 80, B: 145, C: 100, D: 90, E: 100, F: 360 });

// 設定・数量
settings.getRange("A1:C12").values = [
  ["指標", "値", "説明"],
  ["キャラクター数", null, "キャラクターの生成順最大値"],
  ["Head衣装状態数", null, "乾き衣装と、必要な濡れ衣装を別状態として数える"],
  ["表情数", null, "出力コード確定済みで生成順を付けた表情"],
  ["目パチ数", null, "通常は3"],
  ["完成Head数", null, "キャラ×Head衣装状態×表情×目パチ"],
  ["出力上限", OUTPUT_CAPACITY, "完成名一覧に用意した最大行数"],
  ["未命名Head衣装", null, "参照名はあるが出力コードが空欄"],
  ["未命名表情", null, "参照名はあるが出力コードが空欄"],
  ["目パチ対応", "参照0/1/2 → 出力1/2/3", "参照名と完成名の番号を分けて保持"],
  ["Head濡れ", "制服のみ（暫定）", "Body側とは別条件"],
  ["容量判定", null, "完成Head数が出力上限以内か"],
];
settings.getRange("B2:B6").formulas = [
  ["=MAX('キャラクター'!$A$2:$A$21)"],
  ["=MAX('Head衣装状態'!$A$2:$A$31)"],
  ["=MAX('表情'!$A$2:$A$51)"],
  ["=MAX('目パチ'!$A$2:$A$21)"],
  ["=PRODUCT(B2:B5)"],
];
settings.getRange("B8:B9").formulas = [
  ["=COUNTIFS('Head衣装状態'!$B$2:$B$31,\"<>\",'Head衣装状態'!$C$2:$C$31,\"\")"],
  ["=COUNTIFS('表情'!$B$2:$B$51,\"<>\",'表情'!$C$2:$C$51,\"\")"],
];
settings.getRange("B12").formulas = [["=IF(B6<=B7,\"OK\",\"上限超過\")"]];
styleHeader(settings, "A1:C1");
settings.getRange("B2:B12").format.fill = colors.formula;
settings.getRange("C2:C12").format.wrapText = true;
settings.freezePanes.freezeRows(1);
setWidths(settings, { A: 190, B: 230, C: 420 });

// 完成名一覧
headOutputs.getRange("A1:K1").values = [["No.", "キャラ参照名", "キャラコード", "衣装参照名", "衣装コード", "表情参照名", "表情コード", "目パチ参照名", "目パチ番号", "濡れ", "完成名"]];
styleHeader(headOutputs, "A1:K1");

const outputFormulas = [];
for (let row = 2; row <= OUTPUT_CAPACITY + 1; row++) {
  const r = `ROW()-2`;
  const present = `ROW()-1<='設定'!$B$6`;
  const charIndex = `INT((${r})/('設定'!$B$3*'設定'!$B$4*'設定'!$B$5))+1`;
  const costumeIndex = `MOD(INT((${r})/('設定'!$B$4*'設定'!$B$5)),'設定'!$B$3)+1`;
  const expressionIndex = `MOD(INT((${r})/'設定'!$B$5),'設定'!$B$4)+1`;
  const blinkIndex = `MOD(${r},'設定'!$B$5)+1`;
  const select = (sheetName, returnColumn, orderRange, idx) =>
    `INDEX('${sheetName}'!$${returnColumn}$2:$${returnColumn}$${sheetName === "キャラクター" ? 21 : sheetName === "Head衣装状態" ? 31 : sheetName === "表情" ? 51 : 21},MATCH(${idx},'${sheetName}'!$${orderRange}$2:$${orderRange}$${sheetName === "キャラクター" ? 21 : sheetName === "Head衣装状態" ? 31 : sheetName === "表情" ? 51 : 21},0))`;

  outputFormulas.push([
    `=IF(${present},ROW()-1,"")`,
    `=IF($A${row}="","",${select("キャラクター", "B", "A", charIndex)})`,
    `=IF($A${row}="","",${select("キャラクター", "C", "A", charIndex)})`,
    `=IF($A${row}="","",${select("Head衣装状態", "B", "A", costumeIndex)})`,
    `=IF($A${row}="","",${select("Head衣装状態", "C", "A", costumeIndex)})`,
    `=IF($A${row}="","",${select("表情", "B", "A", expressionIndex)})`,
    `=IF($A${row}="","",${select("表情", "C", "A", expressionIndex)})`,
    `=IF($A${row}="","",${select("目パチ", "B", "A", blinkIndex)})`,
    `=IF($A${row}="","",${select("目パチ", "C", "A", blinkIndex)})`,
    `=IF($A${row}="","",${select("Head衣装状態", "D", "A", costumeIndex)})`,
    `=IF($A${row}="","","ADVHead_"&$C${row}&"_"&$E${row}&"_"&$G${row}&"_"&$I${row}&IF($J${row}="Wet","_Wet","")&".png")`,
  ]);
}
headOutputs.getRange(`A2:K${OUTPUT_CAPACITY + 1}`).formulas = outputFormulas;
headOutputs.getRange(`A2:K${OUTPUT_CAPACITY + 1}`).format.font = { color: "#111827" };
headOutputs.getRange(`K2:K${OUTPUT_CAPACITY + 1}`).format.fill = colors.formula;
headOutputs.freezePanes.freezeRows(1);
setWidths(headOutputs, { A: 65, B: 125, C: 125, D: 165, E: 185, F: 155, G: 165, H: 155, I: 95, J: 75, K: 410 });

// Body差分。Bodyは表情・目パチと掛け合わせず、1行1完成素材で管理する。
body.getRange("A1:J1").values = [["生成対象", "キャラコード", "参照名", "衣装コード", "耐久", "Underwear", "Wet", "完成名", "状態", "備考"]];
const bodyRefs = [
  ["いいえ", "Ai", "全裸", "", "", "なし", "なし", null, null, "耐久・衣装コード要確認"],
  ["いいえ", "Ai", "全裸（濡れ）", "", "", "なし", "あり", null, null, "元一覧に存在。Head濡れとは別管理"],
  ["いいえ", "Ai", "下着", "", "", "", "なし", null, null, "Underwearの意味を要確認"],
  ["いいえ", "Ai", "下着（濡れ）", "", "", "", "あり", null, null, "Underwearの意味を要確認"],
  ["いいえ", "Ai", "制服", "SCHOOLUNIFORM", "", "", "なし", null, null, "耐久番号要確認"],
  ["いいえ", "Ai", "制服（濡れ）", "SCHOOLUNIFORM", "", "", "あり", null, null, "耐久番号要確認"],
  ["いいえ", "Ai", "制服（ダメージ）", "SCHOOLUNIFORM", "", "", "なし", null, null, "耐久1〜4との関係を要確認"],
  ["いいえ", "Ai", "ウェイトレス", "", "", "", "なし", null, null, "衣装コード要確認"],
  ["いいえ", "Ai", "ナース", "", "", "", "なし", null, null, "衣装コード要確認"],
  ["いいえ", "Ai", "ネグリジェ", "", "", "", "なし", null, null, "衣装コード要確認"],
  ["いいえ", "Ai", "逆バニー", "", "", "", "なし", null, null, "衣装コード要確認"],
  ["いいえ", "Ai", "私服", "", "", "", "なし", null, null, "衣装コード要確認"],
  ["いいえ", "Ai", "貝殻ビキニ", "", "", "", "なし", null, null, "衣装コード要確認"],
  ["いいえ", "Ai", "天使", "", "", "", "なし", null, null, "衣装コード要確認"],
];
body.getRange(`A2:J${bodyRefs.length + 1}`).values = bodyRefs;
const bodyFormulas = [];
const bodyStatus = [];
for (let row = 2; row <= 101; row++) {
  bodyFormulas.push([`=IF($A${row}<>"はい","",IF(OR($B${row}="",$D${row}=""),"","ADVBody_"&$B${row}&"_"&$D${row}&IF($E${row}<>"","_"&$E${row},"")&IF($F${row}="あり","_Underwear","")&IF($G${row}="あり","_Wet","")&".png"))`]);
  bodyStatus.push([`=IF($C${row}="","",IF($A${row}<>"はい","保留",IF(OR($B${row}="",$D${row}=""),"要命名","生成可")))`]);
}
body.getRange("H2:H101").formulas = bodyFormulas;
body.getRange("I2:I101").formulas = bodyStatus;
styleHeader(body, "A1:J1");
body.getRange("A2:G101").format.fill = colors.input;
body.getRange("H2:I101").format.fill = colors.formula;
body.getRange("J2:J101").format.wrapText = true;
body.getRange("A2:A101").dataValidation = { rule: { type: "list", values: ["はい", "いいえ"] } };
body.getRange("F2:G101").dataValidation = { rule: { type: "list", values: ["あり", "なし"] } };
body.freezePanes.freezeRows(1);
setWidths(body, { A: 95, B: 120, C: 180, D: 190, E: 75, F: 110, G: 75, H: 410, I: 100, J: 320 });

// 例外
exceptions.getRange("A1:H1").values = [["処理", "キャラ", "衣装参照名", "表情参照名", "目パチ参照名", "置換コード・共有先", "理由", "適用状態"]];
exceptions.getRange("A2:H4").values = [
  ["", "", "", "", "", "", "例: 特定表情では閉じ目を作らない場合は「除外」として記載", "未適用"],
  ["", "", "", "", "", "", "例: 肩上ピクセルが完全に同じ衣装は「参照共有」として記載", "未適用"],
  ["", "", "", "", "", "", "例: 既存名と完成名の対応だけ変える場合は「別名」として記載", "未適用"],
];
styleHeader(exceptions, "A1:H1");
exceptions.getRange("A2:F101").format.fill = colors.input;
exceptions.getRange("G2:H101").format.wrapText = true;
exceptions.getRange("A2:A101").dataValidation = { rule: { type: "list", values: ["除外", "参照共有", "別名"] } };
exceptions.freezePanes.freezeRows(1);
setWidths(exceptions, { A: 105, B: 110, C: 165, D: 165, E: 155, F: 220, G: 380, H: 100 });

// 共通の軽い罫線と行高。
for (const sheet of [settings, characters, headStates, expressions, blinks, headOutputs, body, exceptions]) {
  sheet.getRange("1:1").format.rowHeightPx = 30;
}

const keyInspect = await workbook.inspect({
  kind: "table",
  range: "完成名一覧!A1:K22",
  include: "values,formulas",
  tableMaxRows: 22,
  tableMaxCols: 11,
  maxChars: 12000,
});
console.log("KEY_INSPECT");
console.log(keyInspect.ndjson);

const formulaErrors = await workbook.inspect({
  kind: "match",
  searchTerm: "#REF!|#DIV/0!|#VALUE!|#NAME\\?|#N/A",
  options: { useRegex: true, maxResults: 100 },
  summary: "final formula error scan",
});
console.log("FORMULA_ERRORS");
console.log(formulaErrors.ndjson);

const previews = [
  ["使い方", "A1:F26"],
  ["設定", "A1:C12"],
  ["キャラクター", "A1:D6"],
  ["Head衣装状態", "A1:G15"],
  ["表情", "A1:F10"],
  ["目パチ", "A1:F4"],
  ["完成名一覧", "A1:K20"],
  ["Body差分", "A1:J16"],
  ["例外", "A1:H5"],
];
for (const [sheetName, range] of previews) {
  const rendered = await workbook.render({ sheetName, range, scale: 1, format: "png" });
  const bytes = new Uint8Array(await rendered.arrayBuffer());
  await fs.writeFile(path.join(previewDir, `${sheetName}.png`), bytes);
}

const output = await SpreadsheetFile.exportXlsx(workbook);
await output.save(outputPath);
console.log(JSON.stringify({ outputPath, previewDir, outputCapacity: OUTPUT_CAPACITY }));
