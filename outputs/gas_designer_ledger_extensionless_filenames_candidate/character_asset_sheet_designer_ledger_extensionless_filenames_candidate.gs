/**
 * キャラクター素材管理シート：拡張子なし最終名 後継候補 GAS
 * （3人本番seed・非破壊移行・一括書式・最終名は拡張子なし・実Google Sheets未確認）
 *
 * 目的:
 * - 単一の「設定」からキャラクター別素材リストを生成する
 * - 狭い列幅・行高を基準にしたマス目型レイアウトを確認する
 * - Body / Head の命名結果を、書き出し担当者が迷わない一覧として表示する
 *
 * 使い方:
 * 1. 対象の Google Sheets で「拡張機能 > Apps Script」を開く
 * 2. このファイルの内容を貼り付けて保存する
 * 3. シートを再読み込みし、空の台帳では「素材管理 > 初期セットアップ」を実行する
 * 4. 初回のみ Sheets へのアクセスを許可する
 *
 * 注意:
 * - 実API互換版・初期セットアップ版の受入完了までは実行用正本へ統合しない。
 * - この版は命名一覧用。画像取得・リネーム・画像検査・外部アプリ操作は行わない。
 * - 通常の再生成では「設定」を変更せず、対象キャラクターの一覧だけを再構築する。
 * - データ初期化とレイアウト修復は「管理・復旧」に隔離し、退避成功後だけ実行する。
 * - 正式化対象の旧シートとキャラクター別一覧以外の既存シートには触れない。
 */

const ASSET_PREVIEW = Object.freeze({
  SETTINGS_SHEET: '設定',
  GUIDE_SHEET: '使い方',
  NAMING_RULES_SHEET: '命名ルール',
  DEFINITION_DIFF_SHEET: '差分確認',
  CHARACTER_LIST_PREFIX: '素材リスト_',

  // 正式運用への移行互換性にだけ使用する旧名。
  LEGACY_SETTINGS_SHEET: '設定_案',
  LEGACY_COMMON_LIST_SHEET: '素材リスト_案',
  LEGACY_CHARACTER_LIST_PREFIX: '素材リスト_',
  LEGACY_CHARACTER_LIST_SUFFIX: '_案',
  ARCHIVED_COMMON_LIST_BASE: '旧_素材リスト',
  DUPLICATE_SHEET_PREFIX: '退避_',

  // 既存シートのマス目に合わせる場合、まずこの2値だけを変更する。
  GRID_WIDTH_PX: 20,
  GRID_HEIGHT_PX: 20,

  LIST_TOTAL_COLUMNS: 8,
  LIST_FIRST_ASSET_ROW: 11,
  LIST_HEADER_END_ROW: 10,

  SETTINGS_ROWS: 360,
  SETTINGS_COLUMNS: 64,
  EXPRESSION_SLOTS: 24,
  BLINK_SLOTS: 3,
  EXCEPTION_SLOTS: 12,

  NAMING_RULES: Object.freeze({
    body: Object.freeze(['Character', 'Costume', 'Durability', 'UnderWear', 'Wet']),
    head: Object.freeze(['Character', 'HeadSet', 'Expression', 'Blink', 'Wet']),
  }),

  COLORS: Object.freeze({
    canvas: '#F7F8FA',
    grid: '#D9DEE7',
    ink: '#1F2937',
    muted: '#667085',
    title: '#172033',
    titleInk: '#FFFFFF',
    header: '#344054',
    headerInk: '#FFFFFF',
    body: '#EAF2FF',
    bodyStrong: '#CFE0FF',
    head: '#F3ECFF',
    headStrong: '#E3D5FF',
    input: '#FFF4CC',
    readOnly: '#EEF1F5',
    success: '#DDF5E7',
    warning: '#FFF0C2',
    missing: '#FDE2E2',
    accent: '#4F6BED',
  }),
});

const DESIGNER_LEDGER_SCHEMA_ = Object.freeze({
  METADATA_KEY: 'designer_ledger_schema_version',
  BACKUP_SOURCE_KEY: 'designer_ledger_backup_source_schema',
  BACKUP_NAME_KEY: 'designer_ledger_backup_name',
  LEGACY_MINIMAL: 'legacy_minimal_v1',
  DESIGNER_LEDGER: 'designer_ledger_v1',
  PRODUCTION_SEED: 'production_seed_v1',
  UNKNOWN: 'unknown_or_broken',
});

// 「設定」の各入力欄は狭い基礎グリッド上の結合セルであるため、
// 読み取り時は各論理セルの左上座標を使う。
const SETTINGS_LAYOUT_ = Object.freeze({
  // 旧表示モード欄だった5～6行目を編集対象の切替欄として再利用する。
  editTarget: Object.freeze({
    row: 5,
    rowSpan: 2,
    label: '編集対象キャラクター',
    labelColumn: 1,
    labelSpan: 12,
    inputColumn: 13,
    inputSpan: 12,
    allValue: 'すべて',
  }),
  characters: Object.freeze({
    title: 'A｜キャラクター',
    dataStartRow: 11,
    rowStep: 2,
    rowCount: 3,
    columns: Object.freeze({ referenceName: 1, outputCode: 13, enabled: 25 }),
  }),
  body: Object.freeze({
    title: 'B｜Body定義',
    dataStartRow: 23,
    rowStep: 2,
    rowCount: 14,
    columns: Object.freeze({
      displayName: 1,
      character: 16,
      code: 24,
      durability: 38,
      underwear: 44,
      wet: 50,
      enabled: 55,
    }),
  }),
  head: Object.freeze({
    title: 'C｜Head定義',
    dataStartRow: 57,
    rowStep: 2,
    rowCount: 14,
    columns: Object.freeze({
      displayName: 1,
      character: 19,
      code: 27,
      wet: 45,
      enabled: 51,
    }),
  }),
  expressions: Object.freeze({
    title: 'D｜表情',
    dataStartRow: 91,
    rowStep: 2,
    rowCount: ASSET_PREVIEW.EXPRESSION_SLOTS,
    columns: Object.freeze({
      referenceName: 1,
      outputCode: 17,
      enabled: 33,
      character: 39,
    }),
  }),
  blinks: Object.freeze({
    title: 'E｜目パチ対応',
    dataStartRow: 145,
    rowStep: 2,
    rowCount: ASSET_PREVIEW.BLINK_SLOTS,
    columns: Object.freeze({ referenceName: 1, outputNumber: 17, appearance: 27, enabled: 39 }),
  }),
  exceptions: Object.freeze({
    title: 'F｜個別対応（通常は非表示）',
    legacyTitles: Object.freeze(['F｜例外（将来用・初期状態では非表示）']),
    sectionStartRow: 153,
    dataStartRow: 157,
    rowStep: 2,
    rowCount: ASSET_PREVIEW.EXCEPTION_SLOTS,
    columns: Object.freeze({ operation: 1, target: 11, replacement: 35, enabled: 55 }),
  }),
});

const SETTINGS_SECTION_COLUMNS_ = Object.freeze({
  characters: Object.freeze([
    { key: 'referenceName', label: '参照名', span: 12 },
    { key: 'outputCode', label: '出力コード', span: 12 },
    { key: 'enabled', label: '使用', span: 6 },
  ]),
  body: Object.freeze([
    { key: 'displayName', label: '表示名または参照名', span: 15 },
    { key: 'character', label: 'キャラクター', span: 8 },
    { key: 'code', label: '衣装コード', span: 14 },
    { key: 'durability', label: '耐久', span: 6 },
    { key: 'underwear', label: '下着', span: 6 },
    { key: 'wet', label: 'Wet', span: 5 },
    { key: 'enabled', label: '使用', span: 5 },
  ]),
  head: Object.freeze([
    { key: 'displayName', label: '表示名または参照名', span: 18 },
    { key: 'character', label: 'キャラクター', span: 8 },
    { key: 'code', label: 'Headセットコード', span: 18 },
    { key: 'wet', label: 'Wet', span: 6 },
    { key: 'enabled', label: '使用', span: 6 },
  ]),
  expressions: Object.freeze([
    { key: 'referenceName', label: '参照名', span: 16 },
    { key: 'outputCode', label: '出力コード', span: 16 },
    { key: 'enabled', label: '使用', span: 6 },
    { key: 'character', label: 'キャラクター', span: 12 },
  ]),
  blinks: Object.freeze([
    { key: 'referenceName', label: '参照名', span: 16 },
    { key: 'outputNumber', label: '出力番号', span: 10 },
    { key: 'appearance', label: '見た目', span: 12 },
    { key: 'enabled', label: '使用', span: 6 },
  ]),
  exceptions: Object.freeze([
    { key: 'operation', label: '処理', span: 10 },
    { key: 'target', label: '対象ファイル名（完全一致）', span: 24 },
    {
      key: 'replacement',
      label: '対象キャラクター（直接追加）／備考',
      legacyLabels: Object.freeze(['備考（命名には不使用）']),
      span: 20,
    },
    { key: 'enabled', label: '使用', span: 6 },
  ]),
});

const LIST_COLUMNS_ = Object.freeze([
  { key: 'type', label: '種別', span: 4, align: 'center' },
  { key: 'assetSet', label: '衣装・Headセット', span: 9, align: 'left' },
  { key: 'durability', label: '耐久', span: 4, align: 'center' },
  { key: 'expression', label: '表情', span: 6, align: 'center' },
  { key: 'blink', label: 'メパチ', span: 4, align: 'center' },
  { key: 'underwear', label: '下着', span: 5, align: 'center' },
  { key: 'wet', label: '濡れ', span: 4, align: 'center' },
  { key: 'finalName', label: '最終ファイル名｜コピーして使用', span: 14, align: 'left' },
]);

const NAMING_RULE_LAYOUT_ = Object.freeze({
  firstRuleRow: 8,
  bodyTokenColumn: 1,
  bodyOrderColumn: 2,
  headTokenColumn: 5,
  headOrderColumn: 6,
  ruleCount: 5,
  exampleRow: 16,
  bodyExampleColumn: 1,
  headExampleColumn: 5,
});

const BULK_DEFINITION_SPECS_ = Object.freeze({
  body: Object.freeze({
    label: 'Body定義',
    requiresCharacter: true,
    usage: '表示名または参照名<TAB>衣装コード<TAB>耐久<TAB>下着<TAB>Wet<TAB>使用状態（任意）',
    placeholder: '制服\tSCHOOLUNIFORM\t4\tあり\tなし\n私服\tCASUAL\t\tなし\tなし\tOFF',
  }),
  head: Object.freeze({
    label: 'Head定義',
    requiresCharacter: true,
    usage: '表示名または参照名<TAB>Headセットコード<TAB>Wet<TAB>使用状態（任意）',
    placeholder: '制服\tSCHOOLUNIFORM\tなし\n制服（濡れ）\tSCHOOLUNIFORM\tあり',
  }),
  expressions: Object.freeze({
    label: '表情定義',
    requiresCharacter: true,
    usage: '参照名<TAB>出力コード<TAB>使用状態（任意）／コードだけの1列貼り付けにも対応',
    placeholder: 'Default\nSmile1\nSmile2\nAnger２\nSad',
  }),
  blinks: Object.freeze({
    label: '目パチ定義',
    requiresCharacter: false,
    usage: '参照名<TAB>出力番号<TAB>見た目<TAB>使用状態（任意）',
    placeholder: '目明き0\t1\t開き\n目明き1\t2\t半目\n目明き2\t3\t閉じ',
  }),
  characters: Object.freeze({
    label: 'キャラクター',
    requiresCharacter: false,
    usage: '参照名<TAB>出力コード<TAB>使用状態（任意）',
    placeholder: 'Rena\tRena\nNarumi\tNarumi\tOFF',
  }),
});

function onOpen() {
  const ui = SpreadsheetApp.getUi();
  const addDefinitionMenu = ui
    .createMenu('定義を追加')
    .addItem('Body定義をまとめて追加', 'addBodyDefinitionsBulk')
    .addItem('Head定義をまとめて追加', 'addHeadDefinitionsBulk')
    .addItem('表情定義をまとめて追加', 'addExpressionDefinitionsBulk')
    .addItem('目パチ定義をまとめて追加', 'addBlinkDefinitionsBulk')
    .addItem('キャラクターをまとめて追加', 'addCharacterDefinitionsBulk');
  const individualMenu = ui
    .createMenu('個別対応')
    .addItem('任意ファイル名を1件追加', 'addDirectFileName')
    .addItem('ファイル名を除外', 'addExactFileExclusion')
    .addItem('設定を表示／非表示', 'toggleIndividualSettings');
  const recoveryMenu = ui
    .createMenu('管理・復旧')
    .addItem('本番初期値へ移行', 'migrateToProductionSeed')
    .addItem(
      '設定を本番初期状態へ戻す（個別対応を保持）',
      'resetSettingsToProductionSeedPreservingIndividualHandling',
    )
    .addItem(
      '設定を完全初期化（個別対応も削除）',
      'fullyResetSettingsToProductionSeed',
    )
    .addItem('設定レイアウトを修復', 'repairSettingsLayout');
  ui
    .createMenu('素材管理')
    .addItem('初期セットアップ', 'initialSetup')
    .addSeparator()
    .addItem('キャラクター別一覧を再生成', 'generateCharacterAssetLists')
    .addItem('差分確認を更新', 'updateDefinitionDiff')
    .addItem('表示シートを更新', 'refreshDisplaySheets')
    .addSubMenu(addDefinitionMenu)
    .addItem('キャラクター定義を複製', 'copyCharacterDefinitions')
    .addSubMenu(individualMenu)
    .addItem('簡易診断', 'showNamingDiagnostics')
    .addSeparator()
    .addSubMenu(recoveryMenu)
    .addToUi();
}

function initialSetup() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();
  try {
    const result = initialSetup_(spreadsheet);
    if (!result.created) {
      ui.alert(
        '初期セットアップを停止しました。',
        result.message,
        ui.ButtonSet.OK,
      );
      return;
    }
    SpreadsheetApp.flush();
    ui.alert(
      '初期セットアップが完了しました。',
      `使い方、設定、命名ルール、差分確認、3人分の素材リストを作成しました。\n`
        + `Body ${result.bodyCount}件 / Head ${result.headCount}件 / 合計${result.totalCount}件\n`
        + '各キャラクター810件です。最初に「使い方」を確認してください。編集対象はAiです。',
      ui.ButtonSet.OK,
    );
  } catch (error) {
    ui.alert(
      '初期セットアップに失敗しました。',
      String(error && error.message ? error.message : error),
      ui.ButtonSet.OK,
    );
  }
}

function initialSetup_(spreadsheet) {
  const formalSettings = spreadsheet.getSheetByName(ASSET_PREVIEW.SETTINGS_SHEET);
  const legacySettings = spreadsheet.getSheetByName(ASSET_PREVIEW.LEGACY_SETTINGS_SHEET);
  if (formalSettings || legacySettings) {
    const existingNames = [
      formalSettings ? ASSET_PREVIEW.SETTINGS_SHEET : '',
      legacySettings ? ASSET_PREVIEW.LEGACY_SETTINGS_SHEET : '',
    ].filter(Boolean).join('、');
    return {
      created: false,
      reason: 'settings-exists',
      message: `既存の設定シート（${existingNames}）を検出したため、何も変更していません。`
        + '既存台帳があります。「素材管理 → 管理・復旧 → 本番初期値へ移行」を使用してください。',
    };
  }

  const initialModel = initialDefinitionModel_();
  const initialCharacterCode = initialSettingsEditTarget_(initialModel);
  const initialListName = buildCharacterSheetName_(initialCharacterCode);
  const reservedSheetNames = [
    ...initialModel.characters
      .filter((character) => isEnabled_(character.enabled))
      .map((character) => buildCharacterSheetName_(character.outputCode)),
    ASSET_PREVIEW.GUIDE_SHEET,
    ASSET_PREVIEW.NAMING_RULES_SHEET,
    ASSET_PREVIEW.DEFINITION_DIFF_SHEET,
  ].filter((name) => spreadsheet.getSheetByName(name));
  if (reservedSheetNames.length) {
    return {
      created: false,
      reason: 'target-list-exists',
      message: `既存の「${reservedSheetNames.join('、')}」を保護するため、何も変更していません。`
        + '既存台帳があります。「素材管理 → 管理・復旧 → 本番初期値へ移行」を使用してください。',
    };
  }

  const existingSheets = spreadsheet.getSheets();
  const existingSheetSet = new Set(existingSheets);
  let temporarySheet = null;
  let displaySheet = existingSheets.find((sheet) => (
    !sheet.isSheetHidden || !sheet.isSheetHidden()
  ));
  if (!displaySheet) {
    temporarySheet = spreadsheet.insertSheet(
      nextAvailableSheetName_(spreadsheet, '一時_初期セットアップ'),
    );
    displaySheet = temporarySheet;
  }

  let settingsSheet = null;
  try {
    settingsSheet = spreadsheet.insertSheet(ASSET_PREVIEW.SETTINGS_SHEET);
    spreadsheet.setActiveSheet(displaySheet);
    settingsSheet.hideSheet();

    settingsSheet = preparePreviewSheet_(
      spreadsheet,
      ASSET_PREVIEW.SETTINGS_SHEET,
      ASSET_PREVIEW.SETTINGS_ROWS,
      ASSET_PREVIEW.SETTINGS_COLUMNS,
    );
    buildSettingsPreview_(settingsSheet);
    writeSettingsSchemaVersion_(
      settingsSheet,
      DESIGNER_LEDGER_SCHEMA_.PRODUCTION_SEED,
    );
    const supportSheets = ensureDesignerSupportSheets_(
      spreadsheet,
      settingsSheet,
      { rebuildGuide: true },
    );
    const namingRules = readNamingRules_(
      supportSheets.namingRulesSheet,
      { throwOnError: true },
    );

    const model = readDefinitionModelFromSettings_(settingsSheet);
    const diagnostics = runNamingDiagnostics_(
      model,
      {
        selectedCharacterCode: initialCharacterCode,
        namingRules,
      },
    );
    if (!diagnostics.ok) {
      throw new Error(
        `正式な初期設定の内部診断に失敗しました。\n${formatNamingDiagnostics_(diagnostics)}`,
      );
    }
    const expectedInitialCounts = initialDefinitionExpectedCounts_(initialModel);
    if (
      diagnostics.bodyCount !== expectedInitialCounts.body
      || diagnostics.headCount !== expectedInitialCounts.head
      || diagnostics.totalCount !== expectedInitialCounts.total
    ) {
      throw new Error(
        `本番seedの初期件数と一致しません。Body ${diagnostics.bodyCount}件 / `
          + `Head ${diagnostics.headCount}件 / 合計${diagnostics.totalCount}件`,
      );
    }

    const generation = generateCharacterAssetLists_(
      spreadsheet,
      settingsSheet,
      {
        settingsPrepared: true,
        preserveExistingSheets: true,
        supportSheetsPrepared: true,
      },
    );
    if (
      generation.bodyCount !== diagnostics.bodyCount
      || generation.headCount !== diagnostics.headCount
      || generation.assets.length !== diagnostics.totalCount
      || generation.sheets.length !== expectedInitialCounts.characters
      || !generation.sheets.some((sheet) => sheet.getName() === initialListName)
    ) {
      throw new Error('内部診断と素材リスト生成結果が一致しません。');
    }

    const definitionDiff = updateDefinitionDiffSheet_(
      spreadsheet,
      settingsSheet,
      { namingRules, supportSheetsPrepared: true },
    );
    settingsSheet.showSheet();
    supportSheets.guideSheet.showSheet();
    supportSheets.namingRulesSheet.showSheet();
    definitionDiff.sheet.showSheet();
    spreadsheet.setActiveSheet(supportSheets.guideSheet);
    if (temporarySheet) spreadsheet.deleteSheet(temporarySheet);
    return {
      created: true,
      reason: '',
      settingsSheet,
      listSheet: generation.sheets[0],
      listSheets: generation.sheets,
      diagnostics,
      bodyCount: generation.bodyCount,
      headCount: generation.headCount,
      totalCount: generation.assets.length,
      definitionDiff,
      fullDrawPasses: 1,
      settingsHiddenDuringBuild: true,
    };
  } catch (error) {
    try {
      spreadsheet.setActiveSheet(displaySheet);
    } catch (ignored) {
      // 新規作成物の隔離を優先する。
    }
    spreadsheet.getSheets()
      .filter((sheet) => !existingSheetSet.has(sheet) && sheet !== temporarySheet)
      .forEach((sheet) => {
        try {
          sheet.setName(nextAvailableSheetName_(
            spreadsheet,
            `失敗_初期セットアップ_${sheet.getName()}`,
          ));
          sheet.hideSheet();
        } catch (ignored) {
          // 少なくとも実行前から存在したシートには触れない。
        }
      });
    throw new Error(
      `実行前から存在したシートは変更していません。`
        + `初期セットアップ中の新規作成物は失敗名で隔離しました。`
        + `${String(error && error.message ? error.message : error)}`,
    );
  }
}

function initialDefinitionExpectedCounts_(model) {
  const enabledCharacters = (model.characters || [])
    .filter((character) => isEnabled_(character.enabled))
    .map((character) => normalizeLogicalToken_(character.outputCode));
  const expressionRows = (model.expressions || [])
    .filter(isMeaningfulExpressionDefinition_);
  const isProductionSeed = enabledCharacters.length === 3
    && ['Ai', 'Rena', 'Narumi'].every((code) => enabledCharacters.includes(code))
    && expressionRows.length === 66;
  return isProductionSeed
    ? { characters: 3, body: 54, head: 2376, total: 2430 }
    : { characters: 1, body: 5, head: 18, total: 23 };
}

function developerMetadataValues_(sheet, key) {
  if (!sheet || !sheet.getDeveloperMetadata) return [];
  return sheet.getDeveloperMetadata()
    .filter((metadata) => metadata.getKey() === key)
    .map((metadata) => String(metadata.getValue() || '').trim())
    .filter(Boolean);
}

function readSettingsSchemaVersionExplicit_(settingsSheet) {
  const values = developerMetadataValues_(
    settingsSheet,
    DESIGNER_LEDGER_SCHEMA_.METADATA_KEY,
  );
  return values.length === 1 ? values[0] : values.length ? DESIGNER_LEDGER_SCHEMA_.UNKNOWN : '';
}

function replaceDeveloperMetadata_(sheet, key, value) {
  if (!sheet || !sheet.getDeveloperMetadata || !sheet.addDeveloperMetadata) {
    throw new Error('Developer Metadataを利用できないためschema versionを保存できません。');
  }
  sheet.getDeveloperMetadata()
    .filter((metadata) => metadata.getKey() === key)
    .forEach((metadata) => metadata.remove());
  sheet.addDeveloperMetadata(key, String(value || ''));
}

function writeSettingsSchemaVersion_(settingsSheet, schemaVersion) {
  replaceDeveloperMetadata_(
    settingsSheet,
    DESIGNER_LEDGER_SCHEMA_.METADATA_KEY,
    schemaVersion,
  );
  return schemaVersion;
}

function schemaVersionLabel_(schemaVersion) {
  const labels = {
    [DESIGNER_LEDGER_SCHEMA_.LEGACY_MINIMAL]: 'legacy minimal schema',
    [DESIGNER_LEDGER_SCHEMA_.DESIGNER_LEDGER]: 'designer-ledger schema',
    [DESIGNER_LEDGER_SCHEMA_.PRODUCTION_SEED]: 'production-seed schema',
    [DESIGNER_LEDGER_SCHEMA_.UNKNOWN]: 'unknown／破損schema',
  };
  return labels[schemaVersion] || labels[DESIGNER_LEDGER_SCHEMA_.UNKNOWN];
}

function findMigrationSourceSettings_(spreadsheet) {
  const formal = spreadsheet.getSheetByName(ASSET_PREVIEW.SETTINGS_SHEET);
  const legacy = spreadsheet.getSheetByName(ASSET_PREVIEW.LEGACY_SETTINGS_SHEET);
  if (formal && legacy) {
    return { sheet: null, ambiguous: true, candidates: [formal, legacy] };
  }
  return {
    sheet: formal || legacy || null,
    ambiguous: false,
    candidates: [formal || legacy].filter(Boolean),
  };
}

function inferSettingsSchemaVersion_(spreadsheet, settingsSheet) {
  const explicit = readSettingsSchemaVersionExplicit_(settingsSheet);
  if (explicit) {
    return [
      DESIGNER_LEDGER_SCHEMA_.LEGACY_MINIMAL,
      DESIGNER_LEDGER_SCHEMA_.DESIGNER_LEDGER,
      DESIGNER_LEDGER_SCHEMA_.PRODUCTION_SEED,
    ].includes(explicit)
      ? explicit
      : DESIGNER_LEDGER_SCHEMA_.UNKNOWN;
  }
  try {
    resolveSettingsLayouts_(settingsSheet);
    const model = readDefinitionModelFromSettings_(settingsSheet);
    if (validateProductionSeedCoverage_(model).ok) {
      return DESIGNER_LEDGER_SCHEMA_.PRODUCTION_SEED;
    }
    const hasDesignerSheets = [
      ASSET_PREVIEW.GUIDE_SHEET,
      ASSET_PREVIEW.NAMING_RULES_SHEET,
      ASSET_PREVIEW.DEFINITION_DIFF_SHEET,
    ].some((name) => spreadsheet.getSheetByName(name));
    return hasDesignerSheets
      ? DESIGNER_LEDGER_SCHEMA_.DESIGNER_LEDGER
      : DESIGNER_LEDGER_SCHEMA_.LEGACY_MINIMAL;
  } catch (ignored) {
    return DESIGNER_LEDGER_SCHEMA_.UNKNOWN;
  }
}

function migrationTimestamp_(now) {
  const timeZone = typeof Session !== 'undefined' && Session.getScriptTimeZone
    ? Session.getScriptTimeZone()
    : 'Asia/Tokyo';
  return Utilities.formatDate(
    now || new Date(),
    timeZone || 'Asia/Tokyo',
    'yyyyMMdd_HHmmss',
  );
}

function createMigrationSettingsBackup_(spreadsheet, settingsSheet, schemaVersion, now) {
  const backup = createSettingsBackup_(spreadsheet, settingsSheet, now || new Date());
  replaceDeveloperMetadata_(
    backup,
    DESIGNER_LEDGER_SCHEMA_.BACKUP_SOURCE_KEY,
    schemaVersion,
  );
  replaceDeveloperMetadata_(
    backup,
    DESIGNER_LEDGER_SCHEMA_.BACKUP_NAME_KEY,
    backup.getName(),
  );
  return backup;
}

function ensureDesignerSupportSheets_(spreadsheet, settingsSheet, options) {
  const opts = options || {};
  let guideSheet = spreadsheet.getSheetByName(ASSET_PREVIEW.GUIDE_SHEET);
  if (!guideSheet) {
    guideSheet = spreadsheet.insertSheet(ASSET_PREVIEW.GUIDE_SHEET);
    guideSheet = preparePreviewSheet_(
      spreadsheet,
      ASSET_PREVIEW.GUIDE_SHEET,
      84,
      8,
    );
    buildUsageGuideSheet_(guideSheet);
  } else if (opts.rebuildGuide) {
    guideSheet = preparePreviewSheet_(
      spreadsheet,
      ASSET_PREVIEW.GUIDE_SHEET,
      84,
      8,
    );
    buildUsageGuideSheet_(guideSheet);
  }

  let namingRulesSheet = spreadsheet.getSheetByName(ASSET_PREVIEW.NAMING_RULES_SHEET);
  if (!namingRulesSheet) {
    namingRulesSheet = spreadsheet.insertSheet(ASSET_PREVIEW.NAMING_RULES_SHEET);
    namingRulesSheet = preparePreviewSheet_(
      spreadsheet,
      ASSET_PREVIEW.NAMING_RULES_SHEET,
      24,
      8,
    );
    buildNamingRulesSheet_(namingRulesSheet);
  }

  let diffSheet = spreadsheet.getSheetByName(ASSET_PREVIEW.DEFINITION_DIFF_SHEET);
  if (!diffSheet) {
    diffSheet = spreadsheet.insertSheet(ASSET_PREVIEW.DEFINITION_DIFF_SHEET);
    diffSheet = preparePreviewSheet_(
      spreadsheet,
      ASSET_PREVIEW.DEFINITION_DIFF_SHEET,
      24,
      12,
    );
    buildEmptyDefinitionDiffSheet_(diffSheet);
  }

  [guideSheet, namingRulesSheet, diffSheet].forEach((sheet) => sheet.showSheet());
  return { guideSheet, namingRulesSheet, diffSheet, settingsSheet };
}

function usageGuideContent_() {
  const C = ASSET_PREVIEW.COLORS;
  const quickSteps = [
    ['1', '対象を選択', '設定シートで編集対象キャラクターを選択する', C.bodyStrong],
    ['2', '定義を入力', '必要なBody・Head・表情定義を入力する', C.input],
    ['3', '一覧を更新', '「素材管理 → キャラクター別一覧を再生成」を実行する', C.headStrong],
    ['4', 'ファイル名をコピー', '素材リストの「最終ファイル名」列をコピーし、書き出し名に使用する', C.success],
  ];
  const guideRows = [
    ['やりたいこと', '手順', '反映タイミング'],
    ['表情をまとめて追加', '設定上部で対象を選択 → 素材管理 → 定義を追加 → 表情定義をまとめて追加 → 1行1コードまたはTSVを貼り付け', '一覧を再生成したとき'],
    ['Body／Headを追加', '対象を選択 → 各「まとめて追加」へTSVを貼り付け → ダイアログの結果件数を確認', '一覧を再生成したとき'],
    ['同じマスターを別キャラへ適用', '編集対象を切り替え、同じTSVを再実行。完全一致は既存としてスキップされます', '一覧を再生成したとき'],
    ['例外名を1件だけ追加', '素材管理 → 個別対応 → 任意ファイル名を1件追加 → 拡張子なしの書き出し名を入力', '一覧を再生成したとき'],
    ['不要な1件を除外', '素材管理 → 個別対応 → ファイル名を除外 → 最終ファイル名を完全一致で入力', '一覧を再生成したとき'],
    ['命名要素の順番を変更', '命名ルールの黄色セルで1～5を並べ替える。重複・欠番は不可', '一覧を再生成したとき'],
    ['キャラ間の不足を確認', '素材管理 → 差分確認を更新。●共通／◆固有／×不足候補／–使用OFFを確認', '明示更新したとき'],
    ['新しい空台帳を始める', '管理対象シートがない空台帳で、素材管理 → 初期セットアップ', '本番seedを新規作成'],
    ['旧台帳を更新する', '素材管理 → 管理・復旧 → 本番初期値へ移行。設定とカスタム値は自動退避・保持されます', '移行成功後'],
    ['個別対応を残して初期状態へ戻す', '素材管理 → 管理・復旧 → 設定を本番初期状態へ戻す（個別対応を保持）', '一覧は自動更新しません'],
    ['個別対応も削除する', '素材管理 → 管理・復旧 → 設定を完全初期化（個別対応も削除）。確認文字列「完全初期化」を入力します', '一覧は自動更新しません'],
    ['現行版の表示だけを直す', '素材管理 → 管理・復旧 → 設定レイアウトを修復', '修復完了時'],
  ];
  const roles = [
    ['設定', '入力の正本。編集対象、定義、使用状態を管理します。'],
    ['命名ルール', 'Body／Headの要素順を管理します。定義値自体は変えません。'],
    ['差分確認', 'キャラクター間の予定・依頼差分です。実PNGの存在確認ではありません。'],
    ['素材リスト_Ai、素材リスト_Rena など', 'デザイナーが淡い緑の「最終ファイル名」列をコピーする一覧です。'],
  ];
  const notices = [
    'Wet表情を別の表情として登録する必要はありません。衣装の乾燥／Wet設定から自動で展開します。',
    'NAKEDとUNDERWEARには共有できるHead素材があります。差分確認の「↗共有」を確認してください。',
    '論理ファイル数と実際の描き分け数は異なります。最終ファイル名は衣装ごとに維持します。',
    'Google Drive上の実ファイル確認や自動複製は行いません。設定変更は一覧を再生成して反映します。',
  ];
  return {
    quickSteps,
    guideRows,
    roles,
    notices,
  };
}

function calculateUsageGuideLayout_(content) {
  const source = content || usageGuideContent_();
  let cursor = 1;
  const layout = {};
  layout.titleStart = cursor;
  cursor += 2;
  layout.descriptionStart = cursor;
  cursor += 2;
  cursor += 1;
  layout.quickTitleStart = cursor;
  cursor += 2;
  cursor += 1;
  layout.quickHeaderStart = cursor;
  layout.quickBodyStart = cursor + 2;
  cursor = layout.quickBodyStart + 4;
  cursor += 2;
  layout.guideTitleStart = cursor;
  cursor += 2;
  layout.guideRowsStart = cursor;
  layout.guideRowsEnd = source.guideRows.length
    ? cursor + source.guideRows.length * 3 - 1
    : cursor - 1;
  cursor = layout.guideRowsEnd + 1;
  cursor += 2;
  layout.rolesTitleStart = cursor;
  cursor += 2;
  layout.rolesStart = cursor;
  layout.rolesEnd = source.roles.length
    ? cursor + source.roles.length * 2 - 1
    : cursor - 1;
  cursor = layout.rolesEnd + 1;
  cursor += 2;
  layout.noticesTitleStart = cursor;
  cursor += 2;
  layout.noticesStart = cursor;
  layout.noticesEnd = source.notices.length
    ? cursor + source.notices.length * 2 - 1
    : cursor - 1;
  layout.lastContentRow = Math.max(
    layout.quickBodyStart + 3,
    layout.guideRowsEnd,
    layout.rolesEnd,
    layout.noticesEnd,
  );
  layout.requiredRows = Math.max(84, layout.lastContentRow + 3);
  return layout;
}

function usageGuideMergePlan_(content, layout) {
  const source = content || usageGuideContent_();
  const resolved = layout || calculateUsageGuideLayout_(source);
  const plan = [
    { row: resolved.titleStart, column: 1, rows: 2, columns: 8, label: 'title' },
    { row: resolved.descriptionStart, column: 1, rows: 2, columns: 8, label: 'description' },
    { row: resolved.quickTitleStart, column: 1, rows: 2, columns: 8, label: 'quick-title' },
    { row: resolved.guideTitleStart, column: 1, rows: 2, columns: 8, label: 'guide-title' },
    { row: resolved.rolesTitleStart, column: 1, rows: 2, columns: 8, label: 'roles-title' },
    { row: resolved.noticesTitleStart, column: 1, rows: 2, columns: 8, label: 'notices-title' },
  ];
  source.quickSteps.forEach((step, index) => {
    const column = index * 2 + 1;
    plan.push({
      row: resolved.quickHeaderStart,
      column,
      rows: 2,
      columns: 2,
      label: `quick-header-${index}`,
    });
    plan.push({
      row: resolved.quickBodyStart,
      column,
      rows: 4,
      columns: 2,
      label: `quick-body-${index}`,
    });
  });
  source.guideRows.forEach((values, index) => {
    const row = resolved.guideRowsStart + index * 3;
    [
      [1, 2, 'goal'],
      [3, 4, 'steps'],
      [7, 2, 'timing'],
    ].forEach(([column, columns, label]) => plan.push({
      row,
      column,
      rows: 3,
      columns,
      label: `guide-${index}-${label}`,
    }));
  });
  source.roles.forEach((role, index) => {
    const row = resolved.rolesStart + index * 2;
    plan.push({
      row,
      column: 1,
      rows: 2,
      columns: 2,
      label: `role-${index}-name`,
    });
    plan.push({
      row,
      column: 3,
      rows: 2,
      columns: 6,
      label: `role-${index}-description`,
    });
  });
  source.notices.forEach((notice, index) => {
    plan.push({
      row: resolved.noticesStart + index * 2,
      column: 1,
      rows: 2,
      columns: 8,
      label: `notice-${index}`,
    });
  });
  return plan;
}

function rectangularRangesOverlap_(left, right) {
  return !(
    left.row + left.rows <= right.row
    || right.row + right.rows <= left.row
    || left.column + left.columns <= right.column
    || right.column + right.columns <= left.column
  );
}

function rectangularRangesEqual_(left, right) {
  return left.row === right.row
    && left.column === right.column
    && left.rows === right.rows
    && left.columns === right.columns;
}

function findMergePlanIntersections_(plan) {
  const ranges = plan || [];
  const intersections = [];
  for (let leftIndex = 0; leftIndex < ranges.length; leftIndex += 1) {
    for (let rightIndex = leftIndex + 1; rightIndex < ranges.length; rightIndex += 1) {
      const left = ranges[leftIndex];
      const right = ranges[rightIndex];
      if (
        rectangularRangesOverlap_(left, right)
        && !rectangularRangesEqual_(left, right)
      ) {
        intersections.push({ left, right });
      }
    }
  }
  return intersections;
}

function assertMergePlanHasNoIntersections_(plan, label) {
  const intersections = findMergePlanIntersections_(plan);
  if (!intersections.length) return;
  const first = intersections[0];
  throw new Error(
    `${label || '結合計画'}の結合範囲が交差しています：`
      + `${first.left.label || 'range'} / ${first.right.label || 'range'}`,
  );
}

function buildUsageGuideSheet_(sheet, suppliedContent, options) {
  const C = ASSET_PREVIEW.COLORS;
  const content = suppliedContent || usageGuideContent_();
  const layout = calculateUsageGuideLayout_(content);
  const mergePlan = usageGuideMergePlan_(content, layout);
  assertMergePlanHasNoIntersections_(mergePlan, '使い方');
  const columns = 8;
  ensureSheetSize_(sheet, layout.requiredRows, columns);
  setGridBase_(sheet, layout.requiredRows, columns);
  sheet.setTabColor('#26A269');
  sheet.setFrozenRows(4);
  sheet.setColumnWidths(1, columns, 120);
  sheet.setColumnWidth(1, 86);
  sheet.setColumnWidth(2, 170);
  sheet.setColumnWidths(3, 5, 150);
  sheet.setColumnWidth(8, 180);

  mergeAndStyle_(sheet, layout.titleStart, 1, 2, columns, '使い方｜キャラクター素材命名台帳', {
    background: C.title,
    fontColor: C.titleInk,
    fontSize: 17,
    bold: true,
    align: 'left',
  });
  mergeAndStyle_(
    sheet,
    layout.descriptionStart,
    1,
    2,
    columns,
    '設定した定義からファイル名一覧を生成します。書き出し時は「最終ファイル名」列を使用してください。',
    {
      background: '#E8ECF4',
      fontColor: C.ink,
      fontSize: 10,
      bold: false,
      align: 'left',
    },
  );

  mergeAndStyle_(sheet, layout.quickTitleStart, 1, 2, columns, '基本操作', {
    background: C.header,
    fontColor: C.headerInk,
    fontSize: 12,
    bold: true,
    align: 'left',
  });
  content.quickSteps.forEach((step, index) => {
    const column = index * 2 + 1;
    mergeAndStyle_(
      sheet,
      layout.quickHeaderStart,
      column,
      2,
      2,
      `${step[0]}｜${step[1]}`,
      {
        background: step[3],
        fontColor: C.ink,
        fontSize: 11,
        bold: true,
        align: 'center',
      },
    );
    mergeAndStyle_(sheet, layout.quickBodyStart, column, 4, 2, step[2], {
      background: '#FFFFFF',
      fontColor: C.ink,
      fontSize: 9,
      bold: false,
      align: 'left',
    });
  });

  mergeAndStyle_(sheet, layout.guideTitleStart, 1, 2, columns, '操作一覧', {
    background: C.header,
    fontColor: C.headerInk,
    fontSize: 12,
    bold: true,
    align: 'left',
  });
  content.guideRows.forEach((values, index) => {
    const row = layout.guideRowsStart + index * 3;
    mergeAndStyle_(sheet, row, 1, 3, 2, values[0], {
      background: index === 0 ? '#DDE2EA' : '#FFFFFF',
      fontColor: C.ink,
      fontSize: 9,
      bold: index === 0,
      align: 'left',
    });
    mergeAndStyle_(sheet, row, 3, 3, 4, values[1], {
      background: index === 0 ? '#DDE2EA' : '#FFFFFF',
      fontColor: C.ink,
      fontSize: 9,
      bold: index === 0,
      align: 'left',
    });
    mergeAndStyle_(sheet, row, 7, 3, 2, values[2], {
      background: index === 0 ? '#DDE2EA' : '#F7F8FA',
      fontColor: C.ink,
      fontSize: 9,
      bold: index === 0,
      align: 'left',
    });
    if (index === 0) {
      maybeFailMigrationStage_(options, 'temporary-guide-draw');
    }
  });

  mergeAndStyle_(sheet, layout.rolesTitleStart, 1, 2, columns, 'シート構成', {
    background: C.header,
    fontColor: C.headerInk,
    fontSize: 12,
    bold: true,
    align: 'left',
  });
  content.roles.forEach((role, index) => {
    const row = layout.rolesStart + index * 2;
    mergeAndStyle_(sheet, row, 1, 2, 2, role[0], {
      background: index % 2 ? C.head : C.body,
      fontColor: C.ink,
      fontSize: 9,
      bold: true,
      align: 'left',
    });
    mergeAndStyle_(sheet, row, 3, 2, 6, role[1], {
      background: '#FFFFFF',
      fontColor: C.ink,
      fontSize: 9,
      bold: false,
      align: 'left',
    });
  });

  mergeAndStyle_(sheet, layout.noticesTitleStart, 1, 2, columns, '運用上の注意', {
    background: '#8A4B08',
    fontColor: '#FFFFFF',
    fontSize: 12,
    bold: true,
    align: 'left',
  });
  content.notices.forEach((notice, index) => {
    mergeAndStyle_(sheet, layout.noticesStart + index * 2, 1, 2, columns, `・${notice}`, {
      background: index % 2 ? '#FFF8E7' : C.warning,
      fontColor: C.ink,
      fontSize: 9,
      bold: false,
      align: 'left',
    });
  });
  assertSheetMergeRangesDoNotOverlap_(sheet);
  return {
    layout,
    mergePlan,
    intersectionCount: 0,
  };
}

function defaultNamingRules_() {
  return {
    body: ASSET_PREVIEW.NAMING_RULES.body.slice(),
    head: ASSET_PREVIEW.NAMING_RULES.head.slice(),
  };
}

function normalizeNamingRuleOrder_(kind, value) {
  const expected = ASSET_PREVIEW.NAMING_RULES[kind];
  const supplied = Array.isArray(value) ? value.map((token) => String(token || '').trim()) : [];
  if (
    supplied.length !== expected.length
    || new Set(supplied).size !== expected.length
    || expected.some((token) => !supplied.includes(token))
  ) {
    throw new Error(
      `${kind === 'body' ? 'Body' : 'Head'}の命名順序は、`
        + `${expected.join('、')}を各1回ずつ使用してください。`,
    );
  }
  return supplied;
}

function normalizeNamingRules_(rules) {
  const source = rules || defaultNamingRules_();
  return {
    body: normalizeNamingRuleOrder_('body', source.body || ASSET_PREVIEW.NAMING_RULES.body),
    head: normalizeNamingRuleOrder_('head', source.head || ASSET_PREVIEW.NAMING_RULES.head),
  };
}

function buildNamingRulesSheet_(sheet) {
  const C = ASSET_PREVIEW.COLORS;
  const layout = NAMING_RULE_LAYOUT_;
  const rows = 24;
  const columns = 8;
  ensureSheetSize_(sheet, rows, columns);
  setGridBase_(sheet, rows, columns);
  sheet.setTabColor('#8B5CF6');
  sheet.setFrozenRows(4);
  sheet.setColumnWidths(1, columns, 110);
  sheet.setColumnWidth(1, 150);
  sheet.setColumnWidth(2, 82);
  sheet.setColumnWidth(5, 150);
  sheet.setColumnWidth(6, 82);

  mergeAndStyle_(sheet, 1, 1, 2, columns, '命名ルール｜要素の順番', {
    background: C.title,
    fontColor: C.titleInk,
    fontSize: 16,
    bold: true,
    align: 'left',
  });
  mergeAndStyle_(
    sheet,
    3,
    1,
    2,
    columns,
    '黄色セルで1～5を並べ替えます。変更後は「キャラクター別一覧を再生成」で反映します。',
    {
      background: '#E8ECF4',
      fontColor: C.ink,
      fontSize: 10,
      bold: false,
      align: 'left',
    },
  );
  mergeAndStyle_(sheet, 6, 1, 1, 3, 'Body順序表', {
    background: C.bodyStrong,
    fontColor: C.ink,
    fontSize: 11,
    bold: true,
    align: 'left',
  });
  mergeAndStyle_(sheet, 6, 5, 1, 3, 'Head順序表', {
    background: C.headStrong,
    fontColor: C.ink,
    fontSize: 11,
    bold: true,
    align: 'left',
  });
  sheet.getRange(7, 1, 1, 2).setValues([['要素', '順番']]);
  sheet.getRange(7, 5, 1, 2).setValues([['要素', '順番']]);
  sheet.getRangeList(['A7:B7', 'E7:F7'])
    .setBackground(C.header)
    .setFontColor(C.headerInk)
    .setFontWeight('bold')
    .setHorizontalAlignment('center')
    .setBorder(
      true,
      true,
      true,
      true,
      true,
      true,
      C.grid,
      SpreadsheetApp.BorderStyle.SOLID,
    );

  const defaults = defaultNamingRules_();
  const bodyValues = ASSET_PREVIEW.NAMING_RULES.body.map((token) => [
    token,
    defaults.body.indexOf(token) + 1,
  ]);
  const headValues = ASSET_PREVIEW.NAMING_RULES.head.map((token) => [
    token,
    defaults.head.indexOf(token) + 1,
  ]);
  sheet.getRange(layout.firstRuleRow, 1, layout.ruleCount, 2).setValues(bodyValues);
  sheet.getRange(layout.firstRuleRow, 5, layout.ruleCount, 2).setValues(headValues);
  sheet.getRangeList(['A8:A12', 'E8:E12'])
    .setBackground(C.readOnly)
    .setFontWeight('bold')
    .setHorizontalAlignment('left');
  sheet.getRangeList(['B8:B12', 'F8:F12'])
    .setBackground(C.input)
    .setHorizontalAlignment('center');
  sheet.getRangeList(['A8:B12', 'E8:F12'])
    .setBorder(
      true,
      true,
      true,
      true,
      true,
      true,
      C.grid,
      SpreadsheetApp.BorderStyle.SOLID,
    );
  const orderRule = buildValueListValidationRule_([1, 2, 3, 4, 5]);
  sheet.getRange(layout.firstRuleRow, layout.bodyOrderColumn, layout.ruleCount, 1)
    .setDataValidation(orderRule);
  sheet.getRange(layout.firstRuleRow, layout.headOrderColumn, layout.ruleCount, 1)
    .setDataValidation(orderRule);

  mergeAndStyle_(sheet, 14, 1, 1, 3, '現在のBody出力例', {
    background: C.body,
    fontColor: C.ink,
    fontSize: 10,
    bold: true,
    align: 'left',
  });
  mergeAndStyle_(sheet, 14, 5, 1, 3, '現在のHead出力例', {
    background: C.head,
    fontColor: C.ink,
    fontSize: 10,
    bold: true,
    align: 'left',
  });
  mergeAndStyle_(sheet, 16, 1, 2, 4, '', {
    background: C.success,
    fontColor: C.ink,
    fontSize: 9,
    bold: true,
    align: 'left',
  });
  mergeAndStyle_(sheet, 16, 5, 2, 4, '', {
    background: C.success,
    fontColor: C.ink,
    fontSize: 9,
    bold: true,
    align: 'left',
  });
  mergeAndStyle_(
    sheet,
    20,
    1,
    3,
    columns,
    '固定：ADVBody／ADVHeadは先頭、拡張子は付けず、区切りは「_」です。空の要素は省略し、直接追加した名前は変更しません。',
    {
      background: '#F0F2F6',
      fontColor: C.muted,
      fontSize: 9,
      bold: false,
      align: 'left',
    },
  );
  updateNamingRuleExamples_(sheet, defaults);
  flushSheetPresentationBatch_(sheet);
}

function readNamingRules_(sheet, options) {
  if (!sheet) {
    if (options && options.throwOnError) {
      throw new Error('「命名ルール」がありません。初期セットアップまたは一覧再生成で作成してください。');
    }
    return defaultNamingRules_();
  }
  const layout = NAMING_RULE_LAYOUT_;
  const readKind = (kind, tokenColumn, orderColumn) => {
    const tokens = sheet
      .getRange(layout.firstRuleRow, tokenColumn, layout.ruleCount, 1)
      .getDisplayValues()
      .map((row) => String(row[0] || '').trim());
    const orders = sheet
      .getRange(layout.firstRuleRow, orderColumn, layout.ruleCount, 1)
      .getValues()
      .map((row) => Number(row[0]));
    const expected = ASSET_PREVIEW.NAMING_RULES[kind];
    if (
      tokens.length !== expected.length
      || new Set(tokens).size !== expected.length
      || expected.some((token) => !tokens.includes(token))
    ) {
      throw new Error(`${kind === 'body' ? 'Body' : 'Head'}順序表に未登録または重複トークンがあります。`);
    }
    const expectedOrders = expected.map((_, index) => index + 1);
    if (
      orders.some((order) => !Number.isInteger(order))
      || new Set(orders).size !== expected.length
      || expectedOrders.some((order) => !orders.includes(order))
    ) {
      throw new Error(`${kind === 'body' ? 'Body' : 'Head'}順序は1～${expected.length}を重複・欠番なく設定してください。`);
    }
    return tokens
      .map((token, index) => ({ token, order: orders[index] }))
      .sort((a, b) => a.order - b.order)
      .map((item) => item.token);
  };
  return normalizeNamingRules_({
    body: readKind('body', layout.bodyTokenColumn, layout.bodyOrderColumn),
    head: readKind('head', layout.headTokenColumn, layout.headOrderColumn),
  });
}

function updateNamingRuleExamples_(sheet, rules) {
  if (!sheet) return;
  const bodyExample = buildFinalFileName_({
    type: 'Body',
    character: 'Ai',
    assetSet: 'SCHOOLUNIFORM',
    durability: '4',
    underwear: 'あり',
    wet: 'あり',
  }, rules);
  const headExample = buildFinalFileName_({
    type: 'Head',
    character: 'Ai',
    assetSet: 'SCHOOLUNIFORM',
    expression: 'Default',
    blink: '1',
    wet: 'あり',
  }, rules);
  sheet.getRange(
    NAMING_RULE_LAYOUT_.exampleRow,
    NAMING_RULE_LAYOUT_.bodyExampleColumn,
  ).setValue(bodyExample);
  sheet.getRange(
    NAMING_RULE_LAYOUT_.exampleRow,
    NAMING_RULE_LAYOUT_.headExampleColumn,
  ).setValue(headExample);
}

function buildEmptyDefinitionDiffSheet_(sheet) {
  const C = ASSET_PREVIEW.COLORS;
  ensureSheetSize_(sheet, 24, 12);
  setGridBase_(sheet, 24, 12);
  sheet.setTabColor('#E67E22');
  mergeAndStyle_(sheet, 1, 1, 2, 12, '差分確認｜定義上の共通・固有・不足', {
    background: C.title,
    fontColor: C.titleInk,
    fontSize: 16,
    bold: true,
    align: 'left',
  });
  mergeAndStyle_(
    sheet,
    3,
    1,
    2,
    12,
    '定義上の差分です。実PNGの存在確認ではありません。メニュー「差分確認を更新」で作成します。',
    {
      background: C.warning,
      fontColor: C.ink,
      fontSize: 10,
      bold: true,
      align: 'left',
    },
  );
  flushSheetPresentationBatch_(sheet);
}

function updateDefinitionDiff() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const settingsSheet = spreadsheet.getSheetByName(ASSET_PREVIEW.SETTINGS_SHEET);
  if (!settingsSheet) {
    SpreadsheetApp.getUi().alert(
      '「設定」がないため差分を更新できません。先に初期セットアップを実行してください。',
    );
    return;
  }
  try {
    const result = updateDefinitionDiffSheet_(spreadsheet, settingsSheet);
    spreadsheet.setActiveSheet(result.sheet);
    spreadsheet.toast(
      `Body ${result.bodyRows}件 / Headセット ${result.headRows}件 / `
        + `表情 ${result.expressionRows}件 / 詳細 ${result.detailRows}件`,
      '差分確認を更新しました',
      7,
    );
  } catch (error) {
    SpreadsheetApp.getUi().alert(
      '差分確認を更新できませんでした。',
      String(error && error.message ? error.message : error),
      SpreadsheetApp.getUi().ButtonSet.OK,
    );
  }
}

function updateDefinitionDiffSheet_(spreadsheet, settingsSheet, options) {
  const opts = options || {};
  const supportSheets = opts.supportSheetsPrepared
    ? {
      diffSheet: spreadsheet.getSheetByName(ASSET_PREVIEW.DEFINITION_DIFF_SHEET),
      namingRulesSheet: spreadsheet.getSheetByName(ASSET_PREVIEW.NAMING_RULES_SHEET),
    }
    : ensureDesignerSupportSheets_(spreadsheet, settingsSheet);
  const namingRules = opts.namingRules || readNamingRules_(
    supportSheets.namingRulesSheet,
    { throwOnError: true },
  );
  const model = readDefinitionModelFromSettings_(settingsSheet);
  const diffModel = buildDefinitionDiffModel_(model, namingRules);
  const sheet = drawDefinitionDiffSheet_(
    spreadsheet,
    supportSheets.diffSheet,
    diffModel,
  );
  return {
    sheet,
    diffModel,
    bodyRows: diffModel.blocks.body.length,
    headRows: diffModel.blocks.head.length,
    expressionRows: diffModel.blocks.expressions.length,
    detailRows: diffModel.details.length,
  };
}

function refreshDisplaySheets() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  try {
    const result = refreshDisplaySheets_(spreadsheet);
    if (!result.updated) {
      SpreadsheetApp.getUi().alert(
        '表示シートを更新できません。',
        result.message,
        SpreadsheetApp.getUi().ButtonSet.OK,
      );
      return;
    }
    SpreadsheetApp.flush();
    spreadsheet.setActiveSheet(result.guideSheet);
    spreadsheet.toast(
      '「使い方」と「差分確認」を更新しました。設定と素材リストは変更していません。',
      '表示シートを更新',
      7,
    );
  } catch (error) {
    SpreadsheetApp.getUi().alert(
      '表示シートを更新できませんでした。',
      `既存の「使い方」と「差分確認」は保持しています。`
        + `${String(error && error.message ? error.message : error)}`,
      SpreadsheetApp.getUi().ButtonSet.OK,
    );
  }
}

function maybeFailDisplayRefreshStage_(options, stage) {
  if (options && options.failStage === stage) {
    throw new Error(`検証用表示更新障害：${stage}`);
  }
}

function refreshDisplaySheets_(spreadsheet, options) {
  const opts = options || {};
  const settingsSheet = spreadsheet.getSheetByName(ASSET_PREVIEW.SETTINGS_SHEET);
  if (!settingsSheet) {
    return {
      updated: false,
      reason: 'settings-missing',
      message: '「設定」がありません。表示更新の前に台帳の状態を確認してください。',
    };
  }
  const schema = inferSettingsSchemaVersion_(spreadsheet, settingsSheet);
  if (schema !== DESIGNER_LEDGER_SCHEMA_.PRODUCTION_SEED) {
    return {
      updated: false,
      reason: 'production-schema-required',
      message: '本番seedへ移行済みの台帳だけを更新できます。旧台帳は「本番初期値へ移行」を使用してください。',
    };
  }
  const namingRulesSheet = spreadsheet.getSheetByName(
    ASSET_PREVIEW.NAMING_RULES_SHEET,
  );
  if (!namingRulesSheet) {
    return {
      updated: false,
      reason: 'naming-rules-missing',
      message: '「命名ルール」がありません。設定値を推測せず更新を停止しました。',
    };
  }
  const namingRules = readNamingRules_(namingRulesSheet, { throwOnError: true });
  const model = readDefinitionModelFromSettings_(settingsSheet);
  const diffModel = buildDefinitionDiffModel_(model, namingRules);
  const timestamp = migrationTimestamp_(opts.now || new Date());
  const temporarySheets = [];
  const renameLog = [];
  const oldTargets = [
    {
      sheet: spreadsheet.getSheetByName(ASSET_PREVIEW.GUIDE_SHEET),
      finalName: ASSET_PREVIEW.GUIDE_SHEET,
    },
    {
      sheet: spreadsheet.getSheetByName(ASSET_PREVIEW.DEFINITION_DIFF_SHEET),
      finalName: ASSET_PREVIEW.DEFINITION_DIFF_SHEET,
    },
  ];
  let guideSheet = null;
  let diffSheet = null;
  try {
    guideSheet = preparePreviewSheet_(
      spreadsheet,
      nextAvailableSheetName_(
        spreadsheet,
        `一時_表示更新_${timestamp}_使い方`,
      ),
      84,
      8,
    );
    temporarySheets.push(guideSheet);
    guideSheet.hideSheet();
    buildUsageGuideSheet_(guideSheet);
    maybeFailDisplayRefreshStage_(opts, 'temporary-guide');

    const temporaryDiffName = nextAvailableSheetName_(
      spreadsheet,
      `一時_表示更新_${timestamp}_差分確認`,
    );
    diffSheet = spreadsheet.insertSheet(temporaryDiffName);
    temporarySheets.push(diffSheet);
    diffSheet.hideSheet();
    diffSheet = drawDefinitionDiffSheet_(
      spreadsheet,
      diffSheet,
      diffModel,
      temporaryDiffName,
      { keepHidden: true },
    );
    assertSheetMergeRangesDoNotOverlap_(diffSheet);
    maybeFailDisplayRefreshStage_(opts, 'temporary-diff');

    oldTargets.forEach((target) => {
      if (!target.sheet) return;
      renameMigrationSheet_(
        target.sheet,
        nextAvailableSheetName_(
          spreadsheet,
          `一時_表示更新_旧_${timestamp}_${target.finalName}`,
        ),
        renameLog,
      );
      target.sheet.hideSheet();
    });
    renameMigrationSheet_(
      guideSheet,
      ASSET_PREVIEW.GUIDE_SHEET,
      renameLog,
    );
    guideSheet.showSheet();
    maybeFailDisplayRefreshStage_(opts, 'guide-name-switch');
    renameMigrationSheet_(
      diffSheet,
      ASSET_PREVIEW.DEFINITION_DIFF_SHEET,
      renameLog,
    );
    diffSheet.showSheet();
    maybeFailDisplayRefreshStage_(opts, 'diff-name-switch');
  } catch (error) {
    restoreMigrationRenames_(renameLog);
    temporarySheets.forEach((sheet) => {
      try {
        spreadsheet.deleteSheet(sheet);
      } catch (ignored) {
        // 正式な表示シートの復元を優先する。
      }
    });
    throw error;
  }

  spreadsheet.setActiveSheet(guideSheet);
  let staleTemporaryCount = 0;
  oldTargets.forEach((target) => {
    if (!target.sheet) return;
    try {
      spreadsheet.deleteSheet(target.sheet);
    } catch (ignored) {
      staleTemporaryCount += 1;
    }
  });
  return {
    updated: true,
    reason: 'success',
    guideSheet,
    diffSheet,
    schema,
    staleTemporaryCount,
    changedSheets: [
      ASSET_PREVIEW.GUIDE_SHEET,
      ASSET_PREVIEW.DEFINITION_DIFF_SHEET,
    ],
  };
}

function normalizeLogicalToken_(value) {
  return String(value == null ? '' : value).normalize('NFKC').trim();
}

function definitionDisplayName_(displayName, fallbackName) {
  return normalizeLogicalToken_(displayName)
    || normalizeLogicalToken_(fallbackName)
    || '名称未設定';
}

function bodyDefinitionDisplayName_(definition, durability) {
  return [
    definitionDisplayName_(definition.displayName, definition.assetSetCode),
    durability ? `耐久${normalizeLogicalToken_(durability)}` : '耐久なし',
    `下着${normalizeBinaryOption_(definition.underwear)}`,
    `濡れ${normalizeBinaryOption_(definition.wet)}`,
  ].join('・');
}

function characterCodeForDefinition_(model, token) {
  const character = findCharacterByExactToken_(model, token);
  return character ? normalizeLogicalToken_(character.outputCode) : '';
}

function bodyDefinitionLogicalKey_(definition, durability) {
  return [
    'Costume', normalizeLogicalToken_(definition.assetSetCode),
    'Durability', normalizeLogicalToken_(durability),
    'UnderWear', normalizeBinaryOption_(definition.underwear),
    'Wet', normalizeBinaryOption_(definition.wet),
  ].join('|');
}

function headDefinitionLogicalKey_(definition) {
  return [
    'HeadSet', normalizeLogicalToken_(definition.assetSetCode),
    'Wet', normalizeBinaryOption_(definition.wet),
  ].join('|');
}

function expressionDefinitionLogicalKey_(expression) {
  return `Expression|${normalizeLogicalToken_(expression.outputCode)}`;
}

function assetLogicalKeyWithoutCharacter_(asset) {
  if (asset.source === 'direct') return `Direct|${normalizeLogicalToken_(asset.finalName)}`;
  if (asset.type === 'Body') {
    return [
      'Body',
      `Costume=${normalizeLogicalToken_(asset.assetSet)}`,
      `Durability=${normalizeLogicalToken_(asset.durability)}`,
      `UnderWear=${normalizeBinaryOption_(asset.underwear)}`,
      `Wet=${normalizeBinaryOption_(asset.wet)}`,
    ].join('|');
  }
  return [
    'Head',
    `HeadSet=${normalizeLogicalToken_(asset.assetSet)}`,
    `Expression=${normalizeLogicalToken_(asset.expression)}`,
    `Blink=${normalizeLogicalToken_(asset.blink)}`,
    `Wet=${normalizeBinaryOption_(asset.wet)}`,
  ].join('|');
}

function addDefinitionDiffEntry_(map, key, displayName, characterCode, enabled, example) {
  if (!key || !characterCode) return;
  if (!map.has(key)) {
    map.set(key, {
      key,
      displayName: normalizeLogicalToken_(displayName) || '名称未設定',
      characterStates: new Map(),
      examples: new Map(),
      notes: new Set(),
    });
  }
  const entry = map.get(key);
  const nextState = isEnabled_(enabled) ? 'active' : 'off';
  const currentState = entry.characterStates.get(characterCode);
  if (currentState !== 'active' || nextState === 'active') {
    entry.characterStates.set(characterCode, nextState);
  }
  if (example && !entry.examples.has(characterCode)) {
    entry.examples.set(characterCode, example);
  }
}

function classifyDefinitionDiffEntry_(entry, characters) {
  const active = [];
  const off = [];
  const missing = [];
  characters.forEach((character) => {
    const state = entry.characterStates.get(character.code);
    if (state === 'active') active.push(character.code);
    else if (state === 'off') off.push(character.code);
    else missing.push(character.code);
  });
  let judgment;
  if (!active.length && off.length) {
    judgment = '使用OFF';
  } else if (active.length === characters.length && characters.length) {
    judgment = '全員共通';
  } else if (active.length === 1) {
    judgment = `${active[0]}固有`;
  } else if (active.length > 1) {
    judgment = `${active.join('／')}共通`;
  } else {
    judgment = '定義なし';
  }
  if (missing.length && active.length) {
    judgment += ` / ${missing.join('／')}不足`;
  }
  return { active, off, missing, judgment };
}

function finalizeDefinitionDiffEntries_(map, characters, classification) {
  return Array.from(map.values())
    .map((entry) => {
      const classificationResult = classifyDefinitionDiffEntry_(entry, characters);
      return Object.assign({}, entry, classificationResult, { classification });
    })
    .sort((a, b) => a.key.localeCompare(b.key, 'ja'));
}

function buildDefinitionDiffModel_(model, namingRules) {
  const characters = [];
  const seenCodes = new Set();
  (model.characters || []).forEach((character) => {
    const code = normalizeLogicalToken_(character.outputCode);
    if (!code || seenCodes.has(code)) return;
    seenCodes.add(code);
    characters.push({
      code,
      name: normalizeLogicalToken_(character.referenceName) || code,
      enabled: isEnabled_(character.enabled),
    });
  });

  const bodyMap = new Map();
  (model.bodyDefinitions || []).forEach((definition) => {
    if (!isMeaningfulBodyDefinition_(definition)) return;
    const characterCode = characterCodeForDefinition_(model, definition.characterReference);
    parseDurabilityValues_(definition.durability).forEach((durability) => {
      addDefinitionDiffEntry_(
        bodyMap,
        bodyDefinitionLogicalKey_(definition, durability),
        bodyDefinitionDisplayName_(definition, durability),
        characterCode,
        definition.enabled,
        '',
      );
    });
  });

  const headMap = new Map();
  (model.headDefinitions || []).forEach((definition) => {
    if (!isMeaningfulHeadDefinition_(definition)) return;
    addDefinitionDiffEntry_(
      headMap,
      headDefinitionLogicalKey_(definition),
      definitionDisplayName_(definition.displayName, definition.assetSetCode),
      characterCodeForDefinition_(model, definition.characterReference),
      definition.enabled,
      '',
    );
  });

  const expressionMap = new Map();
  (model.expressions || []).forEach((expression) => {
    if (!isMeaningfulExpressionDefinition_(expression)) return;
    addDefinitionDiffEntry_(
      expressionMap,
      expressionDefinitionLogicalKey_(expression),
      definitionDisplayName_(expression.referenceName, expression.outputCode),
      characterCodeForDefinition_(
        model,
        effectiveExpressionCharacterReference_(expression),
      ),
      expression.enabled,
      '',
    );
  });

  const body = finalizeDefinitionDiffEntries_(bodyMap, characters, 'Body・衣装');
  const head = finalizeDefinitionDiffEntries_(headMap, characters, 'Headセット');
  const expressions = finalizeDefinitionDiffEntries_(
    expressionMap,
    characters,
    '表情',
  );

  const generatedAssets = expandAssetDefinitionsBase_(model, namingRules);
  const activeExclusions = new Set(enabledAssetExclusions_(model.exceptions || []));
  const outputMap = new Map();
  generatedAssets.forEach((asset) => {
    const key = assetLogicalKeyWithoutCharacter_(asset);
    addDefinitionDiffEntry_(
      outputMap,
      key,
      asset.type === 'Body'
        ? `${asset.assetSet} / 耐久${asset.durability}`
        : `${asset.assetSet} / ${asset.expression} / ${asset.blink}`,
      asset.character,
      true,
      asset.finalName,
    );
    if (activeExclusions.has(asset.finalName)) {
      outputMap.get(key).notes.add(`除外：${asset.finalName}`);
    }
    if (asset.type === 'Head' && asset.physicalHeadShared) {
      outputMap.get(key).notes.add(
        `↗共有：NAKED／UNDERWEAR（物理共有元 ${asset.physicalHeadSource}・${asset.wetStateLabel}）`,
      );
    }
  });
  const output = finalizeDefinitionDiffEntries_(outputMap, characters, '最終出力');

  const directMap = new Map();
  (model.exceptions || []).forEach((exception) => {
    if (normalizeExceptionOperation_(exception.operation) !== '直接追加') return;
    const fileName = normalizeLogicalToken_(exception.target);
    const characterCode = characterCodeForDefinition_(model, exception.replacement);
    if (!fileName || !characterCode) return;
    addDefinitionDiffEntry_(
      directMap,
      `Direct|${fileName}`,
      fileName,
      characterCode,
      exception.enabled,
      fileName,
    );
    directMap.get(`Direct|${fileName}`).notes.add('個別追加・固定名');
  });
  const direct = finalizeDefinitionDiffEntries_(directMap, characters, '個別追加');

  const exclusionEntries = [];
  (model.exceptions || []).forEach((exception) => {
    if (normalizeExceptionOperation_(exception.operation) !== '除外') return;
    const target = normalizeLogicalToken_(exception.target);
    if (!target) return;
    const matchingAssets = generatedAssets.filter((asset) => asset.finalName === target);
    const characterStates = new Map();
    matchingAssets.forEach((asset) => {
      characterStates.set(asset.character, isEnabled_(exception.enabled) ? 'active' : 'off');
    });
    const entry = {
      key: `Exclude|${target}`,
      displayName: target,
      characterStates,
      examples: new Map(matchingAssets.map((asset) => [asset.character, asset.finalName])),
      notes: new Set([
        matchingAssets.length
          ? '個別除外'
          : '現在の命名では対象なし（簡易診断で要確認）',
      ]),
      classification: '個別除外',
    };
    exclusionEntries.push(Object.assign(
      entry,
      classifyDefinitionDiffEntry_(entry, characters),
    ));
  });

  const summary = characters.map((character) => {
    const activeAssets = generatedAssets.filter((asset) => asset.character === character.code);
    return {
      character: character.code,
      enabled: character.enabled,
      bodyCount: activeAssets.filter((asset) => asset.type === 'Body').length,
      headCount: activeAssets.filter((asset) => asset.type === 'Head').length,
      directCount: (model.exceptions || []).filter((exception) => (
        isEnabled_(exception.enabled)
        && normalizeExceptionOperation_(exception.operation) === '直接追加'
        && characterCodeForDefinition_(model, exception.replacement) === character.code
      )).length,
    };
  });
  summary.forEach((item) => {
    item.totalCount = item.bodyCount + item.headCount + item.directCount;
  });

  const details = []
    .concat(body, head, expressions, output, direct, exclusionEntries);
  return {
    characters,
    blocks: { body, head, expressions },
    summary,
    details,
    legend: {
      activeCommon: '●',
      activeUnique: '◆',
      missing: '×',
      off: '–',
    },
  };
}

function diffSymbolForEntry_(entry, characterCode) {
  const state = entry.characterStates.get(characterCode);
  if (state === 'off') return '–';
  if (state !== 'active') return '×';
  return entry.active.length >= 2 ? '●' : '◆';
}

function diffSymbolBackground_(symbol) {
  if (symbol === '●') return '#D9E8FF';
  if (symbol === '◆') return '#FFE1B8';
  if (symbol === '×') return '#FDE2E2';
  return '#E8EBF0';
}

function drawDiffBlock_(sheet, startRow, startColumn, title, entries, characters) {
  const C = ASSET_PREVIEW.COLORS;
  const width = characters.length + 2;
  mergeAndStyle_(sheet, startRow, startColumn, 1, width, title, {
    background: C.header,
    fontColor: C.headerInk,
    fontSize: 11,
    bold: true,
    align: 'left',
  });
  const headers = ['表示名']
    .concat(characters.map((character) => character.code))
    .concat(['判定']);
  const values = [headers];
  const backgrounds = [headers.map(() => '#DDE2EA')];
  entries.forEach((entry) => {
    const symbols = characters.map((character) => (
      diffSymbolForEntry_(entry, character.code)
    ));
    values.push([entry.displayName].concat(symbols).concat([entry.judgment]));
    backgrounds.push(
      ['#FFFFFF']
        .concat(symbols.map(diffSymbolBackground_))
        .concat(['#F7F8FA']),
    );
  });
  const range = sheet.getRange(
    startRow + 1,
    startColumn,
    Math.max(1, values.length),
    width,
  );
  range
    .setValues(values)
    .setBackgrounds(backgrounds)
    .setFontColor(C.ink)
    .setFontFamily('Noto Sans JP')
    .setFontSize(9)
    .setVerticalAlignment('middle')
    .setWrap(true)
    .setBorder(
      true,
      true,
      true,
      true,
      true,
      true,
      C.grid,
      SpreadsheetApp.BorderStyle.SOLID,
    );
  sheet.getRange(startRow + 1, startColumn, 1, width)
    .setFontWeight('bold')
    .setHorizontalAlignment('center');
  if (entries.length) {
    sheet.getRange(startRow + 2, startColumn + 1, entries.length, characters.length)
      .setHorizontalAlignment('center')
      .setFontWeight('bold');
    sheet.setRowHeights(startRow + 2, entries.length, 32);
  }
  return values.length + 1;
}

function drawCharacterSummaryBlock_(sheet, startRow, startColumn, summary) {
  const C = ASSET_PREVIEW.COLORS;
  const width = 6;
  mergeAndStyle_(sheet, startRow, startColumn, 1, width, 'キャラクター別集計', {
    background: C.header,
    fontColor: C.headerInk,
    fontSize: 11,
    bold: true,
    align: 'left',
  });
  const values = [['キャラクター', '使用', 'Body', 'Head', '個別追加', '合計']]
    .concat(summary.map((item) => [
      item.character,
      item.enabled ? 'ON' : 'OFF',
      item.bodyCount,
      item.headCount,
      item.directCount,
      item.totalCount,
    ]));
  const backgrounds = values.map((row, index) => row.map(() => (
    index === 0 ? '#DDE2EA' : '#FFFFFF'
  )));
  summary.forEach((item, index) => {
    backgrounds[index + 1][1] = item.enabled ? ASSET_PREVIEW.COLORS.success : '#E8EBF0';
  });
  sheet.getRange(startRow + 1, startColumn, values.length, width)
    .setValues(values)
    .setBackgrounds(backgrounds)
    .setFontColor(C.ink)
    .setFontFamily('Noto Sans JP')
    .setFontSize(9)
    .setHorizontalAlignment('center')
    .setVerticalAlignment('middle')
    .setWrap(true)
    .setBorder(
      true,
      true,
      true,
      true,
      true,
      true,
      C.grid,
      SpreadsheetApp.BorderStyle.SOLID,
    );
  sheet.getRange(startRow + 1, startColumn, 1, width).setFontWeight('bold');
  if (summary.length) sheet.setRowHeights(startRow + 2, summary.length, 28);
  return values.length + 1;
}

function definitionDiffColumnGrid_(characters) {
  const characterCount = Math.max(0, (characters || []).length);
  const blockWidth = Math.max(characterCount + 2, 6);
  const rightColumn = blockWidth + 2;
  const totalColumns = rightColumn + blockWidth - 1;
  const panel = (startColumn) => ({
    startColumn,
    displayNameColumn: startColumn,
    characterColumns: Array.from(
      { length: characterCount },
      (_, index) => startColumn + index + 1,
    ),
    judgmentColumn: startColumn + characterCount + 1,
    endColumn: startColumn + blockWidth - 1,
  });
  return {
    blockWidth,
    rightColumn,
    totalColumns,
    characterColumnWidthPx: 150,
    displayNameColumnWidthPx: 240,
    judgmentColumnWidthPx: 190,
    baseColumnWidthPx: 120,
    panelGapColumnWidthPx: 100,
    panelGapColumn: rightColumn - 1,
    left: panel(1),
    right: panel(rightColumn),
  };
}

function applyDefinitionDiffColumnGrid_(sheet, grid, requiredColumns) {
  const layout = grid || definitionDiffColumnGrid_([]);
  const columns = Math.max(requiredColumns || 0, layout.totalColumns);
  sheet.setColumnWidths(1, columns, layout.baseColumnWidthPx);
  [layout.left, layout.right].forEach((panel) => {
    sheet.setColumnWidth(
      panel.displayNameColumn,
      layout.displayNameColumnWidthPx,
    );
    panel.characterColumns.forEach((column) => {
      sheet.setColumnWidth(column, layout.characterColumnWidthPx);
    });
    sheet.setColumnWidth(panel.judgmentColumn, layout.judgmentColumnWidthPx);
  });
  sheet.setColumnWidth(
    layout.panelGapColumn,
    layout.panelGapColumnWidthPx,
  );
  return layout;
}

function drawDefinitionDiffSheet_(
  spreadsheet,
  existingSheet,
  diffModel,
  targetSheetName,
  options,
) {
  const characters = diffModel.characters;
  const columnGrid = definitionDiffColumnGrid_(characters);
  const blockWidth = columnGrid.blockWidth;
  const rightColumn = columnGrid.rightColumn;
  const totalColumns = columnGrid.totalColumns;
  const topRow = 7;
  const topHeight = Math.max(
    diffModel.blocks.body.length + 2,
    diffModel.blocks.head.length + 2,
  );
  const secondRow = topRow + topHeight + 2;
  const secondHeight = Math.max(
    diffModel.blocks.expressions.length + 2,
    diffModel.summary.length + 2,
  );
  const detailHeaderRow = secondRow + secondHeight + 3;
  const detailColumns = 3 + characters.length + 5;
  const requiredRows = detailHeaderRow + Math.max(1, diffModel.details.length) + 4;
  const requiredColumns = Math.max(totalColumns, detailColumns);
  const sheet = preparePreviewSheet_(
    spreadsheet,
    targetSheetName || ASSET_PREVIEW.DEFINITION_DIFF_SHEET,
    requiredRows,
    requiredColumns,
  );
  if (options && options.keepHidden) sheet.hideSheet();
  const C = ASSET_PREVIEW.COLORS;
  setGridBase_(sheet, requiredRows, requiredColumns);
  sheet.setTabColor('#E67E22');
  sheet.setFrozenRows(4);
  mergeAndStyle_(sheet, 1, 1, 2, requiredColumns, '差分確認｜定義上の共通・固有・不足', {
    background: C.title,
    fontColor: C.titleInk,
    fontSize: 16,
    bold: true,
    align: 'left',
  });
  mergeAndStyle_(
    sheet,
    3,
    1,
    2,
    requiredColumns,
    '定義上の差分です。実PNGの存在確認ではありません。●共通／◆固有／×不足候補／–使用OFF',
    {
      background: C.warning,
      fontColor: C.ink,
      fontSize: 10,
      bold: true,
      align: 'left',
    },
  );
  drawDiffBlock_(
    sheet,
    topRow,
    1,
    'Body・衣装差分',
    diffModel.blocks.body,
    characters,
  );
  drawDiffBlock_(
    sheet,
    topRow,
    rightColumn,
    'Headセット差分',
    diffModel.blocks.head,
    characters,
  );
  drawDiffBlock_(
    sheet,
    secondRow,
    1,
    '表情差分',
    diffModel.blocks.expressions,
    characters,
  );
  drawCharacterSummaryBlock_(
    sheet,
    secondRow,
    rightColumn,
    diffModel.summary,
  );

  mergeAndStyle_(sheet, detailHeaderRow - 2, 1, 1, detailColumns, '詳細一覧｜1素材構成＝1行', {
    background: C.header,
    fontColor: C.headerInk,
    fontSize: 11,
    bold: true,
    align: 'left',
  });
  const headers = ['分類', '構成キー', '表示名']
    .concat(characters.map((character) => character.code))
    .concat(['共通数', '判定', '該当キャラクター', '生成ファイル名例', '備考']);
  const detailValues = [headers];
  const detailBackgrounds = [headers.map(() => '#DDE2EA')];
  diffModel.details.forEach((entry) => {
    const symbols = characters.map((character) => (
      diffSymbolForEntry_(entry, character.code)
    ));
    const example = characters
      .map((character) => entry.examples.get(character.code))
      .find(Boolean) || '';
    detailValues.push([
      entry.classification,
      entry.key,
      entry.displayName,
    ].concat(symbols).concat([
      entry.active.length,
      entry.judgment,
      entry.active.join('／') || entry.off.join('／'),
      example,
      Array.from(entry.notes || []).join(' / '),
    ]));
    detailBackgrounds.push(
      ['#FFFFFF', '#FFFFFF', '#FFFFFF']
        .concat(symbols.map(diffSymbolBackground_))
        .concat(['#FFFFFF', '#F7F8FA', '#FFFFFF', C.success, '#FFF8E7']),
    );
  });
  const detailRange = sheet.getRange(
    detailHeaderRow,
    1,
    detailValues.length,
    detailColumns,
  );
  detailRange
    .setValues(detailValues)
    .setBackgrounds(detailBackgrounds)
    .setFontColor(C.ink)
    .setFontFamily('Noto Sans JP')
    .setFontSize(9)
    .setVerticalAlignment('middle')
    .setWrap(true)
    .setBorder(
      true,
      true,
      true,
      true,
      true,
      true,
      C.grid,
      SpreadsheetApp.BorderStyle.SOLID,
    );
  sheet.getRange(detailHeaderRow, 1, 1, detailColumns)
    .setFontWeight('bold')
    .setHorizontalAlignment('center');
  if (characters.length && diffModel.details.length) {
    sheet.getRange(
      detailHeaderRow + 1,
      4,
      diffModel.details.length,
      characters.length,
    ).setHorizontalAlignment('center');
  }
  if (diffModel.details.length) {
    sheet.setRowHeights(detailHeaderRow + 1, diffModel.details.length, 36);
  }
  const currentFilter = sheet.getFilter();
  if (currentFilter) currentFilter.remove();
  detailRange.createFilter();
  applyDefinitionDiffColumnGrid_(sheet, columnGrid, requiredColumns);
  flushSheetPresentationBatch_(sheet);
  if (!(options && options.keepHidden)) sheet.showSheet();
  return sheet;
}

function addBodyDefinitionsBulk() {
  showBulkDefinitionDialog_('body');
}

function addHeadDefinitionsBulk() {
  showBulkDefinitionDialog_('head');
}

function addExpressionDefinitionsBulk() {
  showBulkDefinitionDialog_('expressions');
}

function addBlinkDefinitionsBulk() {
  showBulkDefinitionDialog_('blinks');
}

function addCharacterDefinitionsBulk() {
  showBulkDefinitionDialog_('characters');
}

function showBulkDefinitionDialog_(sectionKey) {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const settingsSheet = spreadsheet.getSheetByName(ASSET_PREVIEW.SETTINGS_SHEET);
  const ui = SpreadsheetApp.getUi();
  const spec = bulkDefinitionSpec_(sectionKey);
  if (!settingsSheet) {
    ui.alert(`「設定」がないため${spec.label}を追加できません。`);
    return;
  }

  let characterCode = '';
  if (spec.requiresCharacter) {
    try {
      characterCode = requireSelectedRegisteredCharacter_(settingsSheet).characterCode;
    } catch (error) {
      if (error && error.code === 'EDIT_TARGET_REQUIRED') {
        showEditTargetRequiredWarning_(
          spreadsheet,
          settingsSheet,
          ui,
          String(error.message || error),
        );
        return;
      }
      ui.alert(
        `${spec.label}を追加できませんでした。`,
        String(error && error.message ? error.message : error),
        ui.ButtonSet.OK,
      );
      return;
    }
  }

  const output = HtmlService
    .createHtmlOutput(buildBulkDefinitionDialogHtml_(sectionKey, characterCode))
    .setWidth(720)
    .setHeight(600);
  ui.showModalDialog(output, `${spec.label}をまとめて追加`);
}

function buildBulkDefinitionDialogHtml_(sectionKey, characterCode) {
  const spec = bulkDefinitionSpec_(sectionKey);
  const payload = htmlSafeJson_({
    sectionKey,
    label: spec.label,
    characterCode: characterCode || '',
    usage: spec.usage,
  });
  const placeholder = escapeHtmlText_(spec.placeholder);
  return `<!doctype html>
<html lang="ja">
<head>
  <base target="_top">
  <meta charset="utf-8">
  <style>
    :root { color-scheme: light; font-family: Arial, "Noto Sans JP", sans-serif; color: #1f2937; }
    body { margin: 0; padding: 20px; background: #f7f8fa; }
    h1 { margin: 0 0 12px; font-size: 20px; }
    .meta { display: grid; grid-template-columns: 150px 1fr; gap: 6px 12px; margin-bottom: 14px; }
    .meta dt { color: #667085; }
    .meta dd { margin: 0; font-weight: 700; }
    .usage { margin: 0 0 10px; padding: 10px 12px; background: #fff4cc; border-radius: 6px; white-space: pre-wrap; }
    textarea { width: 100%; height: 285px; box-sizing: border-box; resize: vertical; padding: 10px; border: 1px solid #98a2b3; border-radius: 6px; font: 13px/1.5 Consolas, "Noto Sans Mono CJK JP", monospace; }
    .actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 12px; }
    button { border: 0; border-radius: 6px; padding: 9px 16px; cursor: pointer; }
    #submit { color: #fff; background: #4f6bed; }
    #close { color: #344054; background: #e4e7ec; }
    #status { min-height: 42px; margin-top: 12px; padding: 10px 12px; border-radius: 6px; white-space: pre-wrap; }
    #status[data-kind="working"] { background: #eef1f5; }
    #status[data-kind="success"] { background: #ddf5e7; }
    #status[data-kind="error"] { background: #fde2e2; color: #9b1c1c; }
  </style>
</head>
<body>
  <h1 id="title"></h1>
  <dl class="meta">
    <dt>定義種別</dt><dd id="definitionType"></dd>
    <dt>編集対象</dt><dd id="character"></dd>
  </dl>
  <p id="usage" class="usage"></p>
  <textarea id="input" spellcheck="false" placeholder="${placeholder}"></textarea>
  <div class="actions">
    <button id="close" type="button">閉じる</button>
    <button id="submit" type="button">まとめて登録</button>
  </div>
  <div id="status" aria-live="polite"></div>
  <script>
    const model = ${payload};
    const input = document.getElementById('input');
    const submit = document.getElementById('submit');
    const close = document.getElementById('close');
    const status = document.getElementById('status');
    document.getElementById('title').textContent = model.label + 'をまとめて追加';
    document.getElementById('definitionType').textContent = model.label;
    document.getElementById('character').textContent = model.characterCode || '共通';
    document.getElementById('usage').textContent = model.usage;
    close.addEventListener('click', () => google.script.host.close());
    submit.addEventListener('click', () => {
      submit.disabled = true;
      status.dataset.kind = 'working';
      status.textContent = '入力を検証しています…';
      google.script.run
        .withSuccessHandler((result) => {
          status.dataset.kind = 'success';
          status.textContent = result.summaryText
            + '\n一覧はまだ再生成していません。内容を確認してから再生成してください。'
            + (result.notice ? '\n' + result.notice : '');
          submit.disabled = false;
          submit.textContent = '登録済み';
        })
        .withFailureHandler((error) => {
          status.dataset.kind = 'error';
          status.textContent = error && error.message ? error.message : String(error);
          submit.disabled = false;
        })
        .submitBulkDefinitions(model.sectionKey, input.value, model.characterCode);
    });
  </script>
</body>
</html>`;
}

function htmlSafeJson_(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function escapeHtmlText_(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function submitBulkDefinitions(sectionKey, rawText, expectedCharacterCode) {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const settingsSheet = spreadsheet.getSheetByName(ASSET_PREVIEW.SETTINGS_SHEET);
  if (!settingsSheet) throw new Error('「設定」がないため定義を追加できません。');
  const result = addSettingsDefinitionsBulk_(
    settingsSheet,
    sectionKey,
    rawText,
    expectedCharacterCode,
  );
  if (result.rows.length) {
    SpreadsheetApp.flush();
    try {
      settingsSheet.activate();
      settingsSheet.getRange(result.firstRow, 1).activate();
    } catch (ignored) {
      // 登録結果の維持とtoastを優先する。
    }
  }
  spreadsheet.toast(
    `${result.summaryText} 内容を確認後、一覧を再生成してください。`
      + (result.notice ? ` ${result.notice}` : ''),
    '定義をまとめて追加',
    10,
  );
  return result;
}

// 旧「1件追加」関数は既存呼び出しとの互換用に残すが、通常メニューからは呼ばない。
function addBodyDefinitionRow() {
  addSettingsDefinitionRowFromMenu_('body');
}

function addHeadDefinitionRow() {
  addSettingsDefinitionRowFromMenu_('head');
}

function addExpressionDefinitionRow() {
  addSettingsDefinitionRowFromMenu_('expressions');
}

function addBlinkDefinitionRow() {
  addSettingsDefinitionRowFromMenu_('blinks');
}

function addCharacterDefinitionRow() {
  addSettingsDefinitionRowFromMenu_('characters');
}

function addSettingsDefinitionRowFromMenu_(sectionKey) {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const settingsSheet = spreadsheet.getSheetByName(ASSET_PREVIEW.SETTINGS_SHEET);
  const ui = SpreadsheetApp.getUi();
  if (!settingsSheet) {
    ui.alert('「設定」がないため定義行を追加できません。');
    return;
  }

  try {
    const result = addSettingsDefinitionRow_(settingsSheet, sectionKey);
    SpreadsheetApp.flush();
    try {
      settingsSheet.activate();
      settingsSheet.getRange(result.row, 1).activate();
    } catch (ignored) {
      // セル移動に失敗しても、定義行の追加結果は維持する。
    }
    spreadsheet.toast(
      `${result.label}を追加しました${result.characterCode ? `（${result.characterCode}）` : ''}。黄色セルへ入力してください。`,
      '定義行を追加',
      4,
    );
  } catch (error) {
    if (error && error.code === 'EDIT_TARGET_REQUIRED') {
      showEditTargetRequiredWarning_(
        spreadsheet,
        settingsSheet,
        ui,
        String(error.message || error),
      );
      return;
    }
    ui.alert(
      '定義行を追加できませんでした。',
      String(error && error.message ? error.message : error),
      ui.ButtonSet.OK,
    );
  }
}

function addExactFileExclusion() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const settingsSheet = spreadsheet.getSheetByName(ASSET_PREVIEW.SETTINGS_SHEET);
  const ui = SpreadsheetApp.getUi();
  if (!settingsSheet) {
    ui.alert('「設定」がないため個別除外を追加できません。');
    return;
  }

  const prompt = ui.prompt(
    'ファイル名を個別除外',
    '素材リストから除外する最終ファイル名を、拡張子なしで完全一致入力してください。\n例：ADVHead_Ai_SCHOOLUNIFORM_Sad_3_Wet',
    ui.ButtonSet.OK_CANCEL,
  );
  if (prompt.getSelectedButton() !== ui.Button.OK) return;

  try {
    const result = addExactFileExclusion_(settingsSheet, prompt.getResponseText());
    showIndividualSettings_(settingsSheet, true);
    SpreadsheetApp.flush();
    try {
      settingsSheet.activate();
      settingsSheet.getRange(result.row, 1).activate();
    } catch (ignored) {
      // セル移動に失敗しても、除外設定の追加結果は維持する。
    }
    spreadsheet.toast(
      `「${result.target}」を除外対象へ追加しました。一覧の再生成後に反映されます。`,
      '個別対応',
      5,
    );
  } catch (error) {
    ui.alert(
      '個別除外を追加できませんでした。',
      String(error && error.message ? error.message : error),
      ui.ButtonSet.OK,
    );
  }
}

function addDirectFileName() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const settingsSheet = spreadsheet.getSheetByName(ASSET_PREVIEW.SETTINGS_SHEET);
  const ui = SpreadsheetApp.getUi();
  if (!settingsSheet) {
    ui.alert('「設定」がないため任意ファイル名を追加できません。');
    return;
  }

  let selected;
  try {
    selected = requireSelectedRegisteredCharacter_(settingsSheet);
  } catch (error) {
    if (error && error.code === 'EDIT_TARGET_REQUIRED') {
      showEditTargetRequiredWarning_(
        spreadsheet,
        settingsSheet,
        ui,
        String(error.message || error),
      );
      return;
    }
    ui.alert(
      '任意ファイル名を追加できませんでした。',
      String(error && error.message ? error.message : error),
      ui.ButtonSet.OK,
    );
    return;
  }

  const prompt = ui.prompt(
    '任意ファイル名を1件追加',
    `「${selected.characterCode}」へ追加する拡張子なしの書き出し名を入力してください。`
      + '\n登録直後には一覧を再生成しません。内容を確認後、「キャラクター別一覧を再生成」を実行してください。',
    ui.ButtonSet.OK_CANCEL,
  );
  if (prompt.getSelectedButton() !== ui.Button.OK) return;

  try {
    const result = addDirectFileName_(
      settingsSheet,
      selected.characterCode,
      prompt.getResponseText(),
    );
    showIndividualSettings_(settingsSheet, true);
    SpreadsheetApp.flush();
    try {
      settingsSheet.activate();
      settingsSheet.getRange(result.row, 1).activate();
    } catch (ignored) {
      // セル移動に失敗しても、直接追加設定の登録結果は維持する。
    }
    spreadsheet.toast(
      `「${result.finalName}」を${result.characterCode}の直接追加へ登録しました。`
        + '内容を確認後、一覧を再生成してください。',
      '個別対応',
      7,
    );
  } catch (error) {
    if (error && error.code === 'EDIT_TARGET_REQUIRED') {
      showEditTargetRequiredWarning_(
        spreadsheet,
        settingsSheet,
        ui,
        String(error.message || error),
      );
      return;
    }
    ui.alert(
      '任意ファイル名を追加できませんでした。',
      String(error && error.message ? error.message : error),
      ui.ButtonSet.OK,
    );
  }
}

function toggleIndividualSettings() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const settingsSheet = spreadsheet.getSheetByName(ASSET_PREVIEW.SETTINGS_SHEET);
  const ui = SpreadsheetApp.getUi();
  if (!settingsSheet) {
    ui.alert('「設定」がないため個別対応を表示できません。');
    return;
  }
  try {
    const exceptions = resolveSettingsLayouts_(settingsSheet).exceptions;
    const shouldShow = settingsSheet.isRowHiddenByUser(exceptions.titleRow);
    showIndividualSettings_(settingsSheet, shouldShow);
    spreadsheet.toast(
      shouldShow ? '個別対応を表示しました。' : '個別対応を非表示にしました。',
      '個別対応',
      3,
    );
  } catch (error) {
    ui.alert(
      '個別対応の表示を切り替えられませんでした。',
      String(error && error.message ? error.message : error),
      ui.ButtonSet.OK,
    );
  }
}

function copyCharacterDefinitions() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const settingsSheet = spreadsheet.getSheetByName(ASSET_PREVIEW.SETTINGS_SHEET);
  const ui = SpreadsheetApp.getUi();
  if (!settingsSheet) {
    ui.alert('「設定」がありません。先に正式名への移行または初期化を行ってください。');
    return;
  }

  try {
    const model = readDefinitionModelFromSettings_(settingsSheet);
    const registered = (model.characters || [])
      .filter((character) => character.referenceName || character.outputCode)
      .map((character) => `${character.referenceName}（${character.outputCode}）`)
      .join('、');
    const sourcePrompt = ui.prompt(
      'キャラクター定義を複製',
      `複製元の参照名または出力コードを入力してください。\n登録済み：${registered}`,
      ui.ButtonSet.OK_CANCEL,
    );
    if (sourcePrompt.getSelectedButton() !== ui.Button.OK) return;
    const targetPrompt = ui.prompt(
      'キャラクター定義を複製',
      `複製先の参照名または出力コードを入力してください。\n登録済み：${registered}`,
      ui.ButtonSet.OK_CANCEL,
    );
    if (targetPrompt.getSelectedButton() !== ui.Button.OK) return;

    const result = copyCharacterDefinitions_(
      settingsSheet,
      sourcePrompt.getResponseText(),
      targetPrompt.getResponseText(),
    );
    SpreadsheetApp.flush();
    ui.alert(
      'キャラクター定義を複製しました。',
      `${result.sourceReference} → ${result.targetReference}\n`
        + `Body ${result.bodyCount}件 / Head ${result.headCount}件 / 表情 ${result.expressionCount}件\n`
        + '衣装名・Headセット名・表情名などを確認し、修正後に「キャラクター別一覧を再生成」を実行してください。',
      ui.ButtonSet.OK,
    );
  } catch (error) {
    ui.alert(
      'キャラクター定義を複製できませんでした。',
      String(error && error.message ? error.message : error),
      ui.ButtonSet.OK,
    );
  }
}

function copyCharacterDefinitions_(settingsSheet, sourceInput, targetInput) {
  const sourceText = String(sourceInput || '').trim();
  const targetText = String(targetInput || '').trim();
  if (!sourceText || !targetText) {
    throw new Error('複製元と複製先を入力してください。設定は変更していません。');
  }

  const initialModel = readDefinitionModelFromSettings_(settingsSheet);
  const sourceCharacter = findRegisteredCharacter_(initialModel, sourceText);
  const targetCharacter = findRegisteredCharacter_(initialModel, targetText);
  if (!sourceCharacter || !targetCharacter) {
    throw new Error('登録されていないキャラクターが指定されました。設定は変更していません。');
  }
  if (sourceCharacter.referenceName === targetCharacter.referenceName) {
    throw new Error('複製元と複製先が同じです。設定は変更していません。');
  }

  const sourceRows = definitionRowsForCharacter_(
    initialModel,
    sourceCharacter,
  );
  const targetRows = definitionRowsForCharacter_(
    initialModel,
    targetCharacter,
  );
  if (targetRows.body.length || targetRows.head.length || targetRows.expressions.length) {
    throw new Error(
      `複製先「${targetCharacter.referenceName}」にはBody／Head／表情の定義がすでにあります。既存定義は上書きしていません。`,
    );
  }
  if (!sourceRows.body.length && !sourceRows.head.length && !sourceRows.expressions.length) {
    throw new Error(`複製元「${sourceCharacter.referenceName}」に内容のある定義がありません。`);
  }

  const insertedOperations = [];
  let mutationStarted = false;
  try {
    mutationStarted = true;
    ensureExpressionCharacterColumn_(settingsSheet);
    const sectionResults = {};
    [
      { key: 'expressions', modelKey: 'expressions', width: 50, spans: [16, 16, 6, 12] },
      { key: 'head', modelKey: 'headDefinitions', width: 56, spans: [18, 8, 18, 6, 6] },
      { key: 'body', modelKey: 'bodyDefinitions', width: 59, spans: [15, 8, 14, 6, 6, 5, 5] },
    ].forEach((section) => {
      const currentModel = readDefinitionModelFromSettings_(settingsSheet);
      const currentLayouts = resolveSettingsLayouts_(settingsSheet);
      const currentRows = currentModel[section.modelKey] || [];
      const emptyRows = currentRows.filter((definition) => (
        section.key === 'body'
          ? !isMeaningfulBodyDefinition_(definition)
          : section.key === 'head'
            ? !isMeaningfulHeadDefinition_(definition)
            : !isMeaningfulExpressionDefinition_(definition)
      ));
      const definitionsToCopy = sourceRows[section.key];
      const shortage = Math.max(0, definitionsToCopy.length - emptyRows.length);
      if (shortage) {
        const insertAt = currentLayouts[section.key].nextTitleRow;
        settingsSheet.insertRowsBefore(insertAt, shortage * 2);
        insertedOperations.push({ insertAt, rowCount: shortage * 2 });
      }

      const refreshedModel = readDefinitionModelFromSettings_(settingsSheet);
      const destinationRows = (refreshedModel[section.modelKey] || []).filter((definition) => (
        section.key === 'body'
          ? !isMeaningfulBodyDefinition_(definition)
          : section.key === 'head'
            ? !isMeaningfulHeadDefinition_(definition)
            : !isMeaningfulExpressionDefinition_(definition)
      ));
      if (destinationRows.length < definitionsToCopy.length) {
        throw new Error(`${SETTINGS_LAYOUT_[section.key].title}の追加先を確保できませんでした。`);
      }

      const characterColumn = SETTINGS_LAYOUT_[section.key].columns.character;
      definitionsToCopy.forEach((sourceDefinition, index) => {
        const destination = destinationRows[index];
        const destinationRange = settingsSheet.getRange(
          destination.row,
          1,
          2,
          section.width,
        );
        breakApartTracked_(destinationRange);
        settingsSheet
          .getRange(sourceDefinition.row, 1, 2, section.width)
          .copyTo(
            destinationRange,
            SpreadsheetApp.CopyPasteType.PASTE_NORMAL,
            false,
          );
        breakApartTracked_(destinationRange);
        mergeDefinitionRow_(settingsSheet, destination.row, section.spans);
        settingsSheet
          .getRange(destination.row, characterColumn)
          .setValue(targetCharacter.outputCode);
      });
      sectionResults[section.key] = definitionsToCopy.length;
    });

    setSelectedSettingsCharacter_(settingsSheet, targetCharacter.outputCode);
    applySettingsWorkView_(settingsSheet);
    return {
      sourceReference: sourceCharacter.referenceName,
      targetReference: targetCharacter.referenceName,
      targetCode: targetCharacter.outputCode,
      bodyCount: sectionResults.body,
      headCount: sectionResults.head,
      expressionCount: sectionResults.expressions,
      insertedPhysicalRows: insertedOperations.reduce(
        (sum, operation) => sum + operation.rowCount,
        0,
      ),
    };
  } catch (error) {
    if (mutationStarted) {
      rollbackCharacterDefinitionCopy_(
        settingsSheet,
        targetCharacter,
        insertedOperations,
      );
    }
    throw error;
  }
}

function mergeDefinitionRow_(settingsSheet, row, spans) {
  let column = 1;
  (spans || []).forEach((span) => {
    mergeRangeTracked_(settingsSheet.getRange(row, column, 2, span));
    column += span;
  });
}

function settingsDefinitionSectionSpec_(sectionKey) {
  const specs = {
    characters: {
      label: 'キャラクター',
      modelKey: 'characters',
      meaningful: isMeaningfulCharacterDefinition_,
      requiresCharacter: false,
    },
    body: {
      label: 'Body定義',
      modelKey: 'bodyDefinitions',
      meaningful: isMeaningfulBodyDefinition_,
      requiresCharacter: true,
    },
    head: {
      label: 'Head定義',
      modelKey: 'headDefinitions',
      meaningful: isMeaningfulHeadDefinition_,
      requiresCharacter: true,
    },
    expressions: {
      label: '表情定義',
      modelKey: 'expressions',
      meaningful: isMeaningfulExpressionDefinition_,
      requiresCharacter: true,
    },
    blinks: {
      label: '目パチ定義',
      modelKey: 'blinks',
      meaningful: isMeaningfulBlinkDefinition_,
      requiresCharacter: false,
    },
    exceptions: {
      label: '個別対応',
      modelKey: 'exceptions',
      meaningful: isMeaningfulExceptionDefinition_,
      requiresCharacter: false,
    },
  };
  const spec = specs[sectionKey];
  if (!spec) throw new Error(`追加対象の定義種別を認識できません：${sectionKey}`);
  return spec;
}

function bulkDefinitionSpec_(sectionKey) {
  const spec = BULK_DEFINITION_SPECS_[sectionKey];
  if (!spec) throw new Error(`一括追加する定義種別を認識できません：${sectionKey}`);
  return spec;
}

function addSettingsDefinitionsBulk_(
  settingsSheet,
  sectionKey,
  rawText,
  expectedCharacterCode,
) {
  const bulkSpec = bulkDefinitionSpec_(sectionKey);
  const sectionSpec = settingsDefinitionSectionSpec_(sectionKey);
  const layouts = resolveSettingsLayouts_(settingsSheet);
  let characterCode = '';
  let registeredCodes = [];
  let selectedCharacter = null;
  if (bulkSpec.requiresCharacter) {
    const selected = requireSelectedRegisteredCharacter_(settingsSheet, layouts);
    characterCode = selected.characterCode;
    registeredCodes = selected.registeredCodes;
    selectedCharacter = selected.character;
    if (
      expectedCharacterCode
      && String(expectedCharacterCode).trim() !== characterCode
    ) {
      const error = new Error(
        `ダイアログ表示後に編集対象が変更されました。現在値: ${characterCode}`
          + '。内容を確認してから、もう一度ダイアログを開いてください。',
      );
      error.code = 'EDIT_TARGET_REQUIRED';
      throw error;
    }
  }

  const definitions = parseBulkDefinitions_(sectionKey, rawText, characterCode);
  const currentModel = readDefinitionModelFromSettings_(settingsSheet);
  const currentRows = bulkSectionDefinitionsFromModel_(
    sectionKey,
    currentModel,
  );
  const plan = planBulkDefinitionImport_(
    sectionKey,
    definitions,
    currentRows,
    currentModel,
    characterCode,
  );
  const layout = layouts[sectionKey];
  const emptyRows = currentRows.filter((definition) => !sectionSpec.meaningful(definition));
  const existingDestinationRows = emptyRows
    .slice(0, Math.min(emptyRows.length, plan.newDefinitions.length))
    .map((definition) => definition.row);
  const shortage = plan.newDefinitions.length - existingDestinationRows.length;
  const insertedAt = shortage > 0 ? layout.nextTitleRow - 2 : 0;
  const insertedPhysicalRows = shortage > 0 ? shortage * layout.rowStep : 0;
  const template = currentRows.find((definition) => sectionSpec.meaningful(definition))
    || currentRows[0]
    || null;
  if (shortage > 0 && !template) {
      throw new Error(`${bulkSpec.label}の書式テンプレート行を認識できないため、変更していません。`);
  }

  const existingMutationRows = plan.updates.map((item) => item.row);
  const snapshots = snapshotBulkDefinitionRows_(
    settingsSheet,
    sectionKey,
    existingMutationRows.concat(existingDestinationRows),
  );
  let inserted = false;
  try {
    if (insertedPhysicalRows > 0) {
      settingsSheet.insertRowsBefore(insertedAt, insertedPhysicalRows);
      inserted = true;
      prepareInsertedSettingsDefinitionRowsBulk_(
        settingsSheet,
        sectionKey,
        insertedAt,
        shortage,
        template.row,
      );
    }

    const destinationRows = existingDestinationRows.concat(
      Array.from(
        { length: shortage },
        (_, index) => insertedAt + index * layout.rowStep,
      ),
    );
    const mutations = plan.updates
      .map((item) => ({ row: item.row, definition: item.definition }))
      .concat(
        destinationRows.map((row, index) => ({
          row,
          definition: plan.newDefinitions[index],
        })),
      )
      .sort((left, right) => left.row - right.row);
    const writeResult = mutations.length
      ? writeBulkDefinitions_(
        settingsSheet,
        sectionKey,
        mutations.map((item) => item.row),
        mutations.map((item) => item.definition),
        registeredCodes,
      )
      : { valueWriteCalls: 0, writeBlocks: [] };
    if (mutations.length) {
      showBulkDefinitionRows_(
        settingsSheet,
        mutations.map((item) => item.row),
        layout.rowStep,
      );
    }

    if (sectionKey === 'characters' && mutations.length) {
      applyCharacterColumnValidations_(settingsSheet);
    }

    const result = {
      sectionKey,
      label: bulkSpec.label,
      characterCode,
      count: definitions.length,
      inputCount: definitions.length,
      newCount: plan.newDefinitions.length,
      reactivatedCount: plan.reactivatedCount,
      completedCount: plan.completedCount,
      existingCount: plan.existingCount,
      errorCount: 0,
      firstRow: mutations.length
        ? mutations[0].row
        : (plan.firstMatchedRow || layout.dataStartRow),
      rows: mutations.map((item) => item.row),
      reusedLogicalRows: existingDestinationRows.length,
      insertedLogicalRows: shortage,
      insertedPhysicalRows,
      insertionCalls: insertedPhysicalRows > 0 ? 1 : 0,
      valueWriteCalls: writeResult.valueWriteCalls,
      writeBlocks: writeResult.writeBlocks,
      automaticListRegeneration: false,
    };
    result.summaryText = formatBulkImportSummary_(result);
    result.notice = bulkImportWorkflowNotice_(
      sectionKey,
      characterCode,
      selectedCharacter,
      currentModel,
    );
    return result;
  } catch (error) {
    if (inserted) {
      try {
        settingsSheet.deleteRows(insertedAt, insertedPhysicalRows);
      } catch (ignored) {
        // 既存空き枠の復元を優先する。
      }
    }
    rollbackBulkDefinitionRows_(settingsSheet, sectionKey, snapshots);
    if (sectionKey === 'characters') {
      try {
        applyCharacterColumnValidations_(settingsSheet);
      } catch (ignored) {
        // 元の書き込み例外を優先する。
      }
    }
    throw error;
  }
}

function formatBulkImportSummary_(result) {
  return `入力${result.inputCount}件：`
    + `新規${result.newCount}、`
    + `再有効化${result.reactivatedCount}、`
    + `補完${result.completedCount}、`
    + `既存${result.existingCount}、`
    + `エラー${result.errorCount}`;
}

function bulkImportWorkflowNotice_(
  sectionKey,
  characterCode,
  selectedCharacter,
  model,
) {
  const notices = [];
  if (selectedCharacter && !isEnabled_(selectedCharacter.enabled)) {
    notices.push(
      `${characterCode}はキャラクターの「使用」がOFFです。`
        + '一覧へ出す前に設定Aで使用をONにしてください。',
    );
  }
  if (sectionKey === 'expressions') {
    const activeHeadCount = (model.headDefinitions || []).filter((definition) => (
      isEnabled_(definition.enabled)
      && definitionCharacterOutputCode_(model, definition.characterReference) === characterCode
      && String(definition.assetSetCode || '').trim()
    )).length;
    if (!activeHeadCount) {
      notices.push(
        `${characterCode}の使用中Head定義が0件です。`
          + '表情だけでは素材名を生成できないため、Head定義も登録してください。',
      );
    }
  }
  if (sectionKey === 'expressions' || sectionKey === 'head') {
    const activeBlinkCount = (model.blinks || []).filter((definition) => (
      isEnabled_(definition.enabled)
      && String(definition.outputNumber || '').trim()
    )).length;
    if (!activeBlinkCount) {
      notices.push('使用中の目パチ定義が0件のため、Head素材名を生成できません。');
    }
  }
  return notices.length ? `注意：${notices.join(' ')}` : '';
}

function parseBulkDefinitions_(sectionKey, rawText, characterCode) {
  bulkDefinitionSpec_(sectionKey);
  const text = String(rawText == null ? '' : rawText);
  const parsed = [];
  const errors = [];
  let inputCount = 0;
  text.split(/\r?\n/).forEach((line, index) => {
    const lineNumber = index + 1;
    if (!line.trim()) return;
    inputCount += 1;
    const fields = line.split('\t');
    try {
      const definition = parseBulkDefinitionLine_(
        sectionKey,
        fields,
        characterCode,
      );
      definition._line = lineNumber;
      parsed.push(definition);
    } catch (error) {
      errors.push(`${lineNumber}行目：${String(error && error.message ? error.message : error)}`);
    }
  });
  if (!parsed.length && !errors.length) {
    errors.push('登録する定義を1行以上貼り付けてください。');
  }
  if (errors.length) {
    throw new Error(
      `入力${inputCount}件：新規0、再有効化0、補完0、既存0、エラー${errors.length}\n`
        + `入力を確認してください。\n${errors.join('\n')}`,
    );
  }
  return parsed;
}

function parseBulkDefinitionLine_(sectionKey, fields, characterCode) {
  if (sectionKey === 'expressions' && fields.length === 1) {
    const code = requireBulkDefinitionCode_(fields[0], '表情コード');
    return {
      referenceName: code,
      outputCode: code,
      enabled: '✓',
      characterReference: characterCode,
      _referenceNameProvided: false,
    };
  }

  const expected = {
    body: [5, 6],
    head: [3, 4],
    expressions: [2, 3],
    blinks: [3, 4],
    characters: [2, 3],
  }[sectionKey];
  if (!expected || !expected.includes(fields.length)) {
    throw new Error(
      `${bulkDefinitionSpec_(sectionKey).usage} の列数で入力してください。`
        + `現在は${fields.length}列です。`,
    );
  }
  const enabled = normalizeBulkEnabled_(
    fields[expected[1] - 1],
    fields.length === expected[0],
  );

  if (sectionKey === 'body') {
    return {
      displayName: requireBulkText_(fields[0], '表示名または参照名'),
      characterReference: characterCode,
      assetSetCode: requireBulkDefinitionCode_(fields[1], '衣装コード'),
      durability: normalizeBulkDurability_(fields[2]),
      underwear: normalizeBulkBinaryOption_(fields[3], '下着'),
      wet: normalizeBulkBinaryOption_(fields[4], 'Wet'),
      enabled,
    };
  }
  if (sectionKey === 'head') {
    return {
      displayName: requireBulkText_(fields[0], '表示名または参照名'),
      characterReference: characterCode,
      assetSetCode: requireBulkDefinitionCode_(fields[1], 'Headセットコード'),
      wet: normalizeBulkBinaryOption_(fields[2], 'Wet'),
      enabled,
    };
  }
  if (sectionKey === 'expressions') {
    return {
      referenceName: requireBulkText_(fields[0], '参照名'),
      outputCode: requireBulkDefinitionCode_(fields[1], '表情コード'),
      enabled,
      characterReference: characterCode,
      _referenceNameProvided: true,
    };
  }
  if (sectionKey === 'blinks') {
    const outputNumber = String(fields[1] == null ? '' : fields[1])
      .normalize('NFKC')
      .trim();
    if (!/^[1-9]\d*$/.test(outputNumber)) {
      throw new Error(`出力番号は1以上の整数で入力してください：${fields[1]}`);
    }
    return {
      referenceName: requireBulkText_(fields[0], '参照名'),
      outputNumber,
      appearance: requireBulkText_(fields[2], '見た目'),
      enabled,
    };
  }
  if (sectionKey === 'characters') {
    const outputCode = requireBulkDefinitionCode_(fields[1], 'キャラクター出力コード');
    if (!isSafeCharacterSheetCode_(outputCode)) {
      throw new Error(`安全なシート名を作れないキャラクター出力コードです：${outputCode}`);
    }
    return {
      referenceName: requireBulkText_(fields[0], '参照名'),
      outputCode,
      enabled,
    };
  }
  throw new Error(`定義種別を認識できません：${sectionKey}`);
}

function requireBulkText_(value, label) {
  const text = String(value == null ? '' : value).trim();
  if (!text) throw new Error(`${label}が空欄です。`);
  return text;
}

function requireBulkDefinitionCode_(value, label) {
  const code = String(value == null ? '' : value).normalize('NFKC').trim();
  if (!code) throw new Error(`${label}が空欄です。`);
  if (/[\s\\/:*?"<>|\[\]\r\n]/.test(code)) {
    throw new Error(`${label}に使用できない文字が含まれています：${code}`);
  }
  return code;
}

function normalizeBulkEnabled_(value, omitted) {
  if (omitted) return '✓';
  const normalized = String(value == null ? '' : value)
    .normalize('NFKC')
    .trim()
    .toLowerCase();
  const enabledValues = ['on', 'true', '1', '✓', '✔', '使用', '有効', 'あり', 'yes'];
  const disabledValues = ['', 'off', 'false', '0', '未使用', '無効', 'なし', 'no', '—', '-'];
  if (enabledValues.includes(normalized)) return '✓';
  if (disabledValues.includes(normalized)) return '';
  throw new Error(`使用状態はON／OFF、TRUE／FALSE、✓／空欄等で入力してください：${value}`);
}

function normalizeBulkBinaryOption_(value, label) {
  const normalized = String(value == null ? '' : value)
    .normalize('NFKC')
    .trim()
    .toLowerCase();
  const enabledValues = ['on', 'true', '1', '✓', '✔', 'あり', '有', 'yes'];
  const disabledValues = ['', 'off', 'false', '0', 'なし', '無', 'no', '—', '-'];
  if (enabledValues.includes(normalized)) return 'あり';
  if (disabledValues.includes(normalized)) return 'なし';
  throw new Error(`${label}は「あり／なし」または同等のON／OFFで入力してください：${value}`);
}

function normalizeBulkDurability_(value) {
  let normalized = String(value == null ? '' : value).normalize('NFKC').trim();
  if (!normalized || ['—', '-', 'なし', '省略'].includes(normalized)) return '';
  normalized = normalized.replace(/[～〜ー~]/g, '~');
  const rangeMatch = normalized.match(/^(\d+)\s*~\s*(\d+)$/);
  if (rangeMatch) {
    const start = Number(rangeMatch[1]);
    const end = Number(rangeMatch[2]);
    if (![start, end].every((item) => item >= 1 && item <= 4)) {
      throw new Error(`耐久は1～4の範囲で入力してください：${value}`);
    }
    return `${start}～${end}`;
  }
  const items = normalized.split(/[,、/]/).map((item) => item.trim()).filter(Boolean);
  if (!items.length || items.some((item) => !/^[1-4]$/.test(item))) {
    throw new Error(`耐久は空欄、1～4、範囲、または一覧で入力してください：${value}`);
  }
  return items.join('、');
}

function bulkSectionDefinitionsFromModel_(sectionKey, model) {
  const property = {
    characters: 'characters',
    body: 'bodyDefinitions',
    head: 'headDefinitions',
    expressions: 'expressions',
    blinks: 'blinks',
  }[sectionKey];
  if (!property) throw new Error(`定義種別を認識できません：${sectionKey}`);
  return model[property] || [];
}

function planBulkDefinitionImport_(
  sectionKey,
  definitions,
  currentRows,
  model,
  characterCode,
) {
  const sectionSpec = settingsDefinitionSectionSpec_(sectionKey);
  const batchKeys = new Map();
  const conflicts = [];
  definitions.forEach((definition) => {
    const key = bulkDefinitionLogicalKey_(
      sectionKey,
      definition,
      model,
      characterCode,
    );
    if (batchKeys.has(key)) {
      conflicts.push(
        `${definition._line}行目：正規化後の論理キーが`
          + `${batchKeys.get(key)}行目と重複しています（${key}）。`,
      );
    } else {
      batchKeys.set(key, definition._line);
    }
  });
  if (conflicts.length) {
    throwBulkImportConflicts_(definitions.length, conflicts);
  }

  const existingByKey = new Map();
  currentRows
    .filter((definition) => sectionSpec.meaningful(definition))
    .forEach((definition) => {
      const key = bulkDefinitionLogicalKey_(
        sectionKey,
        definition,
        model,
        characterCode,
      );
      if (!key) return;
      if (!existingByKey.has(key)) existingByKey.set(key, []);
      existingByKey.get(key).push(definition);
    });

  const updates = [];
  const newDefinitions = [];
  const reservedRows = new Set();
  let reactivatedCount = 0;
  let completedCount = 0;
  let existingCount = 0;
  let firstMatchedRow = 0;

  definitions.forEach((definition) => {
    const key = bulkDefinitionLogicalKey_(
      sectionKey,
      definition,
      model,
      characterCode,
    );
    const keyedCandidates = existingByKey.get(key) || [];
    if (keyedCandidates.length > 1) {
      conflicts.push(
        `${definition._line}行目：論理キー「${key}」に既存行`
          + `${keyedCandidates.map((item) => item.row).join('、')}が重複しています。`,
      );
      return;
    }

    let candidate = keyedCandidates[0] || null;
    if (!candidate) {
      const partialCandidates = currentRows.filter((existing) => (
        sectionSpec.meaningful(existing)
        && !reservedRows.has(existing.row)
        && !bulkDefinitionLogicalKey_(
          sectionKey,
          existing,
          model,
          characterCode,
        )
        && bulkPartialDefinitionMatches_(
          sectionKey,
          existing,
          definition,
          model,
          characterCode,
        )
      ));
      if (partialCandidates.length > 1) {
        conflicts.push(
          `${definition._line}行目：一意に選べない休眠行が`
            + `${partialCandidates.map((item) => item.row).join('、')}にあります。`,
        );
        return;
      }
      candidate = partialCandidates[0] || null;
    }

    if (!candidate) {
      newDefinitions.push(definition);
      return;
    }
    reservedRows.add(candidate.row);
    if (!firstMatchedRow) firstMatchedRow = candidate.row;
    const merged = mergeBulkDefinitionForImport_(
      sectionKey,
      candidate,
      definition,
      model,
      characterCode,
    );
    if (merged.conflicts.length) {
      conflicts.push(
        `${definition._line}行目と既存${candidate.row}行目が競合：`
          + merged.conflicts.join('、'),
      );
      return;
    }
    if (merged.resultType === 'existing') {
      existingCount += 1;
      return;
    }
    if (merged.resultType === 'reactivated') reactivatedCount += 1;
    if (merged.resultType === 'completed') completedCount += 1;
    updates.push({
      row: candidate.row,
      definition: merged.definition,
      resultType: merged.resultType,
    });
  });

  if (conflicts.length) {
    throwBulkImportConflicts_(definitions.length, conflicts);
  }
  return {
    updates,
    newDefinitions,
    reactivatedCount,
    completedCount,
    existingCount,
    firstMatchedRow,
  };
}

function throwBulkImportConflicts_(inputCount, conflicts) {
  throw new Error(
    `入力${inputCount}件：新規0、再有効化0、補完0、既存0、`
      + `エラー${conflicts.length}\n`
      + `競合があるため変更していません。\n${conflicts.join('\n')}`,
  );
}

function bulkDefinitionLogicalKey_(
  sectionKey,
  definition,
  model,
  selectedCharacterCode,
) {
  const code = (value) => String(value == null ? '' : value).normalize('NFKC').trim();
  const characterCode = bulkDefinitionCharacterCode_(
    sectionKey,
    definition,
    model,
    selectedCharacterCode,
  );
  if (sectionKey === 'expressions') {
    const outputCode = code(definition.outputCode);
    return characterCode && outputCode
      ? `expression:${characterCode}:${outputCode}`
      : '';
  }
  if (sectionKey === 'body') {
    const assetSetCode = code(definition.assetSetCode);
    return characterCode && assetSetCode
      ? [
        'body',
        characterCode,
        assetSetCode,
        normalizeBulkDurabilityKey_(definition.durability),
        normalizeBinaryOption_(definition.underwear),
        normalizeBinaryOption_(definition.wet),
      ].join(':')
      : '';
  }
  if (sectionKey === 'head') {
    const assetSetCode = code(definition.assetSetCode);
    return characterCode && assetSetCode
      ? [
        'head',
        characterCode,
        assetSetCode,
        normalizeBinaryOption_(definition.wet),
      ].join(':')
      : '';
  }
  if (sectionKey === 'blinks') {
    const outputNumber = code(definition.outputNumber);
    return outputNumber ? `blink:${outputNumber}` : '';
  }
  if (sectionKey === 'characters') {
    const outputCode = code(definition.outputCode);
    return outputCode ? `character:${outputCode}` : '';
  }
  return '';
}

function normalizeBulkDurabilityKey_(value) {
  return parseDurabilityValues_(value)
    .map((item) => String(item || '').normalize('NFKC').trim())
    .sort((left, right) => Number(left || 0) - Number(right || 0))
    .join(',');
}

function bulkDefinitionCharacterCode_(
  sectionKey,
  definition,
  model,
  selectedCharacterCode,
) {
  if (!bulkDefinitionSpec_(sectionKey).requiresCharacter) return '';
  const explicit = String(definition.characterReference || '').trim();
  if (!explicit && sectionKey === 'expressions') return 'Ai';
  if (!explicit) return '';
  return definitionCharacterOutputCode_(model, explicit)
    || (explicit === selectedCharacterCode ? selectedCharacterCode : '');
}

function bulkPartialDefinitionMatches_(
  sectionKey,
  existing,
  incoming,
  model,
  selectedCharacterCode,
) {
  if (bulkDefinitionSpec_(sectionKey).requiresCharacter) {
    const explicit = String(existing.characterReference || '').trim();
    if (sectionKey === 'expressions' && !explicit && selectedCharacterCode !== 'Ai') {
      return false;
    }
    if (explicit) {
      const existingCharacterCode = definitionCharacterOutputCode_(model, explicit)
        || explicit;
      if (existingCharacterCode !== selectedCharacterCode) return false;
    }
  }

  const evidenceFields = {
    body: ['displayName', 'assetSetCode'],
    head: ['displayName', 'assetSetCode'],
    expressions: ['referenceName', 'outputCode'],
    blinks: ['referenceName', 'outputNumber'],
    characters: ['referenceName', 'outputCode'],
  }[sectionKey] || [];
  const fields = bulkDefinitionContentFields_(sectionKey);
  let evidence = false;
  for (let index = 0; index < fields.length; index += 1) {
    const field = fields[index];
    if (field === 'characterReference') continue;
    const existingValue = existing[field];
    if (bulkDefinitionValueIsEmpty_(field, existingValue)) continue;
    let incomingValue = incoming[field];
    if (
      sectionKey === 'expressions'
      && field === 'referenceName'
      && incoming._referenceNameProvided === false
    ) {
      incomingValue = incoming.outputCode;
    }
    if (
      normalizeBulkDefinitionField_(field, existingValue)
      !== normalizeBulkDefinitionField_(field, incomingValue)
    ) {
      return false;
    }
    if (evidenceFields.includes(field)) evidence = true;
  }
  return evidence;
}

function mergeBulkDefinitionForImport_(
  sectionKey,
  existing,
  incoming,
  model,
  selectedCharacterCode,
) {
  const merged = Object.assign({}, existing);
  delete merged.refs;
  const conflicts = [];
  let completed = false;
  bulkDefinitionContentFields_(sectionKey).forEach((field) => {
    let desired = incoming[field];
    const current = existing[field];
    if (
      sectionKey === 'expressions'
      && field === 'referenceName'
      && incoming._referenceNameProvided === false
      && !bulkDefinitionValueIsEmpty_(field, current)
    ) {
      return;
    }
    if (field === 'characterReference') {
      if (bulkDefinitionValueIsEmpty_(field, current)) {
        merged[field] = selectedCharacterCode;
        completed = true;
        return;
      }
      const currentCharacterCode = definitionCharacterOutputCode_(model, current) || current;
      if (currentCharacterCode !== selectedCharacterCode) {
        conflicts.push(`キャラクター「${current}」と「${selectedCharacterCode}」`);
      }
      return;
    }
    if (bulkDefinitionValueIsEmpty_(field, current)) {
      if (!bulkDefinitionValueIsEmpty_(field, desired)) {
        merged[field] = desired;
        completed = true;
      }
      return;
    }
    if (
      normalizeBulkDefinitionField_(field, current)
      !== normalizeBulkDefinitionField_(field, desired)
    ) {
      conflicts.push(`${field}「${current}」と「${desired}」`);
    }
  });

  const desiredEnabled = isEnabled_(incoming.enabled);
  const currentEnabled = isEnabled_(existing.enabled);
  let reactivated = false;
  if (desiredEnabled && !currentEnabled) {
    merged.enabled = '✓';
    reactivated = true;
  } else if (!desiredEnabled && currentEnabled) {
    conflicts.push('使用中の既存行へOFF指定');
  }
  if (conflicts.length) return { definition: merged, conflicts, resultType: 'conflict' };
  if (completed) return { definition: merged, conflicts, resultType: 'completed' };
  if (reactivated) return { definition: merged, conflicts, resultType: 'reactivated' };
  return { definition: merged, conflicts, resultType: 'existing' };
}

function bulkDefinitionContentFields_(sectionKey) {
  return {
    characters: ['referenceName', 'outputCode'],
    body: [
      'displayName',
      'characterReference',
      'assetSetCode',
      'durability',
      'underwear',
      'wet',
    ],
    head: ['displayName', 'characterReference', 'assetSetCode', 'wet'],
    expressions: ['referenceName', 'outputCode', 'characterReference'],
    blinks: ['referenceName', 'outputNumber', 'appearance'],
  }[sectionKey] || [];
}

function bulkDefinitionValueIsEmpty_(field, value) {
  if (field === 'durability') return String(value == null ? '' : value).trim() === '';
  return String(value == null ? '' : value).trim() === '';
}

function normalizeBulkDefinitionField_(field, value) {
  if (field === 'underwear' || field === 'wet') {
    return normalizeBinaryOption_(value);
  }
  if (field === 'durability') return normalizeBulkDurabilityKey_(value);
  return String(value == null ? '' : value).normalize('NFKC').trim();
}

function prepareInsertedSettingsDefinitionRowsBulk_(
  settingsSheet,
  sectionKey,
  startRow,
  logicalRowCount,
  templateRow,
) {
  const columns = SETTINGS_SECTION_COLUMNS_[sectionKey];
  const totalSpan = columns.reduce((sum, column) => sum + column.span, 0);
  const physicalRowCount = logicalRowCount * SETTINGS_LAYOUT_[sectionKey].rowStep;
  const targetRange = settingsSheet.getRange(
    startRow,
    1,
    physicalRowCount,
    totalSpan,
  );
  const templateRange = settingsSheet.getRange(templateRow, 1, 2, totalSpan);
  const firstHeight = settingsSheet.getRowHeight(templateRow);
  const secondHeight = settingsSheet.getRowHeight(templateRow + 1);
  if (firstHeight !== secondHeight) {
    throw new Error(
      `${bulkDefinitionSpec_(sectionKey).label}のテンプレート行高が不揃いなため、`
        + '一括挿入を停止しました。先に設定レイアウトを修復してください。',
    );
  }
  breakApartTracked_(targetRange);
  templateRange.copyFormatToRange(
    settingsSheet,
    1,
    totalSpan,
    startRow,
    startRow + physicalRowCount - 1,
  );
  const templateValidations = templateRange.getDataValidations();
  const validations = Array.from(
    { length: physicalRowCount },
    (_, rowIndex) => templateValidations[rowIndex % templateValidations.length].slice(),
  );
  targetRange.setDataValidations(validations);
  settingsSheet.setRowHeights(startRow, physicalRowCount, firstHeight);
}

function writeBulkDefinitions_(
  settingsSheet,
  sectionKey,
  destinationRows,
  definitions,
  registeredCodes,
) {
  const layout = resolveSettingsLayouts_(settingsSheet)[sectionKey];
  const columns = SETTINGS_SECTION_COLUMNS_[sectionKey];
  const totalSpan = columns.reduce((sum, column) => sum + column.span, 0);
  const pairs = destinationRows
    .map((row, index) => ({ row, definition: definitions[index] }))
    .sort((left, right) => left.row - right.row);
  const groups = groupConsecutiveDefinitionPairs_(pairs, layout.rowStep);
  const characterRule = registeredCodes.length
    ? buildValueListValidationRule_(registeredCodes)
    : null;

  groups.forEach((group) => {
    const values = [];
    group.forEach((pair) => {
      values.push(bulkDefinitionPhysicalValueRow_(sectionKey, layout, pair.definition, totalSpan));
      values.push(Array(totalSpan).fill(''));
    });
    const range = settingsSheet.getRange(
      group[0].row,
      1,
      group.length * layout.rowStep,
      totalSpan,
    );
    breakApartTracked_(range);
    range.setValues(values);
    mergeDefinitionRowsBulk_(
      settingsSheet,
      group.map((pair) => pair.row),
      columns.map((column) => column.span),
    );
    if (bulkDefinitionSpec_(sectionKey).requiresCharacter) {
      const validations = Array.from(
        { length: group.length * layout.rowStep },
        (_, index) => [index % layout.rowStep === 0 ? characterRule : null],
      );
      settingsSheet.getRange(
        group[0].row,
        layout.columns.character,
        group.length * layout.rowStep,
        1,
      ).setDataValidations(validations);
    }
  });
  return {
    valueWriteCalls: groups.length,
    writeBlocks: groups.map((group) => ({
      firstRow: group[0].row,
      logicalRows: group.length,
      physicalRows: group.length * layout.rowStep,
    })),
  };
}

function bulkDefinitionPhysicalValueRow_(sectionKey, layout, definition, totalSpan) {
  const values = Array(totalSpan).fill('');
  const set = (column, value) => {
    values[column - 1] = value == null ? '' : value;
  };
  if (sectionKey === 'characters') {
    set(layout.columns.referenceName, definition.referenceName);
    set(layout.columns.outputCode, definition.outputCode);
    set(layout.columns.enabled, definition.enabled);
  } else if (sectionKey === 'body') {
    set(layout.columns.displayName, definition.displayName);
    set(layout.columns.character, definition.characterReference);
    set(layout.columns.code, definition.assetSetCode);
    set(layout.columns.durability, definition.durability);
    set(layout.columns.underwear, definition.underwear);
    set(layout.columns.wet, definition.wet);
    set(layout.columns.enabled, definition.enabled);
  } else if (sectionKey === 'head') {
    set(layout.columns.displayName, definition.displayName);
    set(layout.columns.character, definition.characterReference);
    set(layout.columns.code, definition.assetSetCode);
    set(layout.columns.wet, definition.wet);
    set(layout.columns.enabled, definition.enabled);
  } else if (sectionKey === 'expressions') {
    set(layout.columns.referenceName, definition.referenceName);
    set(layout.columns.outputCode, definition.outputCode);
    set(layout.columns.enabled, definition.enabled);
    set(layout.columns.character, definition.characterReference);
  } else if (sectionKey === 'blinks') {
    set(layout.columns.referenceName, definition.referenceName);
    set(layout.columns.outputNumber, definition.outputNumber);
    set(layout.columns.appearance, definition.appearance);
    set(layout.columns.enabled, definition.enabled);
  }
  return values;
}

function mergeDefinitionRowsBulk_(settingsSheet, rows, spans) {
  const ranges = [];
  (rows || []).forEach((row) => {
    let column = 1;
    (spans || []).forEach((span) => {
      ranges.push(
        `${columnLetter_(column)}${row}:${columnLetter_(column + span - 1)}${row + 1}`,
      );
      column += span;
    });
  });
  if (!ranges.length) return;
  settingsSheet.getRangeList(ranges).getRanges().forEach((range) => {
    mergeRangeTracked_(range);
  });
}

function groupConsecutiveDefinitionPairs_(pairs, rowStep) {
  const groups = [];
  (pairs || []).forEach((pair) => {
    const current = groups[groups.length - 1];
    if (!current || pair.row !== current[current.length - 1].row + rowStep) {
      groups.push([pair]);
    } else {
      current.push(pair);
    }
  });
  return groups;
}

function showBulkDefinitionRows_(settingsSheet, rows, rowStep) {
  const pairs = (rows || [])
    .slice()
    .sort((left, right) => left - right)
    .map((row) => ({ row }));
  groupConsecutiveDefinitionPairs_(pairs, rowStep).forEach((group) => {
    settingsSheet.showRows(group[0].row, group.length * rowStep);
  });
}

function snapshotBulkDefinitionRows_(settingsSheet, sectionKey, rows) {
  const layout = SETTINGS_LAYOUT_[sectionKey];
  const totalSpan = SETTINGS_SECTION_COLUMNS_[sectionKey]
    .reduce((sum, column) => sum + column.span, 0);
  const pairs = (rows || [])
    .slice()
    .sort((left, right) => left - right)
    .map((row) => ({ row }));
  return groupConsecutiveDefinitionPairs_(pairs, layout.rowStep).map((group) => {
    const startRow = group[0].row;
    const physicalRows = group.length * layout.rowStep;
    const range = settingsSheet.getRange(startRow, 1, physicalRows, totalSpan);
    return {
      startRow,
      logicalRows: group.length,
      physicalRows,
      totalSpan,
      values: range.getValues(),
      formulas: range.getFormulas(),
      validations: range.getDataValidations(),
      hidden: Array.from(
        { length: physicalRows },
        (_, index) => settingsSheet.isRowHiddenByUser(startRow + index),
      ),
    };
  });
}

function rollbackBulkDefinitionRows_(settingsSheet, sectionKey, snapshots) {
  (snapshots || []).forEach((snapshot) => {
    try {
      const range = settingsSheet.getRange(
        snapshot.startRow,
        1,
        snapshot.physicalRows,
        snapshot.totalSpan,
      );
      const restored = snapshot.values.map((rowValues, rowIndex) => (
        rowValues.map((value, columnIndex) => (
          snapshot.formulas[rowIndex][columnIndex] || value
        ))
      ));
      breakApartTracked_(range);
      range.setValues(restored);
      range.setDataValidations(snapshot.validations);
      mergeDefinitionRowsBulk_(
        settingsSheet,
        Array.from(
          { length: snapshot.logicalRows },
          (_, index) => snapshot.startRow + index * SETTINGS_LAYOUT_[sectionKey].rowStep,
        ),
        SETTINGS_SECTION_COLUMNS_[sectionKey].map((column) => column.span),
      );
      restoreBulkDefinitionVisibility_(
        settingsSheet,
        snapshot.startRow,
        snapshot.hidden,
      );
    } catch (ignored) {
      // 元の例外を呼び出し元へ返す。
    }
  });
}

function restoreBulkDefinitionVisibility_(settingsSheet, startRow, hiddenStates) {
  let start = 0;
  while (start < hiddenStates.length) {
    let end = start + 1;
    while (end < hiddenStates.length && hiddenStates[end] === hiddenStates[start]) {
      end += 1;
    }
    if (hiddenStates[start]) {
      settingsSheet.hideRows(startRow + start, end - start);
    } else {
      settingsSheet.showRows(startRow + start, end - start);
    }
    start = end;
  }
}

function addSettingsDefinitionRow_(settingsSheet, sectionKey) {
  const spec = settingsDefinitionSectionSpec_(sectionKey);
  const layouts = resolveSettingsLayouts_(settingsSheet);
  const layout = layouts[sectionKey];
  let registeredCodes = [];
  let characterCode = '';
  if (spec.requiresCharacter) {
    const selected = requireSelectedRegisteredCharacter_(settingsSheet, layouts);
    registeredCodes = selected.registeredCodes;
    characterCode = selected.characterCode;
  }

  const rows = readSettingsDefinitionsForSection_(settingsSheet, layout, sectionKey);
  let destination = rows.find((definition) => !spec.meaningful(definition));
  let inserted = false;
  if (!destination) {
    const template = rows.find((definition) => spec.meaningful(definition)) || rows[0] || null;
    let destinationRow;
    if (sectionKey === 'exceptions') {
      destinationRow = settingsSheet.getMaxRows() + 1;
      settingsSheet.insertRowsAfter(settingsSheet.getMaxRows(), layout.rowStep);
    } else {
      destinationRow = layout.nextTitleRow - 2;
      settingsSheet.insertRowsBefore(destinationRow, layout.rowStep);
    }
    inserted = true;
    prepareInsertedSettingsDefinitionRow_(
      settingsSheet,
      sectionKey,
      destinationRow,
      template ? template.row : null,
    );
    destination = { row: destinationRow };
  }
  if (!destination) {
    throw new Error(`${spec.label}の追加先を確保できませんでした。`);
  }

  if (spec.requiresCharacter) {
    settingsSheet.getRange(destination.row, layout.columns.character).setValue(characterCode);
  }
  if (sectionKey === 'body') {
    if (!destination.underwear) {
      settingsSheet.getRange(destination.row, layout.columns.underwear).setValue('なし');
    }
    if (!destination.wet) {
      settingsSheet.getRange(destination.row, layout.columns.wet).setValue('なし');
    }
  } else if (sectionKey === 'head') {
    if (!destination.wet) {
      settingsSheet.getRange(destination.row, layout.columns.wet).setValue('なし');
    }
  }

  applySingleDefinitionRowValidation_(
    settingsSheet,
    sectionKey,
    destination.row,
    registeredCodes,
  );
  if (sectionKey === 'exceptions') {
    if (settingsSheet.isRowHiddenByUser(layout.titleRow)) {
      settingsSheet.hideRows(destination.row, layout.rowStep);
    }
  } else {
    settingsSheet.showRows(destination.row, layout.rowStep);
  }
  return {
    sectionKey,
    label: spec.label,
    row: destination.row,
    characterCode,
    inserted,
  };
}

function requireSelectedRegisteredCharacter_(settingsSheet, resolvedLayouts) {
  const layouts = resolvedLayouts || resolveSettingsLayouts_(settingsSheet);
  const characters = readSettingsDefinitionsForSection_(
    settingsSheet,
    layouts.characters,
    'characters',
  );
  const registeredCodes = registeredCharacterCodes_({ characters });
  const selectedValue = readSettingText_(
    settingsSheet,
    SETTINGS_LAYOUT_.editTarget.row,
    SETTINGS_LAYOUT_.editTarget.inputColumn,
  );
  const characterCode = selectedValue || SETTINGS_LAYOUT_.editTarget.allValue;
  if (
    characterCode === SETTINGS_LAYOUT_.editTarget.allValue
    || !registeredCodes.includes(characterCode)
  ) {
    const current = selectedValue || '未選択';
    const error = new Error(
      `設定上部の「編集対象キャラクター」で対象を1人選択してから再実行してください。現在値: ${current}`,
    );
    error.code = 'EDIT_TARGET_REQUIRED';
    throw error;
  }
  return {
    characterCode,
    registeredCodes,
    character: characters.find((item) => item.outputCode === characterCode) || null,
  };
}

function focusSettingsEditTarget_(spreadsheet, settingsSheet) {
  let range = null;
  try {
    range = settingsSheet.getRange(
      SETTINGS_LAYOUT_.editTarget.row,
      SETTINGS_LAYOUT_.editTarget.inputColumn,
    );
  } catch (ignored) {
    // alertとtoastによる操作案内を優先する。
  }
  let focused = false;
  try {
    spreadsheet.setActiveSheet(settingsSheet);
  } catch (ignored) {
    // 後続のシート・セル選択と警告表示を優先する。
  }
  try {
    settingsSheet.activate();
  } catch (ignored) {
    // 警告表示は必ず継続する。
  }
  try {
    if (range) {
      range.activate();
      focused = true;
    }
  } catch (ignored) {
    // セル選択に失敗してもalertとtoastで操作を案内する。
  }
  return focused;
}

function showEditTargetRequiredWarning_(spreadsheet, settingsSheet, ui, message) {
  focusSettingsEditTarget_(spreadsheet, settingsSheet);
  try {
    spreadsheet.toast(message, '編集対象キャラクターを選択してください', 8);
  } catch (ignored) {
    // toastに失敗しても、次のalertを必ず表示する。
  }
  ui.alert(
    '編集対象キャラクターを選択してください',
    message,
    ui.ButtonSet.OK,
  );
}

function readSettingsDefinitionsForSection_(settingsSheet, layout, sectionKey) {
  if (!layout.rowCount) return [];
  const totalSpan = SETTINGS_SECTION_COLUMNS_[sectionKey]
    .reduce((sum, column) => sum + column.span, 0);
  const matrix = settingsSheet.getRange(
    layout.dataStartRow,
    1,
    layout.rowCount * layout.rowStep,
    totalSpan,
  ).getValues();
  const definitions = [];
  for (let index = 0; index < layout.rowCount; index += 1) {
    const row = layout.dataStartRow + index * layout.rowStep;
    const value = (column) => sectionMatrixValue_(matrix, index, layout, column);
    const text = (column) => sectionMatrixText_(matrix, index, layout, column);
    if (sectionKey === 'characters') {
      definitions.push({
        row,
        referenceName: text(layout.columns.referenceName),
        outputCode: text(layout.columns.outputCode),
        enabled: value(layout.columns.enabled),
      });
    } else if (sectionKey === 'body') {
      definitions.push({
        row,
        displayName: text(layout.columns.displayName),
        characterReference: text(layout.columns.character),
        assetSetCode: text(layout.columns.code),
        durability: value(layout.columns.durability),
        underwear: value(layout.columns.underwear),
        wet: value(layout.columns.wet),
        enabled: value(layout.columns.enabled),
      });
    } else if (sectionKey === 'head') {
      definitions.push({
        row,
        displayName: text(layout.columns.displayName),
        characterReference: text(layout.columns.character),
        assetSetCode: text(layout.columns.code),
        wet: value(layout.columns.wet),
        enabled: value(layout.columns.enabled),
      });
    } else if (sectionKey === 'expressions') {
      definitions.push({
        row,
        referenceName: text(layout.columns.referenceName),
        outputCode: text(layout.columns.outputCode),
        enabled: value(layout.columns.enabled),
        characterReference: text(layout.columns.character),
      });
    } else if (sectionKey === 'blinks') {
      definitions.push({
        row,
        referenceName: text(layout.columns.referenceName),
        outputNumber: text(layout.columns.outputNumber),
        appearance: text(layout.columns.appearance),
        enabled: value(layout.columns.enabled),
      });
    } else if (sectionKey === 'exceptions') {
      definitions.push({
        row,
        operation: text(layout.columns.operation),
        target: text(layout.columns.target),
        replacement: text(layout.columns.replacement),
        enabled: value(layout.columns.enabled),
      });
    }
  }
  return definitions;
}

function prepareInsertedSettingsDefinitionRow_(settingsSheet, sectionKey, row, templateRow) {
  const columns = SETTINGS_SECTION_COLUMNS_[sectionKey];
  const totalSpan = columns.reduce((sum, column) => sum + column.span, 0);
  const targetRange = settingsSheet.getRange(row, 1, 2, totalSpan);
  breakApartTracked_(targetRange);
  if (templateRow) {
    const templateRange = settingsSheet.getRange(templateRow, 1, 2, totalSpan);
    templateRange.copyTo(
      targetRange,
      SpreadsheetApp.CopyPasteType.PASTE_FORMAT,
      false,
    );
    templateRange.copyTo(
      targetRange,
      SpreadsheetApp.CopyPasteType.PASTE_DATA_VALIDATION,
      false,
    );
    settingsSheet.setRowHeight(row, settingsSheet.getRowHeight(templateRow));
    settingsSheet.setRowHeight(row + 1, settingsSheet.getRowHeight(templateRow + 1));
  } else {
    drawSingleSettingsDefinitionRow_(settingsSheet, sectionKey, row);
  }
  mergeDefinitionRow_(settingsSheet, row, columns.map((column) => column.span));
}

function drawSingleSettingsDefinitionRow_(settingsSheet, sectionKey, row) {
  const C = ASSET_PREVIEW.COLORS;
  let columnIndex = 1;
  SETTINGS_SECTION_COLUMNS_[sectionKey].forEach((column, columnOffset) => {
    const range = settingsSheet.getRange(row, columnIndex, 2, column.span);
    range
      .setBackground(C.input)
      .setFontColor('#98A2B3')
      .setFontFamily('Noto Sans JP')
      .setFontSize(9)
      .setFontWeight('normal')
      .setHorizontalAlignment(
        columnOffset === 1 || column.label.includes('コード') ? 'left' : 'center',
      )
      .setVerticalAlignment('middle')
      .setWrap(true)
      .setBorder(
        true,
        true,
        true,
        true,
        false,
        false,
        C.grid,
        SpreadsheetApp.BorderStyle.SOLID,
      );
    columnIndex += column.span;
  });
  settingsSheet.setRowHeights(row, 2, ASSET_PREVIEW.GRID_HEIGHT_PX);
}

function applySingleDefinitionRowValidation_(settingsSheet, sectionKey, row, registeredCodes) {
  const layout = SETTINGS_LAYOUT_[sectionKey];
  if (sectionKey === 'body' || sectionKey === 'head' || sectionKey === 'expressions') {
    applyValueListValidation_(
      settingsSheet.getRange(row, layout.columns.character),
      registeredCodes,
    );
  } else if (sectionKey === 'exceptions') {
    applyValueListValidation_(
      settingsSheet.getRange(row, layout.columns.operation),
      ['除外', '直接追加'],
    );
  }
}

function addExactFileExclusion_(settingsSheet, targetFileName) {
  const target = normalizeFinalNameWithoutPng_(String(targetFileName || '').trim());
  if (!target) throw new Error('除外する最終ファイル名を入力してください。');

  const model = readDefinitionModelFromSettings_(settingsSheet);
  const candidates = expandAssetDefinitionsBase_(model);
  if (!candidates.some((asset) => asset.finalName === target)) {
    throw new Error(`現在の使用中定義から「${target}」は生成されません。ファイル名を確認してください。`);
  }
  const duplicate = (model.exceptions || []).some((exception) => (
    isEnabled_(exception.enabled)
    && normalizeExceptionOperation_(exception.operation) === '除外'
    && normalizeFinalNameWithoutPng_(
      String(exception.target || '').trim(),
    ) === target
  ));
  if (duplicate) throw new Error(`「${target}」はすでに除外対象です。`);

  const destination = addSettingsDefinitionRow_(settingsSheet, 'exceptions');
  const layout = SETTINGS_LAYOUT_.exceptions;
  settingsSheet.getRange(destination.row, layout.columns.operation).setValue('除外');
  settingsSheet.getRange(destination.row, layout.columns.target).setValue(target);
  settingsSheet.getRange(destination.row, layout.columns.replacement).setValue('');
  settingsSheet.getRange(destination.row, layout.columns.enabled).setValue('✓');
  return { row: destination.row, target, inserted: destination.inserted };
}

function addDirectFileName_(settingsSheet, expectedCharacterCode, inputFileName) {
  const selected = requireSelectedRegisteredCharacter_(settingsSheet);
  if (
    expectedCharacterCode
    && selected.characterCode !== String(expectedCharacterCode).trim()
  ) {
    const error = new Error(
      `入力中に編集対象キャラクターが変更されました。`
        + `現在値: ${selected.characterCode}。対象を確認してから再実行してください。`,
    );
    error.code = 'EDIT_TARGET_REQUIRED';
    throw error;
  }

  const finalName = requireValidOutputName_(inputFileName);
  assertDirectFileMatchesCharacter_(finalName, selected.characterCode);
  const model = readDefinitionModelFromSettings_(settingsSheet);
  const generatedDuplicate = expandAssetDefinitionsBase_(model)
    .some((asset) => asset.finalName === finalName);
  if (generatedDuplicate) {
    throw new Error(
      `「${finalName}」は現在の組み合わせ定義から生成済みです。直接追加は登録しませんでした。`,
    );
  }
  const directDuplicate = (model.exceptions || []).some((exception) => (
    isEnabled_(exception.enabled)
    && normalizeExceptionOperation_(exception.operation) === '直接追加'
    && normalizeFinalNameWithoutPng_(String(exception.target || '').trim()) === finalName
  ));
  if (directDuplicate) {
    throw new Error(`「${finalName}」は使用中の直接追加へすでに登録されています。`);
  }

  const destination = addSettingsDefinitionRow_(settingsSheet, 'exceptions');
  const layout = SETTINGS_LAYOUT_.exceptions;
  settingsSheet.getRange(destination.row, layout.columns.operation).setValue('直接追加');
  settingsSheet.getRange(destination.row, layout.columns.target).setValue(finalName);
  settingsSheet
    .getRange(destination.row, layout.columns.replacement)
    .setValue(selected.characterCode);
  settingsSheet.getRange(destination.row, layout.columns.enabled).setValue('✓');
  ensureDirectAddExceptionHeader_(settingsSheet);
  return {
    row: destination.row,
    characterCode: selected.characterCode,
    finalName,
    inserted: destination.inserted,
  };
}

function ensureDirectAddExceptionHeader_(settingsSheet) {
  const layout = resolveSettingsLayouts_(settingsSheet).exceptions;
  const definition = SETTINGS_SECTION_COLUMNS_.exceptions.find(
    (column) => column.key === 'replacement',
  );
  if (!definition) return;
  const header = settingsSheet.getRange(layout.headerRow, layout.columns.replacement);
  if (String(header.getValue() || '').trim() !== definition.label) {
    header.setValue(definition.label);
  }
}

function normalizeFinalNameWithoutPng_(fileName) {
  return String(fileName == null ? '' : fileName).replace(/\.png$/i, '');
}

function requireValidOutputName_(inputFileName) {
  const raw = String(inputFileName == null ? '' : inputFileName);
  if (!raw.trim()) throw new Error('追加する書き出し名を入力してください。');
  if (raw !== raw.trim()) {
    throw new Error('ファイル名の先頭または末尾に空白を含めることはできません。');
  }
  const normalized = normalizeFinalNameWithoutPng_(raw);
  const issue = outputNameIssue_(normalized);
  if (issue) throw new Error(issue);
  return normalized;
}

function requireValidPngFileName_(inputFileName) {
  return requireValidOutputName_(inputFileName);
}

function outputNameIssue_(fileName) {
  const value = String(fileName == null ? '' : fileName);
  if (!value) return '書き出し名が空欄です。';
  if (/[\\/:*?"<>|\r\n]/.test(value)) {
    return `書き出し名に使用できない文字が含まれています：${value}`;
  }
  if (/\.[A-Za-z0-9]+$/.test(value)) {
    return `書き出し名は拡張子を付けずに入力してください：${value}`;
  }
  return '';
}

function pngFileNameIssue_(fileName) {
  return outputNameIssue_(normalizeFinalNameWithoutPng_(fileName));
}

function assertDirectFileMatchesCharacter_(fileName, characterCode) {
  const issue = directFileCharacterIssue_(fileName, characterCode);
  if (issue) throw new Error(issue);
}

function directFileCharacterIssue_(fileName, characterCode) {
  if (!/^ADV(?:Body|Head)_/.test(fileName)) return '';
  if (
    fileName.startsWith(`ADVBody_${characterCode}_`)
    || fileName.startsWith(`ADVHead_${characterCode}_`)
  ) return '';
  return `標準形式のファイル名が対象キャラクター「${characterCode}」と一致しません：${fileName}`;
}

function showIndividualSettings_(settingsSheet, visible) {
  const exceptions = resolveSettingsLayouts_(settingsSheet).exceptions;
  const count = settingsSheet.getMaxRows() - exceptions.titleRow + 1;
  if (visible) {
    settingsSheet.showRows(exceptions.titleRow, count);
  } else {
    settingsSheet.hideRows(exceptions.titleRow, count);
  }
}

function findRegisteredCharacter_(model, input) {
  const normalized = String(input || '').trim().toLowerCase();
  const matches = (model.characters || []).filter((character) => (
    String(character.referenceName || '').trim().toLowerCase() === normalized
    || String(character.outputCode || '').trim().toLowerCase() === normalized
  ));
  return matches.length === 1 ? matches[0] : null;
}

function definitionRowsForCharacter_(model, characterOrToken) {
  const character = typeof characterOrToken === 'object'
    ? characterOrToken
    : findCharacterByExactToken_(model, characterOrToken);
  if (!character) return { body: [], head: [], expressions: [] };
  const belongsToCharacter = (token) => (
    token === character.outputCode || token === character.referenceName
  );
  return {
    body: (model.bodyDefinitions || []).filter((definition) => (
      belongsToCharacter(definition.characterReference)
      && isMeaningfulBodyDefinition_(definition)
    )),
    head: (model.headDefinitions || []).filter((definition) => (
      belongsToCharacter(definition.characterReference)
      && isMeaningfulHeadDefinition_(definition)
    )),
    expressions: (model.expressions || []).filter((definition) => (
      belongsToCharacter(effectiveExpressionCharacterReference_(definition))
      && isMeaningfulExpressionDefinition_(definition)
    )),
  };
}

function findCharacterByExactToken_(model, token) {
  const value = String(token || '').trim();
  return (model.characters || []).find((character) => (
    character.outputCode === value || character.referenceName === value
  )) || null;
}

function isMeaningfulBodyDefinition_(definition) {
  return Boolean(
    String(definition.displayName || '').trim()
    || String(definition.characterReference || '').trim()
    || String(definition.assetSetCode || '').trim()
    || String(definition.durability || '').trim()
    || isEnabled_(definition.enabled)
    || normalizeBinaryOption_(definition.underwear) === 'あり'
    || normalizeBinaryOption_(definition.wet) === 'あり',
  );
}

function isMeaningfulHeadDefinition_(definition) {
  return Boolean(
    String(definition.displayName || '').trim()
    || String(definition.characterReference || '').trim()
    || String(definition.assetSetCode || '').trim()
    || isEnabled_(definition.enabled)
    || normalizeBinaryOption_(definition.wet) === 'あり',
  );
}

function isMeaningfulExpressionDefinition_(definition) {
  return Boolean(
    String(definition.referenceName || '').trim()
    || String(definition.outputCode || '').trim()
    || String(definition.characterReference || '').trim()
    || isEnabled_(definition.enabled),
  );
}

function isMeaningfulCharacterDefinition_(definition) {
  return Boolean(
    String(definition.referenceName || '').trim()
    || String(definition.outputCode || '').trim()
    || isEnabled_(definition.enabled),
  );
}

function isMeaningfulBlinkDefinition_(definition) {
  return Boolean(
    String(definition.referenceName || '').trim()
    || String(definition.outputNumber || '').trim()
    || String(definition.appearance || '').trim()
    || isEnabled_(definition.enabled),
  );
}

function isMeaningfulExceptionDefinition_(definition) {
  return Boolean(
    String(definition.operation || '').trim()
    || String(definition.target || '').trim()
    || String(definition.replacement || '').trim()
    || isEnabled_(definition.enabled),
  );
}

function rollbackCharacterDefinitionCopy_(settingsSheet, targetCharacter, insertedOperations) {
  try {
    const currentModel = readDefinitionModelFromSettings_(settingsSheet);
    const targetRows = definitionRowsForCharacter_(currentModel, targetCharacter);
    [
      { key: 'body', width: 59 },
      { key: 'head', width: 56 },
      { key: 'expressions', width: 50 },
    ].forEach((section) => {
      targetRows[section.key].forEach((definition) => {
        settingsSheet.getRange(definition.row, 1, 2, section.width).clearContent();
      });
    });
  } catch (ignored) {
    // 後続の挿入行削除を優先する。
  }
  insertedOperations.slice().reverse().forEach((operation) => {
    try {
      settingsSheet.deleteRows(operation.insertAt, operation.rowCount);
    } catch (ignored) {
      // 元の例外を呼び出し元へ返す。
    }
  });
}

function updateSettingsLayout() {
  repairSettingsLayout();
}

function writeNamingRulesToSheet_(sheet, rules) {
  const normalized = normalizeNamingRules_(rules);
  [
    {
      kind: 'body',
      tokenColumn: NAMING_RULE_LAYOUT_.bodyTokenColumn,
      orderColumn: NAMING_RULE_LAYOUT_.bodyOrderColumn,
    },
    {
      kind: 'head',
      tokenColumn: NAMING_RULE_LAYOUT_.headTokenColumn,
      orderColumn: NAMING_RULE_LAYOUT_.headOrderColumn,
    },
  ].forEach((definition) => {
    const tokens = ASSET_PREVIEW.NAMING_RULES[definition.kind];
    sheet.getRange(
      NAMING_RULE_LAYOUT_.firstRuleRow,
      definition.orderColumn,
      NAMING_RULE_LAYOUT_.ruleCount,
      1,
    ).setValues(tokens.map((token) => [
      normalized[definition.kind].indexOf(token) + 1,
    ]));
  });
  updateNamingRuleExamples_(sheet, normalized);
  return normalized;
}

function maybeFailMigrationStage_(options, stage) {
  if (options && options.failStage === stage) {
    const error = new Error(`検証用疑似障害：${stage}`);
    error.migrationStage = stage;
    throw error;
  }
}

function buildMigrationTemporaryArtifacts_(
  spreadsheet,
  mergedModel,
  namingRules,
  selectedCharacter,
  timestamp,
  options,
  temporarySheetCollector,
) {
  const temporarySheets = temporarySheetCollector || [];
  const tempName = (label) => nextAvailableSheetName_(
    spreadsheet,
    `一時_本番移行_${timestamp}_${label}`,
  );
  const settingsName = tempName('設定');
  const settingsSheet = preparePreviewSheet_(
    spreadsheet,
    settingsName,
    settingsRowsForModel_(mergedModel),
    ASSET_PREVIEW.SETTINGS_COLUMNS,
  );
  temporarySheets.push(settingsSheet);
  settingsSheet.hideSheet();
  buildSettingsPreview_(settingsSheet, mergedModel);
  writeSettingsSchemaVersion_(
    settingsSheet,
    DESIGNER_LEDGER_SCHEMA_.PRODUCTION_SEED,
  );
  const registeredCodes = registeredCharacterCodes_(mergedModel);
  const restoredSelection = selectedCharacter === SETTINGS_LAYOUT_.editTarget.allValue
    || registeredCodes.includes(selectedCharacter)
    ? selectedCharacter
    : initialSettingsEditTarget_(mergedModel);
  setSelectedSettingsCharacter_(settingsSheet, restoredSelection);
  applySettingsWorkView_(settingsSheet);
  assertSheetMergeRangesDoNotOverlap_(settingsSheet);
  maybeFailMigrationStage_(options, 'temporary-settings');

  const coverage = validateProductionSeedCoverage_(mergedModel);
  if (!coverage.ok) {
    throw new Error(
      `本番seedの必須定義が不足：${Object.entries(coverage.missing)
        .filter(([, values]) => values.length)
        .map(([key, values]) => `${key} ${values.length}件`)
        .join('、')}`,
    );
  }
  const diagnostics = runNamingDiagnostics_(
    readDefinitionModelFromSettings_(settingsSheet),
    { selectedCharacterCode: restoredSelection, namingRules },
  );
  if (!diagnostics.ok) {
    throw new Error(`一時設定の内部診断に失敗しました。\n${formatNamingDiagnostics_(diagnostics)}`);
  }

  const guideName = tempName('使い方');
  const guideSheet = preparePreviewSheet_(spreadsheet, guideName, 84, 8);
  temporarySheets.push(guideSheet);
  guideSheet.hideSheet();
  buildUsageGuideSheet_(guideSheet, null, options);
  maybeFailMigrationStage_(options, 'temporary-guide');

  const namingName = tempName('命名ルール');
  const namingSheet = preparePreviewSheet_(spreadsheet, namingName, 24, 8);
  temporarySheets.push(namingSheet);
  namingSheet.hideSheet();
  buildNamingRulesSheet_(namingSheet);
  writeNamingRulesToSheet_(namingSheet, namingRules);
  assertSheetMergeRangesDoNotOverlap_(namingSheet);

  const diffModel = buildDefinitionDiffModel_(mergedModel, namingRules);
  const diffName = tempName('差分確認');
  let diffSheet = spreadsheet.insertSheet(diffName);
  temporarySheets.push(diffSheet);
  diffSheet.hideSheet();
  diffSheet = drawDefinitionDiffSheet_(
    spreadsheet,
    diffSheet,
    diffModel,
    diffName,
    { keepHidden: true },
  );
  assertSheetMergeRangesDoNotOverlap_(diffSheet);

  const assets = expandAssetDefinitions_(mergedModel, namingRules);
  const grouped = groupAssetsByCharacter_(assets);
  const listSheets = [];
  (mergedModel.characters || []).forEach((character) => {
    if (!isEnabled_(character.enabled)) return;
    const characterCode = normalizeLogicalToken_(character.outputCode);
    const finalName = buildCharacterSheetName_(characterCode);
    const name = tempName(finalName);
    const characterAssets = grouped.get(characterCode) || [];
    const sheet = preparePreviewSheet_(
      spreadsheet,
      name,
      requiredListRows_(characterAssets.length),
      ASSET_PREVIEW.LIST_TOTAL_COLUMNS,
    );
    temporarySheets.push(sheet);
    sheet.hideSheet();
    buildAssetListPreview_(sheet, characterAssets, characterCode, namingRules);
    assertSheetMergeRangesDoNotOverlap_(sheet);
    listSheets.push({ sheet, finalName, characterCode, assetCount: characterAssets.length });
  });
  maybeFailMigrationStage_(options, 'temporary-lists');
  return {
    settingsSheet,
    guideSheet,
    namingSheet,
    diffSheet,
    listSheets,
    temporarySheets,
    diagnostics,
    coverage,
    assets,
    restoredSelection,
    targets: [
      { sheet: settingsSheet, finalName: ASSET_PREVIEW.SETTINGS_SHEET },
      { sheet: guideSheet, finalName: ASSET_PREVIEW.GUIDE_SHEET },
      { sheet: namingSheet, finalName: ASSET_PREVIEW.NAMING_RULES_SHEET },
      { sheet: diffSheet, finalName: ASSET_PREVIEW.DEFINITION_DIFF_SHEET },
    ].concat(listSheets.map((item) => ({
      sheet: item.sheet,
      finalName: item.finalName,
    }))),
  };
}

function renameMigrationSheet_(sheet, newName, log) {
  const entry = {
    sheet,
    from: sheet.getName(),
    to: newName,
    wasHidden: sheet.isSheetHidden ? sheet.isSheetHidden() : false,
  };
  sheet.setName(newName);
  log.push(entry);
  return entry;
}

function restoreMigrationRenames_(log) {
  (log || []).slice().reverse().forEach((entry) => {
    try {
      entry.sheet.setName(entry.from);
      if (entry.wasHidden) entry.sheet.hideSheet();
      else entry.sheet.showSheet();
    } catch (ignored) {
      // 呼び出し元で元シート名の検証を行う。
    }
  });
}

function isolateMigrationTemporarySheets_(spreadsheet, sheets, timestamp) {
  (sheets || []).forEach((sheet) => {
    try {
      sheet.setName(nextAvailableSheetName_(
        spreadsheet,
        `失敗_本番移行_${timestamp}_${sheet.getName()}`,
      ));
      sheet.hideSheet();
    } catch (ignored) {
      // 元の正式シートの復元を優先する。
    }
  });
}

function commitMigrationArtifacts_(
  spreadsheet,
  sourceSettings,
  artifacts,
  timestamp,
  options,
) {
  const temporarySet = new Set(artifacts.temporarySheets);
  const oldSheets = new Set();
  if (sourceSettings) oldSheets.add(sourceSettings);
  [
    ASSET_PREVIEW.GUIDE_SHEET,
    ASSET_PREVIEW.NAMING_RULES_SHEET,
    ASSET_PREVIEW.DEFINITION_DIFF_SHEET,
    ASSET_PREVIEW.LEGACY_COMMON_LIST_SHEET,
  ].forEach((name) => {
    const sheet = spreadsheet.getSheetByName(name);
    if (sheet && !temporarySet.has(sheet)) oldSheets.add(sheet);
  });
  findGeneratedCharacterSheets_(spreadsheet).forEach((sheet) => {
    if (!temporarySet.has(sheet)) oldSheets.add(sheet);
  });
  findLegacyCharacterSheets_(spreadsheet).forEach((sheet) => {
    if (!temporarySet.has(sheet)) oldSheets.add(sheet);
  });

  const renameLog = [];
  const archived = [];
  try {
    [...oldSheets].forEach((sheet) => {
      const archivedName = nextAvailableSheetName_(
        spreadsheet,
        `退避_移行前_${timestamp}_${sheet.getName()}`,
      );
      renameMigrationSheet_(sheet, archivedName, renameLog);
      sheet.hideSheet();
      archived.push({ sheet, originalName: renameLog[renameLog.length - 1].from, archivedName });
    });
    artifacts.targets.forEach((target, index) => {
      renameMigrationSheet_(target.sheet, target.finalName, renameLog);
      if (index === 0) maybeFailMigrationStage_(options, 'name-switch');
      target.sheet.showSheet();
    });
    artifacts.settingsSheet.showSheet();
    spreadsheet.setActiveSheet(artifacts.settingsSheet);
    return { archived, renameLog };
  } catch (error) {
    restoreMigrationRenames_(renameLog);
    throw error;
  }
}

function migrationLock_() {
  if (typeof LockService === 'undefined' || !LockService.getDocumentLock) {
    throw new Error('Document Lockを取得できません。');
  }
  return LockService.getDocumentLock();
}

function migrateToProductionSeed_(spreadsheet, options) {
  const opts = options || {};
  const lock = migrationLock_();
  if (!lock.tryLock(30000)) {
    throw new Error('他の処理が実行中のためDocument Lockを取得できませんでした。');
  }
  const timestamp = migrationTimestamp_(opts.now || new Date());
  let backupSheets = [];
  let artifacts = null;
  const temporarySheets = [];
  let stage = 'schema-inspection';
  try {
    const sourceResult = findMigrationSourceSettings_(spreadsheet);
    if (!sourceResult.candidates.length) {
      return {
        migrated: false,
        reason: 'no-existing-settings',
        message: '既存台帳がありません。空台帳では「初期セットアップ」を使用してください。',
      };
    }
    if (sourceResult.ambiguous) {
      stage = 'backup-ambiguous-settings';
      backupSheets = sourceResult.candidates.map((sheet) => (
        createMigrationSettingsBackup_(
          spreadsheet,
          sheet,
          DESIGNER_LEDGER_SCHEMA_.UNKNOWN,
          opts.now || new Date(),
        )
      ));
      backupSheets.forEach((sheet) => sheet.showSheet());
      spreadsheet.setActiveSheet(backupSheets[0]);
      return {
        migrated: false,
        reason: 'unknown-schema',
        schemaBefore: DESIGNER_LEDGER_SCHEMA_.UNKNOWN,
        conflicts: ['「設定」と「設定_案」が併存しているため正本を推測しません。'],
        backupNames: backupSheets.map((sheet) => sheet.getName()),
      };
    }

    const sourceSettings = sourceResult.sheet;
    const schemaBefore = inferSettingsSchemaVersion_(spreadsheet, sourceSettings);
    const explicitSchema = readSettingsSchemaVersionExplicit_(sourceSettings);
    if (schemaBefore === DESIGNER_LEDGER_SCHEMA_.UNKNOWN) {
      stage = 'backup-unknown-schema';
      const backup = createMigrationSettingsBackup_(
        spreadsheet,
        sourceSettings,
        schemaBefore,
        opts.now || new Date(),
      );
      backupSheets = [backup];
      backup.showSheet();
      spreadsheet.setActiveSheet(backup);
      return {
        migrated: false,
        reason: 'unknown-schema',
        schemaBefore,
        conflicts: ['設定セクションまたはschema versionを認識できないため推測移行しません。'],
        backupNames: [backup.getName()],
      };
    }

    const sourceModel = readDefinitionModelFromSettings_(sourceSettings);
    const plan = planProductionSeedMigration_(sourceModel);
    const coverageBefore = validateProductionSeedCoverage_(sourceModel);
    const idempotent = explicitSchema === DESIGNER_LEDGER_SCHEMA_.PRODUCTION_SEED
      && coverageBefore.ok
      && plan.conflicts.length === 0
      && plan.summary.new === 0
      && plan.summary.completed === 0;
    if (idempotent) {
      return {
        migrated: false,
        reason: 'already-current',
        schemaBefore,
        schemaAfter: DESIGNER_LEDGER_SCHEMA_.PRODUCTION_SEED,
        summary: Object.assign({}, plan.summary, {
          new: 0,
          completed: 0,
          valueChanges: 0,
          insertedRows: 0,
        }),
        generatedLists: [],
        diagnostics: runNamingDiagnostics_(sourceModel, {
          selectedCharacterCode: selectedSettingsCharacter_(sourceSettings),
          namingRules: readNamingRules_(
            spreadsheet.getSheetByName(ASSET_PREVIEW.NAMING_RULES_SHEET),
          ),
        }),
      };
    }

    stage = 'backup';
    const backup = createMigrationSettingsBackup_(
      spreadsheet,
      sourceSettings,
      schemaBefore,
      opts.now || new Date(),
    );
    backupSheets = [backup];
    maybeFailMigrationStage_(opts, 'after-backup');
    if (plan.conflicts.length) {
      backup.showSheet();
      spreadsheet.setActiveSheet(backup);
      return {
        migrated: false,
        reason: 'conflict',
        schemaBefore,
        conflicts: plan.conflicts,
        backupNames: [backup.getName()],
        summary: plan.summary,
      };
    }

    const namingSheet = spreadsheet.getSheetByName(ASSET_PREVIEW.NAMING_RULES_SHEET);
    const namingRules = namingSheet
      ? readNamingRules_(namingSheet, { throwOnError: true })
      : defaultNamingRules_();
    const selectedCharacter = selectedSettingsCharacter_(sourceSettings)
      || initialSettingsEditTarget_(plan.model);
    stage = 'temporary-build';
    artifacts = buildMigrationTemporaryArtifacts_(
      spreadsheet,
      plan.model,
      namingRules,
      selectedCharacter,
      timestamp,
      opts,
      temporarySheets,
    );
    stage = 'formal-name-switch';
    backup.hideSheet();
    const commit = commitMigrationArtifacts_(
      spreadsheet,
      sourceSettings,
      artifacts,
      timestamp,
      opts,
    );
    return {
      migrated: true,
      reason: 'success',
      schemaBefore,
      schemaAfter: DESIGNER_LEDGER_SCHEMA_.PRODUCTION_SEED,
      backupName: backup.getName(),
      backupNames: [backup.getName()],
      archivedSheets: commit.archived.map((item) => item.archivedName),
      generatedLists: artifacts.listSheets.map((item) => item.finalName),
      summary: Object.assign({}, plan.summary, {
        conflicts: 0,
        valueChanges: plan.summary.completed,
        insertedRows: Math.max(
          0,
          settingsRowsForModel_(plan.model) - sourceSettings.getMaxRows(),
        ),
      }),
      diagnostics: artifacts.diagnostics,
      coverage: artifacts.coverage,
      assetCount: artifacts.assets.length,
      selectedCharacter: artifacts.restoredSelection,
    };
  } catch (error) {
    const createdTemporarySheets = artifacts
      ? artifacts.temporarySheets
      : temporarySheets;
    if (createdTemporarySheets.length) {
      isolateMigrationTemporarySheets_(
        spreadsheet,
        createdTemporarySheets,
        timestamp,
      );
    }
    if (backupSheets.length) {
      try {
        backupSheets[0].showSheet();
        spreadsheet.setActiveSheet(backupSheets[0]);
      } catch (ignored) {
        // エラー全文と段階を優先する。
      }
    }
    const wrapped = new Error(
      `本番初期値への移行に失敗しました（段階: ${error.migrationStage || stage}）。`
        + `正式な設定・素材リストは切り替えていません。${String(error.message || error)}`,
    );
    wrapped.migrationStage = error.migrationStage || stage;
    wrapped.backupNames = backupSheets.map((sheet) => sheet.getName());
    throw wrapped;
  } finally {
    lock.releaseLock();
  }
}

function migrateToProductionSeed() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();
  const source = findMigrationSourceSettings_(spreadsheet);
  const schemaBefore = source.ambiguous || !source.sheet
    ? DESIGNER_LEDGER_SCHEMA_.UNKNOWN
    : inferSettingsSchemaVersion_(spreadsheet, source.sheet);
  const confirmation = ui.alert(
    '本番初期値へ移行',
    `現在: ${schemaVersionLabel_(schemaBefore)}\n`
      + `移行先: ${schemaVersionLabel_(DESIGNER_LEDGER_SCHEMA_.PRODUCTION_SEED)}\n`
      + '実行前に設定を退避し、直接追加・除外・カスタム定義を保持します。'
      + '競合があれば元設定を変更せず停止します。',
    ui.ButtonSet.OK_CANCEL,
  );
  if (confirmation !== ui.Button.OK) return;
  try {
    const result = migrateToProductionSeed_(spreadsheet);
    if (!result.migrated) {
      const detail = result.reason === 'already-current'
        ? `すでに現行schemaです。新規0／補完0／値変更0／行挿入0／一覧再描画0。既存${result.summary.existing}件。`
        : `移行を停止しました。${(result.conflicts || []).slice(0, 8).join('\n')}`
          + `${result.backupNames && result.backupNames.length
            ? `\n退避: ${result.backupNames.join('、')}`
            : ''}`;
      ui.alert('本番初期値への移行結果', detail, ui.ButtonSet.OK);
      return;
    }
    SpreadsheetApp.flush();
    ui.alert(
      '本番初期値への移行が完了しました。',
      `新規 ${result.summary.new}／既存 ${result.summary.existing}／`
        + `補完 ${result.summary.completed}／既存OFF ${result.summary.existingOff}／`
        + `カスタム保持 ${result.summary.customPreserved}／競合0\n`
        + `退避: ${result.backupName}\n`
        + `一覧: ${result.generatedLists.join('、')}\n`
        + `${result.diagnostics.ok ? '簡易診断：問題なし' : '簡易診断：要確認'}`,
      ui.ButtonSet.OK,
    );
  } catch (error) {
    ui.alert(
      '本番初期値へ移行できませんでした。',
      String(error && error.message ? error.message : error),
      ui.ButtonSet.OK,
    );
  }
}

function productionResetUiContext_() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const settingsSheet = spreadsheet.getSheetByName(ASSET_PREVIEW.SETTINGS_SHEET);
  const ui = SpreadsheetApp.getUi();
  if (!settingsSheet) {
    ui.alert('「設定」がないため本番初期状態へ戻せません。');
    return null;
  }
  const schemaVersion = inferSettingsSchemaVersion_(spreadsheet, settingsSheet);
  if (schemaVersion !== DESIGNER_LEDGER_SCHEMA_.PRODUCTION_SEED) {
    ui.alert(
      '現在の設定は本番schemaではありません。',
      '設定内容は変更していません。'
        + '「素材管理 → 管理・復旧 → 本番初期値へ移行」を使用してください。',
      ui.ButtonSet.OK,
    );
    return null;
  }
  return {
    spreadsheet,
    settingsSheet,
    ui,
  };
}

function showProductionResetResult_(ui, result, preserveExceptions) {
  SpreadsheetApp.flush();
  ui.alert(
    preserveExceptions
      ? '設定を本番初期状態へ戻しました。'
      : '設定を完全初期化しました。',
    `変更前の設定は「${result.backupName}」へ退避しました。`
      + (preserveExceptions
        ? `直接追加・除外を${result.preservedExceptionCount}件保持しました。`
        : '直接追加・除外・カスタム定義を本番seedの初期値へ戻しました。')
      + '素材リストは自動削除・自動更新していません。'
      + '内容を確認後、「キャラクター別一覧を再生成」を実行してください。',
    ui.ButtonSet.OK,
  );
}

function resetSettingsToProductionSeedPreservingIndividualHandling() {
  const resetContext = productionResetUiContext_();
  if (!resetContext) return;
  const { spreadsheet, settingsSheet, ui } = resetContext;
  const confirmation = ui.alert(
    '設定を本番初期状態へ戻す（個別対応を保持）',
    '現在の設定を退避して、本番seedへ戻します。\n'
      + '直接追加・除外は保持し、カスタム定義は本番seedの初期値へ戻します。\n'
      + '素材リストは自動削除・自動更新しません。'
      + '完了後に「キャラクター別一覧を再生成」してください。',
    ui.ButtonSet.OK_CANCEL,
  );
  if (confirmation !== ui.Button.OK) return;

  try {
    const result = resetSettingsDataToProductionSeed_(
      spreadsheet,
      settingsSheet,
      true,
      new Date(),
    );
    if (result.reason === 'migration-required') {
      ui.alert(
        '本番初期状態へ戻せません。',
        '設定内容は変更していません。先に「本番初期値へ移行」を実行してください。',
        ui.ButtonSet.OK,
      );
      return;
    }
    showProductionResetResult_(ui, result, true);
  } catch (error) {
    ui.alert(
      '設定を本番初期状態へ戻せませんでした。',
      String(error && error.message ? error.message : error),
      ui.ButtonSet.OK,
    );
  }
}

function fullyResetSettingsToProductionSeed() {
  const resetContext = productionResetUiContext_();
  if (!resetContext) return;
  const { spreadsheet, settingsSheet, ui } = resetContext;
  const confirmation = ui.prompt(
    '設定を完全初期化（個別対応も削除）',
    '直接追加・除外・カスタム定義を本番seedの初期値へ戻します。\n'
      + '実行前に設定の退避シートを作成します。\n'
      + '素材リストや無関係シートは自動削除しません。\n'
      + '完了後に「キャラクター別一覧を再生成」する必要があります。\n\n'
      + '続行する場合だけ「完全初期化」と入力してください。',
    ui.ButtonSet.OK_CANCEL,
  );
  if (confirmation.getSelectedButton() !== ui.Button.OK) return;
  if (String(confirmation.getResponseText() || '').trim() !== '完全初期化') {
    ui.alert(
      '完全初期化を中止しました。',
      '確認文字列が一致しないため、設定は変更していません。',
      ui.ButtonSet.OK,
    );
    return;
  }

  try {
    const result = resetSettingsDataToProductionSeed_(
      spreadsheet,
      settingsSheet,
      false,
      new Date(),
    );
    if (result.reason === 'migration-required') {
      ui.alert(
        '設定を完全初期化できません。',
        '設定内容は変更していません。先に「本番初期値へ移行」を実行してください。',
        ui.ButtonSet.OK,
      );
      return;
    }
    showProductionResetResult_(ui, result, false);
  } catch (error) {
    ui.alert(
      '設定を完全初期化できませんでした。',
      String(error && error.message ? error.message : error),
      ui.ButtonSet.OK,
    );
  }
}

// 旧トリガーとの互換用。破壊的な選択肢は出さず、個別対応を保持する操作へ委譲する。
function resetSettingsDataToInitial() {
  resetSettingsToProductionSeedPreservingIndividualHandling();
}

function productionSeedResetModel_(sourceModel, preserveExceptions) {
  const seed = initialDefinitionModel_();
  const cloneRows = (rows) => (rows || []).map((item) => cloneDefinition_(item));
  return {
    characters: cloneRows(seed.characters),
    bodyDefinitions: cloneRows(seed.bodyDefinitions),
    headDefinitions: cloneRows(seed.headDefinitions),
    expressions: cloneRows(seed.expressions),
    blinks: cloneRows(seed.blinks),
    exceptions: preserveExceptions
      ? cloneRows((sourceModel.exceptions || []).filter(isMeaningfulExceptionDefinition_))
      : [],
  };
}

function resetSettingsDataToProductionSeed_(
  spreadsheet,
  settingsSheet,
  preserveExceptions,
  now,
  options,
) {
  const opts = options || {};
  const lock = migrationLock_();
  if (!lock.tryLock(30000)) {
    throw new Error('他の処理が実行中のためDocument Lockを取得できませんでした。');
  }
  const timestamp = migrationTimestamp_(now || new Date());
  let backup = null;
  let temporarySheet = null;
  try {
    const schemaVersion = inferSettingsSchemaVersion_(spreadsheet, settingsSheet);
    if (schemaVersion !== DESIGNER_LEDGER_SCHEMA_.PRODUCTION_SEED) {
      return {
        reset: false,
        reason: 'migration-required',
        schemaVersion,
      };
    }
    const sourceModel = readDefinitionModelFromSettings_(settingsSheet);
    const resetModel = productionSeedResetModel_(sourceModel, preserveExceptions);
    backup = createMigrationSettingsBackup_(
      spreadsheet,
      settingsSheet,
      schemaVersion,
      now || new Date(),
    );
    maybeFailMigrationStage_(opts, 'reset-after-backup');

    temporarySheet = preparePreviewSheet_(
      spreadsheet,
      nextAvailableSheetName_(spreadsheet, `一時_本番初期状態_${timestamp}_設定`),
      settingsRowsForModel_(resetModel),
      ASSET_PREVIEW.SETTINGS_COLUMNS,
    );
    temporarySheet.hideSheet();
    buildSettingsPreview_(temporarySheet, resetModel);
    writeSettingsSchemaVersion_(
      temporarySheet,
      DESIGNER_LEDGER_SCHEMA_.PRODUCTION_SEED,
    );
    const previousSelection = selectedSettingsCharacter_(settingsSheet);
    const selected = registeredCharacterCodes_(resetModel).includes(previousSelection)
      ? previousSelection
      : initialSettingsEditTarget_(resetModel);
    setSelectedSettingsCharacter_(temporarySheet, selected);
    applySettingsWorkView_(temporarySheet);
    const coverage = validateProductionSeedCoverage_(resetModel);
    if (!coverage.ok) {
      throw new Error('本番seedの必須定義を一時設定上で確認できません。');
    }
    const namingSheet = spreadsheet.getSheetByName(ASSET_PREVIEW.NAMING_RULES_SHEET);
    const diagnostics = runNamingDiagnostics_(resetModel, {
      selectedCharacterCode: selected,
      namingRules: namingSheet ? readNamingRules_(namingSheet) : defaultNamingRules_(),
    });
    if (!diagnostics.ok) {
      throw new Error(`一時設定の内部診断に失敗しました。\n${formatNamingDiagnostics_(diagnostics)}`);
    }
    maybeFailMigrationStage_(opts, 'reset-temporary-settings');

    const renameLog = [];
    const archivedName = nextAvailableSheetName_(
      spreadsheet,
      `退避_本番初期状態_${timestamp}_${ASSET_PREVIEW.SETTINGS_SHEET}`,
    );
    backup.hideSheet();
    try {
      renameMigrationSheet_(settingsSheet, archivedName, renameLog);
      settingsSheet.hideSheet();
      renameMigrationSheet_(
        temporarySheet,
        ASSET_PREVIEW.SETTINGS_SHEET,
        renameLog,
      );
      maybeFailMigrationStage_(opts, 'reset-name-switch');
      temporarySheet.showSheet();
      spreadsheet.setActiveSheet(temporarySheet);
    } catch (error) {
      restoreMigrationRenames_(renameLog);
      throw error;
    }
    return {
      reset: true,
      reason: 'success',
      schemaVersion: DESIGNER_LEDGER_SCHEMA_.PRODUCTION_SEED,
      backupName: backup.getName(),
      archivedName,
      preservedExceptionCount: resetModel.exceptions.length,
      selectedCharacter: selected,
      coverage,
      diagnostics,
    };
  } catch (error) {
    if (temporarySheet) {
      isolateMigrationTemporarySheets_(spreadsheet, [temporarySheet], timestamp);
    }
    if (backup) {
      try {
        backup.showSheet();
        spreadsheet.setActiveSheet(backup);
      } catch (ignored) {
        // 退避を残したうえで元の例外を通知する。
      }
    }
    throw new Error(
      `本番初期状態への復元に失敗しました。正式な設定は切り替えていません。`
        + `${String(error && error.message ? error.message : error)}`,
    );
  } finally {
    lock.releaseLock();
  }
}

// 旧メニュー・既存トリガーとの互換用。
function initializeSettingsCompletely() {
  fullyResetSettingsToProductionSeed();
}

function initializeSettingsCompletely_(spreadsheet, settingsSheet, confirmationText, now) {
  return resetSettingsDataToInitial_(
    spreadsheet,
    settingsSheet,
    confirmationText,
    now,
  );
}

function resetSettingsDataToInitial_(spreadsheet, settingsSheet, confirmationText, now) {
  if (confirmationText !== '初期化') {
    return { cancelled: true, backupName: null };
  }
  const backup = createSettingsBackup_(spreadsheet, settingsSheet, now || new Date());
  let mutationStarted = false;
  let resetResult = null;
  try {
    const layouts = validateSettingsSchemaForDataReset_(settingsSheet);
    mutationStarted = true;
    resetResult = resetSettingsLogicalData_(
      settingsSheet,
      layouts,
      initialDefinitionModel_(),
    );
  } catch (error) {
    throw new Error(
      `${mutationStarted ? 'データ初期化の途中で失敗しました。' : '正式な設定レイアウトを認識できないため、データは変更していません。'}退避シート「${backup.getName()}」は残しています。${String(error && error.message ? error.message : error)}`,
    );
  }
  return {
    cancelled: false,
    backupName: backup.getName(),
    backupSheet: backup,
    mode: 'data-only',
    clearedLogicalCells: resetResult.clearedLogicalCells,
    assignedLogicalCells: resetResult.assignedLogicalCells,
  };
}

function repairSettingsLayout() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const settingsSheet = spreadsheet.getSheetByName(ASSET_PREVIEW.SETTINGS_SHEET);
  const ui = SpreadsheetApp.getUi();
  if (!settingsSheet) {
    ui.alert('「設定」がないためレイアウトを修復できません。');
    return;
  }
  const schemaVersion = inferSettingsSchemaVersion_(spreadsheet, settingsSheet);
  if (
    schemaVersion === DESIGNER_LEDGER_SCHEMA_.LEGACY_MINIMAL
    || schemaVersion === DESIGNER_LEDGER_SCHEMA_.DESIGNER_LEDGER
  ) {
    ui.alert(
      'この台帳は旧形式です。',
      '設定レイアウトの修復では更新できません。'
        + '素材管理 → 管理・復旧 → 本番初期値へ移行を実行してください。',
      ui.ButtonSet.OK,
    );
    return;
  }
  if (schemaVersion !== DESIGNER_LEDGER_SCHEMA_.PRODUCTION_SEED) {
    ui.alert(
      '設定schemaを安全に認識できません。',
      '内容を推測せず、設定は変更していません。',
      ui.ButtonSet.OK,
    );
    return;
  }
  const confirmation = ui.alert(
    '設定レイアウトを修復',
    '現在の本番schemaに対して、不足行・書式・結合・入力規則・非表示状態を修復します。'
      + '実行前に設定の退避コピーを作成します。',
    ui.ButtonSet.OK_CANCEL,
  );
  if (confirmation !== ui.Button.OK) return;

  try {
    const result = repairSettingsLayout_(
      spreadsheet,
      settingsSheet,
      '修復',
      new Date(),
    );
    if (!result.repaired) {
      const guidance = result.reason === 'migration-required'
        ? '旧schemaを検出したため設定は変更していません。'
          + '「素材管理 → 管理・復旧 → 本番初期値へ移行」を使用してください。'
        : '設定schemaを安全に認識できないため、内容を推測せず変更0で停止しました。';
      ui.alert('設定レイアウトを修復していません。', guidance, ui.ButtonSet.OK);
      return;
    }
    SpreadsheetApp.flush();
    ui.alert(
      '設定レイアウトを修復しました。',
      `修復前の設定は「${result.backupName}」へ退避しました。`
        + `不足行 ${result.insertedRows}行を追加し、既存値を保持しました。`,
      ui.ButtonSet.OK,
    );
  } catch (error) {
    ui.alert(
      '設定レイアウトを修復できませんでした。',
      String(error && error.message ? error.message : error),
      ui.ButtonSet.OK,
    );
  }
}

function repairSettingsLayout_(spreadsheet, settingsSheet, confirmationText, now) {
  if (confirmationText !== '修復') {
    return { cancelled: true, backupName: null };
  }
  const schemaVersion = inferSettingsSchemaVersion_(spreadsheet, settingsSheet);
  if (
    schemaVersion === DESIGNER_LEDGER_SCHEMA_.LEGACY_MINIMAL
    || schemaVersion === DESIGNER_LEDGER_SCHEMA_.DESIGNER_LEDGER
  ) {
    return {
      cancelled: false,
      repaired: false,
      reason: 'migration-required',
      schemaVersion,
      backupName: null,
      insertedRows: 0,
    };
  }
  if (schemaVersion !== DESIGNER_LEDGER_SCHEMA_.PRODUCTION_SEED) {
    return {
      cancelled: false,
      repaired: false,
      reason: 'unknown-schema',
      schemaVersion,
      backupName: null,
      insertedRows: 0,
    };
  }
  try {
    resolveSettingsLayouts_(settingsSheet);
  } catch (ignored) {
    return {
      cancelled: false,
      repaired: false,
      reason: 'unknown-schema',
      schemaVersion: DESIGNER_LEDGER_SCHEMA_.UNKNOWN,
      backupName: null,
      insertedRows: 0,
    };
  }
  const backup = createSettingsBackup_(spreadsheet, settingsSheet, now || new Date());
  const navigation = moveSettingsOutOfViewForRepair_(spreadsheet, settingsSheet);
  let capacityResult = { insertedRows: 0, insertedBySection: {} };
  try {
    capacityResult = ensureProductionSettingsCapacity_(settingsSheet);
    updateSettingsLayout_(settingsSheet);
    writeSettingsSchemaVersion_(
      settingsSheet,
      DESIGNER_LEDGER_SCHEMA_.PRODUCTION_SEED,
    );
    settingsSheet.showSheet();
    spreadsheet.setActiveSheet(settingsSheet);
    if (navigation.temporarySheet) {
      spreadsheet.deleteSheet(navigation.temporarySheet);
    }
  } catch (error) {
    try {
      backup.showSheet();
      spreadsheet.setActiveSheet(backup);
    } catch (ignored) {
      // 少なくとも退避シート自体は残す。
    }
    throw new Error(
      `修復途中で失敗しました。退避シート「${backup.getName()}」を残しています。${String(error && error.message ? error.message : error)}`,
    );
  }
  return {
    cancelled: false,
    repaired: true,
    backupName: backup.getName(),
    backupSheet: backup,
    settingsSheet,
    repairMode: '本番schemaを範囲単位で修復',
    hiddenDuringRepair: true,
    fullDrawPasses: 0,
    insertedRows: capacityResult.insertedRows,
    insertedBySection: capacityResult.insertedBySection,
  };
}

function meaningfulSettingsRowCount_(definitions, meaningful) {
  let lastMeaningfulIndex = -1;
  (definitions || []).forEach((definition, index) => {
    if (meaningful(definition)) lastMeaningfulIndex = index;
  });
  return lastMeaningfulIndex + 1;
}

function productionSettingsRequiredCounts_(settingsSheet) {
  const model = readDefinitionModelFromSettings_(settingsSheet);
  const seed = initialDefinitionModel_();
  return {
    characters: Math.max(
      seed.characters.length,
      meaningfulSettingsRowCount_(model.characters, isMeaningfulCharacterDefinition_),
    ),
    body: Math.max(
      seed.bodyDefinitions.length,
      meaningfulSettingsRowCount_(model.bodyDefinitions, isMeaningfulBodyDefinition_),
    ),
    head: Math.max(
      seed.headDefinitions.length,
      meaningfulSettingsRowCount_(model.headDefinitions, isMeaningfulHeadDefinition_),
    ),
    expressions: Math.max(
      seed.expressions.length,
      meaningfulSettingsRowCount_(model.expressions, isMeaningfulExpressionDefinition_),
    ),
    blinks: Math.max(
      seed.blinks.length,
      meaningfulSettingsRowCount_(model.blinks, isMeaningfulBlinkDefinition_),
    ),
    exceptions: Math.max(
      ASSET_PREVIEW.EXCEPTION_SLOTS,
      meaningfulSettingsRowCount_(model.exceptions, isMeaningfulExceptionDefinition_),
    ),
  };
}

function ensureProductionSettingsCapacity_(settingsSheet) {
  const requiredCounts = productionSettingsRequiredCounts_(settingsSheet);
  const insertedBySection = {};
  let insertedRows = 0;
  ['exceptions', 'blinks', 'expressions', 'head', 'body', 'characters']
    .forEach((sectionKey) => {
      const layouts = resolveSettingsLayouts_(settingsSheet);
      const layout = layouts[sectionKey];
      const shortage = Math.max(0, requiredCounts[sectionKey] - layout.rowCount);
      if (!shortage) return;
      const physicalRows = shortage * layout.rowStep;
      const insertAt = layout.nextTitleRow - 2;
      settingsSheet.insertRowsBefore(insertAt, physicalRows);
      insertedBySection[sectionKey] = physicalRows;
      insertedRows += physicalRows;
    });
  return { insertedRows, insertedBySection, requiredCounts };
}

function moveSettingsOutOfViewForRepair_(spreadsheet, settingsSheet) {
  let destination = spreadsheet.getSheets().find((sheet) => (
    sheet !== settingsSheet
    && (!sheet.isSheetHidden || !sheet.isSheetHidden())
  ));
  let temporarySheet = null;
  if (!destination) {
    temporarySheet = spreadsheet.insertSheet(
      nextAvailableSheetName_(spreadsheet, '一時_設定修復'),
    );
    destination = temporarySheet;
  }
  destination.showSheet();
  spreadsheet.setActiveSheet(destination);
  settingsSheet.hideSheet();
  return { destination, temporarySheet };
}

function validateSettingsSchemaForDataReset_(settingsSheet) {
  const layouts = resolveSettingsLayouts_(settingsSheet);
  const initialModel = initialDefinitionModel_();
  const requiredCounts = {
    characters: initialModel.characters.length,
    body: initialModel.bodyDefinitions.length,
    head: initialModel.headDefinitions.length,
    expressions: initialModel.expressions.length,
    blinks: initialModel.blinks.length,
    exceptions: ASSET_PREVIEW.EXCEPTION_SLOTS,
  };
  const issues = [];
  const control = SETTINGS_LAYOUT_.editTarget;
  if (readSettingText_(settingsSheet, control.row, control.labelColumn) !== control.label) {
    issues.push(`${control.label}（A5:L6）`);
  }

  Object.keys(SETTINGS_SECTION_COLUMNS_).forEach((sectionKey) => {
    const layout = layouts[sectionKey];
    if (layout.rowCount < requiredCounts[sectionKey]) {
      issues.push(`${layout.title}の入力枠`);
    }
    let column = 1;
    SETTINGS_SECTION_COLUMNS_[sectionKey].forEach((definition) => {
      const acceptedLabels = [definition.label].concat(definition.legacyLabels || []);
      if (!acceptedLabels.includes(readSettingText_(settingsSheet, layout.headerRow, column))) {
        issues.push(`${layout.title}の「${definition.label}」列`);
      }
      column += definition.span;
    });
  });

  if (issues.length) {
    throw new Error(
      `次の正式スキーマを認識できません：${issues.slice(0, 10).join('、')}。先に「設定レイアウトを修復」を実行してください。`,
    );
  }
  return layouts;
}

function resetSettingsLogicalData_(settingsSheet, layouts, initialModel) {
  const sectionRows = {
    characters: (initialModel.characters || []).map((item) => [
      item.referenceName,
      item.outputCode,
      item.enabled,
    ]),
    body: (initialModel.bodyDefinitions || []).map((item) => [
      item.displayName,
      item.characterReference,
      item.assetSetCode,
      item.durability,
      item.underwear,
      item.wet,
      item.enabled,
    ]),
    head: (initialModel.headDefinitions || []).map((item) => [
      item.displayName,
      item.characterReference,
      item.assetSetCode,
      item.wet,
      item.enabled,
    ]),
    expressions: (initialModel.expressions || []).map((item) => [
      item.referenceName,
      item.outputCode,
      item.enabled,
      item.characterReference,
    ]),
    blinks: (initialModel.blinks || []).map((item) => [
      item.referenceName,
      item.outputNumber,
      item.appearance,
      item.enabled,
    ]),
    exceptions: [],
  };
  const clearTargets = [];
  const assignments = [];
  Object.keys(SETTINGS_SECTION_COLUMNS_).forEach((sectionKey) => {
    const layout = layouts[sectionKey];
    const initialRows = sectionRows[sectionKey];
    for (let index = 0; index < layout.rowCount; index += 1) {
      const row = layout.dataStartRow + index * layout.rowStep;
      const values = initialRows[index] || [];
      SETTINGS_SECTION_COLUMNS_[sectionKey].forEach((definition, columnIndex) => {
        const column = layout.columns[definition.key];
        const target = `${columnLetter_(column)}${row}`;
        clearTargets.push(target);
        const value = values[columnIndex];
        if (value !== '' && value != null) {
          assignments.push({ target, value });
        }
      });
    }
  });

  const control = SETTINGS_LAYOUT_.editTarget;
  const controlTarget = `${columnLetter_(control.inputColumn)}${control.row}`;
  clearTargets.push(controlTarget);
  assignments.push({
    target: controlTarget,
    value: initialSettingsEditTarget_(initialModel),
  });

  const inputRanges = settingsSheet.getRangeList(clearTargets);
  inputRanges.clearContent();
  inputRanges.clearDataValidations();
  applyGroupedSettingsValues_(settingsSheet, assignments);

  settingsSheet.getRange(
    control.row,
    1,
    control.rowSpan,
    ASSET_PREVIEW.SETTINGS_COLUMNS,
  ).clearDataValidations();
  applyCharacterColumnValidations_(settingsSheet);
  applyExceptionValidations_(settingsSheet);
  return {
    clearedLogicalCells: clearTargets.length,
    assignedLogicalCells: assignments.length,
  };
}

function applyGroupedSettingsValues_(settingsSheet, assignments) {
  const groups = new Map();
  (assignments || []).forEach((assignment) => {
    const key = `${typeof assignment.value}:${String(assignment.value)}`;
    if (!groups.has(key)) {
      groups.set(key, { value: assignment.value, targets: [] });
    }
    groups.get(key).targets.push(assignment.target);
  });
  groups.forEach((group) => {
    settingsSheet.getRangeList(group.targets).setValue(group.value);
  });
}

function createSettingsBackup_(spreadsheet, settingsSheet, now) {
  let backup;
  try {
    backup = settingsSheet.copyTo(spreadsheet);
    const timeZone = typeof Session !== 'undefined' && Session.getScriptTimeZone
      ? Session.getScriptTimeZone()
      : 'Asia/Tokyo';
    const timestamp = Utilities.formatDate(
      now || new Date(),
      timeZone || 'Asia/Tokyo',
      'yyyyMMdd_HHmmss',
    );
    const backupName = nextAvailableSheetName_(
      spreadsheet,
      `退避_設定_${timestamp}`,
    );
    backup.setName(backupName);
    backup.hideSheet();
    return backup;
  } catch (error) {
    throw new Error(
      `設定の退避コピーを作成できなかったため、設定は変更していません。${String(error && error.message ? error.message : error)}`,
    );
  }
}

/**
 * 「設定」の使用中定義から、キャラクター別一覧を再生成する。
 *
 * Body: 使用中のBody定義。耐久が 1～3 / 1-3 / 1,2,3 の場合は展開する。
 * Head: 使用中表情 × 使用中Head定義 × 使用中目パチ対応。
 */
function generateCharacterAssetLists() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  let migration;
  try {
    migration = migrateLegacySheetsForOfficialUse_(spreadsheet);
  } catch (error) {
    SpreadsheetApp.getUi().alert(
      '正式名への移行を停止しました。',
      String(error && error.message ? error.message : error),
      SpreadsheetApp.getUi().ButtonSet.OK,
    );
    return;
  }

  const settingsSheet = migration.settingsSheet;
  if (!settingsSheet) {
    SpreadsheetApp.getUi().alert(
      '「設定」がありません。管理者へ復旧を依頼してください。',
    );
    return;
  }

  try {
    const result = generateCharacterAssetLists_(spreadsheet, settingsSheet);
    if (result.sheets.length) spreadsheet.setActiveSheet(result.sheets[0]);
    SpreadsheetApp.flush();
    if (!result.sheets.length) {
      SpreadsheetApp.getUi().alert(
        '使用中のキャラクターがありません。A「キャラクター」を確認してください。',
      );
      return;
    }
    spreadsheet.toast(
      `Body ${result.bodyCount}件 / Head ${result.headCount}件 / `
        + `個別追加 ${result.directCount}件 / 合計 ${result.assets.length}件を`
        + `${result.sheets.length}枚へ生成しました。`,
      'キャラクター別一覧',
      7,
    );
  } catch (error) {
    SpreadsheetApp.getUi().alert(
      'キャラクター別一覧を生成できませんでした。',
      String(error && error.message ? error.message : error),
      SpreadsheetApp.getUi().ButtonSet.OK,
    );
  }
}

function generateCharacterAssetLists_(spreadsheet, settingsSheet, options) {
  const settingsPrepared = options && options.settingsPrepared;
  const preserveExistingSheets = options && options.preserveExistingSheets;
  const supportSheetsPrepared = options && options.supportSheetsPrepared;
  if (!settingsPrepared) {
    ensureExpressionCharacterColumn_(settingsSheet);
    applySettingsWorkView_(settingsSheet);
  }
  const supportSheets = supportSheetsPrepared
    ? {
      guideSheet: spreadsheet.getSheetByName(ASSET_PREVIEW.GUIDE_SHEET),
      namingRulesSheet: spreadsheet.getSheetByName(ASSET_PREVIEW.NAMING_RULES_SHEET),
      diffSheet: spreadsheet.getSheetByName(ASSET_PREVIEW.DEFINITION_DIFF_SHEET),
    }
    : ensureDesignerSupportSheets_(spreadsheet, settingsSheet);
  const namingRules = readNamingRules_(
    supportSheets.namingRulesSheet,
    { throwOnError: true },
  );
  updateNamingRuleExamples_(supportSheets.namingRulesSheet, namingRules);
  const model = readDefinitionModelFromSettings_(settingsSheet);
  validateActiveCharacterSheetCodes_(model);
  const assets = expandAssetDefinitions_(model, namingRules);
  const grouped = groupAssetsByCharacter_(assets);
  const targetNames = [];
  const generatedSheets = [];

  (model.characters || []).forEach((character) => {
    if (!isEnabled_(character.enabled)) return;
    const characterCode = String(character.outputCode || '').trim();
    const characterAssets = grouped.get(characterCode) || [];
    const sheetName = buildCharacterSheetName_(characterCode);
    const requiredRows = requiredListRows_(characterAssets.length);
    const listSheet = preparePreviewSheet_(
      spreadsheet,
      sheetName,
      requiredRows,
      ASSET_PREVIEW.LIST_TOTAL_COLUMNS,
    );
    buildAssetListPreview_(listSheet, characterAssets, characterCode, namingRules);
    listSheet.showSheet();
    targetNames.push(sheetName);
    generatedSheets.push(listSheet);
  });

  // すべての対象シートを構築できた後だけ、対象外一覧と旧共通一覧を退避する。
  let archivedLegacyCommon = null;
  if (!preserveExistingSheets) {
    findGeneratedCharacterSheets_(spreadsheet).forEach((sheet) => {
      if (!targetNames.includes(sheet.getName())) sheet.hideSheet();
    });
    archivedLegacyCommon = generatedSheets.length
      ? archiveLegacyCommonListAfterSuccess_(spreadsheet)
      : null;
  }

  const bodyCount = assets.filter((asset) => asset.type === 'Body').length;
  const headCount = assets.filter((asset) => asset.type === 'Head').length;
  const directCount = assets.filter((asset) => asset.source === 'direct').length;
  return {
    assets,
    bodyCount,
    headCount,
    directCount,
    sheets: generatedSheets,
    archivedLegacyCommon,
  };
}

function buildAssetListPreview_(sheet, generatedAssets, characterCode, namingRules) {
  const C = ASSET_PREVIEW.COLORS;
  const assets = generatedAssets || [];
  const columns = LIST_COLUMNS_;
  const totalColumns = ASSET_PREVIEW.LIST_TOTAL_COLUMNS;
  const assetCount = assets.length;
  const requiredRows = requiredListRows_(assetCount);

  ensureSheetSize_(sheet, requiredRows, totalColumns);
  setGridBase_(sheet, requiredRows, totalColumns);
  columns.forEach((column, index) => {
    sheet.setColumnWidth(index + 1, column.span * ASSET_PREVIEW.GRID_WIDTH_PX);
  });
  sheet.setTabColor(C.accent);
  sheet.setFrozenRows(ASSET_PREVIEW.LIST_HEADER_END_ROW);

  // 横方向は固定しない。
  // タイトル・説明帯が全幅を結合するため、列固定を併用すると
  // 「固定列と非固定列を結合できない」例外になる。

  mergeAndStyle_(
    sheet,
    1,
    1,
    2,
    totalColumns,
    `キャラクター素材リスト｜${characterCode}`,
    {
    background: C.title,
    fontColor: C.titleInk,
    fontSize: 16,
    bold: true,
    align: 'left',
    },
  );

  mergeAndStyle_(
    sheet,
    3,
    1,
    2,
    totalColumns,
    '設定を確認 → 一覧を再生成 → 最終ファイル名をコピーして書き出し',
    {
      background: '#E8ECF4',
      fontColor: C.muted,
      fontSize: 10,
      align: 'left',
    },
  );

  mergeAndStyle_(
    sheet,
    6,
    1,
    2,
    totalColumns,
    `Body ${assets.filter((asset) => asset.type === 'Body').length}件 / `
      + `Head ${assets.filter((asset) => asset.type === 'Head').length}件 / `
      + `個別追加 ${assets.filter((asset) => asset.source === 'direct').length}件 / `
      + `合計 ${assets.length}件`,
    {
      background: '#EEF1F7',
      fontColor: C.ink,
      fontSize: 10,
      bold: true,
      align: 'center',
    },
  );

  let headerColumn = 1;
  columns.forEach((column) => {
    mergeAndStyle_(sheet, 9, headerColumn, 2, 1, column.label, {
      background: C.header,
      fontColor: C.headerInk,
      fontSize: 9,
      bold: true,
      align: 'center',
    });
    headerColumn += 1;
  });

  writeAssetRowsBatch_(sheet, assets, namingRules);

  const noteRow = assets.length
    ? ASSET_PREVIEW.LIST_FIRST_ASSET_ROW + assets.length + 1
    : ASSET_PREVIEW.LIST_FIRST_ASSET_ROW;
  mergeAndStyle_(
    sheet,
    noteRow,
    1,
    3,
    totalColumns,
    assets.length
      ? '使用項目や件数を変更した場合は、メニューから一覧を再生成してください。名称・出力コードは生成済み行へ参照反映されます。'
      : '使用中のBody／Head定義がありません。設定を追加して一覧を再生成してください。',
    {
      background: '#F0F2F6',
      fontColor: C.muted,
      fontSize: 9,
      align: 'left',
    },
  );
  flushSheetPresentationBatch_(sheet);
}

function writeAssetRowsBatch_(sheet, assets, namingRules) {
  if (!assets.length) return {
    valueWrites: 0,
    formulaWrites: 0,
    formatWrites: 0,
  };
  const C = ASSET_PREVIEW.COLORS;
  const firstRow = ASSET_PREVIEW.LIST_FIRST_ASSET_ROW;
  const rowCount = assets.length;
  const columnCount = LIST_COLUMNS_.length;
  const range = sheet.getRange(firstRow, 1, rowCount, columnCount);
  breakApartTracked_(range);
  const values = assets.map((asset) => LIST_COLUMNS_.map((column) => (
    asset[column.key] == null ? '' : asset[column.key]
  )));
  const backgrounds = [];
  const fontColors = [];
  const fontSizes = [];
  const fontWeights = [];
  const alignments = [];
  assets.forEach((asset) => {
    const isBody = asset.type === 'Body';
    const isHead = asset.type === 'Head';
    const isDirect = asset.source === 'direct';
    const base = isBody ? C.body : isHead ? C.head : C.warning;
    const rowBackgrounds = [];
    const rowFontColors = [];
    const rowFontSizes = [];
    const rowFontWeights = [];
    const rowAlignments = [];
    LIST_COLUMNS_.forEach((column) => {
      let background = base;
      let fontColor = C.ink;
      let bold = false;
      if (column.key === 'finalName') {
        background = C.success;
        bold = true;
      } else if (isDirect && column.key !== 'type') {
        background = '#E8EBF0';
        fontColor = '#667085';
      } else if (
        (isBody && ['expression', 'blink'].includes(column.key))
        || (isHead && ['durability', 'underwear'].includes(column.key))
      ) {
        background = '#E8EBF0';
        fontColor = '#98A2B3';
      }
      rowBackgrounds.push(background);
      rowFontColors.push(fontColor);
      rowFontSizes.push(column.key === 'finalName' ? 9 : 10);
      rowFontWeights.push(bold ? 'bold' : 'normal');
      rowAlignments.push(column.align);
    });
    backgrounds.push(rowBackgrounds);
    fontColors.push(rowFontColors);
    fontSizes.push(rowFontSizes);
    fontWeights.push(rowFontWeights);
    alignments.push(rowAlignments);
  });
  range
    .setValues(values)
    .setBackgrounds(backgrounds)
    .setFontColors(fontColors)
    .setFontSizes(fontSizes)
    .setFontWeights(fontWeights)
    .setHorizontalAlignments(alignments)
    .setVerticalAlignment('middle')
    .setWrap(true)
    .setBorder(
      true,
      true,
      true,
      true,
      true,
      true,
      C.grid,
      SpreadsheetApp.BorderStyle.SOLID,
    );
  sheet.setRowHeights(firstRow, rowCount, 36);

  const generatedAssets = [];
  for (let index = 0; index < assets.length; index += 1) {
    if (!assets[index].generated) break;
    generatedAssets.push(assets[index]);
  }
  const formulaWrites = applyGeneratedAssetFormulasBatch_(
    sheet,
    firstRow,
    generatedAssets,
    namingRules,
  );
  return {
    valueWrites: 1,
    formulaWrites,
    formatWrites: 7,
  };
}

function requiredListRows_(assetCount) {
  return Math.max(
    20,
    ASSET_PREVIEW.LIST_FIRST_ASSET_ROW
      + assetCount
      + 5,
  );
}

function groupAssetsByCharacter_(assets) {
  const grouped = new Map();
  (assets || []).forEach((asset) => {
    if (!grouped.has(asset.character)) grouped.set(asset.character, []);
    grouped.get(asset.character).push(asset);
  });
  return grouped;
}

function buildCharacterSheetName_(characterCode) {
  return `${ASSET_PREVIEW.CHARACTER_LIST_PREFIX}${characterCode}`;
}

function isGeneratedCharacterSheetName_(sheetName) {
  if (sheetName === ASSET_PREVIEW.LEGACY_COMMON_LIST_SHEET) return false;
  if (sheetName.endsWith(ASSET_PREVIEW.LEGACY_CHARACTER_LIST_SUFFIX)) return false;
  return sheetName.startsWith(ASSET_PREVIEW.CHARACTER_LIST_PREFIX)
    && sheetName.length > ASSET_PREVIEW.CHARACTER_LIST_PREFIX.length;
}

function findGeneratedCharacterSheets_(spreadsheet) {
  return spreadsheet.getSheets().filter(
    (sheet) => isGeneratedCharacterSheetName_(sheet.getName()),
  );
}

function isLegacyCharacterSheetName_(sheetName) {
  if (sheetName === ASSET_PREVIEW.LEGACY_COMMON_LIST_SHEET) return false;
  return sheetName.startsWith(ASSET_PREVIEW.LEGACY_CHARACTER_LIST_PREFIX)
    && sheetName.endsWith(ASSET_PREVIEW.LEGACY_CHARACTER_LIST_SUFFIX)
    && sheetName.length
      > ASSET_PREVIEW.LEGACY_CHARACTER_LIST_PREFIX.length
        + ASSET_PREVIEW.LEGACY_CHARACTER_LIST_SUFFIX.length;
}

function findLegacyCharacterSheets_(spreadsheet) {
  return spreadsheet.getSheets().filter(
    (sheet) => isLegacyCharacterSheetName_(sheet.getName()),
  );
}

function legacyCharacterCodeFromSheetName_(sheetName) {
  return sheetName.slice(
    ASSET_PREVIEW.LEGACY_CHARACTER_LIST_PREFIX.length,
    sheetName.length - ASSET_PREVIEW.LEGACY_CHARACTER_LIST_SUFFIX.length,
  );
}

/**
 * 通常再生成の開始時だけ呼ぶ正式名移行。
 * 設定の両名併存時は、どのシートにも触れる前に停止する。
 */
function migrateLegacySheetsForOfficialUse_(spreadsheet) {
  const formalSettings = spreadsheet.getSheetByName(ASSET_PREVIEW.SETTINGS_SHEET);
  const legacySettings = spreadsheet.getSheetByName(ASSET_PREVIEW.LEGACY_SETTINGS_SHEET);
  if (formalSettings && legacySettings) {
    throw new Error(
      '「設定」と「設定_案」が両方存在するため変更0で停止しました。'
        + '「素材管理 → 管理・復旧 → 本番初期値へ移行」で自動退避を作成し、競合内容を確認してください。',
    );
  }

  const migrations = [];
  let settingsSheet = formalSettings;
  if (!settingsSheet && legacySettings) {
    const fromName = legacySettings.getName();
    legacySettings.setName(ASSET_PREVIEW.SETTINGS_SHEET);
    settingsSheet = legacySettings;
    migrations.push({ from: fromName, to: ASSET_PREVIEW.SETTINGS_SHEET, action: 'rename' });
  }
  if (!settingsSheet) return { settingsSheet: null, migrations };

  findLegacyCharacterSheets_(spreadsheet).forEach((legacySheet) => {
    const fromName = legacySheet.getName();
    const characterCode = legacyCharacterCodeFromSheetName_(fromName);
    const formalName = buildCharacterSheetName_(characterCode);
    const formalSheet = spreadsheet.getSheetByName(formalName);
    if (formalSheet) {
      const archivedName = nextAvailableSheetName_(
        spreadsheet,
        `${ASSET_PREVIEW.DUPLICATE_SHEET_PREFIX}${fromName}`,
      );
      legacySheet.setName(archivedName);
      legacySheet.hideSheet();
      migrations.push({ from: fromName, to: archivedName, action: 'archive-duplicate' });
    } else {
      legacySheet.setName(formalName);
      migrations.push({ from: fromName, to: formalName, action: 'rename' });
    }
  });

  return { settingsSheet, migrations };
}

function nextAvailableSheetName_(spreadsheet, baseName) {
  const maxLength = 100;
  const normalizedBase = String(baseName || '').slice(0, maxLength);
  if (!spreadsheet.getSheetByName(normalizedBase)) return normalizedBase;
  for (let index = 2; index <= 9999; index += 1) {
    const suffix = `_${index}`;
    const candidate = `${normalizedBase.slice(0, maxLength - suffix.length)}${suffix}`;
    if (!spreadsheet.getSheetByName(candidate)) return candidate;
  }
  throw new Error(`退避用の未使用シート名を作成できません：${baseName}`);
}

function archiveLegacyCommonListAfterSuccess_(spreadsheet) {
  const legacySheet = spreadsheet.getSheetByName(ASSET_PREVIEW.LEGACY_COMMON_LIST_SHEET);
  let archived = null;
  if (legacySheet) {
    const archivedName = nextAvailableSheetName_(
      spreadsheet,
      ASSET_PREVIEW.ARCHIVED_COMMON_LIST_BASE,
    );
    legacySheet.setName(archivedName);
    archived = { sheet: legacySheet, name: archivedName };
  }

  const archivedNamePattern = new RegExp(
    `^${ASSET_PREVIEW.ARCHIVED_COMMON_LIST_BASE}(?:_\\d+)?$`,
  );
  spreadsheet.getSheets().forEach((sheet) => {
    if (archivedNamePattern.test(sheet.getName())) sheet.hideSheet();
  });
  return archived;
}

function validateActiveCharacterSheetCodes_(model) {
  const usedCodes = new Map();
  (model.characters || []).forEach((character) => {
    if (!isEnabled_(character.enabled)) return;
    const code = String(character.outputCode || '').trim();
    if (!isSafeCharacterSheetCode_(code)) {
      throw new Error(
        `使用中キャラクター「${character.referenceName || '名称未設定'}」の出力コードから安全なシート名を作れません。簡易診断で確認してください。`,
      );
    }
    if (usedCodes.has(code)) {
      throw new Error(
        `使用中キャラクター「${character.referenceName || '名称未設定'}」の出力コード「${code}」が重複しています。`,
      );
    }
    usedCodes.set(code, character.referenceName);
  });
}

function isSafeCharacterSheetCode_(characterCode) {
  const code = String(characterCode || '').trim();
  if (!code || /[\\/:?*\[\]\r\n]/.test(code)) return false;
  if (code.startsWith("'") || code.endsWith("'")) return false;
  return buildCharacterSheetName_(code).length <= 100;
}

/**
 * 設定を読み取るだけの簡易診断。シートへの書き込みは行わない。
 */
function showNamingDiagnostics() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const settingsSheet = spreadsheet.getSheetByName(ASSET_PREVIEW.SETTINGS_SHEET);
  if (!settingsSheet) {
    SpreadsheetApp.getUi().alert(
      '「設定」がないため診断できません。旧名から移行する場合は、先に「キャラクター別一覧を再生成」を実行してください。',
    );
    return;
  }
  const namingRulesSheet = spreadsheet.getSheetByName(ASSET_PREVIEW.NAMING_RULES_SHEET);
  let namingRules;
  try {
    namingRules = readNamingRules_(namingRulesSheet, { throwOnError: true });
  } catch (error) {
    SpreadsheetApp.getUi().alert(
      `命名診断：問題あり\n・${String(error && error.message ? error.message : error)}`,
    );
    return;
  }
  const diagnostics = runNamingDiagnostics_(
    readDefinitionModelFromSettings_(settingsSheet),
    {
      selectedCharacterCode: selectedSettingsCharacter_(settingsSheet),
      namingRules,
    },
  );
  SpreadsheetApp.getUi().alert(formatNamingDiagnostics_(diagnostics));
}

function runNamingDiagnostics_(model, options) {
  const issues = [];
  let blankCount = 0;
  let mixedCount = 0;
  const activeCharacterByReference = new Map();
  const activeCharacterByCode = new Map();
  const registeredCodes = new Set(registeredCharacterCodes_(model));
  const selectedCharacterCode = options && options.selectedCharacterCode
    ? String(options.selectedCharacterCode).trim()
    : '';
  const namingRules = options && options.namingRules
    ? options.namingRules
    : defaultNamingRules_();

  if (
    selectedCharacterCode
    && selectedCharacterCode !== SETTINGS_LAYOUT_.editTarget.allValue
    && !registeredCodes.has(selectedCharacterCode)
  ) {
    issues.push(`編集対象キャラクターが登録済みコードではありません：${selectedCharacterCode}`);
  }

  (model.characters || []).forEach((character) => {
    if (!isEnabled_(character.enabled)) return;
    const label = character.referenceName || '名称未設定';
    if (!String(character.outputCode || '').trim()) {
      blankCount += 1;
      issues.push(`キャラクター「${label}」の出力コードが空欄`);
    } else if (!isSafeCharacterSheetCode_(character.outputCode)) {
      issues.push(`キャラクター「${label}」から安全なシート名を作成不可`);
    }
    if (character.referenceName && character.outputCode) {
      activeCharacterByReference.set(character.referenceName, character);
      if (activeCharacterByCode.has(character.outputCode)) {
        issues.push(`使用中キャラクターの出力コードが重複：${character.outputCode}`);
      } else {
        activeCharacterByCode.set(character.outputCode, character);
      }
    }
  });

  (model.bodyDefinitions || []).forEach((definition) => {
    if (
      isMeaningfulBodyDefinition_(definition)
      && definition.characterReference
      && !registeredCodes.has(definition.characterReference)
    ) {
      mixedCount += 1;
      issues.push(`Body「${definition.displayName || '名称未設定'}」のキャラクターコードが登録外`);
    }
    if (!isEnabled_(definition.enabled)) return;
    const character = findCharacterByExactToken_(model, definition.characterReference);
    if (!character || !isEnabled_(character.enabled)) {
      mixedCount += 1;
      issues.push(
        `Body「${definition.displayName || '名称未設定'}」のキャラクター設定が使用中一覧と不一致`,
      );
    }
    if (!String(definition.assetSetCode || '').trim()) {
      blankCount += 1;
      issues.push(`Body「${definition.displayName || '名称未設定'}」の衣装コードが空欄`);
    }
  });

  (model.headDefinitions || []).forEach((definition) => {
    if (
      isMeaningfulHeadDefinition_(definition)
      && definition.characterReference
      && !registeredCodes.has(definition.characterReference)
    ) {
      mixedCount += 1;
      issues.push(`Head「${definition.displayName || '名称未設定'}」のキャラクターコードが登録外`);
    }
    if (!isEnabled_(definition.enabled)) return;
    const character = findCharacterByExactToken_(model, definition.characterReference);
    if (!character || !isEnabled_(character.enabled)) {
      mixedCount += 1;
      issues.push(
        `Head「${definition.displayName || '名称未設定'}」のキャラクター設定が使用中一覧と不一致`,
      );
    }
    if (!String(definition.assetSetCode || '').trim()) {
      blankCount += 1;
      issues.push(`Head「${definition.displayName || '名称未設定'}」のHeadセットコードが空欄`);
    }
  });

  (model.expressions || []).forEach((expression) => {
    const expressionCharacter = effectiveExpressionCharacterReference_(expression);
    if (
      isMeaningfulExpressionDefinition_(expression)
      && expressionCharacter
      && !registeredCodes.has(expressionCharacter)
    ) {
      mixedCount += 1;
      issues.push(`表情「${expression.referenceName || '名称未設定'}」のキャラクターコードが登録外`);
    }
    if (!isEnabled_(expression.enabled)) return;
    const character = findCharacterByExactToken_(model, expressionCharacter);
    if (!character || !isEnabled_(character.enabled)) {
      mixedCount += 1;
      issues.push(
        `表情「${expression.referenceName || '名称未設定'}」のキャラクター設定が使用中一覧と不一致`,
      );
    }
    if (!String(expression.outputCode || '').trim()) {
      blankCount += 1;
      issues.push(`表情「${expression.referenceName || '名称未設定'}」の出力コードが空欄`);
    }
  });

  (model.blinks || []).forEach((blink) => {
    if (!isEnabled_(blink.enabled)) return;
    if (!String(blink.outputNumber || '').trim()) {
      blankCount += 1;
      issues.push(`目パチ「${blink.referenceName || '名称未設定'}」の出力番号が空欄`);
    }
  });

  const baseAssets = expandAssetDefinitionsBase_(model, namingRules);
  const baseAssetNames = new Set(baseAssets.map((asset) => asset.finalName));
  const directAssetsBeforeExclusion = enabledDirectAddedAssets_(model);
  const candidateAssets = baseAssets.concat(directAssetsBeforeExclusion);
  const candidateAssetNames = new Set(candidateAssets.map((asset) => asset.finalName));
  const activeExclusionTargets = new Map();
  const activeDirectTargets = new Map();
  (model.exceptions || []).forEach((exception) => {
    if (!isEnabled_(exception.enabled)) return;
    const operation = normalizeExceptionOperation_(exception.operation);
    const target = normalizeFinalNameWithoutPng_(
      String(exception.target || '').trim(),
    );
    if (!operation) {
      issues.push(`個別対応の処理が未対応：${exception.operation || '空欄'}`);
      return;
    }
    if (!target) {
      blankCount += 1;
      issues.push(
        operation === '直接追加'
          ? '直接追加の最終ファイル名が空欄'
          : '個別除外の対象ファイル名が空欄',
      );
      return;
    }

    if (operation === '除外') {
      const count = (activeExclusionTargets.get(target) || 0) + 1;
      activeExclusionTargets.set(target, count);
      if (count > 1) issues.push(`個別除外が重複：${target}`);
      if (!candidateAssetNames.has(target)) {
        issues.push(`個別除外の対象が現在の定義から生成されません：${target}`);
      }
      return;
    }

    const directCount = (activeDirectTargets.get(target) || 0) + 1;
    activeDirectTargets.set(target, directCount);
    if (directCount > 1) issues.push(`直接追加が重複：${target}`);
    const fileNameIssue = outputNameIssue_(target);
    if (fileNameIssue) issues.push(fileNameIssue);
    const characterToken = String(exception.replacement || '').trim();
    if (!characterToken) {
      blankCount += 1;
      issues.push(`直接追加「${target}」の対象キャラクターが空欄`);
      return;
    }
    const character = findCharacterByExactToken_(model, characterToken);
    if (!character) {
      mixedCount += 1;
      issues.push(`直接追加「${target}」の対象キャラクターが登録外：${characterToken}`);
      return;
    }
    if (!isEnabled_(character.enabled)) {
      mixedCount += 1;
      issues.push(`直接追加「${target}」の対象キャラクターが使用中ではありません：${character.outputCode}`);
    }
    const characterIssue = directFileCharacterIssue_(target, character.outputCode);
    if (characterIssue) {
      mixedCount += 1;
      issues.push(characterIssue);
    }
    if (baseAssetNames.has(target)) {
      issues.push(`直接追加が組み合わせ定義の生成名と重複：${target}`);
    }
  });
  activeDirectTargets.forEach((count, target) => {
    if (activeExclusionTargets.has(target)) {
      issues.push(`直接追加と個別除外が矛盾：${target}`);
    }
  });

  const assets = applyAssetExceptionRules_(candidateAssets, model.exceptions || []);
  baseAssets.forEach((asset) => {
    const fileNameIssue = outputNameIssue_(asset.finalName);
    if (fileNameIssue) issues.push(fileNameIssue);
    const expectedPrefix = asset.type === 'Body' ? 'ADVBody_' : 'ADVHead_';
    const outputTokens = asset.finalName
      .slice(expectedPrefix.length)
      .split('_');
    if (
      !asset.finalName.startsWith(expectedPrefix)
      || !outputTokens.includes(asset.character)
    ) {
      mixedCount += 1;
      issues.push(`キャラクター間のファイル名混入：${asset.finalName}`);
    }
  });
  const names = new Map();
  assets.forEach((asset) => {
    const duplicateKey = `${asset.character}\u0000${asset.finalName}`;
    if (!names.has(duplicateKey)) names.set(duplicateKey, []);
    names.get(duplicateKey).push(asset);
  });

  const duplicateNames = [];
  names.forEach((sameNameAssets) => {
    if (sameNameAssets.length > 1) {
      const fileName = sameNameAssets[0].finalName;
      duplicateNames.push(fileName);
      issues.push(
        `${sameNameAssets[0].character}内で最終ファイル名が重複（${sameNameAssets.length}件）：${fileName}`,
      );
    }
  });

  const characterCounts = [];
  (model.characters || []).forEach((character) => {
    if (!isEnabled_(character.enabled)) return;
    const code = String(character.outputCode || '').trim();
    const label = code || character.referenceName || '名称未設定';
    const characterAssets = code
      ? assets.filter((asset) => asset.character === code)
      : [];
    const bodyCount = characterAssets.filter((asset) => asset.type === 'Body').length;
    const headCount = characterAssets.filter((asset) => asset.type === 'Head').length;
    const directCount = characterAssets.filter((asset) => asset.source === 'direct').length;
    characterCounts.push({
      character: label,
      bodyCount,
      headCount,
      directCount,
      totalCount: characterAssets.length,
    });
    if (!characterAssets.length) {
      issues.push(`使用中キャラクター「${label}」のBody／Head定義が0件`);
    } else if (!bodyCount) {
      issues.push(`使用中キャラクター「${label}」のBodyが0件`);
    } else if (!headCount) {
      issues.push(`使用中キャラクター「${label}」のHeadが0件`);
    }
  });

  const bodyCount = assets.filter((asset) => asset.type === 'Body').length;
  const headCount = assets.filter((asset) => asset.type === 'Head').length;
  const directCount = assets.filter((asset) => asset.source === 'direct').length;
  return {
    ok: issues.length === 0,
    issues,
    assets,
    characterCounts,
    bodyCount,
    headCount,
    directCount,
    totalCount: assets.length,
    excludedCount: candidateAssets.length - assets.length,
    activeExclusionRuleCount: enabledAssetExclusions_(model.exceptions || []).length,
    activeDirectRuleCount: (model.exceptions || []).filter((exception) => (
      isEnabled_(exception.enabled)
      && normalizeExceptionOperation_(exception.operation) === '直接追加'
    )).length,
    duplicateCount: duplicateNames.length,
    blankCount,
    mixedCount,
  };
}

function formatNamingDiagnostics_(diagnostics) {
  const lines = [
    diagnostics.ok ? '命名診断：問題なし' : `命名診断：問題あり（${diagnostics.issues.length}件）`,
  ];
  diagnostics.characterCounts.forEach((count) => {
    lines.push(
      `${count.character} Body ${count.bodyCount}件 / Head ${count.headCount}件 / `
        + `個別追加 ${count.directCount || 0}件 / 合計${count.totalCount}件`,
    );
  });
  lines.push(
    `全体 ${diagnostics.totalCount}件 / 個別追加${diagnostics.directCount || 0}件 / `
      + `除外${diagnostics.excludedCount}件 / 重複${diagnostics.duplicateCount}件 / `
      + `空欄${diagnostics.blankCount}件 / 混入${diagnostics.mixedCount}件`,
  );
  if (!diagnostics.ok) {
    diagnostics.issues.slice(0, 10).forEach((issue) => lines.push(`・${issue}`));
    if (diagnostics.issues.length > 10) {
      lines.push(`・ほか${diagnostics.issues.length - 10}件`);
    }
  }
  return lines.join('\n');
}

function buildAssetsFromSettings_(settingsSheet) {
  return expandAssetDefinitions_(readDefinitionModelFromSettings_(settingsSheet));
}

function resolveSettingsLayouts_(settingsSheet) {
  const orderedKeys = ['characters', 'body', 'head', 'expressions', 'blinks', 'exceptions'];
  const titleRows = {};
  const maxRows = settingsSheet.getMaxRows();
  const firstColumnValues = settingsSheet
    .getRange(1, 1, maxRows, 1)
    .getDisplayValues();

  for (let row = 1; row <= maxRows; row += 1) {
    const value = String(firstColumnValues[row - 1][0] || '').trim();
    orderedKeys.forEach((key) => {
      const layout = SETTINGS_LAYOUT_[key];
      const acceptedTitles = [layout.title].concat(layout.legacyTitles || []);
      if (!titleRows[key] && acceptedTitles.includes(value)) {
        titleRows[key] = row;
      }
    });
  }

  const missing = orderedKeys.filter((key) => !titleRows[key]);
  if (missing.length) {
    throw new Error(
      `設定セクションを認識できません：${missing.map((key) => SETTINGS_LAYOUT_[key].title).join('、')}`,
    );
  }

  const layouts = {};
  orderedKeys.forEach((key, index) => {
    const base = SETTINGS_LAYOUT_[key];
    const titleRow = titleRows[key];
    const dataStartRow = titleRow + 4;
    const nextTitleRow = index + 1 < orderedKeys.length
      ? titleRows[orderedKeys[index + 1]]
      : maxRows + 1;
    const dataEndExclusive = key === 'exceptions'
      ? maxRows + 1
      : nextTitleRow - 2;
    const rowCount = Math.max(
      0,
      Math.floor((dataEndExclusive - dataStartRow) / base.rowStep),
    );
    layouts[key] = Object.assign({}, base, {
      titleRow,
      headerRow: titleRow + 2,
      dataStartRow,
      nextTitleRow,
      rowCount,
    });
  });
  return layouts;
}

function effectiveExpressionCharacterReference_(expression) {
  const explicit = String(expression.characterReference || '').trim();
  // 旧版D「表情」は全キャラクター共通だったが、実運用データはAi用だった。
  // 空欄をAiとして読むことで既存23件を維持し、複製分は明示的なキャラ名で分離する。
  return explicit || 'Ai';
}

function readSettingsSectionMatrix_(settingsSheet, layout) {
  if (!layout.rowCount) return [];
  return settingsSheet
    .getRange(
      layout.dataStartRow,
      1,
      layout.rowCount * layout.rowStep,
      ASSET_PREVIEW.SETTINGS_COLUMNS,
    )
    .getValues();
}

function sectionMatrixValue_(matrix, index, layout, column) {
  const matrixRow = index * layout.rowStep;
  return matrix[matrixRow] ? matrix[matrixRow][column - 1] : '';
}

function sectionMatrixText_(matrix, index, layout, column) {
  return String(sectionMatrixValue_(matrix, index, layout, column) || '').trim();
}

function readDefinitionModelFromSettings_(settingsSheet) {
  const layouts = resolveSettingsLayouts_(settingsSheet);
  const matrices = {
    characters: readSettingsSectionMatrix_(settingsSheet, layouts.characters),
    body: readSettingsSectionMatrix_(settingsSheet, layouts.body),
    head: readSettingsSectionMatrix_(settingsSheet, layouts.head),
    expressions: readSettingsSectionMatrix_(settingsSheet, layouts.expressions),
    blinks: readSettingsSectionMatrix_(settingsSheet, layouts.blinks),
  };
  const characters = [];
  const bodyDefinitions = [];
  const headDefinitions = [];
  const expressions = [];
  const blinks = [];
  const exceptions = [];

  for (let index = 0; index < layouts.characters.rowCount; index += 1) {
    const row = layouts.characters.dataStartRow + index * layouts.characters.rowStep;
    characters.push({
      row,
      referenceName: sectionMatrixText_(matrices.characters, index, layouts.characters, layouts.characters.columns.referenceName),
      outputCode: sectionMatrixText_(matrices.characters, index, layouts.characters, layouts.characters.columns.outputCode),
      enabled: sectionMatrixValue_(matrices.characters, index, layouts.characters, layouts.characters.columns.enabled),
      refs: {
        referenceName: settingRef_(settingsSheet, row, layouts.characters.columns.referenceName),
        outputCode: settingRef_(settingsSheet, row, layouts.characters.columns.outputCode),
      },
    });
  }

  for (let index = 0; index < layouts.body.rowCount; index += 1) {
    const row = layouts.body.dataStartRow + index * layouts.body.rowStep;
    bodyDefinitions.push({
      row,
      displayName: sectionMatrixText_(matrices.body, index, layouts.body, layouts.body.columns.displayName),
      characterReference: sectionMatrixText_(matrices.body, index, layouts.body, layouts.body.columns.character),
      assetSetCode: sectionMatrixText_(matrices.body, index, layouts.body, layouts.body.columns.code),
      durability: sectionMatrixValue_(matrices.body, index, layouts.body, layouts.body.columns.durability),
      underwear: sectionMatrixValue_(matrices.body, index, layouts.body, layouts.body.columns.underwear),
      wet: sectionMatrixValue_(matrices.body, index, layouts.body, layouts.body.columns.wet),
      enabled: sectionMatrixValue_(matrices.body, index, layouts.body, layouts.body.columns.enabled),
      refs: {
        assetSet: settingRef_(settingsSheet, row, layouts.body.columns.code),
        underwear: settingRef_(settingsSheet, row, layouts.body.columns.underwear),
        wet: settingRef_(settingsSheet, row, layouts.body.columns.wet),
      },
    });
  }

  for (let index = 0; index < layouts.head.rowCount; index += 1) {
    const row = layouts.head.dataStartRow + index * layouts.head.rowStep;
    headDefinitions.push({
      row,
      displayName: sectionMatrixText_(matrices.head, index, layouts.head, layouts.head.columns.displayName),
      characterReference: sectionMatrixText_(matrices.head, index, layouts.head, layouts.head.columns.character),
      assetSetCode: sectionMatrixText_(matrices.head, index, layouts.head, layouts.head.columns.code),
      wet: sectionMatrixValue_(matrices.head, index, layouts.head, layouts.head.columns.wet),
      enabled: sectionMatrixValue_(matrices.head, index, layouts.head, layouts.head.columns.enabled),
      refs: {
        assetSet: settingRef_(settingsSheet, row, layouts.head.columns.code),
        wet: settingRef_(settingsSheet, row, layouts.head.columns.wet),
      },
    });
  }

  for (let index = 0; index < layouts.expressions.rowCount; index += 1) {
    const row = layouts.expressions.dataStartRow + index * layouts.expressions.rowStep;
    expressions.push({
      row,
      referenceName: sectionMatrixText_(matrices.expressions, index, layouts.expressions, layouts.expressions.columns.referenceName),
      outputCode: sectionMatrixText_(matrices.expressions, index, layouts.expressions, layouts.expressions.columns.outputCode),
      enabled: sectionMatrixValue_(matrices.expressions, index, layouts.expressions, layouts.expressions.columns.enabled),
      characterReference: sectionMatrixText_(
        matrices.expressions,
        index,
        layouts.expressions,
        layouts.expressions.columns.character,
      ),
      refs: {
        outputCode: settingRef_(settingsSheet, row, layouts.expressions.columns.outputCode),
      },
    });
  }

  for (let index = 0; index < layouts.blinks.rowCount; index += 1) {
    const row = layouts.blinks.dataStartRow + index * layouts.blinks.rowStep;
    blinks.push({
      row,
      referenceName: sectionMatrixText_(matrices.blinks, index, layouts.blinks, layouts.blinks.columns.referenceName),
      outputNumber: sectionMatrixText_(matrices.blinks, index, layouts.blinks, layouts.blinks.columns.outputNumber),
      appearance: sectionMatrixText_(matrices.blinks, index, layouts.blinks, layouts.blinks.columns.appearance),
      enabled: sectionMatrixValue_(matrices.blinks, index, layouts.blinks, layouts.blinks.columns.enabled),
      refs: {
        outputNumber: settingRef_(settingsSheet, row, layouts.blinks.columns.outputNumber),
      },
    });
  }

  const exceptionMatrix = readSettingsSectionMatrix_(settingsSheet, layouts.exceptions);
  for (let index = 0; index < layouts.exceptions.rowCount; index += 1) {
    const row = layouts.exceptions.dataStartRow + index * layouts.exceptions.rowStep;
    exceptions.push({
      row,
      operation: sectionMatrixText_(exceptionMatrix, index, layouts.exceptions, layouts.exceptions.columns.operation),
      target: sectionMatrixText_(exceptionMatrix, index, layouts.exceptions, layouts.exceptions.columns.target),
      replacement: sectionMatrixText_(exceptionMatrix, index, layouts.exceptions, layouts.exceptions.columns.replacement),
      enabled: sectionMatrixValue_(exceptionMatrix, index, layouts.exceptions, layouts.exceptions.columns.enabled),
    });
  }

  return { characters, bodyDefinitions, headDefinitions, expressions, blinks, exceptions };
}

/**
 * シート描画から分離した純粋な展開処理。
 * ローカル検証では、この関数へ同じ定義モデルを渡して命名結果を照合する。
 */
function expandAssetDefinitions_(model, namingRules) {
  const generatedAssets = expandAssetDefinitionsBase_(model, namingRules);
  const directAssets = enabledDirectAddedAssets_(model);
  return applyAssetExceptionRules_(
    generatedAssets.concat(directAssets),
    model.exceptions || [],
  );
}

function expandAssetDefinitionsBase_(model, namingRules) {
  const resolvedNamingRules = normalizeNamingRules_(namingRules);
  const characterByReference = new Map();
  (model.characters || []).forEach((character) => {
    if (
      character.referenceName
      && character.outputCode
      && isEnabled_(character.enabled)
    ) {
      characterByReference.set(character.referenceName, character);
      characterByReference.set(character.outputCode, character);
    }
  });

  const assets = [];
  (model.bodyDefinitions || []).forEach((definition) => {
    const character = characterByReference.get(definition.characterReference);
    if (
      !character
      || !definition.assetSetCode
      || !isEnabled_(definition.enabled)
    ) return;

    const underwear = normalizeBinaryOption_(definition.underwear);
    const wet = normalizeBinaryOption_(definition.wet);
    parseDurabilityValues_(definition.durability).forEach((durability) => {
      const asset = {
        generated: true,
        type: 'Body',
        character: character.outputCode,
        assetSet: definition.assetSetCode,
        durability: durability || '—',
        expression: '—',
        blink: '—',
        underwear,
        wet,
        refs: {
          character: character.refs ? character.refs.outputCode : '',
          assetSet: definition.refs ? definition.refs.assetSet : '',
          underwear: definition.refs ? definition.refs.underwear : '',
          wet: definition.refs ? definition.refs.wet : '',
        },
      };
      asset.finalName = buildFinalFileName_(asset, resolvedNamingRules);
      assets.push(asset);
    });
  });

  const enabledExpressions = (model.expressions || []).filter(
    (expression) => expression.outputCode && isEnabled_(expression.enabled),
  );
  const enabledBlinks = (model.blinks || []).filter(
    (blink) => blink.referenceName && blink.outputNumber && isEnabled_(blink.enabled),
  );

  enabledExpressions.forEach((expression) => {
    (model.headDefinitions || []).forEach((definition) => {
      const character = characterByReference.get(definition.characterReference);
      if (
        !character
        || !definition.assetSetCode
        || !isEnabled_(definition.enabled)
        || characterByReference.get(effectiveExpressionCharacterReference_(expression))
          !== character
      ) return;

      const wet = normalizeBinaryOption_(definition.wet);
      enabledBlinks.forEach((blink) => {
        const asset = {
          generated: true,
          type: 'Head',
          character: character.outputCode,
          assetSet: definition.assetSetCode,
          durability: '—',
          expression: expression.outputCode,
          blink: String(blink.outputNumber),
          underwear: '—',
          wet,
          refs: {
            character: character.refs ? character.refs.outputCode : '',
            assetSet: definition.refs ? definition.refs.assetSet : '',
            expression: expression.refs ? expression.refs.outputCode : '',
            blink: blink.refs ? blink.refs.outputNumber : '',
            wet: definition.refs ? definition.refs.wet : '',
          },
        };
        Object.assign(asset, physicalHeadReference_(asset));
        asset.finalName = buildFinalFileName_(asset, resolvedNamingRules);
        assets.push(asset);
      });
    });
  });

  return assets;
}

function physicalHeadReference_(asset) {
  const wet = normalizeBinaryOption_(asset && asset.wet) === 'あり';
  const wetState = wet ? 'WET' : 'DRY';
  const assetSet = normalizeLogicalToken_(asset && asset.assetSet);
  const physicalHeadShared = assetSet === 'NAKED' || assetSet === 'UNDERWEAR';
  return {
    wetState,
    wetStateLabel: wet ? 'Wet' : '乾燥',
    physicalHeadGroup: physicalHeadShared
      ? `BARE_UNDERWEAR_${wetState}`
      : `${assetSet}_${wetState}`,
    physicalHeadSource: physicalHeadShared ? 'NAKED' : assetSet,
    physicalHeadShared,
    physicalHeadReference: assetSet === 'UNDERWEAR',
  };
}

function physicalHeadTaskKey_(asset) {
  if (!asset || asset.type !== 'Head') return '';
  const reference = asset.physicalHeadGroup
    ? asset
    : Object.assign({}, asset, physicalHeadReference_(asset));
  return [
    normalizeLogicalToken_(reference.character),
    normalizeLogicalToken_(reference.physicalHeadGroup),
    normalizeLogicalToken_(reference.expression),
    normalizeLogicalToken_(reference.blink),
  ].join('|');
}

function normalizeExceptionOperation_(operation) {
  const value = String(operation || '').normalize('NFKC').trim().toLowerCase();
  if (value === '除外' || value === 'exclude') return '除外';
  if (value === '直接追加' || value === 'direct' || value === 'add') return '直接追加';
  return '';
}

function enabledAssetExclusions_(exceptions) {
  return (exceptions || [])
    .filter((exception) => (
      isEnabled_(exception.enabled)
      && normalizeExceptionOperation_(exception.operation) === '除外'
      && String(exception.target || '').trim()
    ))
    .map((exception) => (
      normalizeFinalNameWithoutPng_(String(exception.target || '').trim())
    ));
}

function enabledDirectAddedAssets_(model) {
  return (model.exceptions || [])
    .filter((exception) => (
      isEnabled_(exception.enabled)
      && normalizeExceptionOperation_(exception.operation) === '直接追加'
      && String(exception.target || '').trim()
      && String(exception.replacement || '').trim()
    ))
    .map((exception) => {
      const character = findCharacterByExactToken_(model, exception.replacement);
      if (!character || !isEnabled_(character.enabled) || !character.outputCode) return null;
      return {
        generated: false,
        source: 'direct',
        direct: true,
        type: '個別追加',
        character: character.outputCode,
        assetSet: '—',
        durability: '—',
        expression: '—',
        blink: '—',
        underwear: '—',
        wet: '—',
        finalName: normalizeFinalNameWithoutPng_(
          String(exception.target || '').trim(),
        ),
        refs: {},
      };
    })
    .filter(Boolean);
}

function applyAssetExceptionRules_(assets, exceptions) {
  const excludedNames = new Set(enabledAssetExclusions_(exceptions));
  if (!excludedNames.size) return assets.slice();
  return assets.filter((asset) => !excludedNames.has(asset.finalName));
}

function buildFinalFileName_(asset, namingRules) {
  if (!asset || asset.source === 'direct' || asset.direct) {
    return normalizeFinalNameWithoutPng_(
      String(asset && asset.finalName ? asset.finalName : ''),
    );
  }
  const rules = normalizeNamingRules_(namingRules);
  const isBody = asset.type === 'Body';
  const order = isBody ? rules.body : rules.head;
  const tokenValues = isBody
    ? {
      Character: asset.character,
      Costume: asset.assetSet,
      Durability: asset.durability && asset.durability !== '—'
        ? String(asset.durability)
        : '',
      UnderWear: asset.underwear === 'あり' ? 'UnderWear' : '',
      Wet: asset.wet === 'あり' ? 'Wet' : '',
    }
    : {
      Character: asset.character,
      HeadSet: asset.assetSet,
      Expression: asset.expression,
      Blink: asset.blink && asset.blink !== '—' ? String(asset.blink) : '',
      Wet: asset.wet === 'あり' ? 'Wet' : '',
    };
  const prefix = isBody ? 'ADVBody' : 'ADVHead';
  const parts = [prefix].concat(order.map((token) => tokenValues[token]).filter(Boolean));
  return parts.join('_');
}

function applyGeneratedAssetFormulasBatch_(sheet, firstRow, assets, namingRules) {
  if (!assets.length) return 0;
  const starts = listColumnStarts_();
  const formulaColumns = [
    { key: 'assetSet', refKey: 'assetSet' },
    { key: 'expression', refKey: 'expression' },
    { key: 'blink', refKey: 'blink' },
    { key: 'underwear', refKey: 'underwear' },
    { key: 'wet', refKey: 'wet' },
  ];
  let writes = 0;
  formulaColumns.forEach((definition) => {
    const formulas = assets.map((asset) => [
      formulaFromRefOrValue_(
        asset.refs ? asset.refs[definition.refKey] : '',
        asset[definition.key],
      ),
    ]);
    sheet.getRange(firstRow, starts[definition.key], assets.length, 1)
      .setFormulas(formulas);
    writes += 1;
  });
  const finalNameFormulas = assets.map((asset, index) => [
    generatedFinalNameFormula_(
      sheet,
      firstRow + index,
      asset,
      namingRules,
    ),
  ]);
  sheet.getRange(firstRow, starts.finalName, assets.length, 1)
    .setFormulas(finalNameFormulas);
  return writes + 1;
}

function formulaFromRefOrValue_(reference, value) {
  return `=${formulaOperandFromRefOrValue_(reference, value)}`;
}

function generatedFinalNameFormula_(sheet, row, asset, namingRules) {
  const starts = listColumnStarts_();
  const refs = asset.refs || {};
  const rules = normalizeNamingRules_(namingRules);
  const isBody = asset.type === 'Body';
  const order = isBody ? rules.body : rules.head;
  const cells = {
    assetSet: `${columnLetter_(starts.assetSet)}${row}`,
    durability: `${columnLetter_(starts.durability)}${row}`,
    expression: `${columnLetter_(starts.expression)}${row}`,
    blink: `${columnLetter_(starts.blink)}${row}`,
    underwear: `${columnLetter_(starts.underwear)}${row}`,
    wet: `${columnLetter_(starts.wet)}${row}`,
  };
  const values = isBody
    ? {
      Character: formulaOperandFromRefOrValue_(refs.character, asset.character),
      Costume: cells.assetSet,
      Durability: `IF(${cells.durability}="—","",${cells.durability})`,
      UnderWear: `IF(${cells.underwear}="あり","UnderWear","")`,
      Wet: `IF(${cells.wet}="あり","Wet","")`,
    }
    : {
      Character: formulaOperandFromRefOrValue_(refs.character, asset.character),
      HeadSet: cells.assetSet,
      Expression: cells.expression,
      Blink: cells.blink,
      Wet: `IF(${cells.wet}="あり","Wet","")`,
    };
  const prefix = isBody ? 'ADVBody' : 'ADVHead';
  return `=TEXTJOIN("_",TRUE,"${prefix}",${order.map((token) => values[token]).join(',')})`;
}

function listColumnStarts_() {
  const starts = {};
  let column = 1;
  LIST_COLUMNS_.forEach((definition) => {
    starts[definition.key] = column;
    column += 1;
  });
  return starts;
}

function formulaOperandFromRefOrValue_(reference, value) {
  if (reference) return reference;
  return `"${String(value == null ? '' : value).replace(/"/g, '""')}"`;
}

function readSettingValue_(sheet, row, column) {
  return sheet.getRange(row, column).getValue();
}

function readSettingText_(sheet, row, column) {
  return String(readSettingValue_(sheet, row, column) || '').trim();
}

function settingRef_(sheet, row, column) {
  const escapedName = sheet.getName().replace(/'/g, "''");
  return `'${escapedName}'!${columnLetter_(column)}${row}`;
}

function columnLetter_(column) {
  let value = Number(column);
  let result = '';
  while (value > 0) {
    value -= 1;
    result = String.fromCharCode(65 + (value % 26)) + result;
    value = Math.floor(value / 26);
  }
  return result;
}

function isEnabled_(value) {
  if (value === true || value === 1) return true;
  const normalized = String(value || '').normalize('NFKC').trim().toLowerCase();
  return ['✓', '✔', 'true', '1', '使用', '有効', 'あり', 'yes'].includes(normalized);
}

function normalizeBinaryOption_(value) {
  if (value === true || value === 1) return 'あり';
  const normalized = String(value || '').normalize('NFKC').trim().toLowerCase();
  return ['✓', '✔', 'true', '1', 'あり', '有', 'yes', 'wet', 'underwear']
    .includes(normalized)
    ? 'あり'
    : 'なし';
}

function parseDurabilityValues_(value) {
  let text = String(value == null ? '' : value).normalize('NFKC').trim();
  if (!text || ['—', '-', 'なし', '省略'].includes(text)) return [''];
  text = text.replace(/[～〜ー~]/g, '-');

  const rangeMatch = text.match(/^(\d+)\s*-\s*(\d+)$/);
  if (rangeMatch) {
    const start = Number(rangeMatch[1]);
    const end = Number(rangeMatch[2]);
    const step = start <= end ? 1 : -1;
    const values = [];
    for (let current = start; current !== end + step; current += step) {
      values.push(String(current));
    }
    return values;
  }

  const values = text
    .split(/[,、/]/)
    .map((item) => item.trim())
    .filter(Boolean);
  return values.length ? values : [''];
}

function legacyMinimalDefinitionModel_() {
  const characters = [
    { referenceName: 'Ai', outputCode: 'Ai', enabled: '✓' },
    { referenceName: 'Rena', outputCode: 'Rena', enabled: '' },
    { referenceName: 'Narumi', outputCode: 'Narumi', enabled: '' },
  ];

  const bodyDefinitions = [
    { displayName: '制服（ダメージなし）', characterReference: 'Ai', assetSetCode: 'SCHOOLUNIFORM', durability: '4', underwear: 'あり', wet: 'なし', enabled: '✓' },
    { displayName: '制服（ダメージなし・濡れ）', characterReference: 'Ai', assetSetCode: 'SCHOOLUNIFORM', durability: '4', underwear: 'あり', wet: 'あり', enabled: '✓' },
    { displayName: '制服（ダメージ差分）', characterReference: 'Ai', assetSetCode: 'SCHOOLUNIFORM', durability: '1～3', underwear: 'あり', wet: 'なし', enabled: '✓' },
    { displayName: '全裸', characterReference: 'Ai', assetSetCode: '', durability: '', underwear: 'なし', wet: 'なし', enabled: '' },
    { displayName: '下着', characterReference: 'Ai', assetSetCode: '', durability: '', underwear: 'あり', wet: 'なし', enabled: '' },
    { displayName: 'ウェイトレス', characterReference: 'Ai', assetSetCode: '', durability: '', underwear: 'なし', wet: 'なし', enabled: '' },
    { displayName: 'ナース', characterReference: 'Ai', assetSetCode: '', durability: '', underwear: 'なし', wet: 'なし', enabled: '' },
    { displayName: 'ネグリジェ', characterReference: 'Ai', assetSetCode: '', durability: '', underwear: 'なし', wet: 'なし', enabled: '' },
    { displayName: '逆バニー', characterReference: 'Ai', assetSetCode: '', durability: '', underwear: 'なし', wet: 'なし', enabled: '' },
    { displayName: '私服', characterReference: 'Ai', assetSetCode: '', durability: '', underwear: 'なし', wet: 'なし', enabled: '' },
    { displayName: '貝殻ビキニ', characterReference: 'Ai', assetSetCode: '', durability: '', underwear: 'なし', wet: 'なし', enabled: '' },
    { displayName: '天使', characterReference: 'Ai', assetSetCode: '', durability: '', underwear: 'なし', wet: 'なし', enabled: '' },
    { displayName: '', characterReference: '', assetSetCode: '', durability: '', underwear: 'なし', wet: 'なし', enabled: '' },
    { displayName: '', characterReference: '', assetSetCode: '', durability: '', underwear: 'なし', wet: 'なし', enabled: '' },
  ];

  const headDefinitions = [
    { displayName: '制服', characterReference: 'Ai', assetSetCode: 'SCHOOLUNIFORM', wet: 'なし', enabled: '✓' },
    { displayName: '制服（濡れ）', characterReference: 'Ai', assetSetCode: 'SCHOOLUNIFORM', wet: 'あり', enabled: '✓' },
    { displayName: '裸・下着共有', characterReference: 'Ai', assetSetCode: '', wet: 'なし', enabled: '' },
    { displayName: 'ウェイトレス', characterReference: 'Ai', assetSetCode: '', wet: 'なし', enabled: '' },
    { displayName: 'ナース', characterReference: 'Ai', assetSetCode: '', wet: 'なし', enabled: '' },
    { displayName: 'ネグリジェ', characterReference: 'Ai', assetSetCode: '', wet: 'なし', enabled: '' },
    { displayName: '逆バニー', characterReference: 'Ai', assetSetCode: '', wet: 'なし', enabled: '' },
    { displayName: '私服', characterReference: 'Ai', assetSetCode: '', wet: 'なし', enabled: '' },
    { displayName: '貝殻ビキニ', characterReference: 'Ai', assetSetCode: '', wet: 'なし', enabled: '' },
    { displayName: '天使', characterReference: 'Ai', assetSetCode: '', wet: 'なし', enabled: '' },
    { displayName: '', characterReference: '', assetSetCode: '', wet: 'なし', enabled: '' },
    { displayName: '', characterReference: '', assetSetCode: '', wet: 'なし', enabled: '' },
    { displayName: '', characterReference: '', assetSetCode: '', wet: 'なし', enabled: '' },
    { displayName: '', characterReference: '', assetSetCode: '', wet: 'なし', enabled: '' },
  ];

  const expressions = Array.from(
    { length: ASSET_PREVIEW.EXPRESSION_SLOTS },
    (_, index) => {
      if (index === 0) return { referenceName: '通常', outputCode: 'Default', enabled: '✓', characterReference: 'Ai' };
      if (index === 1) return { referenceName: '笑顔2', outputCode: 'Smile2', enabled: '✓', characterReference: 'Ai' };
      if (index === 2) return { referenceName: '悲しみ', outputCode: 'Sad', enabled: '✓', characterReference: 'Ai' };
      return { referenceName: '', outputCode: '', enabled: '', characterReference: '' };
    },
  );

  const blinks = [
    { referenceName: '目明き0', outputNumber: '1', appearance: '開き', enabled: '✓' },
    { referenceName: '目明き1', outputNumber: '2', appearance: '半目', enabled: '✓' },
    { referenceName: '目明き2', outputNumber: '3', appearance: '閉じ', enabled: '✓' },
  ];

  return { characters, bodyDefinitions, headDefinitions, expressions, blinks };
}

function productionSeedDefinitionModel_() {
  const characters = [
    { referenceName: '愛', outputCode: 'Ai', enabled: '✓' },
    { referenceName: '怜奈', outputCode: 'Rena', enabled: '✓' },
    { referenceName: 'なるみ', outputCode: 'Narumi', enabled: '✓' },
  ];
  const outfitDisplayNames = {
    ANGELCLOTHES: '天使',
    CHINESEDRESS: 'チャイナ服',
    COWBIKINI: '牛柄ビキニ',
    DEVILWEAR: '悪魔',
    FORTUNETELLERCLOTHES: '占い師',
    LEAFBIKINI: '葉っぱビキニ',
    MAIDCLOTHES: 'メイド',
    MIKOCLOTHES: '巫女',
    NAKED: '全裸・素体',
    NEGLIGEE: 'ネグリジェ',
    NUNSHABIT: 'シスター',
    NURSEUNIFORM: 'ナース',
    REVERSEBUNNYSUIT: '逆バニー',
    SCHOOLUNIFORM: '制服',
    SEASHELLBIKINI: '貝殻ビキニ',
    SEAWEEDBIKINI: 'わかめビキニ',
    UNDERWEAR: '下着',
    VIRGINKILLERSWEATER: '童貞を殺す服',
    WAITRESSUNIFORM: 'ウェイトレス',
  };
  const commonOutfits = ['SCHOOLUNIFORM', 'NAKED', 'UNDERWEAR', 'NEGLIGEE'];
  const outfitsByCharacter = {
    Ai: commonOutfits.concat([
      'ANGELCLOTHES',
      'NURSEUNIFORM',
      'REVERSEBUNNYSUIT',
      'SEASHELLBIKINI',
      'WAITRESSUNIFORM',
    ]),
    Rena: commonOutfits.concat([
      'FORTUNETELLERCLOTHES',
      'MAIDCLOTHES',
      'NUNSHABIT',
      'SEAWEEDBIKINI',
      'VIRGINKILLERSWEATER',
    ]),
    Narumi: commonOutfits.concat([
      'CHINESEDRESS',
      'COWBIKINI',
      'DEVILWEAR',
      'LEAFBIKINI',
      'MIKOCLOTHES',
    ]),
  };
  const wetOutfits = new Set(['SCHOOLUNIFORM', 'NAKED', 'UNDERWEAR']);
  const bodyDefinitions = [];
  const headDefinitions = [];
  characters.forEach((character) => {
    outfitsByCharacter[character.outputCode].forEach((assetSetCode) => {
      const states = wetOutfits.has(assetSetCode) ? ['なし', 'あり'] : ['なし'];
      states.forEach((wet) => {
        const wetLabel = wet === 'あり' ? '（濡れ）' : '';
        const sharedLabel = assetSetCode === 'NAKED' || assetSetCode === 'UNDERWEAR'
          ? '（↗Head共有）'
          : '';
        bodyDefinitions.push({
          displayName: `${outfitDisplayNames[assetSetCode]}${wetLabel}`,
          characterReference: character.outputCode,
          assetSetCode,
          durability: assetSetCode === 'SCHOOLUNIFORM' ? '1～4' : '',
          underwear: assetSetCode === 'SCHOOLUNIFORM' ? 'あり' : 'なし',
          wet,
          enabled: '✓',
        });
        headDefinitions.push({
          displayName: `${outfitDisplayNames[assetSetCode]}${wetLabel}${sharedLabel}`,
          characterReference: character.outputCode,
          assetSetCode,
          wet,
          enabled: '✓',
        });
      });
    });
  });

  const expressionCodes = [
    'Default',
    'Smile1',
    'Smile2',
    'Smile3',
    'Smile4',
    'Anger1',
    'Anger2',
    'Sad',
    'Cry',
    'Trouble1',
    'Trouble2',
    'Surprise',
    'Confusion',
    'Dissatisfaction',
    'Serious',
    'Provocation',
    'Shy',
    'Wink',
    'Smug',
    'Stunned1',
    'Stunned2',
    'Panic1',
    'Panic2',
    'Tehepero',
    'Acceptance',
    'Gangimari',
    'Erotic1',
    'Erotic2',
    'Erotic3',
    'Erotic4',
  ];
  const expressionDisplayNames = {
    Default: '通常',
    Smile2: '笑顔2',
    Sad: '悲しみ',
  };
  const commonExpressions = new Set([
    'Default',
    'Smile1',
    'Smile2',
    'Smile3',
    'Anger1',
    'Anger2',
    'Sad',
    'Trouble1',
    'Surprise',
    'Wink',
    'Smug',
    'Panic1',
    'Erotic1',
    'Erotic2',
    'Erotic3',
    'Erotic4',
  ]);
  const expressionCharacters = {
    Smile4: ['Ai', 'Rena'],
    Shy: ['Ai', 'Rena'],
    Stunned1: ['Ai', 'Rena'],
    Serious: ['Ai', 'Narumi'],
    Cry: ['Ai'],
    Provocation: ['Ai'],
    Trouble2: ['Rena'],
    Confusion: ['Rena'],
    Stunned2: ['Rena'],
    Dissatisfaction: ['Narumi'],
    Panic2: ['Narumi'],
    Tehepero: ['Narumi'],
    Acceptance: ['Narumi'],
    Gangimari: ['Narumi'],
  };
  const expressions = [];
  expressionCodes.forEach((outputCode) => {
    const characterCodes = commonExpressions.has(outputCode)
      ? characters.map((character) => character.outputCode)
      : expressionCharacters[outputCode] || [];
    characterCodes.forEach((characterReference) => {
      expressions.push({
        referenceName: expressionDisplayNames[outputCode] || outputCode,
        outputCode,
        enabled: '✓',
        characterReference,
      });
    });
  });

  const blinks = [
    { referenceName: '目明き0', outputNumber: '1', appearance: '開き', enabled: '✓' },
    { referenceName: '目明き1', outputNumber: '2', appearance: '半目', enabled: '✓' },
    { referenceName: '目明き2', outputNumber: '3', appearance: '閉じ', enabled: '✓' },
  ];

  return {
    characters,
    bodyDefinitions,
    headDefinitions,
    expressions,
    blinks,
  };
}

function initialDefinitionModel_() {
  return productionSeedDefinitionModel_();
}

function cloneDefinition_(definition) {
  const clone = {};
  Object.keys(definition || {}).forEach((key) => {
    if (key !== 'row' && key !== 'refs') clone[key] = definition[key];
  });
  return clone;
}

function meaningfulExceptionDefinition_(definition) {
  return Boolean(
    normalizeLogicalToken_(definition && definition.operation)
    || normalizeLogicalToken_(definition && definition.target)
    || normalizeLogicalToken_(definition && definition.replacement)
    || isEnabled_(definition && definition.enabled),
  );
}

function migrationCharacterCode_(model, token) {
  return characterCodeForDefinition_(model, token)
    || normalizeLogicalToken_(token);
}

function expandedBodyStateDefinitions_(model, definitions) {
  const states = [];
  (definitions || []).forEach((definition) => {
    if (!isMeaningfulBodyDefinition_(definition)) return;
    const characterReference = migrationCharacterCode_(
      model,
      definition.characterReference,
    );
    parseDurabilityValues_(definition.durability).forEach((durability) => {
      states.push(Object.assign(cloneDefinition_(definition), {
        characterReference,
        durability,
        underwear: normalizeBinaryOption_(definition.underwear),
        wet: normalizeBinaryOption_(definition.wet),
      }));
    });
  });
  return states;
}

function bodyMigrationBaseKey_(definition) {
  return [
    normalizeLogicalToken_(definition.characterReference),
    normalizeLogicalToken_(definition.assetSetCode),
    normalizeLogicalToken_(definition.durability),
    normalizeBinaryOption_(definition.wet),
  ].join('|');
}

function bodyMigrationKey_(definition) {
  return [
    bodyMigrationBaseKey_(definition),
    normalizeBinaryOption_(definition.underwear),
  ].join('|');
}

function headMigrationKey_(definition, model) {
  return [
    migrationCharacterCode_(model, definition.characterReference),
    normalizeLogicalToken_(definition.assetSetCode),
    normalizeBinaryOption_(definition.wet),
  ].join('|');
}

function expressionMigrationKey_(definition, model) {
  return [
    migrationCharacterCode_(
      model,
      effectiveExpressionCharacterReference_(definition),
    ),
    normalizeLogicalToken_(definition.outputCode),
  ].join('|');
}

function migrationContentConflict_(existing, seed, fields, label, conflicts) {
  fields.forEach((field) => {
    const current = normalizeLogicalToken_(existing[field]);
    const expected = normalizeLogicalToken_(seed[field]);
    if (current && expected && current !== expected) {
      conflicts.push(`${label}の${field}が競合：既存「${current}」／本番seed「${expected}」`);
    }
  });
}

function completeBlankMigrationFields_(existing, seed, fields, summary) {
  const merged = cloneDefinition_(existing);
  fields.forEach((field) => {
    if (!normalizeLogicalToken_(merged[field]) && normalizeLogicalToken_(seed[field])) {
      merged[field] = seed[field];
      summary.completed += 1;
    }
  });
  return merged;
}

function planProductionSeedMigration_(sourceModel) {
  const seed = productionSeedDefinitionModel_();
  const summary = {
    new: 0,
    existing: 0,
    completed: 0,
    existingOff: 0,
    customPreserved: 0,
    conflicts: [],
  };
  const merged = {
    characters: [],
    bodyDefinitions: [],
    headDefinitions: [],
    expressions: [],
    blinks: [],
    exceptions: [],
  };

  const sourceCharacters = (sourceModel.characters || [])
    .filter((definition) => (
      normalizeLogicalToken_(definition.referenceName)
      || normalizeLogicalToken_(definition.outputCode)
    ))
    .map(cloneDefinition_);
  const consumedCharacters = new Set();
  seed.characters.forEach((seedCharacter) => {
    const matches = sourceCharacters
      .map((definition, index) => ({ definition, index }))
      .filter(({ definition }) => (
        normalizeLogicalToken_(definition.outputCode)
          === normalizeLogicalToken_(seedCharacter.outputCode)
      ));
    if (matches.length > 1) {
      summary.conflicts.push(`キャラクター出力コードが重複：${seedCharacter.outputCode}`);
      return;
    }
    if (!matches.length) {
      merged.characters.push(cloneDefinition_(seedCharacter));
      summary.new += 1;
      return;
    }
    const match = matches[0];
    consumedCharacters.add(match.index);
    const character = completeBlankMigrationFields_(
      match.definition,
      seedCharacter,
      ['referenceName', 'outputCode'],
      summary,
    );
    merged.characters.push(character);
    summary.existing += 1;
    if (!isEnabled_(character.enabled)) summary.existingOff += 1;
  });
  sourceCharacters.forEach((definition, index) => {
    if (consumedCharacters.has(index)) return;
    const sameReference = merged.characters.find((character) => (
      normalizeLogicalToken_(character.referenceName)
        === normalizeLogicalToken_(definition.referenceName)
      && normalizeLogicalToken_(character.outputCode)
        !== normalizeLogicalToken_(definition.outputCode)
    ));
    if (sameReference) {
      summary.conflicts.push(
        `キャラクター参照名「${definition.referenceName}」の出力コードが競合：`
          + `${sameReference.outputCode}／${definition.outputCode}`,
      );
      return;
    }
    merged.characters.push(definition);
    summary.customPreserved += 1;
  });
  const explicitlyOffCharacters = new Set(merged.characters
    .filter((character) => !isEnabled_(character.enabled))
    .map((character) => normalizeLogicalToken_(character.outputCode)));

  const sourceBodyStates = expandedBodyStateDefinitions_(
    sourceModel,
    sourceModel.bodyDefinitions || [],
  );
  const seedBodyStates = expandedBodyStateDefinitions_(
    seed,
    seed.bodyDefinitions || [],
  ).map((definition) => (
    explicitlyOffCharacters.has(definition.characterReference)
      ? Object.assign({}, definition, { enabled: '' })
      : definition
  ));
  const consumedBody = new Set();
  seedBodyStates.forEach((seedDefinition) => {
    const baseKey = bodyMigrationBaseKey_(seedDefinition);
    const baseMatches = sourceBodyStates
      .map((definition, index) => ({ definition, index }))
      .filter(({ definition }) => bodyMigrationBaseKey_(definition) === baseKey);
    const underwearConflicts = baseMatches.filter(({ definition }) => (
      normalizeBinaryOption_(definition.underwear)
        !== normalizeBinaryOption_(seedDefinition.underwear)
    ));
    if (underwearConflicts.length) {
      summary.conflicts.push(
        `Body「${baseKey}」のUnderWear属性が競合`,
      );
      return;
    }
    const matches = baseMatches.filter(({ definition }) => (
      bodyMigrationKey_(definition) === bodyMigrationKey_(seedDefinition)
    ));
    if (matches.length > 1) {
      summary.conflicts.push(`Body論理キーが重複：${bodyMigrationKey_(seedDefinition)}`);
      return;
    }
    if (!matches.length) {
      merged.bodyDefinitions.push(seedDefinition);
      summary.new += 1;
      return;
    }
    const match = matches[0];
    consumedBody.add(match.index);
    const definition = completeBlankMigrationFields_(
      match.definition,
      seedDefinition,
      ['displayName', 'characterReference', 'assetSetCode', 'durability', 'underwear', 'wet'],
      summary,
    );
    merged.bodyDefinitions.push(definition);
    summary.existing += 1;
    if (!isEnabled_(definition.enabled)) summary.existingOff += 1;
  });
  sourceBodyStates.forEach((definition, index) => {
    if (consumedBody.has(index)) return;
    if (seedBodyStates.some((seedDefinition) => (
      bodyMigrationKey_(seedDefinition) === bodyMigrationKey_(definition)
    ))) return;
    merged.bodyDefinitions.push(definition);
    summary.customPreserved += 1;
  });

  const mergeSimpleSection = (
    sourceDefinitions,
    seedDefinitions,
    meaningful,
    keyFor,
    conflictFields,
    target,
    label,
  ) => {
    const sourceRows = (sourceDefinitions || [])
      .filter(meaningful)
      .map(cloneDefinition_);
    const consumed = new Set();
    (seedDefinitions || []).forEach((seedDefinition) => {
      const key = keyFor(seedDefinition, seed);
      const matches = sourceRows
        .map((definition, index) => ({ definition, index }))
        .filter(({ definition }) => keyFor(definition, sourceModel) === key);
      if (matches.length > 1) {
        summary.conflicts.push(`${label}論理キーが重複：${key}`);
        return;
      }
      if (!matches.length) {
        target.push(cloneDefinition_(seedDefinition));
        summary.new += 1;
        return;
      }
      const match = matches[0];
      consumed.add(match.index);
      migrationContentConflict_(
        match.definition,
        seedDefinition,
        conflictFields,
        `${label}「${key}」`,
        summary.conflicts,
      );
      const definition = completeBlankMigrationFields_(
        match.definition,
        seedDefinition,
        conflictFields,
        summary,
      );
      target.push(definition);
      summary.existing += 1;
      if (!isEnabled_(definition.enabled)) summary.existingOff += 1;
    });
    sourceRows.forEach((definition, index) => {
      if (consumed.has(index)) return;
      target.push(definition);
      summary.customPreserved += 1;
    });
  };

  mergeSimpleSection(
    sourceModel.headDefinitions,
    seed.headDefinitions.map((definition) => (
      explicitlyOffCharacters.has(definition.characterReference)
        ? Object.assign({}, definition, { enabled: '' })
        : definition
    )),
    isMeaningfulHeadDefinition_,
    headMigrationKey_,
    ['displayName', 'characterReference', 'assetSetCode', 'wet'],
    merged.headDefinitions,
    'Head',
  );
  mergeSimpleSection(
    sourceModel.expressions,
    seed.expressions.map((definition) => (
      explicitlyOffCharacters.has(definition.characterReference)
        ? Object.assign({}, definition, { enabled: '' })
        : definition
    )),
    isMeaningfulExpressionDefinition_,
    expressionMigrationKey_,
    ['referenceName', 'outputCode', 'characterReference'],
    merged.expressions,
    '表情',
  );
  mergeSimpleSection(
    sourceModel.blinks,
    seed.blinks,
    (definition) => (
      normalizeLogicalToken_(definition.referenceName)
      || normalizeLogicalToken_(definition.outputNumber)
      || normalizeLogicalToken_(definition.appearance)
    ),
    (definition) => normalizeLogicalToken_(definition.outputNumber),
    ['referenceName', 'outputNumber', 'appearance'],
    merged.blinks,
    '目パチ',
  );

  const seedExpressionReferenceKeys = new Map(seed.expressions.map((definition) => [
    [
      migrationCharacterCode_(seed, effectiveExpressionCharacterReference_(definition)),
      normalizeLogicalToken_(definition.referenceName),
    ].join('|'),
    normalizeLogicalToken_(definition.outputCode),
  ]));
  (sourceModel.expressions || []).filter(isMeaningfulExpressionDefinition_)
    .forEach((definition) => {
      const referenceKey = [
        migrationCharacterCode_(
          sourceModel,
          effectiveExpressionCharacterReference_(definition),
        ),
        normalizeLogicalToken_(definition.referenceName),
      ].join('|');
      const expectedCode = seedExpressionReferenceKeys.get(referenceKey);
      const currentCode = normalizeLogicalToken_(definition.outputCode);
      if (expectedCode && currentCode && expectedCode !== currentCode) {
        summary.conflicts.push(
          `表情参照名「${referenceKey}」の出力コードが競合：`
            + `${currentCode}／${expectedCode}`,
        );
      }
    });

  merged.exceptions = (sourceModel.exceptions || [])
    .filter(meaningfulExceptionDefinition_)
    .map(cloneDefinition_);
  summary.customPreserved += merged.exceptions.length;
  return {
    model: merged,
    summary,
    conflicts: Array.from(new Set(summary.conflicts)),
  };
}

function validateProductionSeedCoverage_(model) {
  const seed = productionSeedDefinitionModel_();
  const seedCharacters = new Set(seed.characters.map((item) => item.outputCode));
  const actualCharacters = new Set((model.characters || []).map(
    (item) => normalizeLogicalToken_(item.outputCode),
  ));
  const seedBody = new Set(expandedBodyStateDefinitions_(seed, seed.bodyDefinitions)
    .map(bodyMigrationKey_));
  const actualBody = new Set(expandedBodyStateDefinitions_(model, model.bodyDefinitions)
    .map(bodyMigrationKey_));
  const seedHead = new Set(seed.headDefinitions.map(
    (item) => headMigrationKey_(item, seed),
  ));
  const actualHead = new Set((model.headDefinitions || [])
    .filter(isMeaningfulHeadDefinition_)
    .map((item) => headMigrationKey_(item, model)));
  const seedExpressions = new Set(seed.expressions.map(
    (item) => expressionMigrationKey_(item, seed),
  ));
  const actualExpressions = new Set((model.expressions || [])
    .filter(isMeaningfulExpressionDefinition_)
    .map((item) => expressionMigrationKey_(item, model)));
  const seedBlinks = new Set(seed.blinks.map(
    (item) => normalizeLogicalToken_(item.outputNumber),
  ));
  const actualBlinks = new Set((model.blinks || []).map(
    (item) => normalizeLogicalToken_(item.outputNumber),
  ));
  const missing = {
    characters: [...seedCharacters].filter((key) => !actualCharacters.has(key)),
    bodyStates: [...seedBody].filter((key) => !actualBody.has(key)),
    headStates: [...seedHead].filter((key) => !actualHead.has(key)),
    expressions: [...seedExpressions].filter((key) => !actualExpressions.has(key)),
    blinks: [...seedBlinks].filter((key) => !actualBlinks.has(key)),
  };
  return {
    ok: Object.values(missing).every((values) => values.length === 0),
    missing,
    directAuthority: {
      characters: seedCharacters.size,
      expressionUnique: new Set(seed.expressions.map((item) => item.outputCode)).size,
      expressionDefinitions: seedExpressions.size,
      outfitUnique: new Set(seed.headDefinitions.map((item) => item.assetSetCode)).size,
      characterOutfitPairs: new Set(seed.headDefinitions.map((item) => (
        `${item.characterReference}|${item.assetSetCode}`
      ))).size,
      wetOutfitPairs: seed.headDefinitions.filter((item) => item.wet === 'あり').length,
    },
    derivedBaseline: {
      body: 54,
      head: 2376,
      logicalTotal: 2430,
      physicalTotal: 2034,
      sharedReferences: 396,
    },
  };
}

function settingsRowsForModel_(model) {
  const source = model || {};
  const exceptionCount = Math.max(
    ASSET_PREVIEW.EXCEPTION_SLOTS,
    (source.exceptions || []).length,
  );
  const logicalRows = [
    (source.characters || []).length,
    (source.bodyDefinitions || []).length,
    (source.headDefinitions || []).length,
    (source.expressions || []).length,
    (source.blinks || []).length,
    exceptionCount,
  ].reduce((sum, count) => sum + count, 0);
  return Math.max(ASSET_PREVIEW.SETTINGS_ROWS, 41 + logicalRows * 2);
}

function buildSettingsPreview_(sheet, suppliedModel) {
  const model = suppliedModel || initialDefinitionModel_();
  const requiredRows = settingsRowsForModel_(model);
  const C = ASSET_PREVIEW.COLORS;
  setGridBase_(
    sheet,
    requiredRows,
    ASSET_PREVIEW.SETTINGS_COLUMNS,
  );
  sheet.setTabColor('#F5B942');
  sheet.setFrozenRows(6);

  mergeAndStyle_(sheet, 1, 1, 2, 64, '設定｜命名マスター', {
    background: C.title,
    fontColor: C.titleInk,
    fontSize: 16,
    bold: true,
    align: 'left',
  });
  mergeAndStyle_(
    sheet,
    3,
    1,
    2,
    64,
    '先に編集対象キャラクターを選択し、黄色セルへ定義を入力してから一覧を再生成します。',
    {
      background: '#FFF4CC',
      fontColor: C.ink,
      fontSize: 10,
      align: 'left',
    },
  );

  let row = 7;
  row = drawSettingsTable_(
    sheet,
    row,
    'A｜キャラクター',
    [
      { label: '参照名', span: 12, input: true },
      { label: '出力コード', span: 12, input: true },
      { label: '使用', span: 6, input: true },
    ],
    model.characters.map((item) => [item.referenceName, item.outputCode, item.enabled]),
  );

  row += 2;
  row = drawSettingsTable_(
    sheet,
    row,
    'B｜Body定義',
    [
      { label: '表示名または参照名', span: 15, input: true },
      { label: 'キャラクター', span: 8, input: true },
      { label: '衣装コード', span: 14, input: true },
      { label: '耐久', span: 6, input: true },
      { label: '下着', span: 6, input: true },
      { label: 'Wet', span: 5, input: true },
      { label: '使用', span: 5, input: true },
    ],
    model.bodyDefinitions.map((item) => [
      item.displayName,
      item.characterReference,
      item.assetSetCode,
      item.durability,
      item.underwear,
      item.wet,
      item.enabled,
    ]),
  );

  row += 2;
  row = drawSettingsTable_(
    sheet,
    row,
    'C｜Head定義',
    [
      { label: '表示名または参照名', span: 18, input: true },
      { label: 'キャラクター', span: 8, input: true },
      { label: 'Headセットコード', span: 18, input: true },
      { label: 'Wet', span: 6, input: true },
      { label: '使用', span: 6, input: true },
    ],
    model.headDefinitions.map((item) => [
      item.displayName,
      item.characterReference,
      item.assetSetCode,
      item.wet,
      item.enabled,
    ]),
  );

  row += 2;
  row = drawSettingsTable_(
    sheet,
    row,
    'D｜表情',
    [
      { label: '参照名', span: 16, input: true },
      { label: '出力コード', span: 16, input: true },
      { label: '使用', span: 6, input: true },
      { label: 'キャラクター', span: 12, input: true },
    ],
    model.expressions.map((item) => [
      item.referenceName,
      item.outputCode,
      item.enabled,
      item.characterReference,
    ]),
  );

  row += 2;
  row = drawSettingsTable_(
    sheet,
    row,
    'E｜目パチ対応',
    [
      { label: '参照名', span: 16, input: true },
      { label: '出力番号', span: 10, input: true },
      { label: '見た目', span: 12, input: true },
      { label: '使用', span: 6, input: true },
    ],
    model.blinks.map((item) => [
      item.referenceName,
      item.outputNumber,
      item.appearance,
      item.enabled,
    ]),
  );

  row += 2;
  drawSettingsTable_(
    sheet,
    row,
    'F｜個別対応（通常は非表示）',
    [
      { label: '処理', span: 10, input: true },
      { label: '対象ファイル名（完全一致）', span: 24, input: true },
      { label: '対象キャラクター（直接追加）／備考', span: 20, input: true },
      { label: '使用', span: 6, input: true },
    ],
    (model.exceptions || [])
      .map((item) => [
        item.operation,
        item.target,
        item.replacement,
        item.enabled,
      ])
      .concat(Array.from(
        {
          length: Math.max(
            0,
            ASSET_PREVIEW.EXCEPTION_SLOTS - (model.exceptions || []).length,
          ),
        },
        () => ['', '', '', ''],
      )),
  );

  setSelectedSettingsCharacter_(sheet, initialSettingsEditTarget_(model));
  applySettingsWorkView_(sheet);
  flushSheetPresentationBatch_(sheet);
}

function applySettingsWorkView_(sheet) {
  sheet.showRows(1, sheet.getMaxRows());
  ensureSettingsEditTargetControl_(sheet);
  applyCharacterColumnValidations_(sheet, false);
  applyExceptionValidations_(sheet);
  applySettingsCharacterFilter_(sheet);
  showIndividualSettings_(sheet, false);
}

function updateSettingsLayout_(sheet) {
  ensureExpressionCharacterColumn_(sheet);
  const C = ASSET_PREVIEW.COLORS;
  const rows = sheet.getMaxRows();
  ensureSheetSize_(sheet, rows, ASSET_PREVIEW.SETTINGS_COLUMNS);
  setGridBase_(sheet, rows, ASSET_PREVIEW.SETTINGS_COLUMNS);
  sheet.setTabColor('#F5B942');
  sheet.setFrozenRows(6);

  breakApartTracked_(sheet.getRange(1, 1, 2, 64));
  mergeAndStyle_(sheet, 1, 1, 2, 64, '設定｜命名マスター', {
    background: C.title,
    fontColor: C.titleInk,
    fontSize: 16,
    bold: true,
    align: 'left',
  });
  breakApartTracked_(sheet.getRange(3, 1, 2, 64));
  mergeAndStyle_(
    sheet,
    3,
    1,
    2,
    64,
    '先に編集対象キャラクターを選択し、黄色セルへ定義を入力してから一覧を再生成します。',
    {
      background: '#FFF4CC',
      fontColor: C.ink,
      fontSize: 10,
      align: 'left',
    },
  );

  const layouts = resolveSettingsLayouts_(sheet);
  Object.keys(SETTINGS_SECTION_COLUMNS_).forEach((key) => {
    styleSettingsSection_(sheet, layouts[key], SETTINGS_SECTION_COLUMNS_[key]);
  });
  applySettingsWorkView_(sheet);
}

function styleSettingsSection_(sheet, layout, columns) {
  const C = ASSET_PREVIEW.COLORS;
  const totalSpan = columns.reduce((sum, column) => sum + column.span, 0);
  breakApartTracked_(sheet.getRange(layout.titleRow, 1, 2, totalSpan));
  mergeAndStyle_(sheet, layout.titleRow, 1, 2, totalSpan, layout.title, {
    background: C.header,
    fontColor: C.headerInk,
    fontSize: 11,
    bold: true,
    align: 'left',
  });

  let columnIndex = 1;
  columns.forEach((column) => {
    breakApartTracked_(
      sheet.getRange(layout.headerRow, columnIndex, 2, column.span),
    );
    mergeAndStyle_(sheet, layout.headerRow, columnIndex, 2, column.span, column.label, {
      background: '#DDE2EA',
      fontColor: C.ink,
      fontSize: 9,
      bold: true,
      align: 'center',
    });
    columnIndex += column.span;
  });

  for (let index = 0; index < layout.rowCount; index += 1) {
    const row = layout.dataStartRow + index * layout.rowStep;
    let dataColumn = 1;
    columns.forEach((column, columnOffset) => {
      const range = sheet.getRange(row, dataColumn, 2, column.span);
      const hasValue = readSettingValue_(sheet, row, dataColumn) !== '';
      breakApartTracked_(range);
      mergeRangeTracked_(range);
      range
        .setBackground(C.input)
        .setFontColor(hasValue ? C.ink : '#98A2B3')
        .setFontFamily('Noto Sans JP')
        .setFontSize(9)
        .setFontWeight('normal')
        .setHorizontalAlignment(
          columnOffset === 1 || column.label.includes('コード') ? 'left' : 'center',
        )
        .setVerticalAlignment('middle')
        .setWrap(true)
        .setBorder(
          true,
          true,
          true,
          true,
          false,
          false,
          C.grid,
          SpreadsheetApp.BorderStyle.SOLID,
        );
      dataColumn += column.span;
    });
  }
}

function ensureSettingsEditTargetControl_(sheet) {
  const C = ASSET_PREVIEW.COLORS;
  const control = SETTINGS_LAYOUT_.editTarget;
  const currentValue = readSettingText_(sheet, control.row, control.inputColumn);
  const model = readDefinitionModelFromSettings_(sheet);
  const codes = registeredCharacterCodes_(model);
  const selected = currentValue === control.allValue
    || codes.includes(currentValue)
    ? currentValue
    : control.allValue;

  const controlBand = sheet.getRange(
    control.row,
    1,
    control.rowSpan,
    ASSET_PREVIEW.SETTINGS_COLUMNS,
  );
  controlBand.clearDataValidations();
  breakApartTracked_(sheet.getRange(
    control.row,
    control.labelColumn,
    control.rowSpan,
    control.labelSpan,
  ));
  breakApartTracked_(sheet.getRange(
    control.row,
    control.inputColumn,
    control.rowSpan,
    control.inputSpan,
  ));
  mergeAndStyle_(
    sheet,
    control.row,
    control.labelColumn,
    control.rowSpan,
    control.labelSpan,
    control.label,
    {
      background: '#DDE2EA',
      fontColor: C.ink,
      fontSize: 10,
      bold: true,
      align: 'center',
    },
  );
  mergeAndStyle_(
    sheet,
    control.row,
    control.inputColumn,
    control.rowSpan,
    control.inputSpan,
    selected,
    {
      background: C.input,
      fontColor: C.ink,
      fontSize: 10,
      bold: true,
      align: 'center',
    },
  );
  applyValueListValidation_(
    sheet.getRange(control.row, control.inputColumn),
    codes.concat([control.allValue]),
  );
  return selected;
}

function registeredCharacterCodes_(model) {
  return (model.characters || [])
    .map((character) => String(character.outputCode || '').trim())
    .filter((code, index, values) => code && values.indexOf(code) === index);
}

function initialSettingsEditTarget_(model) {
  const enabled = (model.characters || []).find((character) => (
    isEnabled_(character.enabled)
    && String(character.outputCode || '').trim()
  ));
  if (enabled) return String(enabled.outputCode).trim();
  const codes = registeredCharacterCodes_(model);
  return codes[0] || SETTINGS_LAYOUT_.editTarget.allValue;
}

function applyValueListValidation_(range, values) {
  const choices = (values || []).filter(Boolean);
  if (!choices.length) {
    range.clearDataValidations();
    return;
  }
  range.setDataValidation(buildValueListValidationRule_(choices));
}

function buildValueListValidationRule_(values) {
  return SpreadsheetApp.newDataValidation()
    .requireValueInList(values, true)
    .setAllowInvalid(false)
    .build();
}

function applyCharacterColumnValidations_(sheet, includeEditTarget) {
  const model = readDefinitionModelFromSettings_(sheet);
  const codes = registeredCharacterCodes_(model);
  const layouts = resolveSettingsLayouts_(sheet);
  const targets = [];
  [layouts.body, layouts.head, layouts.expressions].forEach((layout) => {
    for (let index = 0; index < layout.rowCount; index += 1) {
      const row = layout.dataStartRow + index * layout.rowStep;
      targets.push(`${columnLetter_(layout.columns.character)}${row}`);
    }
  });
  const rangeList = sheet.getRangeList(targets);
  if (codes.length) {
    setRangeListDataValidation_(rangeList, buildValueListValidationRule_(codes));
  } else {
    rangeList.clearDataValidations();
  }
  if (includeEditTarget !== false) {
    applyValueListValidation_(
      sheet.getRange(
        SETTINGS_LAYOUT_.editTarget.row,
        SETTINGS_LAYOUT_.editTarget.inputColumn,
      ),
      codes.concat([SETTINGS_LAYOUT_.editTarget.allValue]),
    );
  }
}

function applyExceptionValidations_(sheet) {
  const exceptions = resolveSettingsLayouts_(sheet).exceptions;
  const allTargets = [];
  for (let index = 0; index < exceptions.rowCount; index += 1) {
    const row = exceptions.dataStartRow + index * exceptions.rowStep;
    allTargets.push(`${columnLetter_(exceptions.columns.operation)}${row}`);
  }
  if (!allTargets.length) return;
  const rangeList = sheet.getRangeList(allTargets);
  rangeList.clearDataValidations();
  const definitions = readSettingsDefinitionsForSection_(
    sheet,
    exceptions,
    'exceptions',
  );
  let lastMeaningfulIndex = -1;
  definitions.forEach((definition, index) => {
    if (isMeaningfulExceptionDefinition_(definition)) lastMeaningfulIndex = index;
  });
  const activeCount = Math.min(
    exceptions.rowCount,
    Math.max(ASSET_PREVIEW.EXCEPTION_SLOTS, lastMeaningfulIndex + 1),
  );
  setRangeListDataValidation_(
    sheet.getRangeList(allTargets.slice(0, activeCount)),
    buildValueListValidationRule_(['除外', '直接追加']),
  );
}

function setRangeListDataValidation_(rangeList, rule) {
  rangeList.getRanges().forEach((range) => {
    range.setDataValidation(rule);
  });
}

function setSelectedSettingsCharacter_(sheet, characterCode) {
  sheet.getRange(
    SETTINGS_LAYOUT_.editTarget.row,
    SETTINGS_LAYOUT_.editTarget.inputColumn,
  ).setValue(characterCode || SETTINGS_LAYOUT_.editTarget.allValue);
}

function selectedSettingsCharacter_(sheet) {
  return readSettingText_(
    sheet,
    SETTINGS_LAYOUT_.editTarget.row,
    SETTINGS_LAYOUT_.editTarget.inputColumn,
  ) || SETTINGS_LAYOUT_.editTarget.allValue;
}

function definitionCharacterOutputCode_(model, characterToken) {
  const character = findCharacterByExactToken_(model, characterToken);
  return character ? character.outputCode : '';
}

function applySettingsCharacterFilter_(sheet) {
  const model = readDefinitionModelFromSettings_(sheet);
  const layouts = resolveSettingsLayouts_(sheet);
  const codes = registeredCharacterCodes_(model);
  let selected = selectedSettingsCharacter_(sheet);
  if (selected !== SETTINGS_LAYOUT_.editTarget.allValue && !codes.includes(selected)) {
    selected = SETTINGS_LAYOUT_.editTarget.allValue;
    setSelectedSettingsCharacter_(sheet, selected);
  }

  const sections = [
    { layout: layouts.body, rows: model.bodyDefinitions, meaningful: isMeaningfulBodyDefinition_ },
    { layout: layouts.head, rows: model.headDefinitions, meaningful: isMeaningfulHeadDefinition_ },
    { layout: layouts.expressions, rows: model.expressions, meaningful: isMeaningfulExpressionDefinition_ },
  ];
  sections.forEach((section) => {
    const matchingRows = section.rows.filter((definition) => {
      const token = section.layout === layouts.expressions
        ? effectiveExpressionCharacterReference_(definition)
        : definition.characterReference;
      return section.meaningful(definition)
        && definitionCharacterOutputCode_(model, token) === selected;
    });
    let emptyRowShown = false;
    section.rows.forEach((definition) => {
      const token = section.layout === layouts.expressions
        ? effectiveExpressionCharacterReference_(definition)
        : definition.characterReference;
      const definitionCode = definitionCharacterOutputCode_(model, token);
      const isEmpty = !section.meaningful(definition);
      const show = selected === SETTINGS_LAYOUT_.editTarget.allValue
        || definitionCode === selected
        || (!matchingRows.length && isEmpty && !emptyRowShown);
      if (!matchingRows.length && isEmpty && show) emptyRowShown = true;
      if (show) {
        sheet.showRows(definition.row, section.layout.rowStep);
      } else {
        sheet.hideRows(definition.row, section.layout.rowStep);
      }
    });
  });
  return selected;
}

function onEdit(event) {
  if (!event || !event.range) return;
  const range = event.range;
  const sheet = range.getSheet();
  if (sheet.getName() === ASSET_PREVIEW.NAMING_RULES_SHEET) {
    const row = range.getRow();
    const column = range.getColumn();
    const layout = NAMING_RULE_LAYOUT_;
    const isRuleEdit = row >= layout.firstRuleRow
      && row < layout.firstRuleRow + layout.ruleCount
      && [layout.bodyOrderColumn, layout.headOrderColumn].includes(column);
    if (isRuleEdit) {
      try {
        updateNamingRuleExamples_(
          sheet,
          readNamingRules_(sheet, { throwOnError: true }),
        );
      } catch (error) {
        const message = `入力エラー：${String(error && error.message ? error.message : error)}`;
        sheet.getRange(layout.exampleRow, layout.bodyExampleColumn).setValue(message);
        sheet.getRange(layout.exampleRow, layout.headExampleColumn).setValue(message);
      }
    }
    return;
  }
  if (sheet.getName() !== ASSET_PREVIEW.SETTINGS_SHEET) return;
  const row = range.getRow();
  const column = range.getColumn();
  if (
    row === SETTINGS_LAYOUT_.editTarget.row
    && column === SETTINGS_LAYOUT_.editTarget.inputColumn
  ) {
    applySettingsCharacterFilter_(sheet);
    return;
  }

  const characters = resolveSettingsLayouts_(sheet).characters;
  const withinOutputColumns = column >= characters.columns.outputCode
    && column < characters.columns.outputCode + 12;
  const withinCharacterRows = row >= characters.dataStartRow
    && row < characters.dataStartRow + characters.rowCount * characters.rowStep;
  if (withinOutputColumns && withinCharacterRows) {
    ensureSettingsEditTargetControl_(sheet);
    applyCharacterColumnValidations_(sheet);
    applySettingsCharacterFilter_(sheet);
  }
}

function ensureExpressionCharacterColumn_(sheet) {
  const expressions = resolveSettingsLayouts_(sheet).expressions;
  const characterColumn = expressions.columns.character;
  if (readSettingText_(sheet, expressions.headerRow, characterColumn) === 'キャラクター') {
    return false;
  }

  const C = ASSET_PREVIEW.COLORS;
  breakApartTracked_(sheet.getRange(expressions.titleRow, 1, 2, 50));
  mergeAndStyle_(sheet, expressions.titleRow, 1, 2, 50, expressions.title, {
    background: C.header,
    fontColor: C.headerInk,
    fontSize: 11,
    bold: true,
    align: 'left',
  });
  breakApartTracked_(
    sheet.getRange(expressions.headerRow, characterColumn, 2, 12),
  );
  mergeAndStyle_(sheet, expressions.headerRow, characterColumn, 2, 12, 'キャラクター', {
    background: '#DDE2EA',
    fontColor: C.ink,
    fontSize: 9,
    bold: true,
    align: 'center',
  });
  for (let index = 0; index < expressions.rowCount; index += 1) {
    const row = expressions.dataStartRow + index * expressions.rowStep;
    const currentValue = readSettingValue_(sheet, row, characterColumn);
    const hasLegacyExpressionContent = Boolean(
      readSettingText_(sheet, row, expressions.columns.referenceName)
      || readSettingText_(sheet, row, expressions.columns.outputCode)
      || isEnabled_(readSettingValue_(sheet, row, expressions.columns.enabled)),
    );
    const characterReference = currentValue || (hasLegacyExpressionContent ? 'Ai' : '');
    breakApartTracked_(sheet.getRange(row, characterColumn, 2, 12));
    mergeAndStyle_(sheet, row, characterColumn, 2, 12, characterReference, {
      background: C.input,
      fontColor: characterReference === '' ? '#98A2B3' : C.ink,
      fontSize: 9,
      bold: false,
      align: 'center',
    });
  }
  return true;
}

function drawSettingsTable_(sheet, startRow, title, columns, rows) {
  const C = ASSET_PREVIEW.COLORS;
  const totalSpan = columns.reduce((sum, column) => sum + column.span, 0);

  mergeAndStyle_(sheet, startRow, 1, 2, totalSpan, title, {
    background: C.header,
    fontColor: C.headerInk,
    fontSize: 11,
    bold: true,
    align: 'left',
  });

  let columnIndex = 1;
  columns.forEach((column) => {
    mergeAndStyle_(sheet, startRow + 2, columnIndex, 2, column.span, column.label, {
      background: '#DDE2EA',
      fontColor: C.ink,
      fontSize: 9,
      bold: true,
      align: 'center',
    });
    columnIndex += column.span;
  });

  const physicalRowCount = rows.length * 2;
  if (physicalRowCount) {
    const valuesMatrix = Array.from(
      { length: physicalRowCount },
      () => Array(totalSpan).fill(''),
    );
    const backgrounds = Array.from(
      { length: physicalRowCount },
      () => Array(totalSpan).fill('#FFFFFF'),
    );
    const fontColors = Array.from(
      { length: physicalRowCount },
      () => Array(totalSpan).fill(C.ink),
    );
    const horizontalAlignments = Array.from(
      { length: physicalRowCount },
      () => Array(totalSpan).fill('center'),
    );
    const mergeTargets = [];

    rows.forEach((rowValues, rowIndex) => {
      const physicalRowOffset = rowIndex * 2;
      let physicalColumnOffset = 0;
      columns.forEach((column, columnOffset) => {
        const value = rowValues[columnOffset] == null ? '' : rowValues[columnOffset];
        const background = column.input ? C.input : '#FFFFFF';
        const fontColor = value === '' && column.input ? '#98A2B3' : C.ink;
        const alignment = (
          columnOffset === 1
          || column.label.includes('コード')
          || column.label.includes('URL')
        ) ? 'left' : 'center';
        valuesMatrix[physicalRowOffset][physicalColumnOffset] = value;
        for (let rowOffset = 0; rowOffset < 2; rowOffset += 1) {
          for (let spanOffset = 0; spanOffset < column.span; spanOffset += 1) {
            const matrixRow = physicalRowOffset + rowOffset;
            const matrixColumn = physicalColumnOffset + spanOffset;
            backgrounds[matrixRow][matrixColumn] = background;
            fontColors[matrixRow][matrixColumn] = fontColor;
            horizontalAlignments[matrixRow][matrixColumn] = alignment;
          }
        }
        mergeTargets.push({
          row: startRow + 4 + physicalRowOffset,
          column: physicalColumnOffset + 1,
          rowSpan: 2,
          columnSpan: column.span,
        });
        physicalColumnOffset += column.span;
      });
    });

    sheet.getRange(startRow + 4, 1, physicalRowCount, totalSpan)
      .setValues(valuesMatrix)
      .setBackgrounds(backgrounds)
      .setFontColors(fontColors)
      .setFontFamily('Noto Sans JP')
      .setFontSize(9)
      .setFontWeight('normal')
      .setHorizontalAlignments(horizontalAlignments)
      .setVerticalAlignment('middle')
      .setWrap(true)
      .setBorder(
        true,
        true,
        true,
        true,
        true,
        true,
        C.grid,
        SpreadsheetApp.BorderStyle.SOLID,
      );
    mergeTargets.forEach((target) => {
      mergeRangeTracked_(sheet.getRange(
        target.row,
        target.column,
        target.rowSpan,
        target.columnSpan,
      ));
    });
  }

  return startRow + 4 + rows.length * 2;
}

function preparePreviewSheet_(spreadsheet, name, minimumRows, minimumColumns) {
  let sheet = spreadsheet.getSheetByName(name);
  if (!sheet) {
    sheet = spreadsheet.insertSheet(name);
  }

  sheet.showRows(1, sheet.getMaxRows());
  sheet.showColumns(1, sheet.getMaxColumns());
  sheet.getImages().forEach((image) => image.remove());
  const existingRange = sheet.getRange(
    1,
    1,
    sheet.getMaxRows(),
    sheet.getMaxColumns(),
  );
  existingRange.breakApart();
  existingRange.clearDataValidations();
  sheet.setFrozenRows(0);
  sheet.setFrozenColumns(0);
  sheet.clear();

  ensureSheetSize_(sheet, minimumRows, minimumColumns);
  if (sheet.getMaxRows() > minimumRows) {
    sheet.deleteRows(minimumRows + 1, sheet.getMaxRows() - minimumRows);
  }
  if (sheet.getMaxColumns() > minimumColumns) {
    sheet.deleteColumns(minimumColumns + 1, sheet.getMaxColumns() - minimumColumns);
  }
  resetSheetMergePlan_(sheet);
  resetSheetPresentationBatch_(sheet);
  return sheet;
}

function ensureSheetSize_(sheet, rows, columns) {
  if (sheet.getMaxRows() < rows) {
    sheet.insertRowsAfter(sheet.getMaxRows(), rows - sheet.getMaxRows());
  }
  if (sheet.getMaxColumns() < columns) {
    sheet.insertColumnsAfter(
      sheet.getMaxColumns(),
      columns - sheet.getMaxColumns(),
    );
  }
}

function setGridBase_(sheet, rows, columns) {
  const C = ASSET_PREVIEW.COLORS;
  sheet.setHiddenGridlines(false);
  sheet.setColumnWidths(1, columns, ASSET_PREVIEW.GRID_WIDTH_PX);
  sheet.setRowHeights(1, rows, ASSET_PREVIEW.GRID_HEIGHT_PX);
  sheet.getRange(1, 1, rows, columns)
    .setBackground(C.canvas)
    .setFontFamily('Noto Sans JP')
    .setFontColor(C.ink)
    .setVerticalAlignment('middle')
    .setWrap(true);
}

function mergeRectangleFromRange_(range) {
  return {
    row: range.getRow(),
    column: range.getColumn(),
    rows: range.getNumRows(),
    columns: range.getNumColumns(),
    label: range.getA1Notation(),
  };
}

const SHEET_MERGE_PLANS_ = new Map();
const SHEET_PRESENTATION_BATCHES_ = new Map();

function resetSheetPresentationBatch_(sheet) {
  SHEET_PRESENTATION_BATCHES_.set(sheet, []);
}

function normalizedPresentationStyle_(style) {
  const source = style || {};
  const C = ASSET_PREVIEW.COLORS;
  return {
    background: source.background || '#FFFFFF',
    fontColor: source.fontColor || C.ink,
    fontSize: source.fontSize || 10,
    fontWeight: source.bold ? 'bold' : 'normal',
    horizontalAlignment: source.align || 'left',
    verticalAlignment: 'middle',
    wrap: true,
    borderColor: C.grid,
    borderStyle: SpreadsheetApp.BorderStyle.SOLID,
  };
}

function queueRangePresentation_(sheet, range, style) {
  if (!SHEET_PRESENTATION_BATCHES_.has(sheet)) return false;
  SHEET_PRESENTATION_BATCHES_.get(sheet).push({
    a1: range.getA1Notation(),
    style: normalizedPresentationStyle_(style),
  });
  return true;
}

function presentationStyleKey_(style) {
  return JSON.stringify([
    style.background,
    style.fontColor,
    style.fontSize,
    style.fontWeight,
    style.horizontalAlignment,
    style.verticalAlignment,
    style.wrap,
    style.borderColor,
    String(style.borderStyle),
  ]);
}

function flushSheetPresentationBatch_(sheet) {
  const queued = SHEET_PRESENTATION_BATCHES_.get(sheet) || [];
  if (!queued.length) {
    SHEET_PRESENTATION_BATCHES_.delete(sheet);
    return 0;
  }
  const groups = new Map();
  queued.forEach((entry) => {
    const key = presentationStyleKey_(entry.style);
    if (!groups.has(key)) {
      groups.set(key, {
        style: entry.style,
        ranges: [],
      });
    }
    groups.get(key).ranges.push(entry.a1);
  });
  groups.forEach((group) => {
    const rangeList = sheet.getRangeList(group.ranges);
    const style = group.style;
    rangeList
      .setBackground(style.background)
      .setFontColor(style.fontColor)
      .setFontSize(style.fontSize)
      .setFontWeight(style.fontWeight)
      .setHorizontalAlignment(style.horizontalAlignment)
      .setVerticalAlignment(style.verticalAlignment)
      .setWrap(style.wrap)
      .setBorder(
        true,
        true,
        true,
        true,
        false,
        false,
        style.borderColor,
        style.borderStyle,
      );
  });
  SHEET_PRESENTATION_BATCHES_.delete(sheet);
  return queued.length;
}

function resetSheetMergePlan_(sheet) {
  SHEET_MERGE_PLANS_.set(sheet, []);
}

function sheetMergePlan_(sheet) {
  if (SHEET_MERGE_PLANS_.has(sheet)) {
    return SHEET_MERGE_PLANS_.get(sheet);
  }
  const mergedRanges = sheet.getRange(
    1,
    1,
    sheet.getMaxRows(),
    sheet.getMaxColumns(),
  ).getMergedRanges();
  const plan = mergedRanges.map((range) => mergeRectangleFromRange_(range));
  SHEET_MERGE_PLANS_.set(sheet, plan);
  return plan;
}

function findSheetMergeIntersections_(sheet) {
  const mergedRanges = sheet.getRange(
    1,
    1,
    sheet.getMaxRows(),
    sheet.getMaxColumns(),
  ).getMergedRanges();
  const plan = mergedRanges.map((range) => mergeRectangleFromRange_(range));
  SHEET_MERGE_PLANS_.set(sheet, plan);
  return findMergePlanIntersections_(plan);
}

function assertSheetMergeRangesDoNotOverlap_(sheet) {
  flushSheetPresentationBatch_(sheet);
  const intersections = findSheetMergeIntersections_(sheet);
  if (!intersections.length) return 0;
  const first = intersections[0];
  throw new Error(
    `「${sheet.getName()}」の結合範囲が交差しています：`
      + `${first.left.label} / ${first.right.label}`,
  );
}

function inspectMergeTargetBeforeMerge_(range) {
  const target = mergeRectangleFromRange_(range);
  const existing = sheetMergePlan_(range.getSheet());
  const conflicting = existing.find((merged) => (
    rectangularRangesOverlap_(target, merged)
    && !rectangularRangesEqual_(target, merged)
  ));
  if (conflicting) {
    throw new Error(
      `結合範囲が交差しています：${target.label} / ${conflicting.label}`,
    );
  }
  return {
    target,
    alreadyMerged: existing.some((merged) => rectangularRangesEqual_(target, merged)),
  };
}

function mergeRangeTracked_(range) {
  const mergeState = inspectMergeTargetBeforeMerge_(range);
  if (!mergeState.alreadyMerged) {
    range.merge();
    sheetMergePlan_(range.getSheet()).push(mergeState.target);
  }
  return range;
}

function breakApartTracked_(range) {
  const sheet = range.getSheet();
  const tracked = SHEET_MERGE_PLANS_.has(sheet)
    ? SHEET_MERGE_PLANS_.get(sheet)
    : null;
  const target = mergeRectangleFromRange_(range);
  range.breakApart();
  if (tracked) {
    SHEET_MERGE_PLANS_.set(
      sheet,
      tracked.filter((merged) => !rectangularRangesOverlap_(target, merged)),
    );
  }
  return range;
}

function mergeAndStyle_(sheet, row, column, rowSpan, columnSpan, value, style) {
  const C = ASSET_PREVIEW.COLORS;
  const range = sheet.getRange(row, column, rowSpan, columnSpan);
  mergeRangeTracked_(range);
  range.setValue(value);
  if (!queueRangePresentation_(sheet, range, style)) {
    range
      .setBackground(style.background || '#FFFFFF')
      .setFontColor(style.fontColor || C.ink)
      .setFontSize(style.fontSize || 10)
      .setFontWeight(style.bold ? 'bold' : 'normal')
      .setHorizontalAlignment(style.align || 'left')
      .setVerticalAlignment('middle')
      .setWrap(true)
      .setBorder(
        true,
        true,
        true,
        true,
        false,
        false,
        C.grid,
        SpreadsheetApp.BorderStyle.SOLID,
      );
  }
  return range;
}

function styleListCell_(sheet, row, column, value, style) {
  const C = ASSET_PREVIEW.COLORS;
  const range = sheet.getRange(row, column);
  range
    .setValue(value)
    .setBackground(style.background || '#FFFFFF')
    .setFontColor(style.fontColor || C.ink)
    .setFontSize(style.fontSize || 10)
    .setFontWeight(style.bold ? 'bold' : 'normal')
    .setHorizontalAlignment(style.align || 'left')
    .setVerticalAlignment('middle')
    .setWrap(true)
    .setBorder(true, true, true, true, false, false, C.grid, SpreadsheetApp.BorderStyle.SOLID);
  return range;
}
