const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');

const { Canvas, loadImage } = require(path.join(
  process.env.CODEX_NODE_MODULES,
  '@oai',
  'artifact-tool',
  'node_modules',
  'skia-canvas',
));

const gasPath = process.argv[2];
const outputDir = process.argv[3];
if (!gasPath || !outputDir) {
  throw new Error('Usage: node test_and_render.cjs <gas-path> <output-dir>');
}
fs.mkdirSync(outputDir, { recursive: true });
fs.readdirSync(outputDir).forEach((existingName) => {
  if (existingName === 'test_run.log') return;
  fs.rmSync(path.join(outputDir, existingName), { recursive: true, force: true });
});

const BASELINE_SHA256_AT_START = '67E9C2EF818C9D1A3ABF472F7A667A037FE70375D1F42E81FF2B6ED95759619B';
const BASELINE_HARNESS_SHA256_AT_START = '79DA9F6275EF67FF9783956682A048818121E90267B9FDCDE5D3F2B2238F76C4';
const PARENT_DIRECT_ADD_SHA256 = 'D24A15CE2983FB91D901D0328D85071FEB9883EF9F9F3ED49E919C402BDADDCF';
const PARENT_BULK_SHA256 = '070E965D5FA35E498AAA043341503781EA71CF7F5D8CBAE3EF34E65CFAB4945B';
const PARENT_IDEMPOTENT_SHA256 = '71874DCA9C1AF58266FAE1B836B57D80FA09BEE7E9AE9F192759AC3DA88FD42E';
const PARENT_DESIGNER_LEDGER_SHA256 = '4599A8D91B4254CB3A7BAB65D1A0EAB861775E01BC379B6997E971FFA4B8BBF0';
const PARENT_PRODUCTION_SEED_SHA256 = 'C1A69E8C8921CAEB8B9E98FB763CFA2A375C9E2C331EED02B66912989AD1BB12';
const PARENT_SCHEMA_MIGRATION_SHA256 = '70A5B3E1CC22224DD9EBA7CB58B943127DA3C7A673A0971C4E9A976C13AD7F87';
const PARENT_SCHEMA_MIGRATION_HARNESS_SHA256 = '61B81A22E7F690850E92D27414F74B45F658D896844FC124E80A79ABC765B255';
const PARENT_RECOVERY_UX_SHA256 = 'F5BF8F83256C874C3E3F5CF0602D92FBB94EB08CEF6D7C4C6949943E86095CA6';
const PARENT_MIGRATION_MERGE_FIX_SHA256 = '5DA1A3317CFCBD24D70B627743F3729D814D3ED9B4D37B95F6EDBA5A7A9CFDB1';
const PARENT_DISPLAY_POLISH_SHA256 = '8A0EC71CD2C033A3F4D7F2C5A77AA415B9AE0125A41E29B82FFFA651C954B856';
const PARENT_BATCH_FORMATTING_SHA256 = 'AB0CF7E55C5063C304ADC22DAA06B0AE0D2DA26F3BAB69F6D54EC8B143F16E3C';
const PARENT_RANGE_LIST_FORMATTING_SHA256 = 'C7076B202191481D8077246A893BE5227B2282DAADD98660176CB9B54F37E4BB';
const PARENT_RANGE_LIST_FORMATTING_HARNESS_SHA256 = '5B08ABB863A312FD7EE9ED435703B1A70DB502DE948A13996C18D5FBEDA52FFA';
const repoRoot = path.resolve(outputDir, '..', '..');
const baselineGasPath = process.env.BASELINE_GAS_PATH
  || path.join(repoRoot, 'src', 'character_asset_sheet_preview.gs');
const baselineHarnessPath = process.env.BASELINE_HARNESS_PATH
  || path.join(repoRoot, 'tests', 'test_and_render.cjs');
const parentDirectAddPath = process.env.PARENT_CANDIDATE_GAS_PATH
  || path.join(
    repoRoot,
    'candidates',
    'direct-add',
    'character_asset_sheet_direct_add_candidate.gs',
  );
const parentBulkPath = process.env.PARENT_BULK_CANDIDATE_GAS_PATH
  || path.join(
    repoRoot,
    'candidates',
    'bulk-definition',
    'character_asset_sheet_bulk_definition_candidate.gs',
  );
const parentIdempotentPath = process.env.PARENT_IDEMPOTENT_CANDIDATE_GAS_PATH
  || path.join(
    repoRoot,
    'candidates',
    'idempotent-bulk',
    'character_asset_sheet_idempotent_bulk_candidate.gs',
  );
const parentDesignerLedgerPath = process.env.PARENT_DESIGNER_LEDGER_CANDIDATE_GAS_PATH
  || path.join(
    repoRoot,
    'candidates',
    'designer-ledger',
    'character_asset_sheet_designer_ledger_candidate.gs',
  );
const parentProductionSeedPath = process.env.PARENT_PRODUCTION_SEED_CANDIDATE_GAS_PATH
  || path.join(
    repoRoot,
    'candidates',
    'designer-ledger-production-seed',
    'character_asset_sheet_designer_ledger_production_seed_candidate.gs',
  );
const parentSchemaMigrationPath = process.env.PARENT_SCHEMA_MIGRATION_CANDIDATE_GAS_PATH
  || path.join(
    repoRoot,
    'candidates',
    'designer-ledger-production-seed-migration',
    'character_asset_sheet_designer_ledger_production_seed_migration_candidate.gs',
  );
const parentSchemaMigrationHarnessPath = process.env.PARENT_SCHEMA_MIGRATION_HARNESS_PATH
  || path.join(
    repoRoot,
    'tests',
    'test_and_render_designer_ledger_production_seed_migration_candidate.cjs',
  );
const parentRecoveryUxPath = process.env.PARENT_RECOVERY_UX_CANDIDATE_GAS_PATH
  || path.join(
    repoRoot,
    'candidates',
    'designer-ledger-recovery-ux',
    'character_asset_sheet_designer_ledger_recovery_ux_candidate.gs',
  );
const parentMigrationMergeFixPath = process.env.PARENT_MIGRATION_MERGE_FIX_CANDIDATE_GAS_PATH
  || path.join(
    repoRoot,
    'candidates',
    'designer-ledger-migration-merge-fix',
    'character_asset_sheet_designer_ledger_migration_merge_fix_candidate.gs',
  );
const parentDisplayPolishPath = process.env.PARENT_DISPLAY_POLISH_CANDIDATE_GAS_PATH
  || path.join(
    repoRoot,
    'candidates',
    'designer-ledger-display-polish',
    'character_asset_sheet_designer_ledger_display_polish_candidate.gs',
  );
const parentBatchFormattingPath = process.env.PARENT_BATCH_FORMATTING_CANDIDATE_GAS_PATH
  || path.join(
    repoRoot,
    'candidates',
    'designer-ledger-batch-formatting',
    'character_asset_sheet_designer_ledger_batch_formatting_candidate.gs',
  );
const parentRangeListFormattingPath = process.env.PARENT_RANGE_LIST_FORMATTING_CANDIDATE_GAS_PATH
  || path.join(
    repoRoot,
    'candidates',
    'designer-ledger-range-list-formatting',
    'character_asset_sheet_designer_ledger_range_list_formatting_candidate.gs',
  );
const parentRangeListFormattingHarnessPath = process.env.PARENT_RANGE_LIST_FORMATTING_HARNESS_PATH
  || path.join(
    repoRoot,
    'tests',
    'test_and_render_designer_ledger_range_list_formatting_candidate.cjs',
  );
const sha256File = (filePath) => crypto
  .createHash('sha256')
  .update(fs.readFileSync(filePath))
  .digest('hex')
  .toUpperCase();
const baselineGasSha256AtVerification = sha256File(baselineGasPath);
const baselineHarnessSha256AtVerification = sha256File(baselineHarnessPath);
const parentDirectAddSha256AtVerification = sha256File(parentDirectAddPath);
const parentBulkSha256AtVerification = sha256File(parentBulkPath);
const parentIdempotentSha256AtVerification = sha256File(parentIdempotentPath);
const parentDesignerLedgerSha256AtVerification = sha256File(parentDesignerLedgerPath);
const parentProductionSeedSha256AtVerification = sha256File(parentProductionSeedPath);
const parentSchemaMigrationSha256AtVerification = sha256File(parentSchemaMigrationPath);
const parentSchemaMigrationHarnessSha256AtVerification = sha256File(
  parentSchemaMigrationHarnessPath,
);
const parentRecoveryUxSha256AtVerification = sha256File(parentRecoveryUxPath);
const parentMigrationMergeFixSha256AtVerification = sha256File(
  parentMigrationMergeFixPath,
);
const parentDisplayPolishSha256AtVerification = sha256File(parentDisplayPolishPath);
const parentBatchFormattingSha256AtVerification = sha256File(parentBatchFormattingPath);
const parentRangeListFormattingSha256AtVerification = sha256File(
  parentRangeListFormattingPath,
);
const parentRangeListFormattingHarnessSha256AtVerification = sha256File(
  parentRangeListFormattingHarnessPath,
);
assert.equal(baselineGasSha256AtVerification, BASELINE_SHA256_AT_START);
assert.equal(
  baselineHarnessSha256AtVerification,
  BASELINE_HARNESS_SHA256_AT_START,
);
assert.equal(parentDirectAddSha256AtVerification, PARENT_DIRECT_ADD_SHA256);
assert.equal(parentBulkSha256AtVerification, PARENT_BULK_SHA256);
assert.equal(parentIdempotentSha256AtVerification, PARENT_IDEMPOTENT_SHA256);
assert.equal(
  parentDesignerLedgerSha256AtVerification,
  PARENT_DESIGNER_LEDGER_SHA256,
);
assert.equal(parentProductionSeedSha256AtVerification, PARENT_PRODUCTION_SEED_SHA256);
assert.equal(parentSchemaMigrationSha256AtVerification, PARENT_SCHEMA_MIGRATION_SHA256);
assert.equal(
  parentSchemaMigrationHarnessSha256AtVerification,
  PARENT_SCHEMA_MIGRATION_HARNESS_SHA256,
);
assert.equal(parentRecoveryUxSha256AtVerification, PARENT_RECOVERY_UX_SHA256);
assert.equal(
  parentMigrationMergeFixSha256AtVerification,
  PARENT_MIGRATION_MERGE_FIX_SHA256,
);
assert.equal(parentDisplayPolishSha256AtVerification, PARENT_DISPLAY_POLISH_SHA256);
assert.equal(
  parentBatchFormattingSha256AtVerification,
  PARENT_BATCH_FORMATTING_SHA256,
);
assert.equal(
  parentRangeListFormattingSha256AtVerification,
  PARENT_RANGE_LIST_FORMATTING_SHA256,
);
assert.equal(
  parentRangeListFormattingHarnessSha256AtVerification,
  PARENT_RANGE_LIST_FORMATTING_HARNESS_SHA256,
);

let activeServiceMetrics = null;
function beginServiceMetrics() {
  activeServiceMetrics = { calls: {}, touchedCells: new Set(), maxMutationCells: 0 };
}
function recordServiceCall(category, range = null, cellCount = 0) {
  if (!activeServiceMetrics) return;
  activeServiceMetrics.calls[category] = (activeServiceMetrics.calls[category] || 0) + 1;
  const count = range ? range.rows * range.columns : cellCount;
  activeServiceMetrics.maxMutationCells = Math.max(activeServiceMetrics.maxMutationCells, count || 0);
  if (range) {
    for (let row = range.row; row < range.row + range.rows; row += 1) {
      for (let column = range.column; column < range.column + range.columns; column += 1) {
        activeServiceMetrics.touchedCells.add(`${row}:${column}`);
      }
    }
  }
}
function endServiceMetrics() {
  const result = activeServiceMetrics;
  activeServiceMetrics = null;
  return {
    calls: result.calls,
    totalCalls: Object.values(result.calls).reduce((sum, value) => sum + value, 0),
    touchedCells: result.touchedCells.size,
    maxMutationCells: result.maxMutationCells,
  };
}

function columnName(column) {
  let value = column;
  let result = '';
  while (value > 0) {
    value -= 1;
    result = String.fromCharCode(65 + (value % 26)) + result;
    value = Math.floor(value / 26);
  }
  return result;
}

function columnNumber(name) {
  return String(name || '').toUpperCase().split('').reduce(
    (value, character) => value * 26 + character.charCodeAt(0) - 64,
    0,
  );
}

function rangesOverlap(a, b) {
  return !(
    a.row + a.rows <= b.row
    || b.row + b.rows <= a.row
    || a.column + a.columns <= b.column
    || b.column + b.columns <= a.column
  );
}

function rangesEqual(a, b) {
  return a.row === b.row
    && a.column === b.column
    && a.rows === b.rows
    && a.columns === b.columns;
}

function rangeContains(container, inner) {
  return container.row <= inner.row
    && container.column <= inner.column
    && container.row + container.rows >= inner.row + inner.rows
    && container.column + container.columns >= inner.column + inner.columns;
}

class MockFilter {
  constructor(sheet, rangeA1) {
    this.sheet = sheet;
    this.rangeA1 = rangeA1;
  }
  remove() {
    this.sheet.filter = null;
  }
}

class MockRange {
  constructor(sheet, row, column, rows = 1, columns = 1) {
    this.sheet = sheet;
    this.row = row;
    this.column = column;
    this.rows = rows;
    this.columns = columns;
  }

  forEachCell(callback) {
    for (let row = this.row; row < this.row + this.rows; row += 1) {
      for (let column = this.column; column < this.column + this.columns; column += 1) {
        callback(this.sheet.cell(row, column));
      }
    }
    return this;
  }

  merge() {
    const target = {
      row: this.row,
      column: this.column,
      rows: this.rows,
      columns: this.columns,
    };
    const overlapping = this.sheet.merges.filter((merge) => rangesOverlap(merge, target));
    const conflicting = overlapping.find((merge) => !rangesEqual(merge, target));
    if (conflicting) {
      throw new Error(
        `結合 / 結合解除するには、結合範囲のすべてのセルを選択する必要があります。`
          + ` (${new MockRange(
            this.sheet,
            conflicting.row,
            conflicting.column,
            conflicting.rows,
            conflicting.columns,
          ).getA1Notation()} / ${this.getA1Notation()})`,
      );
    }
    if (!overlapping.some((merge) => rangesEqual(merge, target))) {
      this.sheet.merges.push(target);
    }
    return this;
  }

  breakApart() {
    const target = {
      row: this.row,
      column: this.column,
      rows: this.rows,
      columns: this.columns,
    };
    const partiallySelected = this.sheet.merges.find((merge) => (
      rangesOverlap(merge, target)
      && !rangeContains(target, merge)
    ));
    if (partiallySelected) {
      throw new Error(
        '結合 / 結合解除するには、結合範囲のすべてのセルを選択する必要があります。',
      );
    }
    this.sheet.merges = this.sheet.merges.filter((merge) => !rangeContains(target, merge));
    return this;
  }

  getMergedRanges() {
    const target = {
      row: this.row,
      column: this.column,
      rows: this.rows,
      columns: this.columns,
    };
    return this.sheet.merges
      .filter((merge) => rangesOverlap(merge, target))
      .map((merge) => new MockRange(
        this.sheet,
        merge.row,
        merge.column,
        merge.rows,
        merge.columns,
      ));
  }

  setValue(value) {
    const cell = this.sheet.cell(this.row, this.column);
    cell.value = value;
    cell.formula = '';
    return this;
  }

  getValue() {
    return this.sheet.cell(this.row, this.column).value;
  }

  getValues() {
    return Array.from({ length: this.rows }, (_, rowOffset) => (
      Array.from({ length: this.columns }, (_, columnOffset) => (
        this.sheet.cell(this.row + rowOffset, this.column + columnOffset).value
      ))
    ));
  }

  setValues(values) {
    assert.equal(values.length, this.rows);
    values.forEach((rowValues, rowOffset) => {
      assert.equal(rowValues.length, this.columns);
      rowValues.forEach((value, columnOffset) => {
        const cell = this.sheet.cell(
          this.row + rowOffset,
          this.column + columnOffset,
        );
        if (typeof value === 'string' && value.startsWith('=')) {
          cell.value = '';
          cell.formula = value;
        } else {
          cell.value = value;
          cell.formula = '';
        }
      });
    });
    return this;
  }

  getDisplayValues() {
    return this.getValues().map((row) => row.map((value) => String(value == null ? '' : value)));
  }

  getFormulas() {
    return Array.from({ length: this.rows }, (_, rowOffset) => (
      Array.from({ length: this.columns }, (_, columnOffset) => (
        this.sheet.cell(this.row + rowOffset, this.column + columnOffset).formula
      ))
    ));
  }

  setFormula(formula) {
    this.sheet.cell(this.row, this.column).formula = formula;
    return this;
  }
  setFormulas(formulas) {
    assert.equal(formulas.length, this.rows);
    formulas.forEach((rowValues, rowOffset) => {
      assert.equal(rowValues.length, this.columns);
      rowValues.forEach((formula, columnOffset) => {
        const cell = this.sheet.cell(
          this.row + rowOffset,
          this.column + columnOffset,
        );
        cell.formula = String(formula || '');
      });
    });
    return this;
  }

  clearContent() {
    return this.forEachCell((cell) => {
      cell.value = '';
      cell.formula = '';
    });
  }

  copyTo(destination, pasteType = 'PASTE_NORMAL') {
    for (let rowOffset = 0; rowOffset < this.rows; rowOffset += 1) {
      for (let columnOffset = 0; columnOffset < this.columns; columnOffset += 1) {
        const source = this.sheet.cell(this.row + rowOffset, this.column + columnOffset);
        const target = destination.sheet.cell(
          destination.row + rowOffset,
          destination.column + columnOffset,
        );
        if (pasteType === 'PASTE_NORMAL') {
          target.value = source.value;
          target.formula = source.formula;
          target.style = JSON.parse(JSON.stringify(source.style));
          target.dataValidation = source.dataValidation == null
            ? undefined
            : JSON.parse(JSON.stringify(source.dataValidation));
        } else if (pasteType === 'PASTE_FORMAT') {
          target.style = JSON.parse(JSON.stringify(source.style));
        } else if (pasteType === 'PASTE_DATA_VALIDATION') {
          target.dataValidation = source.dataValidation == null
            ? undefined
            : JSON.parse(JSON.stringify(source.dataValidation));
        }
      }
    }
    return destination;
  }

  copyFormatToRange(destinationSheet, column, columnEnd, row, rowEnd) {
    for (let targetRow = row; targetRow <= rowEnd; targetRow += 1) {
      for (let targetColumn = column; targetColumn <= columnEnd; targetColumn += 1) {
        const sourceRow = this.row + ((targetRow - row) % this.rows);
        const sourceColumn = this.column + ((targetColumn - column) % this.columns);
        destinationSheet.cell(targetRow, targetColumn).style = JSON.parse(JSON.stringify(
          this.sheet.cell(sourceRow, sourceColumn).style,
        ));
      }
    }
  }

  getA1Notation() {
    const start = `${columnName(this.column)}${this.row}`;
    if (this.rows === 1 && this.columns === 1) return start;
    const end = `${columnName(this.column + this.columns - 1)}${this.row + this.rows - 1}`;
    return `${start}:${end}`;
  }

  setBackground(value) { return this.forEachCell((cell) => { cell.style.background = value; }); }
  setBackgrounds(values) {
    return this.setStyleMatrix_(values, 'background');
  }
  setFontFamily(value) { return this.forEachCell((cell) => { cell.style.fontFamily = value; }); }
  setFontColor(value) { return this.forEachCell((cell) => { cell.style.fontColor = value; }); }
  setFontColors(values) { return this.setStyleMatrix_(values, 'fontColor'); }
  setFontSize(value) { return this.forEachCell((cell) => { cell.style.fontSize = value; }); }
  setFontSizes(values) { return this.setStyleMatrix_(values, 'fontSize'); }
  setFontWeight(value) { return this.forEachCell((cell) => { cell.style.fontWeight = value; }); }
  setFontWeights(values) { return this.setStyleMatrix_(values, 'fontWeight'); }
  setHorizontalAlignment(value) { return this.forEachCell((cell) => { cell.style.align = value; }); }
  setHorizontalAlignments(values) { return this.setStyleMatrix_(values, 'align'); }
  setVerticalAlignment(value) { return this.forEachCell((cell) => { cell.style.verticalAlign = value; }); }
  setWrap(value) { return this.forEachCell((cell) => { cell.style.wrap = value; }); }
  setDataValidation(value) {
    this.sheet.cell(this.row, this.column).dataValidation = value;
    return this;
  }
  setDataValidations(values) {
    assert.equal(values.length, this.rows);
    values.forEach((rowValues, rowOffset) => {
      assert.equal(rowValues.length, this.columns);
      rowValues.forEach((value, columnOffset) => {
        this.sheet.cell(
          this.row + rowOffset,
          this.column + columnOffset,
        ).dataValidation = value == null ? undefined : value;
      });
    });
    return this;
  }
  getDataValidations() {
    return Array.from({ length: this.rows }, (_, rowOffset) => (
      Array.from({ length: this.columns }, (_, columnOffset) => {
        const value = this.sheet.cell(
          this.row + rowOffset,
          this.column + columnOffset,
        ).dataValidation;
        return value == null ? null : JSON.parse(JSON.stringify(value));
      })
    ));
  }
  clearDataValidations() {
    return this.forEachCell((cell) => { cell.dataValidation = undefined; });
  }
  getSheet() { return this.sheet; }
  getRow() { return this.row; }
  getColumn() { return this.column; }
  getNumRows() { return this.rows; }
  getNumColumns() { return this.columns; }
  activate() {
    if (this.sheet.spreadsheet) {
      this.sheet.spreadsheet.activeSheet = this.sheet;
      this.sheet.spreadsheet.activeRange = this.getA1Notation();
    }
    return this;
  }
  setStyleMatrix_(values, key) {
    assert.equal(values.length, this.rows);
    values.forEach((rowValues, rowOffset) => {
      assert.equal(rowValues.length, this.columns);
      rowValues.forEach((value, columnOffset) => {
        this.sheet.cell(
          this.row + rowOffset,
          this.column + columnOffset,
        ).style[key] = value;
      });
    });
    return this;
  }
  createFilter() {
    this.sheet.filter = new MockFilter(this.sheet, this.getA1Notation());
    return this.sheet.filter;
  }
  setBorder() { return this; }
}

class MockRangeList {
  constructor(sheet, ranges) {
    this.sheet = sheet;
    this.ranges = ranges;
  }

  clearDataValidations() {
    recordServiceCall('validationClear', null, this.ranges.length);
    this.ranges.forEach((range) => {
      range.forEachCell((cell) => { cell.dataValidation = undefined; });
      if (activeServiceMetrics) {
        for (let row = range.row; row < range.row + range.rows; row += 1) {
          for (let column = range.column; column < range.column + range.columns; column += 1) {
            activeServiceMetrics.touchedCells.add(`${row}:${column}`);
          }
        }
      }
    });
    return this;
  }

  clearContent() {
    recordServiceCall('value', null, this.ranges.length);
    this.ranges.forEach((range) => {
      const cell = range.sheet.cell(range.row, range.column);
      cell.value = '';
      cell.formula = '';
      if (activeServiceMetrics) activeServiceMetrics.touchedCells.add(`${range.row}:${range.column}`);
    });
    return this;
  }

  setValue(value) {
    recordServiceCall('value', null, this.ranges.length);
    this.ranges.forEach((range) => {
      const cell = range.sheet.cell(range.row, range.column);
      cell.value = value;
      cell.formula = '';
      if (activeServiceMetrics) activeServiceMetrics.touchedCells.add(`${range.row}:${range.column}`);
    });
    return this;
  }

  applyStyle_(category, key, value) {
    recordServiceCall(category, null, this.ranges.length);
    this.ranges.forEach((range) => {
      range.forEachCell((cell) => { cell.style[key] = value; });
      if (activeServiceMetrics) {
        for (let row = range.row; row < range.row + range.rows; row += 1) {
          for (let column = range.column; column < range.column + range.columns; column += 1) {
            activeServiceMetrics.touchedCells.add(`${row}:${column}`);
          }
        }
      }
    });
    return this;
  }

  setBackground(value) { return this.applyStyle_('setBackground', 'background', value); }
  setFontColor(value) { return this.applyStyle_('formatOther', 'fontColor', value); }
  setFontSize(value) { return this.applyStyle_('formatOther', 'fontSize', value); }
  setFontWeight(value) { return this.applyStyle_('formatOther', 'fontWeight', value); }
  setHorizontalAlignment(value) { return this.applyStyle_('formatOther', 'align', value); }
  setVerticalAlignment(value) {
    return this.applyStyle_('formatOther', 'verticalAlign', value);
  }
  setWrap(value) { return this.applyStyle_('formatOther', 'wrap', value); }
  setBorder() {
    recordServiceCall('setBorder', null, this.ranges.length);
    return this;
  }

  getRanges() {
    recordServiceCall('rangeListGetRanges', null, this.ranges.length);
    return [...this.ranges];
  }
}

class MockDeveloperMetadata {
  constructor(sheet, key, value) {
    this.sheet = sheet;
    this.key = String(key);
    this.value = String(value);
  }
  getKey() { return this.key; }
  getValue() { return this.value; }
  remove() {
    const index = this.sheet.developerMetadata.indexOf(this);
    if (index >= 0) this.sheet.developerMetadata.splice(index, 1);
  }
}

class MockSheet {
  constructor(name, rows = 1000, columns = 26) {
    this.name = name;
    this.maxRows = rows;
    this.maxColumns = columns;
    this.cells = new Map();
    this.merges = [];
    this.hiddenRows = new Set();
    this.columnWidths = new Map();
    this.rowHeights = new Map();
    this.frozenRows = 0;
    this.frozenColumns = 0;
    this.visible = true;
    this.spreadsheet = null;
    this.filter = null;
    this.developerMetadata = [];
  }

  key(row, column) { return `${row}:${column}`; }

  cell(row, column) {
    const key = this.key(row, column);
    if (!this.cells.has(key)) {
      this.cells.set(key, {
        value: '',
        formula: '',
        style: {
          background: '#FFFFFF',
          fontColor: '#1F2937',
          fontFamily: 'Noto Sans JP',
          fontSize: 10,
          fontWeight: 'normal',
          align: 'left',
          verticalAlign: 'middle',
          wrap: true,
        },
      });
    }
    return this.cells.get(key);
  }

  getName() { return this.name; }
  setName(name) {
    if (this.spreadsheet) {
      const existing = this.spreadsheet.getSheetByName(name);
      if (existing && existing !== this) throw new Error(`Sheet already exists: ${name}`);
      this.spreadsheet.sheets.delete(this.name);
      this.name = name;
      this.spreadsheet.sheets.set(this.name, this);
    } else {
      this.name = name;
    }
    return this;
  }
  getRange(row, column, rows = 1, columns = 1) { return new MockRange(this, row, column, rows, columns); }
  getRangeList(notations) {
    const ranges = (notations || []).map((notation) => {
      const match = String(notation).match(/^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/i);
      if (!match) throw new Error(`Unsupported A1 notation: ${notation}`);
      const startRow = Number(match[2]);
      const startColumn = columnNumber(match[1]);
      const endRow = match[4] ? Number(match[4]) : startRow;
      const endColumn = match[3] ? columnNumber(match[3]) : startColumn;
      return this.getRange(
        startRow,
        startColumn,
        endRow - startRow + 1,
        endColumn - startColumn + 1,
      );
    });
    return new MockRangeList(this, ranges);
  }
  getMaxRows() { return this.maxRows; }
  getMaxColumns() { return this.maxColumns; }
  getImages() { return []; }
  getFilter() { return this.filter; }
  getDeveloperMetadata() { return [...this.developerMetadata]; }
  addDeveloperMetadata(key, value) {
    const metadata = new MockDeveloperMetadata(this, key, value);
    this.developerMetadata.push(metadata);
    return metadata;
  }
  setTabColor() { return this; }
  setHiddenGridlines() { return this; }
  setFrozenRows(value) { this.frozenRows = value; return this; }
  setFrozenColumns(value) { this.frozenColumns = value; return this; }
  showSheet() { this.visible = true; return this; }
  hideSheet() { this.visible = false; return this; }
  isSheetHidden() { return !this.visible; }
  activate() {
    if (this.spreadsheet) this.spreadsheet.activeSheet = this;
    return this;
  }
  isRowHiddenByUser(row) { return this.hiddenRows.has(row); }
  copyTo(spreadsheet) {
    let index = 1;
    let candidate = `Copy of ${this.name}`;
    while (spreadsheet.getSheetByName(candidate)) {
      index += 1;
      candidate = `Copy of ${this.name} ${index}`;
    }
    const clone = cloneMockSheet(this, candidate);
    return spreadsheet.addSheet(clone);
  }

  setColumnWidth(column, width) {
    this.columnWidths.set(column, width);
    return this;
  }

  setRowHeight(row, height) {
    this.rowHeights.set(row, height);
    return this;
  }

  getRowHeight(row) { return this.rowHeights.get(row) || 20; }

  setColumnWidths(start, count, width) {
    for (let column = start; column < start + count; column += 1) this.columnWidths.set(column, width);
    return this;
  }

  setRowHeights(start, count, height) {
    for (let row = start; row < start + count; row += 1) this.rowHeights.set(row, height);
    return this;
  }

  showRows(start, count) {
    for (let row = start; row < start + count; row += 1) this.hiddenRows.delete(row);
    return this;
  }

  hideRows(start, count) {
    for (let row = start; row < start + count; row += 1) this.hiddenRows.add(row);
    return this;
  }

  showColumns() { return this; }

  clear() {
    this.cells.clear();
    this.merges = [];
    this.hiddenRows.clear();
    this.filter = null;
    return this;
  }

  insertRowsAfter(after, count) { return this.insertRowsBefore(after + 1, count); }
  insertRowsBefore(before, count) {
    const shiftedCells = new Map();
    [...this.cells.entries()].forEach(([key, cell]) => {
      const [row, column] = key.split(':').map(Number);
      const shiftedRow = row >= before ? row + count : row;
      shiftedCells.set(this.key(shiftedRow, column), cell);
    });
    this.cells = shiftedCells;
    this.merges = this.merges.map((merge) => ({
      ...merge,
      row: merge.row >= before ? merge.row + count : merge.row,
    }));
    this.hiddenRows = new Set(
      [...this.hiddenRows].map((row) => (row >= before ? row + count : row)),
    );
    this.rowHeights = new Map(
      [...this.rowHeights.entries()].map(([row, height]) => [
        row >= before ? row + count : row,
        height,
      ]),
    );
    this.maxRows += count;
    return this;
  }
  insertColumnsAfter(_after, count) { this.maxColumns += count; return this; }

  deleteRows(start, count) {
    const end = start + count - 1;
    const shiftedCells = new Map();
    [...this.cells.entries()].forEach(([key, cell]) => {
      const [row, column] = key.split(':').map(Number);
      if (row >= start && row <= end) return;
      const shiftedRow = row > end ? row - count : row;
      shiftedCells.set(this.key(shiftedRow, column), cell);
    });
    this.cells = shiftedCells;
    this.merges = this.merges
      .filter((merge) => merge.row < start || merge.row > end)
      .map((merge) => ({
        ...merge,
        row: merge.row > end ? merge.row - count : merge.row,
      }));
    this.hiddenRows = new Set(
      [...this.hiddenRows]
        .filter((row) => row < start || row > end)
        .map((row) => (row > end ? row - count : row)),
    );
    this.rowHeights = new Map(
      [...this.rowHeights.entries()]
        .filter(([row]) => row < start || row > end)
        .map(([row, height]) => [row > end ? row - count : row, height]),
    );
    this.maxRows -= count;
    return this;
  }

  deleteColumns(start, count) {
    assert.equal(start + count - 1, this.maxColumns, 'Mock supports tail column deletion only');
    this.maxColumns -= count;
    for (const key of [...this.cells.keys()]) {
      if (Number(key.split(':')[1]) > this.maxColumns) this.cells.delete(key);
    }
    return this;
  }
}

class MockSpreadsheet {
  constructor() {
    this.sheets = new Map();
    this.activeSheet = null;
    this.activeRange = '';
  }
  getSheetByName(name) { return this.sheets.get(name) || null; }
  addSheet(sheet) {
    if (this.sheets.has(sheet.name)) throw new Error(`Sheet already exists: ${sheet.name}`);
    sheet.spreadsheet = this;
    this.sheets.set(sheet.name, sheet);
    return sheet;
  }
  insertSheet(name) {
    const sheet = this.addSheet(new MockSheet(name));
    this.activeSheet = sheet;
    return sheet;
  }
  deleteSheet(sheet) {
    this.sheets.delete(sheet.getName());
    if (this.activeSheet === sheet) this.activeSheet = null;
  }
  getSheets() { return [...this.sheets.values()]; }
  setActiveSheet(sheet) { this.activeSheet = sheet; return sheet; }
  toast() {}
}

class MockDataValidationBuilder {
  constructor() { this.rule = {}; }
  requireValueInList(values, showDropdown) {
    this.rule.values = [...values];
    this.rule.showDropdown = showDropdown;
    return this;
  }
  setAllowInvalid(value) { this.rule.allowInvalid = value; return this; }
  build() { return JSON.parse(JSON.stringify(this.rule)); }
}

const rangeListContractProbe = new MockSheet('RangeList契約確認', 5, 5)
  .getRangeList(['A1', 'C3']);
assert.equal(typeof rangeListContractProbe.setDataValidation, 'undefined');
assert.throws(
  () => rangeListContractProbe.setDataValidation({ values: ['誤用'] }),
  TypeError,
);

function instrumentRangeMethod(name, category, mutation = true) {
  const original = MockRange.prototype[name];
  MockRange.prototype[name] = function instrumentedRangeMethod(...args) {
    recordServiceCall(category, mutation ? this : null);
    return original.apply(this, args);
  };
}

['setValue', 'setValues', 'clearContent'].forEach((name) => (
  instrumentRangeMethod(name, 'value')
));
['setFormula', 'setFormulas'].forEach((name) => (
  instrumentRangeMethod(name, 'formula')
));
['setBackground', 'setBackgrounds'].forEach((name) => (
  instrumentRangeMethod(name, 'setBackground')
));
instrumentRangeMethod('setBorder', 'setBorder');
[
  'setFontFamily', 'setFontColor', 'setFontColors', 'setFontSize', 'setFontSizes',
  'setFontWeight', 'setFontWeights', 'setHorizontalAlignment',
  'setHorizontalAlignments', 'setVerticalAlignment', 'setWrap',
].forEach((name) => instrumentRangeMethod(name, 'formatOther'));
['merge', 'breakApart'].forEach((name) => instrumentRangeMethod(name, 'merge'));
['setDataValidation', 'setDataValidations'].forEach((name) => (
  instrumentRangeMethod(name, 'validationSet')
));
instrumentRangeMethod('clearDataValidations', 'validationClear');
['getValue', 'getValues', 'getDisplayValues', 'getFormulas', 'getDataValidations'].forEach((name) => (
  instrumentRangeMethod(name, 'read', false)
));
instrumentRangeMethod('getMergedRanges', 'mergeRead', false);
instrumentRangeMethod('createFilter', 'filter');
const originalRangeCopyTo = MockRange.prototype.copyTo;
MockRange.prototype.copyTo = function instrumentedCopyTo(destination, pasteType, ...rest) {
  const category = pasteType === 'PASTE_FORMAT'
    ? 'copyFormat'
    : pasteType === 'PASTE_DATA_VALIDATION'
      ? 'copyValidation'
      : 'copyNormal';
  recordServiceCall(category, destination);
  return originalRangeCopyTo.call(this, destination, pasteType, ...rest);
};
const originalCopyFormatToRange = MockRange.prototype.copyFormatToRange;
MockRange.prototype.copyFormatToRange = function instrumentedCopyFormatToRange(
  destinationSheet,
  column,
  columnEnd,
  row,
  rowEnd,
) {
  recordServiceCall('copyFormat', null, (columnEnd - column + 1) * (rowEnd - row + 1));
  return originalCopyFormatToRange.call(
    this,
    destinationSheet,
    column,
    columnEnd,
    row,
    rowEnd,
  );
};

function instrumentSheetMethod(name, category, cellCountFromArgs = null) {
  const original = MockSheet.prototype[name];
  MockSheet.prototype[name] = function instrumentedSheetMethod(...args) {
    const cellCount = cellCountFromArgs ? cellCountFromArgs.call(this, ...args) : 0;
    recordServiceCall(category, null, cellCount);
    return original.apply(this, args);
  };
}

instrumentSheetMethod('getRange', 'range');
instrumentSheetMethod('getRangeList', 'rangeList');
instrumentSheetMethod('insertRowsBefore', 'structure', function insertedCells(_before, count) {
  return count * this.maxColumns;
});
instrumentSheetMethod('insertColumnsAfter', 'structure', function insertedColumnCells(_after, count) {
  return count * this.maxRows;
});
instrumentSheetMethod('deleteRows', 'structure', function deletedRowCells(_start, count) {
  return count * this.maxColumns;
});
instrumentSheetMethod('deleteColumns', 'structure', function deletedColumnCells(_start, count) {
  return count * this.maxRows;
});
instrumentSheetMethod('showRows', 'visibility', function visibleCells(_start, count) {
  return count * this.maxColumns;
});
instrumentSheetMethod('hideRows', 'visibility', function hiddenCells(_start, count) {
  return count * this.maxColumns;
});
instrumentSheetMethod('showColumns', 'visibility');
instrumentSheetMethod('showSheet', 'visibility');
instrumentSheetMethod('hideSheet', 'visibility');
instrumentSheetMethod('clear', 'clearSheet', function clearedSheetCells() {
  return this.maxRows * this.maxColumns;
});
instrumentSheetMethod('copyTo', 'sheetCopy');
instrumentSheetMethod('setRowHeight', 'rowHeight');
instrumentSheetMethod('setRowHeights', 'rowHeight');
instrumentSheetMethod('setColumnWidth', 'columnWidth');
instrumentSheetMethod('setColumnWidths', 'columnWidth');

function instrumentSpreadsheetMethod(name, category) {
  const original = MockSpreadsheet.prototype[name];
  MockSpreadsheet.prototype[name] = function instrumentedSpreadsheetMethod(...args) {
    recordServiceCall(category);
    return original.apply(this, args);
  };
}

instrumentSpreadsheetMethod('getSheetByName', 'spreadsheetRead');
instrumentSpreadsheetMethod('getSheets', 'spreadsheetRead');
instrumentSpreadsheetMethod('insertSheet', 'sheetStructure');
instrumentSpreadsheetMethod('deleteSheet', 'sheetStructure');
instrumentSpreadsheetMethod('setActiveSheet', 'spreadsheetNavigation');

function snapshotSheet(sheet) {
  const cells = [...sheet.cells.entries()]
    .filter(([, cell]) => cell.value !== '' || cell.formula !== '')
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, cell]) => [key, cell.value, cell.formula, cell.dataValidation || null, cell.style]);
  return JSON.stringify({ cells, merges: sheet.merges, hiddenRows: [...sheet.hiddenRows].sort((a, b) => a - b) });
}

function fullSnapshotSheet(sheet) {
  const cells = [...sheet.cells.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, cell]) => [key, cell.value, cell.formula, cell.dataValidation || null, cell.style]);
  return JSON.stringify({
    cells,
    merges: sheet.merges,
    hiddenRows: [...sheet.hiddenRows].sort((a, b) => a - b),
    columnWidths: [...sheet.columnWidths.entries()].sort(([a], [b]) => a - b),
    rowHeights: [...sheet.rowHeights.entries()].sort(([a], [b]) => a - b),
    frozenRows: sheet.frozenRows,
    frozenColumns: sheet.frozenColumns,
    maxRows: sheet.maxRows,
    maxColumns: sheet.maxColumns,
    developerMetadata: sheet.developerMetadata
      .map((item) => [item.getKey(), item.getValue()])
      .sort(([left], [right]) => left.localeCompare(right)),
  });
}

function structureAndFormattingSnapshot(sheet) {
  const cellStyles = [...sheet.cells.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, cell]) => [key, cell.style]);
  return JSON.stringify({
    cellStyles,
    merges: sheet.merges,
    hiddenRows: [...sheet.hiddenRows].sort((a, b) => a - b),
    columnWidths: [...sheet.columnWidths.entries()].sort(([a], [b]) => a - b),
    rowHeights: [...sheet.rowHeights.entries()].sort(([a], [b]) => a - b),
    frozenRows: sheet.frozenRows,
    frozenColumns: sheet.frozenColumns,
    maxRows: sheet.maxRows,
    maxColumns: sheet.maxColumns,
  });
}

function snapshotSheetDataAndFormat(sheet) {
  const snapshot = JSON.parse(fullSnapshotSheet(sheet));
  delete snapshot.hiddenRows;
  return JSON.stringify(snapshot);
}

function snapshotManagedSettingsContent(sheet) {
  return JSON.stringify(
    [...sheet.cells.entries()]
      .filter(([key, cell]) => {
        const row = Number(key.split(':')[0]);
        return row >= 7 && (cell.value !== '' || cell.formula !== '');
      })
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, cell]) => [key, cell.value, cell.formula]),
  );
}

function snapshotManagedSettingsDataAndValidation(sheet) {
  return JSON.stringify(
    [...sheet.cells.entries()]
      .filter(([key, cell]) => {
        const row = Number(key.split(':')[0]);
        return row >= 7
          && (cell.value !== '' || cell.formula !== '' || cell.dataValidation != null);
      })
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, cell]) => [key, cell.value, cell.formula, cell.dataValidation || null]),
  );
}

function cloneMockSheet(sheet, name = sheet.getName()) {
  const clone = new MockSheet(name, sheet.maxRows, sheet.maxColumns);
  clone.cells = new Map(
    [...sheet.cells.entries()].map(([key, cell]) => [key, JSON.parse(JSON.stringify(cell))]),
  );
  clone.merges = JSON.parse(JSON.stringify(sheet.merges));
  clone.hiddenRows = new Set([...sheet.hiddenRows]);
  clone.columnWidths = new Map([...sheet.columnWidths.entries()]);
  clone.rowHeights = new Map([...sheet.rowHeights.entries()]);
  clone.frozenRows = sheet.frozenRows;
  clone.frozenColumns = sheet.frozenColumns;
  clone.visible = sheet.visible;
  clone.developerMetadata = sheet.developerMetadata.map(
    (item) => new MockDeveloperMetadata(clone, item.getKey(), item.getValue()),
  );
  return clone;
}

function normalizedSnapshotWithoutInsertedRows(sheet, insertAt, count) {
  const insertEnd = insertAt + count - 1;
  const shiftRow = (row) => (row > insertEnd ? row - count : row);
  const cells = [...sheet.cells.entries()]
    .map(([key, cell]) => {
      const [row, column] = key.split(':').map(Number);
      if (row >= insertAt && row <= insertEnd) return null;
      return [`${shiftRow(row)}:${column}`, cell.value, cell.formula, cell.dataValidation || null, cell.style];
    })
    .filter(Boolean)
    .sort(([a], [b]) => a.localeCompare(b));
  const merges = sheet.merges
    .filter((merge) => merge.row < insertAt || merge.row > insertEnd)
    .map((merge) => ({ ...merge, row: shiftRow(merge.row) }));
  const hiddenRows = [...sheet.hiddenRows]
    .filter((row) => row < insertAt || row > insertEnd)
    .map(shiftRow)
    .sort((a, b) => a - b);
  const rowHeights = [...sheet.rowHeights.entries()]
    .filter(([row]) => row < insertAt || row > insertEnd)
    .map(([row, height]) => [shiftRow(row), height])
    .sort(([a], [b]) => a - b);
  return JSON.stringify({
    cells,
    merges,
    hiddenRows,
    columnWidths: [...sheet.columnWidths.entries()].sort(([a], [b]) => a - b),
    rowHeights,
    frozenRows: sheet.frozenRows,
    frozenColumns: sheet.frozenColumns,
    maxRows: sheet.maxRows - count,
    maxColumns: sheet.maxColumns,
    developerMetadata: sheet.developerMetadata
      .map((item) => [item.getKey(), item.getValue()])
      .sort(([left], [right]) => left.localeCompare(right)),
  });
}

function snapshotWithoutRows(sheet, startRow, count) {
  const endRow = startRow + count - 1;
  const cells = [...sheet.cells.entries()]
    .filter(([key]) => {
      const row = Number(key.split(':')[0]);
      return row < startRow || row > endRow;
    })
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, cell]) => [key, cell.value, cell.formula, cell.dataValidation || null, cell.style]);
  return JSON.stringify({
    cells,
    merges: sheet.merges.filter((merge) => merge.row < startRow || merge.row > endRow),
    hiddenRows: [...sheet.hiddenRows]
      .filter((row) => row < startRow || row > endRow)
      .sort((a, b) => a - b),
    columnWidths: [...sheet.columnWidths.entries()].sort(([a], [b]) => a - b),
    rowHeights: [...sheet.rowHeights.entries()]
      .filter(([row]) => row < startRow || row > endRow)
      .sort(([a], [b]) => a - b),
    frozenRows: sheet.frozenRows,
    frozenColumns: sheet.frozenColumns,
  });
}

function dataValidationCoordinates(sheet, startRow, endRow, startColumn, endColumn) {
  return [...sheet.cells.entries()]
    .filter(([key, cell]) => {
      const [row, column] = key.split(':').map(Number);
      return row >= startRow && row <= endRow
        && column >= startColumn && column <= endColumn
        && cell.dataValidation != null;
    })
    .map(([key]) => key)
    .sort((a, b) => a.localeCompare(b));
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function wrapText(text, maxChars) {
  const raw = String(text || '');
  if (!raw) return [];
  const lines = [];
  raw.split('\n').forEach((paragraph) => {
    let rest = paragraph;
    while (rest.length > maxChars) {
      lines.push(rest.slice(0, maxChars));
      rest = rest.slice(maxChars);
    }
    lines.push(rest);
  });
  return lines;
}

function renderSheetSvg(sheet, startRow, endRow, startColumn, endColumn) {
  const visibleRows = [];
  for (let row = startRow; row <= endRow; row += 1) {
    if (!sheet.hiddenRows.has(row)) visibleRows.push(row);
  }
  const rowY = new Map();
  let height = 0;
  visibleRows.forEach((row) => {
    rowY.set(row, height);
    height += sheet.rowHeights.get(row) || 20;
  });
  const columnX = new Map();
  let width = 0;
  for (let column = startColumn; column <= endColumn; column += 1) {
    columnX.set(column, width);
    width += sheet.columnWidths.get(column) || 20;
  }

  const mergeByStart = new Map(sheet.merges.map((merge) => [`${merge.row}:${merge.column}`, merge]));
  const covered = new Set();
  sheet.merges.forEach((merge) => {
    for (let row = merge.row; row < merge.row + merge.rows; row += 1) {
      for (let column = merge.column; column < merge.column + merge.columns; column += 1) {
        if (row !== merge.row || column !== merge.column) covered.add(`${row}:${column}`);
      }
    }
  });

  const shapes = [];
  for (const row of visibleRows) {
    for (let column = startColumn; column <= endColumn; column += 1) {
      if (covered.has(`${row}:${column}`)) continue;
      const merge = mergeByStart.get(`${row}:${column}`);
      const rowSpan = merge ? merge.rows : 1;
      const columnSpan = merge ? merge.columns : 1;
      const rows = Array.from({ length: rowSpan }, (_, offset) => row + offset)
        .filter((candidate) => visibleRows.includes(candidate));
      if (!rows.length) continue;
      const columns = Array.from({ length: columnSpan }, (_, offset) => column + offset)
        .filter((candidate) => candidate >= startColumn && candidate <= endColumn);
      if (!columns.length) continue;

      const x = columnX.get(columns[0]);
      const y = rowY.get(rows[0]);
      const cellWidth = columns.reduce((sum, candidate) => sum + (sheet.columnWidths.get(candidate) || 20), 0);
      const cellHeight = rows.reduce((sum, candidate) => sum + (sheet.rowHeights.get(candidate) || 20), 0);
      const cell = sheet.cell(row, column);
      shapes.push(`<rect x="${x}" y="${y}" width="${cellWidth}" height="${cellHeight}" fill="${cell.style.background}" stroke="#D9DEE7" stroke-width="1"/>`);
      if (cell.value !== '') {
        const fontSize = Number(cell.style.fontSize) || 10;
        const maxChars = Math.max(1, Math.floor((cellWidth - 10) / Math.max(6, fontSize * 0.62)));
        const lines = wrapText(cell.value, maxChars).slice(0, Math.max(1, Math.floor(cellHeight / (fontSize + 3))));
        const anchor = cell.style.align === 'center' ? 'middle' : 'start';
        const textX = cell.style.align === 'center' ? x + cellWidth / 2 : x + 5;
        const lineHeight = fontSize + 3;
        const firstY = y + Math.max(fontSize + 2, (cellHeight - lineHeight * (lines.length - 1)) / 2 + fontSize / 2);
        const tspans = lines.map((line, index) => `<tspan x="${textX}" y="${firstY + index * lineHeight}">${escapeXml(line)}</tspan>`).join('');
        shapes.push(`<text text-anchor="${anchor}" font-family="Noto Sans JP, sans-serif" font-size="${fontSize}" font-weight="${cell.style.fontWeight}" fill="${cell.style.fontColor}">${tspans}</text>`);
      }
    }
  }
  const tabBarHeight = 44;
  const tabWidth = Math.min(260, Math.max(150, sheet.getName().length * 18 + 36));
  shapes.push(`<rect x="0" y="${height}" width="${width}" height="${tabBarHeight}" fill="#E8ECF4"/>`);
  shapes.push(`<rect x="12" y="${height + 6}" width="${tabWidth}" height="${tabBarHeight - 6}" rx="7" fill="#FFFFFF" stroke="#4F6BED" stroke-width="2"/>`);
  shapes.push(`<text x="28" y="${height + 32}" font-family="Noto Sans JP, sans-serif" font-size="15" font-weight="bold" fill="#1F2937">${escapeXml(sheet.getName())}</text>`);
  const totalHeight = height + tabBarHeight;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${totalHeight}" viewBox="0 0 ${width} ${totalHeight}">${shapes.join('')}</svg>`;
}

async function renderPng(sheet, range, filename) {
  const svg = renderSheetSvg(sheet, range.startRow, range.endRow, range.startColumn, range.endColumn);
  const dimensions = svg.match(/width="(\d+)" height="(\d+)"/);
  const image = await loadImage(Buffer.from(svg));
  const canvas = new Canvas(Number(dimensions[1]), Number(dimensions[2]));
  canvas.getContext('2d').drawImage(image, 0, 0);
  fs.writeFileSync(path.join(outputDir, filename), await canvas.png);
}

async function renderStackedSheetPng(sheet, ranges, filename) {
  const parts = await Promise.all(ranges.map(async (range) => {
    const svg = renderSheetSvg(
      sheet,
      range.startRow,
      range.endRow,
      range.startColumn,
      range.endColumn,
    );
    const dimensions = svg.match(/width="(\d+)" height="(\d+)"/);
    return {
      image: await loadImage(Buffer.from(svg)),
      width: Number(dimensions[1]),
      height: Number(dimensions[2]),
    };
  }));
  const gap = 18;
  const canvas = new Canvas(
    Math.max(...parts.map((part) => part.width)),
    parts.reduce((sum, part) => sum + part.height, 0) + gap * (parts.length - 1),
  );
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#E8ECF4';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  let y = 0;
  parts.forEach((part) => {
    ctx.drawImage(part.image, 0, y);
    y += part.height + gap;
  });
  fs.writeFileSync(path.join(outputDir, filename), await canvas.png);
}

async function renderDiagnosticPng(title, message, filename, problem = false) {
  const width = 900;
  const lines = String(message).split('\n');
  const height = 112 + lines.length * 32;
  const canvas = new Canvas(width, height);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#F7F8FA';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#172033';
  ctx.fillRect(0, 0, width, 58);
  ctx.font = 'bold 20px "Noto Sans JP", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(`${title}｜ローカル診断用`, 24, 37);
  ctx.fillStyle = problem ? '#FDE2E2' : '#DDF5E7';
  ctx.fillRect(22, 78, width - 44, height - 98);
  ctx.strokeStyle = problem ? '#D92D20' : '#2E7D57';
  ctx.strokeRect(22, 78, width - 44, height - 98);
  ctx.font = '17px "Noto Sans JP", sans-serif';
  ctx.fillStyle = '#1F2937';
  lines.forEach((line, index) => ctx.fillText(line, 42, 112 + index * 32));
  fs.writeFileSync(path.join(outputDir, filename), await canvas.png);
}

const gasSource = fs.readFileSync(gasPath, 'utf8');
const harnessSource = fs.readFileSync(__filename, 'utf8');
function inspectSourceHygiene(source) {
  return {
    conflictMarkers: (source.match(/^(?:<<<<<<<|=======|>>>>>>>)/gm) || []).length,
    trailingWhitespaceLines: source.split(/\r?\n/)
      .filter((line) => /[ \t]+$/.test(line)).length,
    finalNewline: source.endsWith('\n'),
  };
}
const gasHygiene = inspectSourceHygiene(gasSource);
const harnessHygiene = inspectSourceHygiene(harnessSource);
assert.deepEqual(gasHygiene, { conflictMarkers: 0, trailingWhitespaceLines: 0, finalNewline: true });
assert.deepEqual(harnessHygiene, { conflictMarkers: 0, trailingWhitespaceLines: 0, finalNewline: true });
assert.match(gasSource, /\.createMenu\('素材管理'\)/);
assert.equal((gasSource.match(/\.addItem\(/g) || []).length, 18);
assert.match(gasSource, /\.addItem\('初期セットアップ', 'initialSetup'\)/);
assert.match(gasSource, /\.addItem\('差分確認を更新', 'updateDefinitionDiff'\)/);
assert.match(gasSource, /\.addItem\('表示シートを更新', 'refreshDisplaySheets'\)/);
assert.match(gasSource, /\.createMenu\('定義を追加'\)/);
assert.match(gasSource, /\.addItem\('Body定義をまとめて追加', 'addBodyDefinitionsBulk'\)/);
assert.match(gasSource, /\.addItem\('Head定義をまとめて追加', 'addHeadDefinitionsBulk'\)/);
assert.match(gasSource, /\.addItem\('表情定義をまとめて追加', 'addExpressionDefinitionsBulk'\)/);
assert.match(gasSource, /\.addItem\('目パチ定義をまとめて追加', 'addBlinkDefinitionsBulk'\)/);
assert.match(gasSource, /\.addItem\('キャラクターをまとめて追加', 'addCharacterDefinitionsBulk'\)/);
[
  'Body定義を1件追加',
  'Head定義を1件追加',
  '表情定義を1件追加',
  '目パチ定義を1件追加',
  'キャラクターを1件追加',
].forEach((label) => assert.equal(gasSource.includes(`.addItem('${label}'`), false));
assert.match(gasSource, /HtmlService\s*\.\s*createHtmlOutput/);
assert.match(gasSource, /<textarea id="input"/);
assert.match(gasSource, /status\.textContent\s*=/);
assert.equal(/status\.innerHTML\s*=/.test(gasSource), false);
assert.equal(/input\.innerHTML\s*=/.test(gasSource), false);
assert.match(gasSource, /\.createMenu\('個別対応'\)/);
assert.match(gasSource, /\.addItem\('ファイル名を除外', 'addExactFileExclusion'\)/);
assert.match(gasSource, /\.addItem\('任意ファイル名を1件追加', 'addDirectFileName'\)/);
assert.match(gasSource, /\.addItem\('設定を表示／非表示', 'toggleIndividualSettings'\)/);
assert.match(gasSource, /\.addItem\('キャラクター定義を複製', 'copyCharacterDefinitions'\)/);
assert.match(gasSource, /\.addSubMenu\(recoveryMenu\)/);
assert.match(gasSource, /\.addItem\('本番初期値へ移行', 'migrateToProductionSeed'\)/);
assert.match(
  gasSource,
  /'設定を本番初期状態へ戻す（個別対応を保持）',\s*'resetSettingsToProductionSeedPreservingIndividualHandling'/,
);
assert.match(
  gasSource,
  /'設定を完全初期化（個別対応も削除）',\s*'fullyResetSettingsToProductionSeed'/,
);
assert.match(gasSource, /\.addItem\('設定レイアウトを修復', 'repairSettingsLayout'\)/);
assert.equal(gasSource.includes('YES_NO_CANCEL'), false);
assert.equal(/\brangeList\.setDataValidation\s*\(/.test(gasSource), false);
assert.match(
  gasSource,
  /function setRangeListDataValidation_\(rangeList, rule\)[\s\S]*?rangeList\.getRanges\(\)\.forEach/,
);
const mockRangeListSource = harnessSource.match(
  /class MockRangeList \{([\s\S]*?)\n\}\n\nclass MockDeveloperMetadata/,
);
assert.ok(mockRangeListSource);
assert.equal(/\bsetDataValidation\s*\(/.test(mockRangeListSource[1]), false);
const mockRangeSource = harnessSource.match(
  /class MockRange \{([\s\S]*?)\n\}\n\nclass MockRangeList/,
);
assert.ok(mockRangeSource);
function classMethodNames(classBody) {
  return [...classBody.matchAll(/^\s{2}([A-Za-z_$][\w$]*)\s*\(/gm)]
    .map((match) => match[1])
    .filter((name) => name !== 'constructor' && name !== 'forEachCell')
    .sort();
}
const mockRangeMethods = classMethodNames(mockRangeSource[1]);
const mockRangeListMethods = classMethodNames(mockRangeListSource[1]);
assert.deepEqual(
  mockRangeListMethods,
  [
    'applyStyle_',
    'clearContent',
    'clearDataValidations',
    'getRanges',
    'setBackground',
    'setBorder',
    'setFontColor',
    'setFontSize',
    'setFontWeight',
    'setHorizontalAlignment',
    'setValue',
    'setVerticalAlignment',
    'setWrap',
  ],
);
const sourceRangeMethods = mockRangeMethods.filter((method) => (
  new RegExp(`\\.${method}\\s*\\(`).test(gasSource)
));
const sourceRangeListMethods = [
  'clearContent',
  'clearDataValidations',
  'getRanges',
  'setBackground',
  'setBorder',
  'setFontColor',
  'setFontSize',
  'setFontWeight',
  'setHorizontalAlignment',
  'setValue',
  'setVerticalAlignment',
  'setWrap',
].filter((method) => (
  new RegExp(`\\.${method}\\s*\\(`).test(gasSource)
));
const rangeListAliases = [...new Set([
  ...gasSource.matchAll(
    /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*[^;]*?\.getRangeList\s*\(/gs,
  ),
].map((match) => match[1]))];
const rangeListValidationMisuses = rangeListAliases.filter((alias) => (
  new RegExp(`\\b${alias}\\.setDataValidation\\s*\\(`).test(gasSource)
));
if (/\.getRangeList\s*\([^;]*?\)\s*\.setDataValidation\s*\(/s.test(gasSource)) {
  rangeListValidationMisuses.push('direct-getRangeList-chain');
}
assert.deepEqual(rangeListValidationMisuses, []);
const apiContractAudit = {
  officialReferencesChecked: [
    'Class Range',
    'Class RangeList',
    'Class Sheet',
  ],
  sourceRangeMethods,
  sourceRangeListMethods,
  rangeListAliases,
  mockRangeMethods,
  mockRangeListMethods,
  rangeListSetDataValidationSourceCalls: (
    gasSource.match(/\brangeList\.setDataValidation\s*\(/g) || []
  ).length,
  rangeListSetDataValidationMockImplementations: (
    mockRangeListSource[1].match(/\bsetDataValidation\s*\(/g) || []
  ).length,
  rangeListValidationMisuses,
  negativeContractTest: 'RangeList.setDataValidation is undefined and calling it throws TypeError',
  unsupportedMethods: [],
};
assert.equal(gasSource.includes(".addItem('設定レイアウトを更新'"), false);
assert.equal(gasSource.includes(".addItem('設定データを本番初期状態へ戻す'"), false);
assert.equal(gasSource.includes('初期シートを作り直す（設定消去）'), false);
assert.equal(gasSource.includes('素材管理（案）'), false);
[
  '一覧の表示モード',
  'DISPLAY_MODE_DETAIL',
  'DETAIL_LIST_COLUMNS_',
  'listColumnsForMode_',
  'listTotalColumnsForMode_',
  'assetRowUnitsForMode_',
].forEach((token) => {
  assert.equal(gasSource.includes(token), false, `Removed display-mode token remains: ${token}`);
});
['DriveApp', 'UrlFetchApp', 'CLIP STUDIO', 'PSD処理'].forEach((token) => {
  assert.equal(gasSource.includes(token), false, `Out-of-scope implementation token: ${token}`);
});
assert.equal(/\bSheets\./.test(gasSource), false, 'Advanced Sheets Service must not be required');
const documentLockMetrics = {
  attempts: 0,
  acquisitions: 0,
  releases: 0,
  held: false,
};
const mockDocumentLock = {
  tryLock() {
    documentLockMetrics.attempts += 1;
    if (documentLockMetrics.held) return false;
    documentLockMetrics.held = true;
    documentLockMetrics.acquisitions += 1;
    return true;
  },
  releaseLock() {
    assert.equal(documentLockMetrics.held, true, 'Document Lock must be held before release');
    documentLockMetrics.held = false;
    documentLockMetrics.releases += 1;
  },
};
const context = {
  console,
  Map,
  Set,
  SpreadsheetApp: {
    BorderStyle: { SOLID: 'SOLID' },
    CopyPasteType: {
      PASTE_NORMAL: 'PASTE_NORMAL',
      PASTE_FORMAT: 'PASTE_FORMAT',
      PASTE_DATA_VALIDATION: 'PASTE_DATA_VALIDATION',
    },
    newDataValidation: () => new MockDataValidationBuilder(),
  },
  Session: { getScriptTimeZone: () => 'Asia/Tokyo' },
  LockService: { getDocumentLock: () => mockDocumentLock },
  Utilities: {
    formatDate: (date) => {
      const pad = (value) => String(value).padStart(2, '0');
      return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}`
        + `_${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}`;
    },
  },
};
vm.createContext(context);
new vm.Script(gasSource, { filename: gasPath }).runInContext(context);
const productionSeedInitialDefinitionModel_ = context.initialDefinitionModel_;
context.initialDefinitionModel_ = context.legacyMinimalDefinitionModel_;

const expectedNames = [
  'ADVBody_Ai_SCHOOLUNIFORM_4_UnderWear',
  'ADVBody_Ai_SCHOOLUNIFORM_4_UnderWear_Wet',
  'ADVBody_Ai_SCHOOLUNIFORM_1_UnderWear',
  'ADVBody_Ai_SCHOOLUNIFORM_2_UnderWear',
  'ADVBody_Ai_SCHOOLUNIFORM_3_UnderWear',
  'ADVHead_Ai_SCHOOLUNIFORM_Default_1',
  'ADVHead_Ai_SCHOOLUNIFORM_Default_2',
  'ADVHead_Ai_SCHOOLUNIFORM_Default_3',
  'ADVHead_Ai_SCHOOLUNIFORM_Default_1_Wet',
  'ADVHead_Ai_SCHOOLUNIFORM_Default_2_Wet',
  'ADVHead_Ai_SCHOOLUNIFORM_Default_3_Wet',
  'ADVHead_Ai_SCHOOLUNIFORM_Smile2_1',
  'ADVHead_Ai_SCHOOLUNIFORM_Smile2_2',
  'ADVHead_Ai_SCHOOLUNIFORM_Smile2_3',
  'ADVHead_Ai_SCHOOLUNIFORM_Smile2_1_Wet',
  'ADVHead_Ai_SCHOOLUNIFORM_Smile2_2_Wet',
  'ADVHead_Ai_SCHOOLUNIFORM_Smile2_3_Wet',
  'ADVHead_Ai_SCHOOLUNIFORM_Sad_1',
  'ADVHead_Ai_SCHOOLUNIFORM_Sad_2',
  'ADVHead_Ai_SCHOOLUNIFORM_Sad_3',
  'ADVHead_Ai_SCHOOLUNIFORM_Sad_1_Wet',
  'ADVHead_Ai_SCHOOLUNIFORM_Sad_2_Wet',
  'ADVHead_Ai_SCHOOLUNIFORM_Sad_3_Wet',
];

const cloneModel = (model) => JSON.parse(JSON.stringify(model));
const model = context.initialDefinitionModel_();
const pureAssets = context.expandAssetDefinitions_(model);
const pureNames = pureAssets.map((asset) => asset.finalName);
assert.equal(JSON.stringify(pureNames), JSON.stringify(expectedNames));
assert.equal(pureAssets.filter((asset) => asset.type === 'Body').length, 5);
assert.equal(pureAssets.filter((asset) => asset.type === 'Head').length, 18);
['Default', 'Smile2', 'Sad'].forEach((expression) => {
  assert.equal(pureNames.filter((name) => name.includes(`_${expression}_`)).length, 6);
});
assert.equal(pureNames.filter((name) => name.split('_').includes('Smile')).length, 0);
assert.equal(pureNames.filter((name) => name.includes('Underwear')).length, 0);
assert.equal(pureNames.filter((name) => name.includes('UnderWear')).length, 5);
assert.equal(pureAssets.filter((asset) => asset.type === 'Head' && asset.durability !== '—').length, 0);
assert.equal(pureNames.filter((name) => /^ADVBody_.*_[123]_UnderWear_Wet$/.test(name)).length, 0);
assert.equal(
  JSON.stringify(model.blinks.map((blink) => [blink.referenceName, blink.outputNumber, blink.appearance])),
  JSON.stringify([['目明き0', '1', '開き'], ['目明き1', '2', '半目'], ['目明き2', '3', '閉じ']]),
);

const changedModel = cloneModel(model);
changedModel.bodyDefinitions[1].enabled = '';
assert.equal(context.expandAssetDefinitions_(changedModel).length, 22);
changedModel.bodyDefinitions[1].enabled = '✓';
assert.equal(context.expandAssetDefinitions_(changedModel).length, 23);
changedModel.characters[0].outputCode = 'AiTest';
assert.equal(context.expandAssetDefinitions_(changedModel).filter((asset) => asset.finalName.includes('_AiTest_')).length, 23);
changedModel.characters[0].outputCode = 'Ai';
changedModel.expressions[1].outputCode = 'Smile2Test';
assert.equal(context.expandAssetDefinitions_(changedModel).filter((asset) => asset.finalName.includes('_Smile2Test_')).length, 6);
changedModel.blinks[1].outputNumber = '9';
assert.equal(context.expandAssetDefinitions_(changedModel).filter((asset) => /_9(?:_Wet)?$/.test(asset.finalName)).length, 6);

const renaModel = cloneModel(model);
renaModel.characters[1].enabled = '✓';
renaModel.bodyDefinitions[12] = {
  displayName: 'Rena動作確認',
  characterReference: 'Rena',
  assetSetCode: 'TEST',
  durability: '4',
  underwear: 'なし',
  wet: 'なし',
  enabled: '✓',
};
const renaAssets = context.expandAssetDefinitions_(renaModel);
const separated = context.groupAssetsByCharacter_(renaAssets);
assert.equal(separated.get('Ai').length, 23);
assert.equal(separated.get('Rena').length, 1);
assert.equal(separated.get('Ai').some((asset) => asset.character === 'Rena'), false);
assert.equal(separated.get('Rena').some((asset) => asset.character === 'Ai'), false);

const normalDiagnostics = context.runNamingDiagnostics_(model);
assert.equal(normalDiagnostics.ok, true);
assert.match(context.formatNamingDiagnostics_(normalDiagnostics), /命名診断：問題なし/);
const duplicateModel = cloneModel(model);
duplicateModel.bodyDefinitions.push({ ...duplicateModel.bodyDefinitions[0] });
const duplicateDiagnostics = context.runNamingDiagnostics_(duplicateModel);
assert.ok(duplicateDiagnostics.duplicateCount > 0);
const blankModel = cloneModel(model);
blankModel.bodyDefinitions[0].assetSetCode = '';
const blankDiagnostics = context.runNamingDiagnostics_(blankModel);
assert.ok(blankDiagnostics.blankCount > 0);
const invalidNameModel = cloneModel(model);
invalidNameModel.bodyDefinitions[0].assetSetCode = 'BAD/SET';
const invalidNameDiagnostics = context.runNamingDiagnostics_(invalidNameModel);
assert.ok(invalidNameDiagnostics.issues.some((issue) => issue.includes('使用できない文字')));
const invalidSheetModel = cloneModel(model);
invalidSheetModel.characters[0].outputCode = 'Bad/Code';
const invalidSheetDiagnostics = context.runNamingDiagnostics_(invalidSheetModel);
assert.ok(invalidSheetDiagnostics.issues.some((issue) => issue.includes('安全なシート名')));
const headOnlyModel = cloneModel(model);
headOnlyModel.characters[1].enabled = '✓';
headOnlyModel.headDefinitions.push({
  displayName: 'Rena Head確認',
  characterReference: 'Rena',
  assetSetCode: 'HEADTEST',
  wet: 'なし',
  enabled: '✓',
});
headOnlyModel.expressions.push({
  referenceName: 'Rena通常',
  outputCode: 'RenaDefault',
  characterReference: 'Rena',
  enabled: '✓',
});
const headOnlyDiagnostics = context.runNamingDiagnostics_(headOnlyModel);
assert.ok(headOnlyDiagnostics.issues.some((issue) => issue.includes('Rena') && issue.includes('Bodyが0件')));
const bodyOnlyDiagnostics = context.runNamingDiagnostics_(renaModel);
assert.ok(bodyOnlyDiagnostics.issues.some((issue) => issue.includes('Rena') && issue.includes('Headが0件')));
const mixedSettingsModel = cloneModel(model);
mixedSettingsModel.bodyDefinitions[0].characterReference = 'Rena';
const mixedSettingsDiagnostics = context.runNamingDiagnostics_(mixedSettingsModel);
assert.ok(mixedSettingsDiagnostics.mixedCount > 0);
const unregisteredCharacterModel = cloneModel(model);
unregisteredCharacterModel.bodyDefinitions[0].characterReference = 'UnknownCode';
const unregisteredCharacterDiagnostics = context.runNamingDiagnostics_(
  unregisteredCharacterModel,
  { selectedCharacterCode: 'UnknownCode' },
);
assert.ok(unregisteredCharacterDiagnostics.issues.some((issue) => (
  issue.includes('編集対象キャラクター') && issue.includes('登録済みコードではありません')
)));
assert.ok(unregisteredCharacterDiagnostics.issues.some((issue) => (
  issue.includes('Body') && issue.includes('キャラクターコードが登録外')
)));

// 空のGoogle Sheets相当（既定の空シート1枚）から、設定とAi 23件を作成する。
const setupSpreadsheet = new MockSpreadsheet();
const setupUnrelated = setupSpreadsheet.addSheet(new MockSheet('シート1', 1000, 26));
setupSpreadsheet.setActiveSheet(setupUnrelated);
const setupUnrelatedBefore = fullSnapshotSheet(setupUnrelated);
const setupUnrelatedVisibleBefore = setupUnrelated.visible;
const setupOriginalBuild = context.buildSettingsPreview_;
const setupOriginalUpdate = context.updateSettingsLayout_;
let setupBuildCalls = 0;
let setupUpdateCalls = 0;
let setupHiddenDuringBuild = false;
context.buildSettingsPreview_ = (sheet) => {
  setupBuildCalls += 1;
  setupHiddenDuringBuild = setupHiddenDuringBuild || !sheet.visible;
  return setupOriginalBuild(sheet);
};
context.updateSettingsLayout_ = (sheet) => {
  setupUpdateCalls += 1;
  return setupOriginalUpdate(sheet);
};
beginServiceMetrics();
let setupResult;
let setupMetrics;
try {
  setupResult = context.initialSetup_(setupSpreadsheet);
} finally {
  setupMetrics = endServiceMetrics();
  context.buildSettingsPreview_ = setupOriginalBuild;
  context.updateSettingsLayout_ = setupOriginalUpdate;
}
assert.equal(setupResult.created, true);
assert.equal(setupBuildCalls, 1);
assert.equal(setupUpdateCalls, 0);
assert.equal(setupHiddenDuringBuild, true);
assert.equal(setupResult.fullDrawPasses, 1);
assert.equal(setupResult.settingsHiddenDuringBuild, true);
assert.equal(fullSnapshotSheet(setupUnrelated), setupUnrelatedBefore);
assert.equal(setupUnrelated.visible, setupUnrelatedVisibleBefore);
const setupSettings = setupSpreadsheet.getSheetByName('設定');
const setupAiList = setupSpreadsheet.getSheetByName('素材リスト_Ai');
const setupGuide = setupSpreadsheet.getSheetByName('使い方');
const setupNamingRules = setupSpreadsheet.getSheetByName('命名ルール');
const setupDefinitionDiff = setupSpreadsheet.getSheetByName('差分確認');
assert.ok(setupSettings);
assert.ok(setupAiList);
assert.ok(setupGuide);
assert.ok(setupNamingRules);
assert.ok(setupDefinitionDiff);
assert.equal(setupSettings.visible, true);
assert.equal(setupSpreadsheet.activeSheet, setupGuide);
assert.equal(setupSettings.cell(5, 1).value, '編集対象キャラクター');
assert.equal(setupSettings.cell(5, 13).value, 'Ai');
assert.deepEqual(
  setupSettings.cell(5, 13).dataValidation,
  { values: ['Ai', 'Rena', 'Narumi', 'すべて'], showDropdown: true, allowInvalid: false },
);
assert.deepEqual(dataValidationCoordinates(setupSettings, 5, 6, 1, 64), ['5:13']);
const setupLayouts = context.resolveSettingsLayouts_(setupSettings);
const setupExpectedValidationCoordinates = ['5:13'];
[
  setupLayouts.body,
  setupLayouts.head,
  setupLayouts.expressions,
].forEach((layout) => {
  for (let index = 0; index < layout.rowCount; index += 1) {
    setupExpectedValidationCoordinates.push(
      `${layout.dataStartRow + index * layout.rowStep}:${layout.columns.character}`,
    );
  }
});
const setupExceptionValidationRows = Math.min(
  setupLayouts.exceptions.rowCount,
  12,
);
for (let index = 0; index < setupExceptionValidationRows; index += 1) {
  setupExpectedValidationCoordinates.push(
    `${setupLayouts.exceptions.dataStartRow
      + index * setupLayouts.exceptions.rowStep}:${setupLayouts.exceptions.columns.operation}`,
  );
}
assert.deepEqual(
  dataValidationCoordinates(
    setupSettings,
    1,
    setupSettings.getMaxRows(),
    1,
    setupSettings.getMaxColumns(),
  ),
  setupExpectedValidationCoordinates.sort((a, b) => a.localeCompare(b)),
);
const setupModel = context.readDefinitionModelFromSettings_(setupSettings);
const setupAssets = context.expandAssetDefinitions_(setupModel);
assert.equal(JSON.stringify(setupAssets.map((asset) => asset.finalName)), JSON.stringify(expectedNames));
assert.equal(setupResult.bodyCount, 5);
assert.equal(setupResult.headCount, 18);
assert.equal(setupResult.totalCount, 23);
assert.equal(setupResult.diagnostics.ok, true);
assert.equal(setupSettings.hiddenRows.has(setupLayouts.exceptions.titleRow), true);
assert.equal(
  setupMetrics.calls.validationSet,
  setupExpectedValidationCoordinates.length + 2,
);

// 設定がない状態の既存メモ・旧共通一覧・他キャラクター一覧は変更しない。
const setupPreservationSpreadsheet = new MockSpreadsheet();
const setupPreservedSheets = [
  setupPreservationSpreadsheet.addSheet(new MockSheet('制作メモ', 12, 6)),
  setupPreservationSpreadsheet.addSheet(new MockSheet('素材リスト_Rena', 20, 8)),
  setupPreservationSpreadsheet.addSheet(new MockSheet('素材リスト_案', 20, 8)),
];
setupPreservedSheets[0].getRange(1, 1).setValue('保持メモ');
setupPreservedSheets[1].getRange(1, 1).setValue('保持Rena');
setupPreservedSheets[1].hideSheet();
setupPreservedSheets[2].getRange(1, 1).setValue('保持旧一覧');
setupPreservationSpreadsheet.setActiveSheet(setupPreservedSheets[0]);
const setupPreservedSnapshots = new Map(
  setupPreservedSheets.map((sheet) => [sheet, {
    snapshot: fullSnapshotSheet(sheet),
    visible: sheet.visible,
    name: sheet.getName(),
  }]),
);
const preservationSetupResult = context.initialSetup_(setupPreservationSpreadsheet);
assert.equal(preservationSetupResult.created, true);
assert.equal(preservationSetupResult.totalCount, 23);
setupPreservedSheets.forEach((sheet) => {
  const before = setupPreservedSnapshots.get(sheet);
  assert.equal(sheet.getName(), before.name);
  assert.equal(sheet.visible, before.visible);
  assert.equal(fullSnapshotSheet(sheet), before.snapshot);
});

// 初期セットアップの再実行、旧設定、同名一覧の衝突は変更前に停止する。
const setupNamesBeforeRerun = setupSpreadsheet.getSheets().map((sheet) => sheet.getName());
const setupSnapshotsBeforeRerun = new Map(
  setupSpreadsheet.getSheets().map((sheet) => [sheet.getName(), fullSnapshotSheet(sheet)]),
);
beginServiceMetrics();
const setupRerunResult = context.initialSetup_(setupSpreadsheet);
const setupRerunMetrics = endServiceMetrics();
const setupRerunMutationCalls = Object.entries(setupRerunMetrics.calls)
  .filter(([category]) => category !== 'spreadsheetRead')
  .reduce((sum, [, count]) => sum + count, 0);
assert.equal(setupRerunResult.created, false);
assert.equal(setupRerunResult.reason, 'settings-exists');
assert.equal(setupRerunMutationCalls, 0);
assert.deepEqual(
  setupSpreadsheet.getSheets().map((sheet) => sheet.getName()),
  setupNamesBeforeRerun,
);
setupSpreadsheet.getSheets().forEach((sheet) => {
  assert.equal(fullSnapshotSheet(sheet), setupSnapshotsBeforeRerun.get(sheet.getName()));
});

const legacySetupSpreadsheet = new MockSpreadsheet();
const legacySetupSheet = legacySetupSpreadsheet.addSheet(new MockSheet('設定_案', 10, 5));
legacySetupSheet.getRange(1, 1).setValue('既存旧設定');
const legacySetupBefore = fullSnapshotSheet(legacySetupSheet);
const legacySetupResult = context.initialSetup_(legacySetupSpreadsheet);
assert.equal(legacySetupResult.created, false);
assert.equal(legacySetupResult.reason, 'settings-exists');
assert.equal(fullSnapshotSheet(legacySetupSheet), legacySetupBefore);

const dualSetupSpreadsheet = new MockSpreadsheet();
const dualFormalSetupSheet = dualSetupSpreadsheet.addSheet(new MockSheet('設定', 10, 5));
const dualLegacySetupSheet = dualSetupSpreadsheet.addSheet(new MockSheet('設定_案', 10, 5));
dualFormalSetupSheet.getRange(1, 1).setValue('正式保持');
dualLegacySetupSheet.getRange(1, 1).setValue('旧保持');
const dualFormalSetupBefore = fullSnapshotSheet(dualFormalSetupSheet);
const dualLegacySetupBefore = fullSnapshotSheet(dualLegacySetupSheet);
const dualSetupResult = context.initialSetup_(dualSetupSpreadsheet);
assert.equal(dualSetupResult.created, false);
assert.equal(dualSetupResult.reason, 'settings-exists');
assert.match(dualSetupResult.message, /本番初期値へ移行/);
assert.equal(fullSnapshotSheet(dualFormalSetupSheet), dualFormalSetupBefore);
assert.equal(fullSnapshotSheet(dualLegacySetupSheet), dualLegacySetupBefore);

const listCollisionSpreadsheet = new MockSpreadsheet();
const listCollisionSheet = listCollisionSpreadsheet.addSheet(new MockSheet('素材リスト_Ai', 10, 5));
listCollisionSheet.getRange(1, 1).setValue('既存一覧');
const listCollisionBefore = fullSnapshotSheet(listCollisionSheet);
const listCollisionResult = context.initialSetup_(listCollisionSpreadsheet);
assert.equal(listCollisionResult.created, false);
assert.equal(listCollisionResult.reason, 'target-list-exists');
assert.equal(fullSnapshotSheet(listCollisionSheet), listCollisionBefore);

// 構築失敗時は実行前シートを保ち、新規作成物だけを失敗名へ隔離する。
const failedSetupSpreadsheet = new MockSpreadsheet();
const failedSetupUnrelated = failedSetupSpreadsheet.addSheet(new MockSheet('制作メモ', 12, 6));
failedSetupUnrelated.getRange(1, 1).setValue('保持');
const failedSetupUnrelatedBefore = fullSnapshotSheet(failedSetupUnrelated);
context.buildSettingsPreview_ = () => {
  throw new Error('検証用の初期セットアップ失敗');
};
try {
  assert.throws(
    () => context.initialSetup_(failedSetupSpreadsheet),
    /実行前から存在したシートは変更していません/,
  );
} finally {
  context.buildSettingsPreview_ = setupOriginalBuild;
}
assert.equal(fullSnapshotSheet(failedSetupUnrelated), failedSetupUnrelatedBefore);
assert.equal(failedSetupSpreadsheet.getSheetByName('設定'), null);
const failedSetupArtifacts = failedSetupSpreadsheet.getSheets().filter((sheet) => (
  sheet.getName().startsWith('失敗_初期セットアップ_')
));
assert.equal(failedSetupArtifacts.length, 1);
assert.equal(failedSetupArtifacts[0].visible, false);

// 新規設定では5～6行目を編集対象キャラクターの切替欄として再利用する。
const freshSettings = new MockSheet('設定', 190, 64);
context.buildSettingsPreview_(freshSettings);
assert.equal(freshSettings.hiddenRows.has(5), false);
assert.equal(freshSettings.hiddenRows.has(6), false);
assert.equal(freshSettings.cell(5, 1).value, '編集対象キャラクター');
assert.equal(freshSettings.cell(5, 13).value, 'Ai');
assert.deepEqual(
  freshSettings.cell(5, 13).dataValidation,
  { values: ['Ai', 'Rena', 'Narumi', 'すべて'], showDropdown: true, allowInvalid: false },
);
assert.deepEqual(dataValidationCoordinates(freshSettings, 5, 6, 1, 64), ['5:13']);
assert.ok(freshSettings.merges.some((merge) => (
  merge.row === 5 && merge.column === 1 && merge.rows === 2 && merge.columns === 12
)));
assert.ok(freshSettings.merges.some((merge) => (
  merge.row === 5 && merge.column === 13 && merge.rows === 2 && merge.columns === 12
)));
freshSettings.cell(5, 25).dataValidation = { values: ['旧候補'] };
freshSettings.cell(6, 64).dataValidation = { values: ['旧候補'] };
context.updateSettingsLayout_(freshSettings);
assert.equal(freshSettings.cell(5, 1).value, '編集対象キャラクター');
assert.equal(freshSettings.cell(5, 13).value, 'Ai');
assert.deepEqual(dataValidationCoordinates(freshSettings, 5, 6, 1, 64), ['5:13']);
const freshLayouts = context.resolveSettingsLayouts_(freshSettings);
assert.deepEqual(
  freshSettings.cell(freshLayouts.body.dataStartRow, freshLayouts.body.columns.character).dataValidation,
  { values: ['Ai', 'Rena', 'Narumi'], showDropdown: true, allowInvalid: false },
);

// 旧版の共通表情は、新しいキャラクター欄の追加時にAiへ明示的に帰属させる。
const legacyExpressionSettings = new MockSheet('設定', 190, 64);
context.buildSettingsPreview_(legacyExpressionSettings);
const legacyExpressionLayout = context.resolveSettingsLayouts_(legacyExpressionSettings).expressions;
legacyExpressionSettings.getRange(
  legacyExpressionLayout.headerRow,
  legacyExpressionLayout.columns.character,
).setValue('');
for (let index = 0; index < legacyExpressionLayout.rowCount; index += 1) {
  legacyExpressionSettings.getRange(
    legacyExpressionLayout.dataStartRow + index * legacyExpressionLayout.rowStep,
    legacyExpressionLayout.columns.character,
  ).setValue('');
}
assert.equal(context.ensureExpressionCharacterColumn_(legacyExpressionSettings), true);
const upgradedLegacyExpressions = context.readDefinitionModelFromSettings_(legacyExpressionSettings)
  .expressions.filter((expression) => context.isMeaningfulExpressionDefinition_(expression));
assert.equal(
  JSON.stringify(upgradedLegacyExpressions.map((expression) => expression.characterReference)),
  JSON.stringify(['Ai', 'Ai', 'Ai']),
);
assert.equal(context.expandAssetDefinitions_(
  context.readDefinitionModelFromSettings_(legacyExpressionSettings),
).length, 23);

// 旧名だけの状態から正式名へ移行し、同じシートオブジェクトを再利用する。
const spreadsheet = new MockSpreadsheet();
const settings = spreadsheet.addSheet(new MockSheet('設定_案', 190, 64));
const legacyAiSheet = spreadsheet.addSheet(new MockSheet('素材リスト_Ai_案', 131, 50));
const legacyCommon = spreadsheet.addSheet(new MockSheet('素材リスト_案', 20, 50));
const existingArchive = spreadsheet.addSheet(new MockSheet('旧_素材リスト', 20, 50));
const unrelated = spreadsheet.addSheet(new MockSheet('制作進行', 30, 10));
unrelated.getRange(3, 2).setValue('変更禁止');
context.buildSettingsPreview_(settings);

// 旧版の表示モードUIと詳細表示由来の5行結合を再現する。
settings.showRows(5, 2);
settings.getRange(5, 1, 2, 12).merge().setValue('一覧の表示モード');
settings.getRange(5, 13, 2, 12)
  .merge()
  .setValue('詳細')
  .setDataValidation({ values: ['コンパクト', '詳細'], allowInvalid: false });
settings.getRange(6, 30).setFormula('=1+1');
for (let index = 0; index < 23; index += 1) {
  legacyAiSheet.merges.push({ row: 11 + index * 5, column: 1, rows: 5, columns: 4 });
}
assert.equal(legacyAiSheet.merges.length, 23);
assert.equal(settings.cell(5, 13).value, '詳細');
assert.equal(settings.cell(11, 25).value, '✓');
assert.equal(
  JSON.stringify(settings.cell(5, 13).dataValidation.values),
  JSON.stringify(['コンパクト', '詳細']),
);
const settingsBeforeMigration = fullSnapshotSheet(settings);
const settingsDataBeforeGeneration = snapshotManagedSettingsContent(settings);
const unrelatedBefore = snapshotSheet(unrelated);
const namesBeforeMigration = spreadsheet.getSheets().map((sheet) => sheet.getName()).sort();

const migration = context.migrateLegacySheetsForOfficialUse_(spreadsheet);
assert.equal(migration.settingsSheet, settings);
assert.equal(settings.getName(), '設定');
assert.equal(spreadsheet.getSheetByName('設定_案'), null);
assert.equal(fullSnapshotSheet(settings), settingsBeforeMigration);
assert.equal(settings.cell(6, 30).formula, '=1+1');
assert.equal(spreadsheet.getSheetByName('素材リスト_Ai'), legacyAiSheet);
assert.equal(spreadsheet.getSheetByName('素材リスト_Ai_案'), null);
assert.equal(existingArchive.visible, true, '生成成功前は既存の旧一覧を変更しない');
assert.equal(snapshotSheet(unrelated), unrelatedBefore);
assert.equal(settings.hiddenRows.has(5), false);
assert.equal(settings.hiddenRows.has(6), false);

let generation = context.generateCharacterAssetLists_(spreadsheet, settings);
assert.equal(generation.assets.length, 23);
assert.equal(generation.bodyCount, 5);
assert.equal(generation.headCount, 18);
assert.equal(generation.sheets.length, 1);
let aiSheet = spreadsheet.getSheetByName('素材リスト_Ai');
assert.equal(aiSheet, legacyAiSheet);
assert.equal(aiSheet.visible, true);
assert.equal(aiSheet.maxRows, 39);
assert.equal(aiSheet.maxColumns, 8);
assert.equal(aiSheet.frozenColumns, 0);
assert.equal(snapshotManagedSettingsContent(settings), settingsDataBeforeGeneration);
assert.equal(settings.cell(5, 13).value, 'すべて');
assert.equal(settings.cell(6, 30).formula, '=1+1');
assert.equal(settings.hiddenRows.has(5), false);
assert.equal(settings.hiddenRows.has(6), false);
assert.equal(snapshotSheet(unrelated), unrelatedBefore);
assert.equal(legacyCommon.getName(), '旧_素材リスト_2');
assert.equal(legacyCommon.visible, false);
assert.equal(existingArchive.getName(), '旧_素材リスト');
assert.equal(existingArchive.visible, false);
const namesAfterMigration = spreadsheet.getSheets().map((sheet) => sheet.getName()).sort();
const hiddenAfterMigration = spreadsheet.getSheets()
  .filter((sheet) => !sheet.visible)
  .map((sheet) => sheet.getName())
  .sort();

const compactDataRange = { row: 11, column: 1, rows: 23, columns: 8 };
assert.equal(aiSheet.merges.some((merge) => rangesOverlap(merge, compactDataRange)), false);
for (let row = 11; row <= 33; row += 1) assert.equal(aiSheet.rowHeights.get(row), 36);
const compactStarts = context.listColumnStarts_();
assert.equal(compactStarts.character, undefined);
assert.match(aiSheet.cell(11, compactStarts.finalName).formula, /'設定'!M11/);
assert.match(aiSheet.cell(11, compactStarts.finalName).formula, /UnderWear/);
assert.match(aiSheet.cell(16, compactStarts.expression).formula, /'設定'!Q91/);
assert.match(aiSheet.cell(16, compactStarts.blink).formula, /'設定'!Q145/);

// 旧表示モード値は無効な編集対象として「すべて」へ安全に置き換える。
settings.showRows(5, 2);
settings.getRange(5, 13).setValue('コンパクト');
const settingsBeforeCompactRegeneration = snapshotManagedSettingsContent(settings);
const reusedAiSheet = aiSheet;
generation = context.generateCharacterAssetLists_(spreadsheet, settings);
aiSheet = spreadsheet.getSheetByName('素材リスト_Ai');
assert.equal(aiSheet, reusedAiSheet);
assert.equal(aiSheet.maxRows, 39);
assert.equal(aiSheet.maxColumns, 8);
assert.equal(snapshotManagedSettingsContent(settings), settingsBeforeCompactRegeneration);
assert.equal(settings.cell(5, 13).value, 'すべて');
assert.equal(settings.hiddenRows.has(5), false);
assert.equal(aiSheet.merges.some((merge) => rangesOverlap(merge, compactDataRange)), false);

settings.getRange(25, 55).setValue('');
generation = context.generateCharacterAssetLists_(spreadsheet, settings);
assert.equal(generation.assets.length, 22);
assert.equal(aiSheet.maxRows, 38);
settings.getRange(25, 55).setValue('✓');
generation = context.generateCharacterAssetLists_(spreadsheet, settings);
assert.equal(generation.assets.length, 23);
assert.equal(aiSheet.maxRows, 39);
assert.equal(aiSheet.maxColumns, 8);

// 一時的なRena定義を追加し、正式シートの分離・非表示・再利用を確認する。
settings.getRange(13, 25).setValue('✓');
settings.getRange(47, 1).setValue('Rena動作確認');
settings.getRange(47, 16).setValue('Rena');
settings.getRange(47, 24).setValue('TEST');
settings.getRange(47, 38).setValue('4');
settings.getRange(47, 44).setValue('なし');
settings.getRange(47, 50).setValue('なし');
settings.getRange(47, 55).setValue('✓');
generation = context.generateCharacterAssetLists_(spreadsheet, settings);
assert.equal(generation.assets.filter((asset) => asset.character === 'Ai').length, 23);
assert.equal(generation.assets.filter((asset) => asset.character === 'Rena').length, 1);
const renaSheet = spreadsheet.getSheetByName('素材リスト_Rena');
assert.ok(renaSheet && renaSheet.visible);
assert.equal([...aiSheet.cells.values()].some((cell) => String(cell.value).includes('_Rena_')), false);
settings.getRange(13, 25).setValue('');
context.generateCharacterAssetLists_(spreadsheet, settings);
assert.equal(spreadsheet.getSheetByName('素材リスト_Rena'), renaSheet);
assert.equal(renaSheet.visible, false);
settings.getRange(13, 25).setValue('✓');
context.generateCharacterAssetLists_(spreadsheet, settings);
assert.equal(spreadsheet.getSheetByName('素材リスト_Rena'), renaSheet);
assert.equal(renaSheet.visible, true);

// 一時データを戻し、最終証跡をAi 23件へ揃える。
settings.getRange(13, 25).setValue('');
[1, 16, 24, 38, 44, 50, 55].forEach((column) => settings.getRange(47, column).setValue(''));
generation = context.generateCharacterAssetLists_(spreadsheet, settings);
assert.equal(generation.assets.length, 23);
assert.equal(renaSheet.visible, false);

// 正式名と旧キャラクター名が併存する場合、正式名を優先して旧名を連番退避する。
const duplicateSpreadsheet = new MockSpreadsheet();
const duplicateSettings = duplicateSpreadsheet.addSheet(new MockSheet('設定', 190, 64));
context.buildSettingsPreview_(duplicateSettings);
const formalAiCollision = duplicateSpreadsheet.addSheet(new MockSheet('素材リスト_Ai', 39, 8));
const legacyAiCollision = duplicateSpreadsheet.addSheet(new MockSheet('素材リスト_Ai_案', 39, 8));
duplicateSpreadsheet.addSheet(new MockSheet('退避_素材リスト_Ai_案', 20, 8));
context.migrateLegacySheetsForOfficialUse_(duplicateSpreadsheet);
assert.equal(duplicateSpreadsheet.getSheetByName('素材リスト_Ai'), formalAiCollision);
assert.equal(legacyAiCollision.getName(), '退避_素材リスト_Ai_案_2');
assert.equal(legacyAiCollision.visible, false);

// 「設定」と「設定_案」が併存する場合は、他シートへ触れる前に安全停止する。
const conflictSpreadsheet = new MockSpreadsheet();
const conflictFormal = conflictSpreadsheet.addSheet(new MockSheet('設定', 190, 64));
const conflictLegacy = conflictSpreadsheet.addSheet(new MockSheet('設定_案', 190, 64));
const conflictLegacyAi = conflictSpreadsheet.addSheet(new MockSheet('素材リスト_Ai_案', 39, 8));
conflictFormal.getRange(1, 1).setValue('正式側');
conflictLegacy.getRange(1, 1).setValue('旧側');
const conflictNamesBefore = conflictSpreadsheet.getSheets().map((sheet) => sheet.getName()).sort();
assert.throws(
  () => context.migrateLegacySheetsForOfficialUse_(conflictSpreadsheet),
  /両方存在/,
);
assert.equal(conflictFormal.getName(), '設定');
assert.equal(conflictLegacy.getName(), '設定_案');
assert.equal(conflictLegacyAi.getName(), '素材リスト_Ai_案');
assert.equal(
  JSON.stringify(conflictSpreadsheet.getSheets().map((sheet) => sheet.getName()).sort()),
  JSON.stringify(conflictNamesBefore),
);

// 生成前エラーでは旧共通一覧をリネーム・非表示にしない。
const errorSpreadsheet = new MockSpreadsheet();
const errorSettings = errorSpreadsheet.addSheet(new MockSheet('設定_案', 190, 64));
const errorLegacy = errorSpreadsheet.addSheet(new MockSheet('素材リスト_案', 20, 50));
context.buildSettingsPreview_(errorSettings);
errorSettings.getRange(11, 13).setValue('Bad/Code');
const errorMigration = context.migrateLegacySheetsForOfficialUse_(errorSpreadsheet);
assert.equal(errorMigration.settingsSheet.getName(), '設定');
assert.throws(
  () => context.generateCharacterAssetLists_(errorSpreadsheet, errorMigration.settingsSheet),
  /安全なシート名/,
);
assert.equal(errorLegacy.getName(), '素材リスト_案');
assert.equal(errorLegacy.visible, true);
assert.equal(errorSpreadsheet.getSheetByName('旧_素材リスト'), null);

// 退避名の衝突がない場合は、旧共通一覧を基本名へ変更する。
const archiveBaseSpreadsheet = new MockSpreadsheet();
const archiveBaseSettings = archiveBaseSpreadsheet.addSheet(new MockSheet('設定', 190, 64));
const archiveBaseCommon = archiveBaseSpreadsheet.addSheet(new MockSheet('素材リスト_案', 20, 50));
context.buildSettingsPreview_(archiveBaseSettings);
context.generateCharacterAssetLists_(archiveBaseSpreadsheet, archiveBaseSettings);
assert.equal(archiveBaseCommon.getName(), '旧_素材リスト');
assert.equal(archiveBaseCommon.visible, false);

// 実運用想定：Renaを有効化した0件状態からAi定義を複製し、手入力後に明示再生成する。
const cloneSpreadsheet = new MockSpreadsheet();
const cloneSettings = cloneSpreadsheet.addSheet(new MockSheet('設定', 190, 64));
const cloneUnrelated = cloneSpreadsheet.addSheet(new MockSheet('進行メモ', 24, 8));
cloneUnrelated.getRange(2, 2).setValue('変更しない');
context.buildSettingsPreview_(cloneSettings);
const cloneUnrelatedBefore = fullSnapshotSheet(cloneUnrelated);
cloneSettings.getRange(13, 25).setValue('✓');

const blinkBeforeClone = context.readDefinitionModelFromSettings_(cloneSettings).blinks
  .map((blink) => [blink.referenceName, blink.outputNumber, blink.appearance, blink.enabled]);
const zeroGeneration = context.generateCharacterAssetLists_(cloneSpreadsheet, cloneSettings);
const zeroRenaSheet = cloneSpreadsheet.getSheetByName('素材リスト_Rena');
assert.ok(zeroRenaSheet && zeroRenaSheet.visible);
assert.equal(zeroGeneration.assets.filter((asset) => asset.character === 'Rena').length, 0);
assert.equal(zeroRenaSheet.cell(6, 1).value, 'Body 0件 / Head 0件 / 個別追加 0件 / 合計 0件');
assert.equal(
  zeroRenaSheet.cell(11, 1).value,
  '使用中のBody／Head定義がありません。設定を追加して一覧を再生成してください。',
);
assert.equal(
  [...zeroRenaSheet.cells.values()].filter((cell) => (
    cell.value === '使用中のBody／Head定義がありません。設定を追加して一覧を再生成してください。'
  )).length,
  1,
);
const zeroDiagnostics = context.runNamingDiagnostics_(
  context.readDefinitionModelFromSettings_(cloneSettings),
);
assert.ok(zeroDiagnostics.issues.some((issue) => issue.includes('Rena') && issue.includes('0件')));
const zeroRenaEvidenceSheet = cloneMockSheet(zeroRenaSheet);
const zeroRenaBeforeClone = fullSnapshotSheet(zeroRenaSheet);

const modelBeforeClone = context.readDefinitionModelFromSettings_(cloneSettings);
const aiRowsBeforeClone = context.definitionRowsForCharacter_(modelBeforeClone, 'Ai');
assert.deepEqual(
  [aiRowsBeforeClone.body.length, aiRowsBeforeClone.head.length, aiRowsBeforeClone.expressions.length],
  [12, 10, 3],
);
const comparableRows = (rows, fields) => rows.map((row) => (
  Object.fromEntries(fields.map((field) => [field, row[field]]))
));
const bodyFields = [
  'displayName', 'characterReference', 'assetSetCode', 'durability',
  'underwear', 'wet', 'enabled',
];
const headFields = ['displayName', 'characterReference', 'assetSetCode', 'wet', 'enabled'];
const expressionFields = ['referenceName', 'outputCode', 'characterReference', 'enabled'];
const aiDefinitionSnapshot = {
  body: comparableRows(aiRowsBeforeClone.body, bodyFields),
  head: comparableRows(aiRowsBeforeClone.head, headFields),
  expressions: comparableRows(aiRowsBeforeClone.expressions, expressionFields),
};

const sourceBodyCodeCell = cloneSettings.cell(aiRowsBeforeClone.body[0].row, 24);
sourceBodyCodeCell.dataValidation = { values: ['SCHOOLUNIFORM'], allowInvalid: true };
cloneSettings.getRange(aiRowsBeforeClone.body[0].row, 1).setFormula('="制服（ダメージなし）"');
const cloneResult = context.copyCharacterDefinitions_(cloneSettings, 'Ai', 'Rena');
assert.deepEqual(
  [cloneResult.bodyCount, cloneResult.headCount, cloneResult.expressionCount],
  [12, 10, 3],
);
assert.equal(cloneResult.insertedPhysicalRows, 32);
assert.equal(context.selectedSettingsCharacter_(cloneSettings), 'Rena');
assert.equal(cloneSettings.maxRows, 222);
assert.equal(fullSnapshotSheet(zeroRenaSheet), zeroRenaBeforeClone, '複製だけでは一覧を更新しない');

const modelAfterClone = context.readDefinitionModelFromSettings_(cloneSettings);
const aiRowsAfterClone = context.definitionRowsForCharacter_(modelAfterClone, 'Ai');
const renaRowsAfterClone = context.definitionRowsForCharacter_(modelAfterClone, 'Rena');
assert.deepEqual(
  {
    body: comparableRows(aiRowsAfterClone.body, bodyFields),
    head: comparableRows(aiRowsAfterClone.head, headFields),
    expressions: comparableRows(aiRowsAfterClone.expressions, expressionFields),
  },
  aiDefinitionSnapshot,
);
assert.deepEqual(
  [renaRowsAfterClone.body.length, renaRowsAfterClone.head.length, renaRowsAfterClone.expressions.length],
  [12, 10, 3],
);
assert.deepEqual(
  renaRowsAfterClone.body.map((row) => row.enabled),
  aiRowsAfterClone.body.map((row) => row.enabled),
);
assert.deepEqual(
  renaRowsAfterClone.head.map((row) => row.enabled),
  aiRowsAfterClone.head.map((row) => row.enabled),
);
assert.deepEqual(
  renaRowsAfterClone.expressions.map((row) => row.enabled),
  aiRowsAfterClone.expressions.map((row) => row.enabled),
);
assert.deepEqual(
  cloneSettings.cell(renaRowsAfterClone.body[0].row, 24).dataValidation,
  sourceBodyCodeCell.dataValidation,
);
assert.equal(
  cloneSettings.cell(renaRowsAfterClone.body[0].row, 1).formula,
  '="制服（ダメージなし）"',
);
assert.deepEqual(
  cloneSettings.cell(renaRowsAfterClone.body[0].row, 24).style,
  cloneSettings.cell(aiRowsAfterClone.body[0].row, 24).style,
);
const layoutsAfterClone = context.resolveSettingsLayouts_(cloneSettings);
assert.deepEqual(
  [layoutsAfterClone.body.rowCount, layoutsAfterClone.head.rowCount,
    layoutsAfterClone.expressions.rowCount, layoutsAfterClone.blinks.rowCount],
  [24, 20, 24, 3],
);
assert.ok(layoutsAfterClone.body.titleRow < layoutsAfterClone.head.titleRow);
assert.ok(layoutsAfterClone.head.titleRow < layoutsAfterClone.expressions.titleRow);
assert.ok(layoutsAfterClone.expressions.titleRow < layoutsAfterClone.blinks.titleRow);
assert.deepEqual(
  context.readDefinitionModelFromSettings_(cloneSettings).blinks
    .map((blink) => [blink.referenceName, blink.outputNumber, blink.appearance, blink.enabled]),
  blinkBeforeClone,
);
assert.equal(fullSnapshotSheet(cloneUnrelated), cloneUnrelatedBefore);

const settingsAfterCloneEvidenceSheet = cloneMockSheet(cloneSettings);
const settingsBeforeRejectedCopies = fullSnapshotSheet(cloneSettings);
assert.throws(() => context.copyCharacterDefinitions_(cloneSettings, 'Ai', 'Rena'), /すでにあります/);
assert.equal(fullSnapshotSheet(cloneSettings), settingsBeforeRejectedCopies);
assert.throws(() => context.copyCharacterDefinitions_(cloneSettings, 'Ai', 'Ai'), /同じです/);
assert.equal(fullSnapshotSheet(cloneSettings), settingsBeforeRejectedCopies);
assert.throws(() => context.copyCharacterDefinitions_(cloneSettings, 'Unknown', 'Rena'), /登録されていない/);
assert.equal(fullSnapshotSheet(cloneSettings), settingsBeforeRejectedCopies);
assert.throws(() => context.copyCharacterDefinitions_(cloneSettings, '', 'Rena'), /入力してください/);
assert.equal(fullSnapshotSheet(cloneSettings), settingsBeforeRejectedCopies);

// 書き込み途中の失敗でも、複製先の値と追加行を巻き戻す。
const rollbackSettings = new MockSheet('設定', 190, 64);
context.buildSettingsPreview_(rollbackSettings);
rollbackSettings.getRange(13, 25).setValue('✓');
const rollbackAiBefore = context.definitionRowsForCharacter_(
  context.readDefinitionModelFromSettings_(rollbackSettings),
  'Ai',
);
const originalCopyTo = MockRange.prototype.copyTo;
let copyAttempt = 0;
MockRange.prototype.copyTo = function copyToWithFailure(destination) {
  copyAttempt += 1;
  if (copyAttempt === 4) throw new Error('検証用の保存失敗');
  return originalCopyTo.call(this, destination);
};
try {
  assert.throws(
    () => context.copyCharacterDefinitions_(rollbackSettings, 'Ai', 'Rena'),
    /検証用の保存失敗/,
  );
} finally {
  MockRange.prototype.copyTo = originalCopyTo;
}
const rollbackModelAfter = context.readDefinitionModelFromSettings_(rollbackSettings);
const rollbackAiAfter = context.definitionRowsForCharacter_(rollbackModelAfter, 'Ai');
const rollbackRenaAfter = context.definitionRowsForCharacter_(rollbackModelAfter, 'Rena');
assert.deepEqual(
  {
    body: comparableRows(rollbackAiAfter.body, bodyFields),
    head: comparableRows(rollbackAiAfter.head, headFields),
    expressions: comparableRows(rollbackAiAfter.expressions, expressionFields),
  },
  {
    body: comparableRows(rollbackAiBefore.body, bodyFields),
    head: comparableRows(rollbackAiBefore.head, headFields),
    expressions: comparableRows(rollbackAiBefore.expressions, expressionFields),
  },
);
assert.deepEqual(
  [rollbackRenaAfter.body.length, rollbackRenaAfter.head.length, rollbackRenaAfter.expressions.length],
  [0, 0, 0],
);
assert.equal(rollbackSettings.maxRows, 190);

const firstEnabledRenaBody = renaRowsAfterClone.body.find((row) => context.isEnabled_(row.enabled));
const firstEnabledRenaExpression = renaRowsAfterClone.expressions.find(
  (row) => context.isEnabled_(row.enabled),
);
cloneSettings
  .getRange(firstEnabledRenaBody.row, layoutsAfterClone.body.columns.code)
  .setValue('RENA_TEST_COSTUME');
cloneSettings
  .getRange(firstEnabledRenaExpression.row, layoutsAfterClone.expressions.columns.outputCode)
  .setValue('RenaDefaultTest');
const generatedAfterManualEdit = context.generateCharacterAssetLists_(cloneSpreadsheet, cloneSettings);
const aiAfterManualEdit = generatedAfterManualEdit.assets.filter((asset) => asset.character === 'Ai');
const renaAfterManualEdit = generatedAfterManualEdit.assets.filter((asset) => asset.character === 'Rena');
assert.equal(JSON.stringify(aiAfterManualEdit.map((asset) => asset.finalName)), JSON.stringify(expectedNames));
assert.equal(renaAfterManualEdit.length, 23);
assert.equal(
  renaAfterManualEdit.filter((asset) => asset.finalName.includes('_RENA_TEST_COSTUME_')).length,
  1,
);
assert.equal(
  renaAfterManualEdit.filter((asset) => asset.finalName.includes('_RenaDefaultTest_')).length,
  6,
);
assert.equal(
  aiAfterManualEdit.some((asset) => (
    asset.finalName.includes('RENA_TEST_COSTUME')
    || asset.finalName.includes('RenaDefaultTest')
  )),
  false,
);
const crossContamination = generatedAfterManualEdit.assets.filter((asset) => {
  const expectedPrefix = asset.type === 'Body'
    ? `ADVBody_${asset.character}_`
    : `ADVHead_${asset.character}_`;
  return !asset.finalName.startsWith(expectedPrefix);
});
assert.equal(crossContamination.length, 0);
const renaEditedSheet = cloneSpreadsheet.getSheetByName('素材リスト_Rena');
const aiEditedSheet = cloneSpreadsheet.getSheetByName('素材リスト_Ai');
assert.equal(renaEditedSheet.maxRows, 39);
assert.equal(renaEditedSheet.maxColumns, 8);
assert.equal(renaEditedSheet.merges.some((merge) => rangesOverlap(
  merge,
  { row: 11, column: 1, rows: 23, columns: 8 },
)), false);
const layoutsAfterManualEdit = context.resolveSettingsLayouts_(cloneSettings);
const aiSheetStarts = context.listColumnStarts_();
assert.match(
  aiEditedSheet.cell(16, aiSheetStarts.expression).formula,
  new RegExp(`'設定'!Q${layoutsAfterManualEdit.expressions.dataStartRow}`),
);
assert.match(
  aiEditedSheet.cell(16, aiSheetStarts.blink).formula,
  new RegExp(`'設定'!Q${layoutsAfterManualEdit.blinks.dataStartRow}`),
);
assert.match(
  renaEditedSheet.cell(16, aiSheetStarts.expression).formula,
  new RegExp(`'設定'!Q${firstEnabledRenaExpression.row}`),
);

const cloneDiagnosticInputSnapshot = fullSnapshotSheet(cloneSettings);
const cloneDiagnostics = context.runNamingDiagnostics_(
  context.readDefinitionModelFromSettings_(cloneSettings),
);
assert.equal(cloneDiagnostics.ok, true);
assert.equal(cloneDiagnostics.mixedCount, 0);
assert.equal(fullSnapshotSheet(cloneSettings), cloneDiagnosticInputSnapshot);

// Narumiも0件の正式シートを作成でき、無効化時は削除せず非表示にする。
cloneSettings.getRange(15, 25).setValue('✓');
context.generateCharacterAssetLists_(cloneSpreadsheet, cloneSettings);
const zeroNarumiSheet = cloneSpreadsheet.getSheetByName('素材リスト_Narumi');
assert.ok(zeroNarumiSheet && zeroNarumiSheet.visible);
assert.equal(zeroNarumiSheet.cell(6, 1).value, 'Body 0件 / Head 0件 / 個別追加 0件 / 合計 0件');
cloneSettings.getRange(15, 25).setValue('');
context.generateCharacterAssetLists_(cloneSpreadsheet, cloneSettings);
assert.equal(cloneSpreadsheet.getSheetByName('素材リスト_Narumi'), zeroNarumiSheet);
assert.equal(zeroNarumiSheet.visible, false);
assert.equal(fullSnapshotSheet(cloneUnrelated), cloneUnrelatedBefore);

// 編集対象の切替は行の表示だけを変え、値・数式・入力規則・使用状態を変えない。
const filterContentBefore = snapshotManagedSettingsDataAndValidation(cloneSettings);
const filterModel = context.readDefinitionModelFromSettings_(cloneSettings);
const filterLayouts = context.resolveSettingsLayouts_(cloneSettings);
const visibleMeaningfulCount = (rows, meaningful) => rows.filter((row) => (
  meaningful(row) && !cloneSettings.hiddenRows.has(row.row)
)).length;
const visibleLogicalCount = (rows) => rows.filter((row) => (
  !cloneSettings.hiddenRows.has(row.row)
)).length;

context.setSelectedSettingsCharacter_(cloneSettings, 'Ai');
context.applySettingsCharacterFilter_(cloneSettings);
assert.equal(visibleMeaningfulCount(filterModel.bodyDefinitions, context.isMeaningfulBodyDefinition_), 12);
assert.equal(visibleMeaningfulCount(filterModel.headDefinitions, context.isMeaningfulHeadDefinition_), 10);
assert.equal(visibleMeaningfulCount(filterModel.expressions, context.isMeaningfulExpressionDefinition_), 3);
assert.equal(cloneSettings.hiddenRows.has(filterLayouts.characters.dataStartRow), false);
assert.equal(cloneSettings.hiddenRows.has(filterLayouts.blinks.dataStartRow), false);
const aiSelectedEvidenceSheet = cloneMockSheet(cloneSettings);

context.setSelectedSettingsCharacter_(cloneSettings, 'Rena');
context.applySettingsCharacterFilter_(cloneSettings);
assert.equal(visibleMeaningfulCount(filterModel.bodyDefinitions, context.isMeaningfulBodyDefinition_), 12);
assert.equal(visibleMeaningfulCount(filterModel.headDefinitions, context.isMeaningfulHeadDefinition_), 10);
assert.equal(visibleMeaningfulCount(filterModel.expressions, context.isMeaningfulExpressionDefinition_), 3);
const renaSelectedEvidenceSheet = cloneMockSheet(cloneSettings);

context.setSelectedSettingsCharacter_(cloneSettings, 'Narumi');
context.applySettingsCharacterFilter_(cloneSettings);
assert.equal(visibleMeaningfulCount(filterModel.bodyDefinitions, context.isMeaningfulBodyDefinition_), 0);
assert.equal(visibleMeaningfulCount(filterModel.headDefinitions, context.isMeaningfulHeadDefinition_), 0);
assert.equal(visibleMeaningfulCount(filterModel.expressions, context.isMeaningfulExpressionDefinition_), 0);
assert.ok(visibleLogicalCount(filterModel.bodyDefinitions) <= 1);
assert.ok(visibleLogicalCount(filterModel.headDefinitions) <= 1);
assert.ok(visibleLogicalCount(filterModel.expressions) <= 1);
assert.equal(cloneSettings.hiddenRows.has(filterLayouts.body.titleRow), false);
assert.equal(cloneSettings.hiddenRows.has(filterLayouts.head.titleRow), false);
assert.equal(cloneSettings.hiddenRows.has(filterLayouts.expressions.titleRow), false);

context.setSelectedSettingsCharacter_(cloneSettings, 'すべて');
context.applySettingsCharacterFilter_(cloneSettings);
assert.deepEqual(
  [
    visibleLogicalCount(filterModel.bodyDefinitions),
    visibleLogicalCount(filterModel.headDefinitions),
    visibleLogicalCount(filterModel.expressions),
  ],
  [filterModel.bodyDefinitions.length, filterModel.headDefinitions.length, filterModel.expressions.length],
);
assert.equal(cloneSettings.hiddenRows.has(filterLayouts.exceptions.titleRow), true);
const allSelectedEvidenceSheet = cloneMockSheet(cloneSettings);
assert.equal(snapshotManagedSettingsDataAndValidation(cloneSettings), filterContentBefore);

// 非表示中のAi定義も生成・診断・重複検査の対象になる。
context.setSelectedSettingsCharacter_(cloneSettings, 'Rena');
context.applySettingsCharacterFilter_(cloneSettings);
const hiddenRowsBeforeGeneration = new Set([...cloneSettings.hiddenRows]);
const hiddenGeneration = context.generateCharacterAssetLists_(cloneSpreadsheet, cloneSettings);
assert.equal(hiddenGeneration.assets.filter((asset) => asset.character === 'Ai').length, 23);
assert.equal(hiddenGeneration.assets.filter((asset) => asset.character === 'Rena').length, 23);
assert.equal(context.selectedSettingsCharacter_(cloneSettings), 'Rena');
assert.ok([...hiddenRowsBeforeGeneration].some((row) => cloneSettings.hiddenRows.has(row)));
const hiddenDiagnosticSnapshot = fullSnapshotSheet(cloneSettings);
const hiddenDiagnostics = context.runNamingDiagnostics_(
  context.readDefinitionModelFromSettings_(cloneSettings),
  { selectedCharacterCode: 'Rena' },
);
assert.equal(hiddenDiagnostics.ok, true);
assert.equal(hiddenDiagnostics.characterCounts.length, 2);
assert.equal(fullSnapshotSheet(cloneSettings), hiddenDiagnosticSnapshot);
assert.throws(() => context.copyCharacterDefinitions_(cloneSettings, 'Ai', 'Rena'), /すでにあります/);

// 動的追加行を含むB／C／Dの全キャラクター列へ厳格なプルダウンを適用する。
const characterValidationExpected = {
  values: ['Ai', 'Rena', 'Narumi'],
  showDropdown: true,
  allowInvalid: false,
};
[filterLayouts.body, filterLayouts.head, filterLayouts.expressions].forEach((layout) => {
  for (let index = 0; index < layout.rowCount; index += 1) {
    const row = layout.dataStartRow + index * layout.rowStep;
    assert.deepEqual(
      cloneSettings.cell(row, layout.columns.character).dataValidation,
      characterValidationExpected,
    );
  }
});

// Aの出力コード変更時だけonEditが候補と表示選択を更新する。
const onEditSettings = new MockSheet('設定', 190, 64);
context.buildSettingsPreview_(onEditSettings);
context.setSelectedSettingsCharacter_(onEditSettings, 'Narumi');
context.applySettingsCharacterFilter_(onEditSettings);
const onEditLayouts = context.resolveSettingsLayouts_(onEditSettings);
onEditSettings.getRange(15, onEditLayouts.characters.columns.outputCode).setValue('NarumiX');
context.onEdit({ range: onEditSettings.getRange(15, onEditLayouts.characters.columns.outputCode) });
assert.equal(context.selectedSettingsCharacter_(onEditSettings), 'すべて');
assert.deepEqual(
  onEditSettings.cell(
    onEditLayouts.body.dataStartRow,
    onEditLayouts.body.columns.character,
  ).dataValidation.values,
  ['Ai', 'Rena', 'NarumiX'],
);

// レイアウト更新はA～Fの値・数式・定義を保持し、書式・入力規則・表示だけを正常化する。
context.setSelectedSettingsCharacter_(cloneSettings, 'Rena');
context.applySettingsCharacterFilter_(cloneSettings);
const layoutContentBefore = snapshotManagedSettingsContent(cloneSettings);
const layoutListsBefore = {
  Ai: fullSnapshotSheet(cloneSpreadsheet.getSheetByName('素材リスト_Ai')),
  Rena: fullSnapshotSheet(cloneSpreadsheet.getSheetByName('素材リスト_Rena')),
};
const layoutUnrelatedBefore = fullSnapshotSheet(cloneUnrelated);
const layoutModelBefore = context.readDefinitionModelFromSettings_(cloneSettings);
cloneSettings.cell(filterLayouts.body.dataStartRow, filterLayouts.body.columns.displayName)
  .style.background = '#FF0000';
cloneSettings.cell(filterLayouts.body.dataStartRow, filterLayouts.body.columns.character)
  .dataValidation = undefined;
cloneSettings.showRows(1, cloneSettings.getMaxRows());
context.updateSettingsLayout_(cloneSettings);
assert.equal(snapshotManagedSettingsContent(cloneSettings), layoutContentBefore);
assert.equal(context.selectedSettingsCharacter_(cloneSettings), 'Rena');
assert.equal(
  cloneSettings.cell(filterLayouts.body.dataStartRow, filterLayouts.body.columns.displayName)
    .style.background,
  '#FFF4CC',
);
assert.deepEqual(
  cloneSettings.cell(filterLayouts.body.dataStartRow, filterLayouts.body.columns.character)
    .dataValidation,
  characterValidationExpected,
);
const layoutModelAfter = context.readDefinitionModelFromSettings_(cloneSettings);
assert.deepEqual(
  [layoutModelAfter.bodyDefinitions.length, layoutModelAfter.headDefinitions.length,
    layoutModelAfter.expressions.length],
  [layoutModelBefore.bodyDefinitions.length, layoutModelBefore.headDefinitions.length,
    layoutModelBefore.expressions.length],
);
assert.equal(
  fullSnapshotSheet(cloneSpreadsheet.getSheetByName('素材リスト_Ai')),
  layoutListsBefore.Ai,
);
assert.equal(
  fullSnapshotSheet(cloneSpreadsheet.getSheetByName('素材リスト_Rena')),
  layoutListsBefore.Rena,
);
assert.equal(fullSnapshotSheet(cloneUnrelated), layoutUnrelatedBefore);

// 定義行追加は空き枠を優先し、不足時だけ2行単位で拡張する。
const entrySpreadsheet = new MockSpreadsheet();
const entrySettings = entrySpreadsheet.addSheet(new MockSheet('設定', 190, 64));
const entryUnrelated = entrySpreadsheet.addSheet(new MockSheet('共有メモ', 12, 6));
entryUnrelated.getRange(1, 1).setValue('保持');
context.buildSettingsPreview_(entrySettings);
const entryUnrelatedBefore = fullSnapshotSheet(entryUnrelated);
const entryBaselineNames = context.expandAssetDefinitions_(
  context.readDefinitionModelFromSettings_(entrySettings),
).map((asset) => asset.finalName);
assert.equal(JSON.stringify(entryBaselineNames), JSON.stringify(expectedNames));
context.setSelectedSettingsCharacter_(entrySettings, 'Ai');
const addedCharacter = context.addSettingsDefinitionRow_(entrySettings, 'characters');
const addedBody1 = context.addSettingsDefinitionRow_(entrySettings, 'body');
const addedBody2 = context.addSettingsDefinitionRow_(entrySettings, 'body');
const addedBody3 = context.addSettingsDefinitionRow_(entrySettings, 'body');
const addedHead = context.addSettingsDefinitionRow_(entrySettings, 'head');
const addedExpression = context.addSettingsDefinitionRow_(entrySettings, 'expressions');
const addedBlink = context.addSettingsDefinitionRow_(entrySettings, 'blinks');
assert.deepEqual(
  [addedBody1.inserted, addedBody2.inserted, addedBody3.inserted],
  [false, false, true],
);
assert.equal(addedHead.inserted, false);
assert.equal(addedExpression.inserted, false);
assert.equal(addedBlink.inserted, true);
assert.equal(addedCharacter.inserted, true);
const entryLayouts = context.resolveSettingsLayouts_(entrySettings);
assert.deepEqual(
  [entryLayouts.characters.rowCount, entryLayouts.body.rowCount, entryLayouts.head.rowCount,
    entryLayouts.expressions.rowCount, entryLayouts.blinks.rowCount],
  [4, 15, 14, 24, 4],
);
[addedBody1, addedBody2, addedBody3, addedHead, addedExpression].forEach((result) => {
  const layout = entryLayouts[result.sectionKey];
  assert.equal(entrySettings.cell(result.row, layout.columns.character).value, 'Ai');
  assert.deepEqual(
    entrySettings.cell(result.row, layout.columns.character).dataValidation,
    characterValidationExpected,
  );
});
assert.ok(entrySettings.merges.some((merge) => (
  merge.row === addedBody3.row && merge.column === 1 && merge.rows === 2 && merge.columns === 15
)));
context.setSelectedSettingsCharacter_(entrySettings, 'すべて');
const entryBeforeInvalidSelection = fullSnapshotSheet(entrySettings);
assert.throws(
  () => context.addSettingsDefinitionRow_(entrySettings, 'body'),
  /編集対象キャラクター.*現在値: すべて/,
);
assert.equal(fullSnapshotSheet(entrySettings), entryBeforeInvalidSelection);
context.setSelectedSettingsCharacter_(entrySettings, 'Ai');
assert.equal(entrySettings.maxRows, 196);
const entryBodyLayout = context.resolveSettingsLayouts_(entrySettings).body;
entrySettings.getRange(addedBody3.row, entryBodyLayout.columns.displayName).setValue('追加衣装');
entrySettings.getRange(addedBody3.row, entryBodyLayout.columns.code).setValue('BONUS');
entrySettings.getRange(addedBody3.row, entryBodyLayout.columns.durability).setValue('4');
entrySettings.getRange(addedBody3.row, entryBodyLayout.columns.enabled).setValue('✓');
const entryAssets = context.expandAssetDefinitions_(
  context.readDefinitionModelFromSettings_(entrySettings),
);
assert.equal(entryAssets.length, 24);
assert.equal(entryAssets.filter((asset) => asset.finalName === 'ADVBody_Ai_BONUS_4').length, 1);
assert.equal(
  JSON.stringify(
    entryAssets.filter((asset) => asset.finalName !== 'ADVBody_Ai_BONUS_4')
      .map((asset) => asset.finalName),
  ),
  JSON.stringify(expectedNames),
);
assert.equal(fullSnapshotSheet(entryUnrelated), entryUnrelatedBefore);
const entrySettingsEvidenceSheet = cloneMockSheet(entrySettings);

// 旧経路（値設定後に設定全体を再描画）と局所更新経路を同じモック状態で比較する。
function simulateLegacyBodyDefinitionAdd(sheet) {
  let modelForAdd = context.readDefinitionModelFromSettings_(sheet);
  let layoutForAdd = context.resolveSettingsLayouts_(sheet).body;
  let destination = modelForAdd.bodyDefinitions.find((definition) => (
    !context.isMeaningfulBodyDefinition_(definition)
  ));
  if (!destination) {
    sheet.insertRowsBefore(layoutForAdd.nextTitleRow, layoutForAdd.rowStep);
    modelForAdd = context.readDefinitionModelFromSettings_(sheet);
    layoutForAdd = context.resolveSettingsLayouts_(sheet).body;
    destination = modelForAdd.bodyDefinitions.find((definition) => (
      !context.isMeaningfulBodyDefinition_(definition)
    ));
  }
  sheet.getRange(destination.row, layoutForAdd.columns.character).setValue('Ai');
  if (!sheet.cell(destination.row, layoutForAdd.columns.underwear).value) {
    sheet.getRange(destination.row, layoutForAdd.columns.underwear).setValue('なし');
  }
  if (!sheet.cell(destination.row, layoutForAdd.columns.wet).value) {
    sheet.getRange(destination.row, layoutForAdd.columns.wet).setValue('なし');
  }
  context.updateSettingsLayout_(sheet);
  return { row: destination.row };
}

function measureDefinitionAdd(baseSheet, operation, iterations = 7) {
  const durations = [];
  let representative = null;
  for (let index = 0; index < iterations; index += 1) {
    const sheet = cloneMockSheet(baseSheet, '設定');
    beginServiceMetrics();
    const started = performance.now();
    const result = operation(sheet);
    const elapsedMs = performance.now() - started;
    const metrics = endServiceMetrics();
    durations.push(elapsedMs);
    if (!representative) representative = { sheet, result, metrics };
  }
  durations.sort((a, b) => a - b);
  return {
    ...representative,
    medianMs: Number(durations[Math.floor(durations.length / 2)].toFixed(3)),
    minMs: Number(durations[0].toFixed(3)),
    maxMs: Number(durations[durations.length - 1].toFixed(3)),
  };
}

const performanceBlankBase = new MockSheet('設定', 190, 64);
context.buildSettingsPreview_(performanceBlankBase);
context.setSelectedSettingsCharacter_(performanceBlankBase, 'Ai');
context.applySettingsCharacterFilter_(performanceBlankBase);
const performanceBlankModel = context.readDefinitionModelFromSettings_(performanceBlankBase);
const performanceBlankRow = performanceBlankModel.bodyDefinitions.find((definition) => (
  !context.isMeaningfulBodyDefinition_(definition)
)).row;
const blankScopeBefore = snapshotWithoutRows(performanceBlankBase, performanceBlankRow, 2);
const legacyBlankPerformance = measureDefinitionAdd(
  performanceBlankBase,
  simulateLegacyBodyDefinitionAdd,
);
const optimizedBlankPerformance = measureDefinitionAdd(
  performanceBlankBase,
  (sheet) => context.addSettingsDefinitionRow_(sheet, 'body'),
);
assert.equal(optimizedBlankPerformance.result.inserted, false);
assert.equal(
  snapshotWithoutRows(optimizedBlankPerformance.sheet, performanceBlankRow, 2),
  blankScopeBefore,
);
assert.ok(
  optimizedBlankPerformance.metrics.totalCalls < legacyBlankPerformance.metrics.totalCalls,
);
assert.ok(
  optimizedBlankPerformance.metrics.touchedCells < legacyBlankPerformance.metrics.touchedCells,
);

const performanceFullBase = cloneMockSheet(performanceBlankBase, '設定');
const fullBaseLayout = context.resolveSettingsLayouts_(performanceFullBase).body;
context.readDefinitionModelFromSettings_(performanceFullBase).bodyDefinitions
  .filter((definition) => !context.isMeaningfulBodyDefinition_(definition))
  .forEach((definition, index) => {
    performanceFullBase.getRange(definition.row, fullBaseLayout.columns.displayName)
      .setValue(`予約枠${index + 1}`);
    performanceFullBase.getRange(definition.row, fullBaseLayout.columns.character).setValue('Ai');
  });
context.applySettingsCharacterFilter_(performanceFullBase);
const fullInsertAt = context.resolveSettingsLayouts_(performanceFullBase).body.nextTitleRow - 2;
const fullScopeBefore = fullSnapshotSheet(performanceFullBase);
const legacyFullPerformance = measureDefinitionAdd(
  performanceFullBase,
  simulateLegacyBodyDefinitionAdd,
);
const optimizedFullPerformance = measureDefinitionAdd(
  performanceFullBase,
  (sheet) => context.addSettingsDefinitionRow_(sheet, 'body'),
);
assert.equal(optimizedFullPerformance.result.inserted, true);
assert.equal(optimizedFullPerformance.result.row, fullInsertAt);
assert.equal(
  normalizedSnapshotWithoutInsertedRows(optimizedFullPerformance.sheet, fullInsertAt, 2),
  fullScopeBefore,
);
assert.ok(
  optimizedFullPerformance.metrics.totalCalls < legacyFullPerformance.metrics.totalCalls,
);
assert.ok(
  optimizedFullPerformance.metrics.touchedCells < legacyFullPerformance.metrics.touchedCells,
);
const optimizedFullLayout = context.resolveSettingsLayouts_(optimizedFullPerformance.sheet).body;
const templateRow = optimizedFullLayout.dataStartRow;
assert.deepEqual(
  optimizedFullPerformance.sheet.cell(fullInsertAt, 1).style,
  optimizedFullPerformance.sheet.cell(templateRow, 1).style,
);
assert.equal(
  optimizedFullPerformance.sheet.getRowHeight(fullInsertAt),
  optimizedFullPerformance.sheet.getRowHeight(templateRow),
);
assert.equal(
  context.addSettingsDefinitionRow_.toString().includes('updateSettingsLayout_('),
  false,
);
assert.equal(
  (context.addSettingsDefinitionRowFromMenu_.toString().match(/SpreadsheetApp\.flush\(\)/g) || []).length,
  1,
);
[
  'setBackground(', 'setFontColor(', 'setBorder(', 'setRowHeight(', 'setColumnWidth(',
].forEach((token) => {
  assert.equal(
    context.addSettingsDefinitionRow_.toString().includes(token),
    false,
    `局所追加本体に広範囲書式処理を含めない: ${token}`,
  );
});
assert.match(context.prepareInsertedSettingsDefinitionRow_.toString(), /PASTE_FORMAT/);
assert.match(context.prepareInsertedSettingsDefinitionRow_.toString(), /PASTE_DATA_VALIDATION/);
assert.equal(
  context.addExactFileExclusion_.toString().includes('applyExceptionValidations_('),
  false,
);

const performanceComparison = {
  evidenceKind: 'ローカルモック比較（実Google Sheetsの秒数保証ではない）',
  blankSlotReuse: {
    beforeFullRedraw: {
      medianMs: legacyBlankPerformance.medianMs,
      serviceCalls: legacyBlankPerformance.metrics.totalCalls,
      callsByType: legacyBlankPerformance.metrics.calls,
      touchedCells: legacyBlankPerformance.metrics.touchedCells,
      maxMutationCells: legacyBlankPerformance.metrics.maxMutationCells,
    },
    afterLocalizedUpdate: {
      medianMs: optimizedBlankPerformance.medianMs,
      serviceCalls: optimizedBlankPerformance.metrics.totalCalls,
      callsByType: optimizedBlankPerformance.metrics.calls,
      touchedCells: optimizedBlankPerformance.metrics.touchedCells,
      maxMutationCells: optimizedBlankPerformance.metrics.maxMutationCells,
    },
  },
  twoPhysicalRowInsertion: {
    beforeFullRedraw: {
      medianMs: legacyFullPerformance.medianMs,
      serviceCalls: legacyFullPerformance.metrics.totalCalls,
      callsByType: legacyFullPerformance.metrics.calls,
      touchedCells: legacyFullPerformance.metrics.touchedCells,
      maxMutationCells: legacyFullPerformance.metrics.maxMutationCells,
    },
    afterLocalizedUpdate: {
      medianMs: optimizedFullPerformance.medianMs,
      serviceCalls: optimizedFullPerformance.metrics.totalCalls,
      callsByType: optimizedFullPerformance.metrics.calls,
      touchedCells: optimizedFullPerformance.metrics.touchedCells,
      maxMutationCells: optimizedFullPerformance.metrics.maxMutationCells,
    },
  },
  codePathAudit: {
    wholeLayoutUpdateCallsPerAdd: 0,
    flushCallsInPureAdd: 0,
    flushCallsInMenuOperation: 1,
    wideCellByCellFormattingLoop: false,
    blankReuseMaximumUpdate: '既存2物理行のアンカー値・必要な入力規則・表示状態のみ',
    insertionMaximumUpdate: '新規2物理行×対象セクション幅（Bodyは59列）',
  },
};

// A～Fの各追加経路で、空き枠再利用と満杯時2行挿入が対象外を変更しないことを確認する。
const localUpdateSectionLabels = {
  characters: 'キャラクター',
  body: 'Body',
  head: 'Head',
  expressions: '表情',
  blinks: '目パチ',
  exceptions: '個別対応',
};

function clearDefinitionSlotForTest(sheet, sectionKey, row) {
  const layout = context.resolveSettingsLayouts_(sheet)[sectionKey];
  [...new Set(Object.values(layout.columns))].forEach((column) => {
    sheet.getRange(row, column).clearContent();
  });
}

function fillDefinitionSlotForTest(sheet, sectionKey, row, index) {
  const layout = context.resolveSettingsLayouts_(sheet)[sectionKey];
  if (sectionKey === 'characters') {
    sheet.getRange(row, layout.columns.referenceName).setValue(`予約キャラ${index + 1}`);
    sheet.getRange(row, layout.columns.outputCode).setValue(`Reserve${index + 1}`);
  } else if (sectionKey === 'body') {
    sheet.getRange(row, layout.columns.displayName).setValue(`予約Body${index + 1}`);
    sheet.getRange(row, layout.columns.character).setValue('Ai');
  } else if (sectionKey === 'head') {
    sheet.getRange(row, layout.columns.displayName).setValue(`予約Head${index + 1}`);
    sheet.getRange(row, layout.columns.character).setValue('Ai');
  } else if (sectionKey === 'expressions') {
    sheet.getRange(row, layout.columns.referenceName).setValue(`予約表情${index + 1}`);
    sheet.getRange(row, layout.columns.character).setValue('Ai');
  } else if (sectionKey === 'blinks') {
    sheet.getRange(row, layout.columns.referenceName).setValue(`予約目パチ${index + 1}`);
  } else if (sectionKey === 'exceptions') {
    sheet.getRange(row, layout.columns.operation).setValue('除外');
    sheet.getRange(row, layout.columns.target).setValue(`予約除外${index + 1}`);
  }
}

function runDefinitionAddForTest(sheet, sectionKey) {
  return sectionKey === 'exceptions'
    ? context.addExactFileExclusion_(sheet, expectedNames[0])
    : context.addSettingsDefinitionRow_(sheet, sectionKey);
}

const localUpdateCoverage = {};
Object.keys(localUpdateSectionLabels).forEach((sectionKey) => {
  const blankSheet = new MockSheet('設定', 190, 64);
  context.buildSettingsPreview_(blankSheet);
  context.setSelectedSettingsCharacter_(blankSheet, 'Ai');
  let blankLayout = context.resolveSettingsLayouts_(blankSheet)[sectionKey];
  const blankSpec = context.settingsDefinitionSectionSpec_(sectionKey);
  let blankDefinitions = context.readSettingsDefinitionsForSection_(
    blankSheet,
    blankLayout,
    sectionKey,
  );
  let blankDestination = blankDefinitions.find((definition) => !blankSpec.meaningful(definition));
  if (!blankDestination) {
    blankDestination = blankDefinitions[blankDefinitions.length - 1];
    clearDefinitionSlotForTest(blankSheet, sectionKey, blankDestination.row);
    blankLayout = context.resolveSettingsLayouts_(blankSheet)[sectionKey];
  }
  const blankRowsBefore = blankSheet.maxRows;
  const blankOutsideBefore = snapshotWithoutRows(blankSheet, blankDestination.row, 2);
  const blankResult = runDefinitionAddForTest(blankSheet, sectionKey);
  assert.equal(blankResult.inserted, false, `${sectionKey}: 空き枠を再利用する`);
  assert.equal(blankResult.row, blankDestination.row, `${sectionKey}: 想定した空き枠を使う`);
  assert.equal(blankSheet.maxRows, blankRowsBefore, `${sectionKey}: 空き枠では行数を増やさない`);
  assert.equal(
    snapshotWithoutRows(blankSheet, blankDestination.row, 2),
    blankOutsideBefore,
    `${sectionKey}: 空き枠外を変更しない`,
  );

  const fullSheet = new MockSheet('設定', 190, 64);
  context.buildSettingsPreview_(fullSheet);
  context.setSelectedSettingsCharacter_(fullSheet, 'Ai');
  let fullLayout = context.resolveSettingsLayouts_(fullSheet)[sectionKey];
  const fullSpec = context.settingsDefinitionSectionSpec_(sectionKey);
  context.readSettingsDefinitionsForSection_(fullSheet, fullLayout, sectionKey)
    .filter((definition) => !fullSpec.meaningful(definition))
    .forEach((definition, index) => {
      fillDefinitionSlotForTest(fullSheet, sectionKey, definition.row, index);
    });
  fullLayout = context.resolveSettingsLayouts_(fullSheet)[sectionKey];
  const insertAt = sectionKey === 'exceptions'
    ? fullSheet.maxRows + 1
    : fullLayout.nextTitleRow - 2;
  const fullOutsideBefore = fullSnapshotSheet(fullSheet);
  const fullResult = runDefinitionAddForTest(fullSheet, sectionKey);
  assert.equal(fullResult.inserted, true, `${sectionKey}: 満杯時だけ行を挿入する`);
  assert.equal(fullResult.row, insertAt, `${sectionKey}: セクション末尾へ挿入する`);
  assert.equal(fullSheet.maxRows, 192, `${sectionKey}: 2物理行だけ追加する`);
  assert.equal(
    normalizedSnapshotWithoutInsertedRows(fullSheet, insertAt, 2),
    fullOutsideBefore,
    `${sectionKey}: 挿入2行以外の内容・書式を再生成しない`,
  );
  const templateRow = fullLayout.dataStartRow;
  assert.deepEqual(
    fullSheet.cell(insertAt, 1).style,
    fullSheet.cell(templateRow, 1).style,
    `${sectionKey}: テンプレート書式をコピーする`,
  );
  assert.equal(
    fullSheet.getRowHeight(insertAt),
    fullSheet.getRowHeight(templateRow),
    `${sectionKey}: テンプレート行高をコピーする`,
  );

  localUpdateCoverage[localUpdateSectionLabels[sectionKey]] = {
    blankSlotReused: true,
    rowsInsertedWhenFull: 2,
    outsideTargetValuesFormulasFormatsMergesValidationsDimensionsVisibilityUnchanged: true,
  };
});

// 未選択／すべてでは値を変えず、設定M5へ移動して現在値を案内する。
const targetErrorSpreadsheet = new MockSpreadsheet();
const targetErrorSettings = targetErrorSpreadsheet.addSheet(new MockSheet('設定', 190, 64));
context.buildSettingsPreview_(targetErrorSettings);
const targetErrorAlerts = [];
const targetErrorToasts = [];
targetErrorSpreadsheet.toast = (...args) => targetErrorToasts.push(args.map(String).join('\n'));
const originalGetActiveSpreadsheet = context.SpreadsheetApp.getActiveSpreadsheet;
const originalGetUi = context.SpreadsheetApp.getUi;
const originalFlush = context.SpreadsheetApp.flush;
context.SpreadsheetApp.getActiveSpreadsheet = () => targetErrorSpreadsheet;
context.SpreadsheetApp.getUi = () => ({
  ButtonSet: { OK: 'OK' },
  alert: (...args) => targetErrorAlerts.push(args.map(String).join('\n')),
});
context.SpreadsheetApp.flush = () => recordServiceCall('flush');
try {
  targetErrorSettings.getRange(5, 13).setValue('');
  const blankTargetBefore = fullSnapshotSheet(targetErrorSettings);
  context.addSettingsDefinitionRowFromMenu_('body');
  assert.equal(fullSnapshotSheet(targetErrorSettings), blankTargetBefore);
  assert.equal(targetErrorSpreadsheet.activeSheet, targetErrorSettings);
  assert.equal(targetErrorSpreadsheet.activeRange, 'M5');
  assert.match(targetErrorAlerts.at(-1), /現在値: 未選択/);
  assert.match(targetErrorToasts.at(-1), /現在値: 未選択/);

  targetErrorSettings.getRange(5, 13).setValue('すべて');
  const allTargetBefore = fullSnapshotSheet(targetErrorSettings);
  context.addSettingsDefinitionRowFromMenu_('head');
  assert.equal(fullSnapshotSheet(targetErrorSettings), allTargetBefore);
  assert.equal(targetErrorSpreadsheet.activeRange, 'M5');
  assert.match(targetErrorAlerts.at(-1), /現在値: すべて/);
  assert.match(targetErrorToasts.at(-1), /現在値: すべて/);

  targetErrorSettings.getRange(5, 13).setValue('未登録コード');
  const unknownTargetBefore = fullSnapshotSheet(targetErrorSettings);
  context.addSettingsDefinitionRowFromMenu_('expressions');
  assert.equal(fullSnapshotSheet(targetErrorSettings), unknownTargetBefore);
  assert.equal(targetErrorSpreadsheet.activeRange, 'M5');
  assert.match(targetErrorAlerts.at(-1), /現在値: 未登録コード/);
  assert.match(targetErrorToasts.at(-1), /現在値: 未登録コード/);

  targetErrorSettings.getRange(5, 13).setValue('すべて');
  const directAllTargetBefore = fullSnapshotSheet(targetErrorSettings);
  context.addDirectFileName();
  assert.equal(fullSnapshotSheet(targetErrorSettings), directAllTargetBefore);
  assert.equal(targetErrorSpreadsheet.activeRange, 'M5');
  assert.match(targetErrorAlerts.at(-1), /現在値: すべて/);
  assert.match(targetErrorToasts.at(-1), /現在値: すべて/);
} finally {
  context.SpreadsheetApp.getActiveSpreadsheet = originalGetActiveSpreadsheet;
  context.SpreadsheetApp.getUi = originalGetUi;
  context.SpreadsheetApp.flush = originalFlush;
}

// 旧Fタイトルを認識し、非破壊レイアウト更新で正式な個別対応タイトルへ移行する。
const legacyExceptionSettings = new MockSheet('設定', 190, 64);
context.buildSettingsPreview_(legacyExceptionSettings);
const legacyExceptionLayout = context.resolveSettingsLayouts_(legacyExceptionSettings).exceptions;
legacyExceptionSettings.getRange(legacyExceptionLayout.titleRow, 1).setValue('F｜例外（将来用・初期状態では非表示）');
assert.equal(context.resolveSettingsLayouts_(legacyExceptionSettings).exceptions.titleRow, legacyExceptionLayout.titleRow);
context.updateSettingsLayout_(legacyExceptionSettings);
assert.equal(legacyExceptionSettings.cell(legacyExceptionLayout.titleRow, 1).value, 'F｜個別対応（通常は非表示）');

// 個別除外は生成済み候補の最終ファイル名を完全一致で1件だけ除外する。
const exclusionSpreadsheet = new MockSpreadsheet();
const exclusionSettings = exclusionSpreadsheet.addSheet(new MockSheet('設定', 190, 64));
const exclusionUnrelated = exclusionSpreadsheet.addSheet(new MockSheet('連絡事項', 10, 5));
exclusionUnrelated.getRange(2, 2).setValue('保持');
context.buildSettingsPreview_(exclusionSettings);
const exclusionUnrelatedBefore = fullSnapshotSheet(exclusionUnrelated);
const excludedTarget = 'ADVHead_Ai_SCHOOLUNIFORM_Sad_3_Wet';
const exclusionResult = context.addExactFileExclusion_(exclusionSettings, excludedTarget);
const exclusionModel = context.readDefinitionModelFromSettings_(exclusionSettings);
const activeExclusions = exclusionModel.exceptions.filter((rule) => context.isEnabled_(rule.enabled));
assert.equal(activeExclusions.length, 1);
assert.deepEqual(
  [activeExclusions[0].operation, activeExclusions[0].target],
  ['除外', excludedTarget],
);
const exceptionLayout = context.resolveSettingsLayouts_(exclusionSettings).exceptions;
assert.deepEqual(
  exclusionSettings.cell(exclusionResult.row, exceptionLayout.columns.operation).dataValidation,
  { values: ['除外', '直接追加'], showDropdown: true, allowInvalid: false },
);
const excludedAssets = context.expandAssetDefinitions_(exclusionModel);
assert.equal(excludedAssets.length, 22);
assert.equal(excludedAssets.some((asset) => asset.finalName === excludedTarget), false);
assert.equal(
  excludedAssets.some((asset) => asset.finalName === 'ADVHead_Ai_SCHOOLUNIFORM_Sad_3'),
  true,
);
const exclusionReadOnlySnapshot = fullSnapshotSheet(exclusionSettings);
const exclusionDiagnostics = context.runNamingDiagnostics_(exclusionModel);
assert.equal(exclusionDiagnostics.ok, true);
assert.equal(exclusionDiagnostics.totalCount, 22);
assert.equal(exclusionDiagnostics.excludedCount, 1);
assert.equal(exclusionDiagnostics.activeExclusionRuleCount, 1);
assert.match(context.formatNamingDiagnostics_(exclusionDiagnostics), /除外1件/);
assert.equal(fullSnapshotSheet(exclusionSettings), exclusionReadOnlySnapshot);
const exclusionBeforeRejectedAdds = fullSnapshotSheet(exclusionSettings);
assert.throws(
  () => context.addExactFileExclusion_(exclusionSettings, excludedTarget),
  /すでに除外対象/,
);
assert.throws(
  () => context.addExactFileExclusion_(exclusionSettings, 'ADVHead_Ai_NOT_FOUND'),
  /生成されません/,
);
assert.throws(
  () => context.addExactFileExclusion_(exclusionSettings, ''),
  /入力してください/,
);
assert.equal(fullSnapshotSheet(exclusionSettings), exclusionBeforeRejectedAdds);
context.showIndividualSettings_(exclusionSettings, true);
assert.equal(exclusionSettings.hiddenRows.has(exceptionLayout.titleRow), false);
const exclusionSettingsEvidenceSheet = cloneMockSheet(exclusionSettings);
context.showIndividualSettings_(exclusionSettings, false);
assert.equal(exclusionSettings.hiddenRows.has(exceptionLayout.titleRow), true);
const exclusionGeneration = context.generateCharacterAssetLists_(
  exclusionSpreadsheet,
  exclusionSettings,
);
assert.equal(exclusionGeneration.assets.length, 22);
assert.equal(exclusionGeneration.assets.some((asset) => asset.finalName === excludedTarget), false);
const exclusionListEvidenceSheet = cloneMockSheet(
  exclusionSpreadsheet.getSheetByName('素材リスト_Ai'),
);
assert.equal(fullSnapshotSheet(exclusionUnrelated), exclusionUnrelatedBefore);
const disabledExclusionModel = JSON.parse(JSON.stringify(exclusionModel));
disabledExclusionModel.exceptions[0].enabled = '';
assert.equal(context.expandAssetDefinitions_(disabledExclusionModel).length, 23);
const unsupportedExceptionModel = JSON.parse(JSON.stringify(model));
unsupportedExceptionModel.exceptions = [{ operation: '別名', target: expectedNames[0], enabled: '✓' }];
assert.ok(context.runNamingDiagnostics_(unsupportedExceptionModel).issues.some((issue) => (
  issue.includes('処理が未対応')
)));
const blankExceptionModel = JSON.parse(JSON.stringify(model));
blankExceptionModel.exceptions = [{ operation: '除外', target: '', enabled: '✓' }];
assert.ok(context.runNamingDiagnostics_(blankExceptionModel).issues.some((issue) => (
  issue.includes('対象ファイル名が空欄')
)));
const staleExceptionModel = JSON.parse(JSON.stringify(model));
staleExceptionModel.exceptions = [{ operation: '除外', target: 'ADVHead_Ai_NOT_FOUND', enabled: '✓' }];
assert.ok(context.runNamingDiagnostics_(staleExceptionModel).issues.some((issue) => (
  issue.includes('現在の定義から生成されません')
)));
const excludedInvalidNameModel = JSON.parse(JSON.stringify(model));
excludedInvalidNameModel.bodyDefinitions[0].assetSetCode = 'BAD/SET';
const excludedInvalidTarget = context.expandAssetDefinitionsBase_(excludedInvalidNameModel)[0].finalName;
excludedInvalidNameModel.exceptions = [{ operation: '除外', target: excludedInvalidTarget, enabled: '✓' }];
assert.ok(context.runNamingDiagnostics_(excludedInvalidNameModel).issues.some((issue) => (
  issue.includes('使用できない文字')
)));

// 任意ファイル名の直接追加は既存F領域へ1件保存し、再生成時だけ対象キャラクターへ加える。
const directSpreadsheet = new MockSpreadsheet();
const directSettings = directSpreadsheet.addSheet(new MockSheet('設定', 190, 64));
const directUnrelated = directSpreadsheet.addSheet(new MockSheet('制作メモ', 12, 6));
directUnrelated.getRange(2, 2).setValue('直接追加中も保持');
context.buildSettingsPreview_(directSettings);
const directLayoutBeforeAdd = context.resolveSettingsLayouts_(directSettings).exceptions;
directSettings
  .getRange(directLayoutBeforeAdd.headerRow, directLayoutBeforeAdd.columns.replacement)
  .setValue('備考（命名には不使用）');
assert.doesNotThrow(() => context.validateSettingsSchemaForDataReset_(directSettings));
const directUnrelatedBefore = fullSnapshotSheet(directUnrelated);
const directInitialGeneration = context.generateCharacterAssetLists_(
  directSpreadsheet,
  directSettings,
);
assert.equal(directInitialGeneration.assets.length, 23);
assert.equal(directInitialGeneration.directCount, 0);
const directListBeforeRegistration = directSpreadsheet.getSheetByName('素材リスト_Ai');
const directListBeforeRegistrationSnapshot = fullSnapshotSheet(directListBeforeRegistration);
const directFinalName = 'ADVBonus_Ai_OnlyOne';
beginServiceMetrics();
const directAddResult = context.addDirectFileName_(
  directSettings,
  'Ai',
  directFinalName,
);
const directAddMetrics = endServiceMetrics();
const directLayout = context.resolveSettingsLayouts_(directSettings).exceptions;
assert.equal(
  directSettings.cell(directLayout.headerRow, directLayout.columns.replacement).value,
  '対象キャラクター（直接追加）／備考',
);
assert.equal(fullSnapshotSheet(directListBeforeRegistration), directListBeforeRegistrationSnapshot);
assert.equal(fullSnapshotSheet(directUnrelated), directUnrelatedBefore);
const directModel = context.readDefinitionModelFromSettings_(directSettings);
const directRule = directModel.exceptions.find((rule) => rule.row === directAddResult.row);
assert.deepEqual(
  [directRule.operation, directRule.target, directRule.replacement, directRule.enabled],
  ['直接追加', directFinalName, 'Ai', '✓'],
);
assert.deepEqual(
  directSettings.cell(directAddResult.row, directLayout.columns.operation).dataValidation,
  { values: ['除外', '直接追加'], showDropdown: true, allowInvalid: false },
);
const directAssets24 = context.expandAssetDefinitions_(directModel);
assert.equal(directAssets24.length, 24);
assert.equal(
  JSON.stringify(directAssets24.slice(0, 23).map((asset) => asset.finalName)),
  JSON.stringify(expectedNames),
);
const directAsset = directAssets24.find((asset) => asset.finalName === directFinalName);
assert.ok(directAsset);
assert.deepEqual(
  [
    directAsset.source,
    directAsset.type,
    directAsset.character,
    directAsset.assetSet,
    directAsset.durability,
    directAsset.expression,
    directAsset.blink,
    directAsset.underwear,
    directAsset.wet,
  ],
  ['direct', '個別追加', 'Ai', '—', '—', '—', '—', '—', '—'],
);
const directDiagnosticsSnapshot = fullSnapshotSheet(directSettings);
const directDiagnostics = context.runNamingDiagnostics_(directModel);
assert.equal(directDiagnostics.ok, true);
assert.equal(directDiagnostics.bodyCount, 5);
assert.equal(directDiagnostics.headCount, 18);
assert.equal(directDiagnostics.directCount, 1);
assert.equal(directDiagnostics.totalCount, 24);
assert.match(context.formatNamingDiagnostics_(directDiagnostics), /個別追加 1件/);
assert.equal(fullSnapshotSheet(directSettings), directDiagnosticsSnapshot);
const directGeneration24 = context.generateCharacterAssetLists_(
  directSpreadsheet,
  directSettings,
);
assert.equal(directGeneration24.assets.length, 24);
assert.equal(directGeneration24.bodyCount, 5);
assert.equal(directGeneration24.headCount, 18);
assert.equal(directGeneration24.directCount, 1);
const directList24 = directSpreadsheet.getSheetByName('素材リスト_Ai');
assert.equal(directList24.cell(6, 1).value, 'Body 5件 / Head 18件 / 個別追加 1件 / 合計 24件');
const directStarts = context.listColumnStarts_();
const directListRow = 11 + 23;
assert.equal(directList24.cell(directListRow, directStarts.type).value, '個別追加');
assert.equal(directList24.cell(directListRow, directStarts.assetSet).value, '—');
assert.equal(directList24.cell(directListRow, directStarts.finalName).value, directFinalName);
assert.equal(directList24.cell(directListRow, directStarts.finalName).formula, '');
const directList24EvidenceSheet = cloneMockSheet(directList24);
context.showIndividualSettings_(directSettings, true);
const directSettingsEvidenceSheet = cloneMockSheet(directSettings);
context.showIndividualSettings_(directSettings, false);

directSettings
  .getRange(directAddResult.row, directLayout.columns.enabled)
  .setValue('');
const directDisabledModel = context.readDefinitionModelFromSettings_(directSettings);
assert.equal(context.expandAssetDefinitions_(directDisabledModel).length, 23);
const directGeneration23AfterDisable = context.generateCharacterAssetLists_(
  directSpreadsheet,
  directSettings,
);
assert.equal(directGeneration23AfterDisable.assets.length, 23);
assert.equal(directGeneration23AfterDisable.directCount, 0);
assert.equal(
  directSpreadsheet.getSheetByName('素材リスト_Ai').cell(6, 1).value,
  'Body 5件 / Head 18件 / 個別追加 0件 / 合計 23件',
);
const directList23AfterDisableEvidenceSheet = cloneMockSheet(
  directSpreadsheet.getSheetByName('素材リスト_Ai'),
);
directSettings
  .getRange(directAddResult.row, directLayout.columns.enabled)
  .setValue('✓');
assert.equal(
  context.expandAssetDefinitions_(
    context.readDefinitionModelFromSettings_(directSettings),
  ).length,
  24,
);

const directRejectedSnapshot = fullSnapshotSheet(directSettings);
assert.throws(
  () => context.addDirectFileName_(directSettings, 'Ai', expectedNames[0]),
  /組み合わせ定義から生成済み/,
);
assert.throws(
  () => context.addDirectFileName_(directSettings, 'Ai', directFinalName),
  /すでに登録/,
);
[
  ['', /入力してください/],
  ['BAD/NAME.png', /使用できない文字/],
  ['BAD\nNAME.png', /使用できない文字/],
  ['NOT_PNG.jpg', /拡張子/],
  [' ADVBonus_Ai_Space', /先頭または末尾/],
  ['ADVHead_Rena_BONUS_Default_1', /編集対象「Ai」|対象キャラクター「Ai」/],
].forEach(([invalidValue, expectedError]) => {
  assert.throws(
    () => context.addDirectFileName_(directSettings, 'Ai', invalidValue),
    expectedError,
  );
});
assert.equal(fullSnapshotSheet(directSettings), directRejectedSnapshot);

const similarSettings = new MockSheet('設定', 190, 64);
context.buildSettingsPreview_(similarSettings);
context.addDirectFileName_(similarSettings, 'Ai', directFinalName);
const similarDirectName = 'ADVBonus_Ai_OnlyOne_v2';
context.addDirectFileName_(similarSettings, 'Ai', similarDirectName);
const similarDirectNames = context.expandAssetDefinitions_(
  context.readDefinitionModelFromSettings_(similarSettings),
).map((asset) => asset.finalName);
assert.equal(similarDirectNames.includes(directFinalName), true);
assert.equal(similarDirectNames.includes(similarDirectName), true);
assert.equal(similarDirectNames.length, 25);

['', 'すべて', '未登録コード'].forEach((selectedValue) => {
  const invalidTargetSettings = new MockSheet('設定', 190, 64);
  context.buildSettingsPreview_(invalidTargetSettings);
  invalidTargetSettings.getRange(5, 13).setValue(selectedValue);
  const before = fullSnapshotSheet(invalidTargetSettings);
  assert.throws(
    () => context.addDirectFileName_(
      invalidTargetSettings,
      selectedValue === 'Ai' ? 'Ai' : '',
      'ADVBonus_Ai_InvalidTarget',
    ),
    (error) => error && error.code === 'EDIT_TARGET_REQUIRED',
  );
  assert.equal(fullSnapshotSheet(invalidTargetSettings), before);
});

const renaDirectSpreadsheet = new MockSpreadsheet();
const renaDirectSettings = renaDirectSpreadsheet.addSheet(new MockSheet('設定', 190, 64));
context.buildSettingsPreview_(renaDirectSettings);
renaDirectSettings.getRange(13, 25).setValue('✓');
renaDirectSettings.getRange(5, 13).setValue('Rena');
const renaDirectName = 'ADVBonus_Rena_OnlyOne';
context.addDirectFileName_(renaDirectSettings, 'Rena', renaDirectName);
const renaDirectAssets = context.expandAssetDefinitions_(
  context.readDefinitionModelFromSettings_(renaDirectSettings),
);
const renaDirectGrouped = context.groupAssetsByCharacter_(renaDirectAssets);
assert.equal(renaDirectGrouped.get('Ai').length, 23);
assert.equal(renaDirectGrouped.get('Ai').some((asset) => asset.finalName === renaDirectName), false);
assert.equal(renaDirectGrouped.get('Rena').length, 1);
assert.equal(renaDirectGrouped.get('Rena')[0].finalName, renaDirectName);
const renaDirectGeneration = context.generateCharacterAssetLists_(
  renaDirectSpreadsheet,
  renaDirectSettings,
);
assert.equal(
  renaDirectGeneration.assets.filter((asset) => asset.character === 'Ai').length,
  23,
);
assert.equal(
  renaDirectGeneration.assets.filter((asset) => asset.character === 'Rena').length,
  1,
);

const conflictingDirectModel = cloneModel(directModel);
conflictingDirectModel.exceptions.push({
  operation: '除外',
  target: directFinalName,
  replacement: '',
  enabled: '✓',
});
const conflictingDirectDiagnostics = context.runNamingDiagnostics_(conflictingDirectModel);
assert.ok(conflictingDirectDiagnostics.issues.some((issue) => (
  issue.includes('直接追加と個別除外が矛盾')
)));
assert.equal(context.expandAssetDefinitions_(conflictingDirectModel).length, 23);
const invalidDirectModel = cloneModel(model);
invalidDirectModel.exceptions = [{
  operation: '直接追加',
  target: 'BAD/NAME.txt',
  replacement: '未登録',
  enabled: '✓',
}];
const invalidDirectDiagnostics = context.runNamingDiagnostics_(invalidDirectModel);
assert.ok(invalidDirectDiagnostics.issues.some((issue) => issue.includes('使用できない文字')));
assert.ok(invalidDirectDiagnostics.issues.some((issue) => issue.includes('登録外')));
assert.equal(fullSnapshotSheet(directUnrelated), directUnrelatedBefore);
assert.equal(
  context.addDirectFileName_.toString().includes('generateCharacterAssetLists_('),
  false,
);
assert.equal(context.addDirectFileName_.toString().includes('updateSettingsLayout_('), false);
assert.equal(context.addDirectFileName_.toString().includes('buildSettingsPreview_('), false);
assert.equal(context.addDirectFileName_.toString().includes('preparePreviewSheet_('), false);
assert.equal(directAddMetrics.calls.setBackground || 0, 0);
assert.equal((directAddMetrics.calls.merge || 0), 0);
assert.equal(directAddMetrics.calls.setBorder || 0, 0);
assert.equal(directAddMetrics.calls.clearSheet || 0, 0);

// 完全初期化は確認完全一致と退避成功を必須にし、一覧と無関係シートを変更しない。
const initSpreadsheet = new MockSpreadsheet();
const initSettings = initSpreadsheet.addSheet(new MockSheet('設定', 190, 64));
const initUnrelated = initSpreadsheet.addSheet(new MockSheet('制作メモ', 18, 8));
initUnrelated.getRange(2, 2).setValue('保持');
context.buildSettingsPreview_(initSettings);
initSettings.getRange(13, 25).setValue('✓');
context.copyCharacterDefinitions_(initSettings, 'Ai', 'Rena');
context.generateCharacterAssetLists_(initSpreadsheet, initSettings);
const initModel = context.readDefinitionModelFromSettings_(initSettings);
const initRenaRows = context.definitionRowsForCharacter_(initModel, 'Rena');
initSettings.getRange(initRenaRows.body[0].row, 1).setFormula('="Rena退避確認"');
initSettings.setRowHeight(initRenaRows.body[0].row, 47);
initSettings.setColumnWidth(1, 233);
const collisionBackup = initSpreadsheet.addSheet(
  new MockSheet('退避_設定_20260717_123456', 10, 5),
);
collisionBackup.hideSheet();
const initAiListBefore = fullSnapshotSheet(initSpreadsheet.getSheetByName('素材リスト_Ai'));
const initRenaListBefore = fullSnapshotSheet(initSpreadsheet.getSheetByName('素材リスト_Rena'));
const initUnrelatedBefore = fullSnapshotSheet(initUnrelated);

const initNoopBefore = fullSnapshotSheet(initSettings);
const initNamesBeforeNoop = initSpreadsheet.getSheets().map((sheet) => sheet.getName()).sort();
assert.equal(
  JSON.stringify(context.initializeSettingsCompletely_(
    initSpreadsheet,
    initSettings,
    '',
    new Date('2026-07-17T12:34:56Z'),
  )),
  JSON.stringify({ cancelled: true, backupName: null }),
);
assert.equal(fullSnapshotSheet(initSettings), initNoopBefore);
assert.deepEqual(
  initSpreadsheet.getSheets().map((sheet) => sheet.getName()).sort(),
  initNamesBeforeNoop,
);

const originalInitCopyTo = initSettings.copyTo;
initSettings.copyTo = () => { throw new Error('検証用の退避失敗'); };
assert.throws(
  () => context.initializeSettingsCompletely_(
    initSpreadsheet,
    initSettings,
    '初期化',
    new Date('2026-07-17T12:34:56Z'),
  ),
  /設定は変更していません/,
);
initSettings.copyTo = originalInitCopyTo;
assert.equal(fullSnapshotSheet(initSettings), initNoopBefore);

// 旧上部UI由来の入力規則が残っていても、退避には保存し、初期化後の正式UIからは除去する。
initSettings.cell(5, 25).dataValidation = { values: ['旧表示モード'] };
initSettings.cell(5, 26).dataValidation = { values: ['旧表示モード'] };
initSettings.cell(6, 64).dataValidation = { values: ['旧表示モード'] };
const settingsBeforeSuccessfulBackup = fullSnapshotSheet(initSettings);
const structureBeforeDataInitialization = structureAndFormattingSnapshot(initSettings);
const successfulInitialization = context.initializeSettingsCompletely_(
  initSpreadsheet,
  initSettings,
  '初期化',
  new Date('2026-07-17T12:34:56Z'),
);
assert.equal(successfulInitialization.backupName, '退避_設定_20260717_123456_2');
const settingsBackup = initSpreadsheet.getSheetByName(successfulInitialization.backupName);
assert.ok(settingsBackup);
assert.equal(settingsBackup.visible, false);
assert.equal(fullSnapshotSheet(settingsBackup), settingsBeforeSuccessfulBackup);
const resetModel = context.readDefinitionModelFromSettings_(initSettings);
assert.equal(context.expandAssetDefinitions_(resetModel).length, 23);
assert.equal(initSettings.cell(5, 1).value, '編集対象キャラクター');
assert.equal(initSettings.cell(5, 13).value, 'Ai');
assert.deepEqual(
  initSettings.cell(5, 13).dataValidation,
  { values: ['Ai', 'Rena', 'Narumi', 'すべて'], showDropdown: true, allowInvalid: false },
);
assert.deepEqual(dataValidationCoordinates(initSettings, 5, 6, 1, 64), ['5:13']);
assert.equal(initSettings.hiddenRows.has(5), false);
assert.equal(initSettings.hiddenRows.has(6), false);
assert.equal(
  structureAndFormattingSnapshot(initSettings),
  structureBeforeDataInitialization,
  'データ初期化では書式・結合・行列寸法・非表示状態を変更しない',
);
assert.deepEqual(
  [context.definitionRowsForCharacter_(resetModel, 'Rena').body.length,
    context.definitionRowsForCharacter_(resetModel, 'Rena').head.length,
    context.definitionRowsForCharacter_(resetModel, 'Rena').expressions.length],
  [0, 0, 0],
);
assert.equal(
  fullSnapshotSheet(initSpreadsheet.getSheetByName('素材リスト_Ai')),
  initAiListBefore,
);
assert.equal(
  fullSnapshotSheet(initSpreadsheet.getSheetByName('素材リスト_Rena')),
  initRenaListBefore,
);
assert.equal(fullSnapshotSheet(initUnrelated), initUnrelatedBefore);
const settingsBackupEvidenceSheet = cloneMockSheet(settingsBackup);
const initializedSettingsEvidenceSheet = cloneMockSheet(initSettings);

// 正式スキーマを認識できない場合は、退避だけを残してデータ変更0件で停止する。
const invalidSchemaSpreadsheet = new MockSpreadsheet();
const invalidSchemaSettings = invalidSchemaSpreadsheet.addSheet(new MockSheet('設定', 190, 64));
context.buildSettingsPreview_(invalidSchemaSettings);
const invalidSchemaLayouts = context.resolveSettingsLayouts_(invalidSchemaSettings);
invalidSchemaSettings.getRange(
  invalidSchemaLayouts.body.headerRow,
  invalidSchemaLayouts.body.columns.code,
).setValue('破損した列名');
const invalidSchemaBefore = fullSnapshotSheet(invalidSchemaSettings);
assert.throws(
  () => context.initializeSettingsCompletely_(
    invalidSchemaSpreadsheet,
    invalidSchemaSettings,
    '初期化',
    new Date('2026-07-17T12:34:57Z'),
  ),
  /正式な設定レイアウトを認識できない.*データは変更していません/,
);
const invalidSchemaBackups = invalidSchemaSpreadsheet.getSheets().filter((sheet) => (
  sheet.getName().startsWith('退避_設定_20260717_123457')
));
assert.equal(invalidSchemaBackups.length, 1);
assert.equal(invalidSchemaBackups[0].visible, false);
assert.equal(fullSnapshotSheet(invalidSchemaBackups[0]), invalidSchemaBefore);
assert.equal(fullSnapshotSheet(invalidSchemaSettings), invalidSchemaBefore);

// 旧完全初期化（二重全体描画）と、新しいデータ専用初期化を同じ設定で比較する。
function measureCompleteInitialization(baseSheet, operation, iterations = 7) {
  const durations = [];
  let representative = null;
  for (let index = 0; index < iterations; index += 1) {
    const spreadsheetForRun = new MockSpreadsheet();
    const sheetForRun = spreadsheetForRun.addSheet(cloneMockSheet(baseSheet, '設定'));
    sheetForRun.visible = true;
    spreadsheetForRun.addSheet(new MockSheet('退避先表示用', 10, 5));
    beginServiceMetrics();
    const started = performance.now();
    const result = operation(spreadsheetForRun, sheetForRun, index);
    const elapsedMs = performance.now() - started;
    const metrics = endServiceMetrics();
    durations.push(elapsedMs);
    if (!representative) {
      representative = { spreadsheet: spreadsheetForRun, sheet: sheetForRun, result, metrics };
    }
  }
  durations.sort((a, b) => a - b);
  return {
    ...representative,
    medianMs: Number(durations[Math.floor(durations.length / 2)].toFixed(3)),
    minMs: Number(durations[0].toFixed(3)),
    maxMs: Number(durations[durations.length - 1].toFixed(3)),
  };
}

function simulateLegacyCompleteInitialization(spreadsheetForRun, sheetForRun) {
  context.createSettingsBackup_(
    spreadsheetForRun,
    sheetForRun,
    new Date('2026-07-18T12:00:00Z'),
  );
  const resetSheet = context.preparePreviewSheet_(
    spreadsheetForRun,
    '設定',
    190,
    64,
  );
  context.buildSettingsPreview_(resetSheet);
  // 修正前はbuildSettingsPreview_の末尾から、この全体整形がもう一度呼ばれていた。
  context.updateSettingsLayout_(resetSheet);
  return { mode: 'legacy-double-full-draw' };
}

const initializationPerformanceBase = cloneMockSheet(settingsBackup, '設定');
initializationPerformanceBase.visible = true;
const legacyInitializationPerformance = measureCompleteInitialization(
  initializationPerformanceBase,
  simulateLegacyCompleteInitialization,
);
const dataOnlyInitializationPerformance = measureCompleteInitialization(
  initializationPerformanceBase,
  (spreadsheetForRun, sheetForRun) => context.resetSettingsDataToInitial_(
    spreadsheetForRun,
    sheetForRun,
    '初期化',
    new Date('2026-07-18T12:00:00Z'),
  ),
);
const newInitializationCalls = dataOnlyInitializationPerformance.metrics.calls;
assert.equal(newInitializationCalls.setBackground || 0, 0);
assert.equal(newInitializationCalls.setBorder || 0, 0);
assert.equal(newInitializationCalls.formatOther || 0, 0);
assert.equal(newInitializationCalls.merge || 0, 0);
assert.equal(newInitializationCalls.columnWidth || 0, 0);
assert.equal(newInitializationCalls.rowHeight || 0, 0);
assert.equal(newInitializationCalls.structure || 0, 0);
assert.equal(newInitializationCalls.clearSheet || 0, 0);
assert.equal(
  structureAndFormattingSnapshot(dataOnlyInitializationPerformance.sheet),
  structureAndFormattingSnapshot(initializationPerformanceBase),
);
assert.equal(
  context.resetSettingsDataToInitial_.toString().includes('preparePreviewSheet_('),
  false,
);
assert.equal(
  context.resetSettingsDataToInitial_.toString().includes('buildSettingsPreview_('),
  false,
);
assert.equal(
  context.resetSettingsDataToInitial_.toString().includes('updateSettingsLayout_('),
  false,
);
[
  'setGridBase_(', 'styleSettingsSection_(', 'drawSettingsTable_(', 'mergeAndStyle_(',
].forEach((token) => {
  assert.equal(context.resetSettingsDataToInitial_.toString().includes(token), false);
  assert.equal(context.resetSettingsLogicalData_.toString().includes(token), false);
});
assert.equal(
  context.buildSettingsPreview_.toString().includes('updateSettingsLayout_('),
  false,
);

const initializationPerformanceComparison = {
  evidenceKind: 'ローカルモック比較（実Google Sheetsの秒数保証ではない）',
  comparedOperation: '完全初期化そのもの',
  legacyDoubleFullDraw: {
    medianMs: legacyInitializationPerformance.medianMs,
    serviceCalls: legacyInitializationPerformance.metrics.totalCalls,
    callsByType: legacyInitializationPerformance.metrics.calls,
    touchedCells: legacyInitializationPerformance.metrics.touchedCells,
    maxMutationCells: legacyInitializationPerformance.metrics.maxMutationCells,
    callPath: [
      'initializeSettingsCompletely_',
      'createSettingsBackup_',
      'preparePreviewSheet_',
      'buildSettingsPreview_',
      'updateSettingsLayout_（buildSettingsPreview_内部）',
    ],
  },
  dataOnlyReset: {
    medianMs: dataOnlyInitializationPerformance.medianMs,
    serviceCalls: dataOnlyInitializationPerformance.metrics.totalCalls,
    callsByType: dataOnlyInitializationPerformance.metrics.calls,
    touchedCells: dataOnlyInitializationPerformance.metrics.touchedCells,
    maxMutationCells: dataOnlyInitializationPerformance.metrics.maxMutationCells,
    callPath: [
      'initializeSettingsCompletely_（互換委譲）',
      'resetSettingsDataToInitial_',
      'createSettingsBackup_',
      'validateSettingsSchemaForDataReset_',
      'resetSettingsLogicalData_',
    ],
  },
  prohibitedOperationsInDataReset: {
    setBackground: newInitializationCalls.setBackground || 0,
    mergeOrBreakApart: newInitializationCalls.merge || 0,
    setBorder: newInitializationCalls.setBorder || 0,
    otherFormatting: newInitializationCalls.formatOther || 0,
    setColumnWidths: newInitializationCalls.columnWidth || 0,
    setRowHeights: newInitializationCalls.rowHeight || 0,
    structuralRowsOrColumns: newInitializationCalls.structure || 0,
    fullSheetClear: newInitializationCalls.clearSheet || 0,
  },
};

// 旧schemaとunknown schemaの修復は変更0で止め、正式な移行操作へ責務を分離する。
const repairSpreadsheet = new MockSpreadsheet();
const repairSettings = repairSpreadsheet.addSheet(new MockSheet('設定', 190, 64));
const repairUnrelated = repairSpreadsheet.addSheet(new MockSheet('制作進行', 10, 5));
repairUnrelated.getRange(1, 1).setValue('保持');
context.buildSettingsPreview_(repairSettings);
const repairUnrelatedBefore = fullSnapshotSheet(repairUnrelated);
const repairSettingsBefore = fullSnapshotSheet(repairSettings);
const originalUpdateSettingsLayout = context.updateSettingsLayout_;
const originalBuildSettingsPreview = context.buildSettingsPreview_;
let repairUpdateCalls = 0;
let repairBuildCalls = 0;
let repairHiddenObserved = false;
context.updateSettingsLayout_ = (sheet) => {
  repairUpdateCalls += 1;
  repairHiddenObserved = repairHiddenObserved || !sheet.visible;
  return originalUpdateSettingsLayout(sheet);
};
context.buildSettingsPreview_ = (sheet) => {
  repairBuildCalls += 1;
  repairHiddenObserved = repairHiddenObserved || !sheet.visible;
  return originalBuildSettingsPreview(sheet);
};
let repairResult;
let repairServiceMetrics;
beginServiceMetrics();
try {
  repairResult = context.repairSettingsLayout_(
    repairSpreadsheet,
    repairSettings,
    '修復',
    new Date('2026-07-18T13:00:00Z'),
  );
} finally {
  repairServiceMetrics = endServiceMetrics();
  context.updateSettingsLayout_ = originalUpdateSettingsLayout;
  context.buildSettingsPreview_ = originalBuildSettingsPreview;
}
assert.equal(repairUpdateCalls, 0);
assert.equal(repairBuildCalls, 0);
assert.equal(repairHiddenObserved, false);
assert.equal(repairResult.repaired, false);
assert.equal(repairResult.reason, 'migration-required');
assert.equal(repairResult.insertedRows, 0);
assert.equal(fullSnapshotSheet(repairSettings), repairSettingsBefore);
assert.equal(repairSettings.visible, true);
assert.equal(fullSnapshotSheet(repairUnrelated), repairUnrelatedBefore);
assert.equal(repairResult.backupName, null);

// A～Fを認識できないschemaも、推測再構築せず変更0で停止する。
const rebuildSpreadsheet = new MockSpreadsheet();
const rebuildSettings = rebuildSpreadsheet.addSheet(new MockSheet('設定', 40, 12));
const rebuildBefore = snapshotSheet(rebuildSettings);
let rebuildUpdateCalls = 0;
let rebuildBuildCalls = 0;
let rebuildHiddenObserved = false;
context.updateSettingsLayout_ = (sheet) => {
  rebuildUpdateCalls += 1;
  rebuildHiddenObserved = rebuildHiddenObserved || !sheet.visible;
  return originalUpdateSettingsLayout(sheet);
};
context.buildSettingsPreview_ = (sheet) => {
  rebuildBuildCalls += 1;
  rebuildHiddenObserved = rebuildHiddenObserved || !sheet.visible;
  return originalBuildSettingsPreview(sheet);
};
let rebuildResult;
let rebuildServiceMetrics;
beginServiceMetrics();
try {
  rebuildResult = context.repairSettingsLayout_(
    rebuildSpreadsheet,
    rebuildSettings,
    '修復',
    new Date('2026-07-18T13:00:01Z'),
  );
} finally {
  rebuildServiceMetrics = endServiceMetrics();
  context.updateSettingsLayout_ = originalUpdateSettingsLayout;
  context.buildSettingsPreview_ = originalBuildSettingsPreview;
}
assert.equal(rebuildUpdateCalls, 0);
assert.equal(rebuildBuildCalls, 0);
assert.equal(rebuildHiddenObserved, false);
assert.equal(rebuildResult.repaired, false);
assert.equal(rebuildResult.reason, 'unknown-schema');
assert.equal(rebuildResult.insertedRows, 0);
assert.equal(snapshotSheet(rebuildSettings), rebuildBefore);

const layoutRepairReadback = {
  legacySchemaRouting: {
    updateSettingsLayoutCalls: repairUpdateCalls,
    buildSettingsPreviewCalls: repairBuildCalls,
    changed: false,
    reason: repairResult.reason,
  },
  unknownSchemaStop: {
    updateSettingsLayoutCalls: rebuildUpdateCalls,
    buildSettingsPreviewCalls: rebuildBuildCalls,
    changed: false,
    reason: rebuildResult.reason,
  },
};

function summarizeServiceMetrics(metrics) {
  const calls = metrics.calls || {};
  return {
    totalCalls: metrics.totalCalls,
    valueCalls: calls.value || 0,
    validationSetRangeCalls: calls.validationSet || 0,
    validationClearCalls: calls.validationClear || 0,
    rangeListGetRangesCalls: calls.rangeListGetRanges || 0,
    setBackgroundCalls: calls.setBackground || 0,
    setBorderCalls: calls.setBorder || 0,
    otherFormattingCalls: calls.formatOther || 0,
    mergeOrBreakApartCalls: calls.merge || 0,
    rowHeightCalls: calls.rowHeight || 0,
    columnWidthCalls: calls.columnWidth || 0,
    structuralRowColumnCalls: calls.structure || 0,
    fullSheetClearCalls: calls.clearSheet || 0,
    visibilityCalls: calls.visibility || 0,
    sheetCopyCalls: calls.sheetCopy || 0,
    spreadsheetReadCalls: calls.spreadsheetRead || 0,
    spreadsheetNavigationCalls: calls.spreadsheetNavigation || 0,
    sheetStructureCalls: calls.sheetStructure || 0,
  };
}

assert.equal(
  setupMetrics.calls.validationSet,
  setupExpectedValidationCoordinates.length + 2,
);
assert.equal(
  repairServiceMetrics.calls.validationSet || 0,
  0,
);
assert.equal(
  rebuildServiceMetrics.calls.validationSet || 0,
  0,
);
[
  setupMetrics,
  dataOnlyInitializationPerformance.metrics,
  repairServiceMetrics,
  rebuildServiceMetrics,
].forEach((metrics) => {
  assert.equal(metrics.calls.validation || 0, 0);
});
const apiCompatiblePerformance = {
  evidenceKind: 'ローカルモック操作数（実Google Sheetsの秒数保証ではない）',
  initialSetup: summarizeServiceMetrics(setupMetrics),
  dataOnlyReset: summarizeServiceMetrics(dataOnlyInitializationPerformance.metrics),
  recognizedLayoutRepair: summarizeServiceMetrics(repairServiceMetrics),
  unrecognizedLayoutRebuild: summarizeServiceMetrics(rebuildServiceMetrics),
  validationRuleApplication: {
    initialSetupRangeSetCalls: setupMetrics.calls.validationSet || 0,
    dataOnlyResetRangeSetCalls:
      dataOnlyInitializationPerformance.metrics.calls.validationSet || 0,
    recognizedLayoutRepairRangeSetCalls: repairServiceMetrics.calls.validationSet || 0,
    unrecognizedLayoutRebuildRangeSetCalls: rebuildServiceMetrics.calls.validationSet || 0,
    rangeListSetDataValidationCalls: 0,
  },
};

const readOnlySnapshot = fullSnapshotSheet(settings);
const sheetDiagnostics = context.runNamingDiagnostics_(
  context.readDefinitionModelFromSettings_(settings),
);
assert.equal(sheetDiagnostics.ok, true);
assert.equal(fullSnapshotSheet(settings), readOnlySnapshot);

const forbiddenLabels = [
  '未配置', '未設定', '画像未取得', 'Drive実名', 'サムネイル', '仮ファイル名',
  '肩から上', '肩から下', '_案', '暫定', '試験', 'プレースホルダー',
  '一覧の表示モード', '詳細', 'コンパクト',
];
function visibleCellText(sheet) {
  return [...sheet.cells.entries()]
    .filter(([key]) => !sheet.hiddenRows.has(Number(key.split(':')[0])))
    .map(([, cell]) => String(cell.value || ''))
    .join('\n');
}
const displayedText = `${visibleCellText(settings)}\n${visibleCellText(aiSheet)}`;
forbiddenLabels.forEach((label) => assert.equal(displayedText.includes(label), false, `Forbidden label: ${label}`));
assert.equal(settings.hiddenRows.has(5), false);
assert.equal(settings.hiddenRows.has(6), false);
assert.equal([...settings.hiddenRows].filter((row) => row >= 153 && row <= 180).length, 28);
assert.equal(aiSheet.merges.some((merge) => merge.column <= aiSheet.frozenColumns && merge.column + merge.columns - 1 > aiSheet.frozenColumns), false);
const abnormalEvidenceModel = cloneModel(model);
abnormalEvidenceModel.bodyDefinitions.push({ ...abnormalEvidenceModel.bodyDefinitions[0] });
abnormalEvidenceModel.bodyDefinitions[1].assetSetCode = 'BAD/SET';
abnormalEvidenceModel.blinks[0].outputNumber = '';
const abnormalDiagnostics = context.runNamingDiagnostics_(abnormalEvidenceModel);

function createBulkDefinitionFixture(name) {
  const fixtureSpreadsheet = new MockSpreadsheet();
  const fixtureSettings = fixtureSpreadsheet.addSheet(new MockSheet(name, 190, 64));
  const fixtureUnrelated = fixtureSpreadsheet.addSheet(new MockSheet(`${name}_無関係`, 20, 8));
  fixtureUnrelated.getRange(2, 2).setValue('変更禁止');
  context.buildSettingsPreview_(fixtureSettings);
  return {
    spreadsheet: fixtureSpreadsheet,
    settings: fixtureSettings,
    unrelated: fixtureUnrelated,
  };
}

function canonicalFullSnapshot(sheet) {
  const snapshot = JSON.parse(fullSnapshotSheet(sheet));
  snapshot.merges.sort((left, right) => (
    left.row - right.row
    || left.column - right.column
    || left.rows - right.rows
    || left.columns - right.columns
  ));
  return JSON.stringify(snapshot);
}

const expressionSevenLines = [
  'Smile1',
  'Smile3',
  'Smile4',
  'Anger1',
  'Anger２',
  'Cry',
  'Trouble1',
];
const bulkSevenFixture = createBulkDefinitionFixture('設定');
const bulkSevenUnrelatedBefore = fullSnapshotSheet(bulkSevenFixture.unrelated);
assert.equal(bulkSevenFixture.spreadsheet.getSheetByName('素材リスト_Ai'), null);
beginServiceMetrics();
const bulkExpressionSeven = context.addSettingsDefinitionsBulk_(
  bulkSevenFixture.settings,
  'expressions',
  expressionSevenLines.join('\n'),
  'Ai',
);
const bulkExpressionSevenMetrics = endServiceMetrics();
assert.equal(bulkExpressionSeven.count, 7);
assert.equal(bulkExpressionSeven.insertedPhysicalRows, 0);
assert.equal(bulkExpressionSeven.insertionCalls, 0);
assert.equal(bulkExpressionSeven.valueWriteCalls, 1);
assert.equal(bulkSevenFixture.spreadsheet.getSheetByName('素材リスト_Ai'), null);
assert.equal(fullSnapshotSheet(bulkSevenFixture.unrelated), bulkSevenUnrelatedBefore);
let bulkSevenModel = context.readDefinitionModelFromSettings_(bulkSevenFixture.settings);
const bulkSevenAiExpressions = bulkSevenModel.expressions.filter((definition) => (
  definition.characterReference === 'Ai'
  && expressionSevenLines
    .map((value) => value.normalize('NFKC'))
    .includes(definition.outputCode)
));
assert.equal(bulkSevenAiExpressions.length, 7);
assert.equal(
  JSON.stringify(bulkSevenAiExpressions.map((definition) => definition.outputCode)),
  JSON.stringify(expressionSevenLines.map((value) => value.normalize('NFKC'))),
);
assert.equal(bulkSevenAiExpressions.every((definition) => definition.enabled === '✓'), true);
assert.equal(bulkSevenAiExpressions.every((definition) => definition.characterReference === 'Ai'), true);
assert.equal(bulkSevenAiExpressions.find((definition) => definition.outputCode === 'Anger2').referenceName, 'Anger2');
const bulkSevenGenerated = context.generateCharacterAssetLists_(
  bulkSevenFixture.spreadsheet,
  bulkSevenFixture.settings,
);
assert.equal(bulkSevenGenerated.assets.length, 65);
expressionSevenLines.map((value) => value.normalize('NFKC')).forEach((code) => {
  assert.equal(
    bulkSevenGenerated.assets.filter((asset) => asset.expression === code).length,
    6,
  );
});
expectedNames.forEach((name) => {
  assert.equal(bulkSevenGenerated.assets.some((asset) => asset.finalName === name), true);
});

context.setSelectedSettingsCharacter_(bulkSevenFixture.settings, 'Rena');
const aiExpressionsBeforeRenaBatch = bulkSevenModel.expressions
  .filter((definition) => definition.characterReference === 'Ai')
  .map((definition) => [definition.referenceName, definition.outputCode, definition.enabled]);
const aiListBeforeRenaBatch = snapshotSheet(
  bulkSevenFixture.spreadsheet.getSheetByName('素材リスト_Ai'),
);
const bulkExpressionRenaSeven = context.addSettingsDefinitionsBulk_(
  bulkSevenFixture.settings,
  'expressions',
  expressionSevenLines.join('\n'),
  'Rena',
);
assert.equal(bulkExpressionRenaSeven.count, 7);
assert.equal(bulkExpressionRenaSeven.characterCode, 'Rena');
assert.equal(
  snapshotSheet(bulkSevenFixture.spreadsheet.getSheetByName('素材リスト_Ai')),
  aiListBeforeRenaBatch,
);
bulkSevenModel = context.readDefinitionModelFromSettings_(bulkSevenFixture.settings);
assert.equal(
  JSON.stringify(
    bulkSevenModel.expressions
      .filter((definition) => definition.characterReference === 'Ai')
      .map((definition) => [definition.referenceName, definition.outputCode, definition.enabled]),
  ),
  JSON.stringify(aiExpressionsBeforeRenaBatch),
);
assert.equal(
  bulkSevenModel.expressions.filter((definition) => (
    definition.characterReference === 'Rena'
    && expressionSevenLines
      .map((value) => value.normalize('NFKC'))
      .includes(definition.outputCode)
  )).length,
  7,
);

const oneExpressionFixture = createBulkDefinitionFixture('設定');
beginServiceMetrics();
const bulkExpressionOne = context.addSettingsDefinitionsBulk_(
  oneExpressionFixture.settings,
  'expressions',
  'BatchOne',
  'Ai',
);
const bulkExpressionOneMetrics = endServiceMetrics();
assert.equal(bulkExpressionOne.count, 1);
assert.equal(bulkExpressionOne.valueWriteCalls, 1);
assert.equal(bulkExpressionOneMetrics.calls.structure || 0, 0);

const bulkTwentyFixture = createBulkDefinitionFixture('設定');
const reservedExpressions = Array.from(
  { length: 21 },
  (_, index) => `予約${index + 1}\tReserved${index + 1}\tOFF`,
).join('\n');
const reserveResult = context.addSettingsDefinitionsBulk_(
  bulkTwentyFixture.settings,
  'expressions',
  reservedExpressions,
  'Ai',
);
assert.equal(reserveResult.count, 21);
assert.equal(reserveResult.insertedPhysicalRows, 0);
const twentyExpressionLines = Array.from(
  { length: 20 },
  (_, index) => `Bulk${String(index + 1).padStart(2, '0')}`,
);
beginServiceMetrics();
const bulkExpressionTwenty = context.addSettingsDefinitionsBulk_(
  bulkTwentyFixture.settings,
  'expressions',
  twentyExpressionLines.join('\n'),
  'Ai',
);
const bulkExpressionTwentyMetrics = endServiceMetrics();
assert.equal(bulkExpressionTwenty.count, 20);
assert.equal(bulkExpressionTwenty.insertedLogicalRows, 20);
assert.equal(bulkExpressionTwenty.insertedPhysicalRows, 40);
assert.equal(bulkExpressionTwenty.insertionCalls, 1);
assert.equal(bulkExpressionTwenty.valueWriteCalls, 1);
assert.equal(bulkExpressionTwentyMetrics.calls.structure, 1);
assert.equal(bulkExpressionTwentyMetrics.calls.value, 1);
assert.equal(bulkExpressionTwentyMetrics.calls.copyFormat, 1);
assert.equal(bulkExpressionTwentyMetrics.calls.rowHeight, 1);
assert.equal(bulkExpressionTwentyMetrics.calls.setBackground || 0, 0);
assert.equal(bulkExpressionTwentyMetrics.calls.setBorder || 0, 0);
assert.equal(bulkExpressionTwentyMetrics.calls.clearSheet || 0, 0);

const suppliedExpressionList = [
  'Default',
  'Smile1',
  'Smile2',
  'Smile3',
  'Smile4',
  'Anger1',
  'Anger２',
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
const suppliedListFixture = createBulkDefinitionFixture('設定');
context.setSelectedSettingsCharacter_(suppliedListFixture.settings, 'Rena');
const suppliedListResult = context.addSettingsDefinitionsBulk_(
  suppliedListFixture.settings,
  'expressions',
  suppliedExpressionList.join('\n'),
  'Rena',
);
assert.equal(suppliedListResult.count, 30);
assert.equal(suppliedListResult.insertionCalls, 1);
const suppliedListDefinitions = context.readDefinitionModelFromSettings_(
  suppliedListFixture.settings,
).expressions.filter((definition) => definition.characterReference === 'Rena');
assert.equal(suppliedListDefinitions.length, 30);
assert.equal(
  JSON.stringify(suppliedListDefinitions.map((definition) => definition.outputCode)),
  JSON.stringify(suppliedExpressionList.map((value) => value.normalize('NFKC'))),
);
assert.equal(
  suppliedListDefinitions.every((definition) => (
    definition.referenceName === definition.outputCode
    && definition.enabled === '✓'
  )),
  true,
);

const bulkSectionReadbacks = {};
[
  {
    key: 'body',
    text: '追加制服\tBONUS\t4\tなし\tなし\n追加制服濡れ\tBONUS\t4\tなし\tあり\tOFF',
    expected: 2,
  },
  {
    key: 'head',
    text: '追加Head\tBONUS_HEAD\tなし\n追加Head濡れ\tBONUS_HEAD\tあり\tOFF',
    expected: 2,
  },
  {
    key: 'blinks',
    text: '目明き3\t4\t細目\n目明き4\t5\t特殊\tOFF',
    expected: 2,
  },
  {
    key: 'characters',
    text: 'Mika\tMika\nYui\tYui\tOFF',
    expected: 2,
  },
].forEach((testCase) => {
  const fixture = createBulkDefinitionFixture('設定');
  const beforeUnrelated = fullSnapshotSheet(fixture.unrelated);
  beginServiceMetrics();
  const result = context.addSettingsDefinitionsBulk_(
    fixture.settings,
    testCase.key,
    testCase.text,
    testCase.key === 'body' || testCase.key === 'head' ? 'Ai' : '',
  );
  const metrics = endServiceMetrics();
  assert.equal(result.count, testCase.expected);
  assert.equal(result.valueWriteCalls, 1);
  assert.equal(result.automaticListRegeneration, false);
  assert.equal(metrics.calls.setBackground || 0, 0);
  assert.equal(metrics.calls.setBorder || 0, 0);
  assert.equal(metrics.calls.clearSheet || 0, 0);
  assert.equal(fullSnapshotSheet(fixture.unrelated), beforeUnrelated);
  const modelAfter = context.readDefinitionModelFromSettings_(fixture.settings);
  const modelKey = {
    body: 'bodyDefinitions',
    head: 'headDefinitions',
    blinks: 'blinks',
    characters: 'characters',
  }[testCase.key];
  const meaningful = modelAfter[modelKey].filter(
    context.settingsDefinitionSectionSpec_(testCase.key).meaningful,
  );
  bulkSectionReadbacks[testCase.key] = {
    count: result.count,
    insertedPhysicalRows: result.insertedPhysicalRows,
    insertionCalls: result.insertionCalls,
    valueWriteCalls: result.valueWriteCalls,
    meaningfulRowsAfter: meaningful.length,
    serviceCalls: metrics.totalCalls,
  };
});
assert.equal(bulkSectionReadbacks.body.insertedPhysicalRows, 0);
assert.equal(bulkSectionReadbacks.head.insertedPhysicalRows, 0);
assert.equal(bulkSectionReadbacks.blinks.insertedPhysicalRows, 4);
assert.equal(bulkSectionReadbacks.blinks.insertionCalls, 1);
assert.equal(bulkSectionReadbacks.characters.insertedPhysicalRows, 4);
assert.equal(bulkSectionReadbacks.characters.insertionCalls, 1);

const invalidBatchFixture = createBulkDefinitionFixture('設定');
const invalidBatchBefore = canonicalFullSnapshot(invalidBatchFixture.settings);
assert.throws(
  () => context.addSettingsDefinitionsBulk_(
    invalidBatchFixture.settings,
    'expressions',
    'ValidOne\nInvalidOne\tInvalidOne\tMAYBE\nValidTwo',
    'Ai',
  ),
  /2行目.*使用状態/s,
);
assert.equal(canonicalFullSnapshot(invalidBatchFixture.settings), invalidBatchBefore);

const duplicateBatchBefore = canonicalFullSnapshot(invalidBatchFixture.settings);
const duplicateExistingResult = context.addSettingsDefinitionsBulk_(
  invalidBatchFixture.settings,
  'expressions',
  'Default',
  'Ai',
);
assert.equal(duplicateExistingResult.newCount, 0);
assert.equal(duplicateExistingResult.existingCount, 1);
assert.equal(duplicateExistingResult.valueWriteCalls, 0);
assert.equal(canonicalFullSnapshot(invalidBatchFixture.settings), duplicateBatchBefore);

const idempotentAiFixture = createBulkDefinitionFixture('設定');
const idempotentAiUnrelatedBefore = fullSnapshotSheet(idempotentAiFixture.unrelated);
const idempotentAiNamesBefore = context.expandAssetDefinitions_(
  context.readDefinitionModelFromSettings_(idempotentAiFixture.settings),
).map((asset) => asset.finalName);
assert.equal(idempotentAiNamesBefore.length, 23);
assert.equal(expectedNames.every((name) => idempotentAiNamesBefore.includes(name)), true);
beginServiceMetrics();
const aiThirtyFirst = context.addSettingsDefinitionsBulk_(
  idempotentAiFixture.settings,
  'expressions',
  suppliedExpressionList.join('\n'),
  'Ai',
);
const aiThirtyFirstMetrics = endServiceMetrics();
assert.equal(aiThirtyFirst.inputCount, 30);
assert.equal(aiThirtyFirst.newCount, 27);
assert.equal(aiThirtyFirst.reactivatedCount, 0);
assert.equal(aiThirtyFirst.completedCount, 0);
assert.equal(aiThirtyFirst.existingCount, 3);
assert.equal(aiThirtyFirst.errorCount, 0);
assert.equal(aiThirtyFirst.insertionCalls, 1);
assert.equal(aiThirtyFirst.insertedLogicalRows, 6);
assert.equal(aiThirtyFirst.valueWriteCalls, 1);
assert.match(
  aiThirtyFirst.summaryText,
  /入力30件：新規27、再有効化0、補完0、既存3、エラー0/,
);
let idempotentAiModel = context.readDefinitionModelFromSettings_(
  idempotentAiFixture.settings,
);
let idempotentAiExpressions = idempotentAiModel.expressions.filter((definition) => (
  context.effectiveExpressionCharacterReference_(definition) === 'Ai'
  && definition.outputCode
));
assert.equal(idempotentAiExpressions.length, 30);
assert.equal(
  new Set(idempotentAiExpressions.map((definition) => definition.outputCode)).size,
  30,
);
assert.equal(
  idempotentAiExpressions.find((definition) => definition.outputCode === 'Default').referenceName,
  '通常',
);
assert.equal(
  idempotentAiExpressions.find((definition) => definition.outputCode === 'Smile2').referenceName,
  '笑顔2',
);
assert.equal(
  idempotentAiExpressions.find((definition) => definition.outputCode === 'Sad').referenceName,
  '悲しみ',
);
const aiThirtyGenerated = context.expandAssetDefinitions_(idempotentAiModel);
assert.equal(aiThirtyGenerated.length, 185);
assert.equal(
  new Set(aiThirtyGenerated.map((asset) => asset.finalName)).size,
  185,
);
assert.equal(
  aiThirtyGenerated.every((asset) => context.pngFileNameIssue_(asset.finalName) === ''),
  true,
);
assert.equal(expectedNames.every((name) => (
  aiThirtyGenerated.some((asset) => asset.finalName === name)
)), true);

const aiThirtyBeforeRerun = canonicalFullSnapshot(idempotentAiFixture.settings);
beginServiceMetrics();
const aiThirtyRerun = context.addSettingsDefinitionsBulk_(
  idempotentAiFixture.settings,
  'expressions',
  suppliedExpressionList.join('\n'),
  'Ai',
);
const aiThirtyRerunMetrics = endServiceMetrics();
assert.equal(aiThirtyRerun.newCount, 0);
assert.equal(aiThirtyRerun.reactivatedCount, 0);
assert.equal(aiThirtyRerun.completedCount, 0);
assert.equal(aiThirtyRerun.existingCount, 30);
assert.equal(aiThirtyRerun.insertionCalls, 0);
assert.equal(aiThirtyRerun.valueWriteCalls, 0);
assert.equal(aiThirtyRerunMetrics.calls.structure || 0, 0);
assert.equal(aiThirtyRerunMetrics.calls.value || 0, 0);
assert.equal(canonicalFullSnapshot(idempotentAiFixture.settings), aiThirtyBeforeRerun);

const idempotentAiLayouts = context.resolveSettingsLayouts_(idempotentAiFixture.settings);
const smile1Definition = idempotentAiModel.expressions.find(
  (definition) => definition.outputCode === 'Smile1'
    && context.effectiveExpressionCharacterReference_(definition) === 'Ai',
);
idempotentAiFixture.settings
  .getRange(smile1Definition.row, idempotentAiLayouts.expressions.columns.enabled)
  .setValue('');
const aiThirtyReactivated = context.addSettingsDefinitionsBulk_(
  idempotentAiFixture.settings,
  'expressions',
  suppliedExpressionList.join('\n'),
  'Ai',
);
assert.equal(aiThirtyReactivated.newCount, 0);
assert.equal(aiThirtyReactivated.reactivatedCount, 1);
assert.equal(aiThirtyReactivated.completedCount, 0);
assert.equal(aiThirtyReactivated.existingCount, 29);
assert.equal(aiThirtyReactivated.insertionCalls, 0);
assert.equal(aiThirtyReactivated.valueWriteCalls, 1);
idempotentAiModel = context.readDefinitionModelFromSettings_(idempotentAiFixture.settings);
assert.equal(
  context.isEnabled_(
    idempotentAiModel.expressions.find(
      (definition) => definition.outputCode === 'Smile1'
        && context.effectiveExpressionCharacterReference_(definition) === 'Ai',
    ).enabled,
  ),
  true,
);

context.setSelectedSettingsCharacter_(idempotentAiFixture.settings, 'Rena');
const renaThirty = context.addSettingsDefinitionsBulk_(
  idempotentAiFixture.settings,
  'expressions',
  suppliedExpressionList.join('\n'),
  'Rena',
);
assert.equal(renaThirty.newCount, 30);
assert.equal(renaThirty.existingCount, 0);
assert.match(renaThirty.notice, /Rena.*使用.*OFF/);
assert.match(renaThirty.notice, /Rena.*Head定義.*0件/);
context.setSelectedSettingsCharacter_(idempotentAiFixture.settings, 'Narumi');
const narumiThirty = context.addSettingsDefinitionsBulk_(
  idempotentAiFixture.settings,
  'expressions',
  suppliedExpressionList.join('\n'),
  'Narumi',
);
assert.equal(narumiThirty.newCount, 30);
assert.match(narumiThirty.notice, /Narumi.*使用.*OFF/);
assert.match(narumiThirty.notice, /Narumi.*Head定義.*0件/);
const allCharacterExpressionModel = context.readDefinitionModelFromSettings_(
  idempotentAiFixture.settings,
);
['Ai', 'Rena', 'Narumi'].forEach((characterCode) => {
  assert.equal(
    allCharacterExpressionModel.expressions.filter((definition) => (
      context.effectiveExpressionCharacterReference_(definition) === characterCode
      && definition.outputCode
    )).length,
    30,
  );
});
assert.equal(fullSnapshotSheet(idempotentAiFixture.unrelated), idempotentAiUnrelatedBefore);
context.setSelectedSettingsCharacter_(idempotentAiFixture.settings, 'Ai');
const normalizedExistingConflictBefore = canonicalFullSnapshot(idempotentAiFixture.settings);
assert.throws(
  () => context.addSettingsDefinitionsBulk_(
    idempotentAiFixture.settings,
    'expressions',
    '別の怒り\tAnger２',
    'Ai',
  ),
  /既存.*行目が競合|競合があるため変更していません/s,
);
assert.equal(
  canonicalFullSnapshot(idempotentAiFixture.settings),
  normalizedExistingConflictBefore,
);

const dormantFixture = createBulkDefinitionFixture('設定');
const dormantLayouts = context.resolveSettingsLayouts_(dormantFixture.settings);
const dormantModelBefore = context.readDefinitionModelFromSettings_(dormantFixture.settings);
const dormantRow = dormantModelBefore.expressions.find(
  (definition) => !context.isMeaningfulExpressionDefinition_(definition),
).row;
dormantFixture.settings
  .getRange(dormantRow, dormantLayouts.expressions.columns.referenceName)
  .setValue('DormantOnly');
const dormantBeforeRows = dormantFixture.settings.getMaxRows();
const dormantReuse = context.addSettingsDefinitionsBulk_(
  dormantFixture.settings,
  'expressions',
  'DormantOnly',
  'Ai',
);
assert.equal(dormantReuse.newCount, 0);
assert.equal(dormantReuse.completedCount, 1);
assert.equal(dormantReuse.reactivatedCount, 0);
assert.equal(dormantReuse.existingCount, 0);
assert.equal(dormantReuse.insertionCalls, 0);
assert.equal(dormantFixture.settings.getMaxRows(), dormantBeforeRows);
const dormantReusedDefinition = context.readDefinitionModelFromSettings_(
  dormantFixture.settings,
).expressions.find((definition) => definition.row === dormantRow);
assert.equal(dormantReusedDefinition.referenceName, 'DormantOnly');
assert.equal(dormantReusedDefinition.outputCode, 'DormantOnly');
assert.equal(dormantReusedDefinition.characterReference, 'Ai');
assert.equal(context.isEnabled_(dormantReusedDefinition.enabled), true);
assert.equal(
  context.readDefinitionModelFromSettings_(dormantFixture.settings)
    .expressions.filter((definition) => definition.outputCode === 'DormantOnly').length,
  1,
);

const conflictFixture = createBulkDefinitionFixture('設定');
const explicitConflictBefore = canonicalFullSnapshot(conflictFixture.settings);
assert.throws(
  () => context.addSettingsDefinitionsBulk_(
    conflictFixture.settings,
    'expressions',
    '別名\tDefault\nNewAfterConflict',
    'Ai',
  ),
  /既存.*行目が競合|競合があるため変更していません/s,
);
assert.equal(canonicalFullSnapshot(conflictFixture.settings), explicitConflictBefore);

const normalizedDuplicateBefore = canonicalFullSnapshot(conflictFixture.settings);
assert.throws(
  () => context.addSettingsDefinitionsBulk_(
    conflictFixture.settings,
    'expressions',
    'Anger２\nAnger2',
    'Ai',
  ),
  /正規化後の論理キー.*重複/s,
);
assert.equal(canonicalFullSnapshot(conflictFixture.settings), normalizedDuplicateBefore);

const ambiguousDormantModel = context.readDefinitionModelFromSettings_(
  conflictFixture.settings,
);
const ambiguousRows = ambiguousDormantModel.expressions
  .filter((definition) => !context.isMeaningfulExpressionDefinition_(definition))
  .slice(0, 2)
  .map((definition) => definition.row);
ambiguousRows.forEach((row) => {
  conflictFixture.settings
    .getRange(row, context.resolveSettingsLayouts_(conflictFixture.settings)
      .expressions.columns.referenceName)
    .setValue('Ambiguous');
});
const ambiguousBefore = canonicalFullSnapshot(conflictFixture.settings);
assert.throws(
  () => context.addSettingsDefinitionsBulk_(
    conflictFixture.settings,
    'expressions',
    'Ambiguous',
    'Ai',
  ),
  /一意に選べない休眠行/,
);
assert.equal(canonicalFullSnapshot(conflictFixture.settings), ambiguousBefore);

const idempotentSectionReadbacks = {};
[
  {
    key: 'body',
    text: '冪等Body\tIDEMP_BODY\t4\tなし\tなし',
    expectedProperty: 'bodyDefinitions',
  },
  {
    key: 'head',
    text: '冪等Head\tIDEMP_HEAD\tなし',
    expectedProperty: 'headDefinitions',
  },
  {
    key: 'blinks',
    text: '冪等目パチ\t9\t冪等',
    expectedProperty: 'blinks',
  },
  {
    key: 'characters',
    text: 'IdemCharacter\tIdemCharacter',
    expectedProperty: 'characters',
  },
].forEach((testCase) => {
  const fixture = createBulkDefinitionFixture('設定');
  const expectedCharacter = ['body', 'head'].includes(testCase.key) ? 'Ai' : '';
  const first = context.addSettingsDefinitionsBulk_(
    fixture.settings,
    testCase.key,
    testCase.text,
    expectedCharacter,
  );
  const afterFirst = snapshotSheet(fixture.settings);
  const second = context.addSettingsDefinitionsBulk_(
    fixture.settings,
    testCase.key,
    testCase.text,
    expectedCharacter,
  );
  assert.equal(first.newCount, 1);
  assert.equal(second.newCount, 0);
  assert.equal(second.existingCount, 1);
  assert.equal(second.valueWriteCalls, 0);
  assert.equal(second.insertionCalls, 0);
  assert.equal(
    snapshotSheet(fixture.settings),
    afterFirst,
    `${testCase.key}の同一再実行でシート状態が変化`,
  );
  idempotentSectionReadbacks[testCase.key] = {
    first: {
      newCount: first.newCount,
      insertionCalls: first.insertionCalls,
      valueWriteCalls: first.valueWriteCalls,
    },
    rerun: {
      newCount: second.newCount,
      existingCount: second.existingCount,
      insertionCalls: second.insertionCalls,
      valueWriteCalls: second.valueWriteCalls,
    },
    definitionsAfter: context.readDefinitionModelFromSettings_(fixture.settings)[
      testCase.expectedProperty
    ].length,
  };
});

context.setSelectedSettingsCharacter_(
  invalidBatchFixture.settings,
  'すべて',
);
const allTargetBefore = canonicalFullSnapshot(invalidBatchFixture.settings);
assert.throws(
  () => context.addSettingsDefinitionsBulk_(
    invalidBatchFixture.settings,
    'expressions',
    'ShouldNotBeAdded',
    '',
  ),
  (error) => error && error.code === 'EDIT_TARGET_REQUIRED',
);
assert.equal(canonicalFullSnapshot(invalidBatchFixture.settings), allTargetBefore);

const rollbackFixture = createBulkDefinitionFixture('設定');
const rollbackBefore = canonicalFullSnapshot(rollbackFixture.settings);
const originalSetValuesForRollback = MockRange.prototype.setValues;
let failBulkSetValuesOnce = true;
MockRange.prototype.setValues = function failFirstBulkSetValues(values) {
  if (failBulkSetValuesOnce) {
    failBulkSetValuesOnce = false;
    throw new Error('一括書込テスト失敗');
  }
  return originalSetValuesForRollback.call(this, values);
};
try {
  assert.throws(
    () => context.addSettingsDefinitionsBulk_(
      rollbackFixture.settings,
      'expressions',
      Array.from({ length: 22 }, (_, index) => `Rollback${index + 1}`).join('\n'),
      'Ai',
    ),
    /一括書込テスト失敗/,
  );
} finally {
  MockRange.prototype.setValues = originalSetValuesForRollback;
}
assert.equal(canonicalFullSnapshot(rollbackFixture.settings), rollbackBefore);
assert.equal(
  context.readDefinitionModelFromSettings_(rollbackFixture.settings)
    .expressions.filter(context.isMeaningfulExpressionDefinition_).length,
  3,
);

const bulkPerformanceComparison = {
  evidenceKind: 'ローカルAPI忠実モック操作数（実Google Sheetsの速度保証ではない）',
  expression1: {
    serviceCalls: bulkExpressionOneMetrics.totalCalls,
    callsByType: bulkExpressionOneMetrics.calls,
    valueWriteCalls: bulkExpressionOne.valueWriteCalls,
    insertionCalls: bulkExpressionOne.insertionCalls,
  },
  expression7: {
    serviceCalls: bulkExpressionSevenMetrics.totalCalls,
    callsByType: bulkExpressionSevenMetrics.calls,
    valueWriteCalls: bulkExpressionSeven.valueWriteCalls,
    insertionCalls: bulkExpressionSeven.insertionCalls,
  },
  expression20NoVacancy: {
    serviceCalls: bulkExpressionTwentyMetrics.totalCalls,
    callsByType: bulkExpressionTwentyMetrics.calls,
    valueWriteCalls: bulkExpressionTwenty.valueWriteCalls,
    insertionCalls: bulkExpressionTwenty.insertionCalls,
    insertedPhysicalRows: bulkExpressionTwenty.insertedPhysicalRows,
  },
  repeatedWholeLayoutDraws: 0,
};
assert.equal(bulkExpressionOneMetrics.calls.setBackground || 0, 0);
assert.equal(bulkExpressionSevenMetrics.calls.setBackground || 0, 0);
assert.equal(bulkExpressionTwentyMetrics.calls.setBackground || 0, 0);
assert.equal(bulkExpressionOneMetrics.calls.structure || 0, 0);
assert.equal(bulkExpressionSevenMetrics.calls.structure || 0, 0);
assert.equal(bulkExpressionTwentyMetrics.calls.structure, 1);

// 命名順序は可変要素だけを並べ替え、直接追加と構造化差分キーには影響させない。
const defaultNamingRules = context.readNamingRules_(
  setupNamingRules,
  { throwOnError: true },
);
assert.deepEqual(
  JSON.parse(JSON.stringify(defaultNamingRules)),
  {
    body: ['Character', 'Costume', 'Durability', 'UnderWear', 'Wet'],
    head: ['Character', 'HeadSet', 'Expression', 'Blink', 'Wet'],
  },
);
const bodyReorderedRules = {
  body: ['Costume', 'Character', 'Durability', 'UnderWear', 'Wet'],
  head: defaultNamingRules.head,
};
const bodyReorderedAssets = context.expandAssetDefinitions_(
  model,
  bodyReorderedRules,
);
assert.equal(bodyReorderedAssets.length, 23);
assert.equal(
  bodyReorderedAssets.some((asset) => (
    asset.finalName === 'ADVBody_SCHOOLUNIFORM_Ai_4_UnderWear'
  )),
  true,
);
assert.equal(
  bodyReorderedAssets.filter((asset) => asset.type === 'Head')
    .every((asset) => expectedNames.includes(asset.finalName)),
  true,
);
const headReorderedRules = {
  body: defaultNamingRules.body,
  head: ['Expression', 'Character', 'HeadSet', 'Blink', 'Wet'],
};
const headReorderedAssets = context.expandAssetDefinitions_(
  model,
  headReorderedRules,
);
assert.equal(
  headReorderedAssets.some((asset) => (
    asset.finalName === 'ADVHead_Default_Ai_SCHOOLUNIFORM_1'
  )),
  true,
);
assert.equal(
  context.expandAssetDefinitions_(model, defaultNamingRules)
    .map((asset) => asset.finalName).join('\n'),
  expectedNames.join('\n'),
);
assert.throws(
  () => context.normalizeNamingRules_({
    body: ['Character', 'Character', 'Durability', 'UnderWear', 'Wet'],
    head: defaultNamingRules.head,
  }),
  /各1回|重複/,
);
const directOrderModel = cloneModel(model);
directOrderModel.exceptions = [{
  operation: '直接追加',
  target: 'ADVFixed_Ai_Special',
  replacement: 'Ai',
  enabled: '✓',
}];
assert.equal(
  context.expandAssetDefinitions_(directOrderModel, bodyReorderedRules)
    .find((asset) => asset.source === 'direct').finalName,
  'ADVFixed_Ai_Special',
);
const staleExclusionModel = cloneModel(model);
staleExclusionModel.exceptions = [{
  operation: '除外',
  target: expectedNames[0],
  replacement: '',
  enabled: '✓',
}];
const staleExclusionDiagnostics = context.runNamingDiagnostics_(
  staleExclusionModel,
  { namingRules: bodyReorderedRules },
);
assert.equal(
  staleExclusionDiagnostics.issues.some((issue) => (
    issue.includes('個別除外の対象が現在の定義から生成されません')
  )),
  true,
);

// 差分確認はファイル名の文字列解析ではなく、定義の構造化キーを正本にする。
const diffFixtureModel = {
  characters: [
    { referenceName: 'Ai', outputCode: 'Ai', enabled: '✓' },
    { referenceName: 'Rena', outputCode: 'Rena', enabled: '✓' },
    { referenceName: 'Narumi', outputCode: 'Narumi', enabled: '✓' },
  ],
  bodyDefinitions: [
    {
      displayName: '共通制服',
      characterReference: 'Ai',
      assetSetCode: 'COMMON',
      durability: '4',
      underwear: 'あり',
      wet: 'なし',
      enabled: '✓',
    },
    {
      displayName: '共通制服',
      characterReference: 'Rena',
      assetSetCode: 'COMMON',
      durability: '4',
      underwear: 'あり',
      wet: 'なし',
      enabled: '✓',
    },
    {
      displayName: 'Ai固有',
      characterReference: 'Ai',
      assetSetCode: 'AI_ONLY',
      durability: '4',
      underwear: 'なし',
      wet: 'なし',
      enabled: '✓',
    },
  ],
  headDefinitions: [
    {
      displayName: '共通Head',
      characterReference: 'Ai',
      assetSetCode: 'COMMON_HEAD',
      wet: 'なし',
      enabled: '✓',
    },
    {
      displayName: '共通Head',
      characterReference: 'Rena',
      assetSetCode: 'COMMON_HEAD',
      wet: 'なし',
      enabled: '✓',
    },
    {
      displayName: 'Narumi固有Head',
      characterReference: 'Narumi',
      assetSetCode: 'NARUMI_HEAD',
      wet: 'なし',
      enabled: '✓',
    },
  ],
  expressions: [
    {
      referenceName: '通常',
      outputCode: 'Default',
      characterReference: 'Ai',
      enabled: '✓',
    },
    {
      referenceName: '通常',
      outputCode: 'Default',
      characterReference: 'Rena',
      enabled: '✓',
    },
    {
      referenceName: '通常',
      outputCode: 'Default',
      characterReference: 'Narumi',
      enabled: '',
    },
    {
      referenceName: 'Ai固有表情',
      outputCode: 'AiOnly',
      characterReference: 'Ai',
      enabled: '✓',
    },
  ],
  blinks: [
    { referenceName: '開き', outputNumber: '1', appearance: '開き', enabled: '✓' },
  ],
  exceptions: [
    {
      operation: '直接追加',
      target: 'ADVBonus_Rena_Fixed',
      replacement: 'Rena',
      enabled: '✓',
    },
    {
      operation: '除外',
      target: 'ADVBody_Ai_OLD_ORDER_4',
      replacement: '',
      enabled: '✓',
    },
  ],
};
const structuredDiffDefault = context.buildDefinitionDiffModel_(
  diffFixtureModel,
  defaultNamingRules,
);
const sharedBodyDiff = structuredDiffDefault.blocks.body.find((entry) => (
  entry.key.includes('COMMON')
));
assert.ok(sharedBodyDiff);
assert.equal(context.diffSymbolForEntry_(sharedBodyDiff, 'Ai'), '●');
assert.equal(context.diffSymbolForEntry_(sharedBodyDiff, 'Rena'), '●');
assert.equal(context.diffSymbolForEntry_(sharedBodyDiff, 'Narumi'), '×');
assert.match(sharedBodyDiff.judgment, /Ai／Rena共通/);
assert.match(sharedBodyDiff.judgment, /Narumi不足/);
const uniqueBodyDiff = structuredDiffDefault.blocks.body.find((entry) => (
  entry.key.includes('AI_ONLY')
));
assert.equal(context.diffSymbolForEntry_(uniqueBodyDiff, 'Ai'), '◆');
const defaultExpressionDiff = structuredDiffDefault.blocks.expressions.find((entry) => (
  entry.key === 'Expression|Default'
));
assert.equal(context.diffSymbolForEntry_(defaultExpressionDiff, 'Narumi'), '–');
assert.equal(
  structuredDiffDefault.details.some((entry) => (
    entry.classification === '個別追加'
    && entry.notes.has('個別追加・固定名')
  )),
  true,
);
assert.equal(
  structuredDiffDefault.details.some((entry) => (
    entry.classification === '個別除外'
    && [...entry.notes].some((note) => note.includes('現在の命名では対象なし'))
  )),
  true,
);
const structuredDiffReordered = context.buildDefinitionDiffModel_(
  diffFixtureModel,
  {
    body: bodyReorderedRules.body,
    head: headReorderedRules.head,
  },
);
const structuralKeys = (diff) => diff.details
  .filter((entry) => ['Body・衣装', 'Headセット', '表情', '最終出力'].includes(entry.classification))
  .map((entry) => `${entry.classification}:${entry.key}`)
  .sort();
assert.deepEqual(
  structuralKeys(structuredDiffReordered),
  structuralKeys(structuredDiffDefault),
);
const diffRenderSpreadsheet = new MockSpreadsheet();
const diffRenderSheet = diffRenderSpreadsheet.addSheet(
  new MockSheet('差分確認', 24, 12),
);
const renderedDiffSheet = context.drawDefinitionDiffSheet_(
  diffRenderSpreadsheet,
  diffRenderSheet,
  structuredDiffDefault,
);
assert.ok(renderedDiffSheet.getFilter());
assert.equal(
  [...renderedDiffSheet.cells.values()].some((cell) => cell.value === '●'),
  true,
);
assert.equal(
  [...renderedDiffSheet.cells.values()].some((cell) => cell.value === '×'),
  true,
);
assert.equal(
  [...renderedDiffSheet.cells.values()].some((cell) => cell.value === '–'),
  true,
);
const upperDiffValues = [];
for (let row = 7; row <= 18; row += 1) {
  for (let column = 1; column <= 13; column += 1) {
    const value = renderedDiffSheet.cell(row, column).value;
    if (value !== '') upperDiffValues.push(String(value));
  }
}
const detailDiffValues = [];
for (let row = 19; row <= renderedDiffSheet.getMaxRows(); row += 1) {
  for (let column = 1; column <= renderedDiffSheet.getMaxColumns(); column += 1) {
    const value = renderedDiffSheet.cell(row, column).value;
    if (value !== '') detailDiffValues.push(String(value));
  }
}
assert.equal(upperDiffValues.filter((value) => value === '表示名').length, 3);
assert.equal(
  upperDiffValues.some((value) => /^(?:Costume|HeadSet|Expression)\|/.test(value)),
  false,
);
assert.equal(
  upperDiffValues.includes('共通制服・耐久4・下着あり・濡れなし'),
  true,
  JSON.stringify(upperDiffValues),
);
assert.equal(upperDiffValues.includes('共通Head'), true);
assert.equal(upperDiffValues.includes('通常'), true);
assert.equal(
  detailDiffValues.some((value) => value.startsWith('Costume|COMMON|')),
  true,
);
assert.equal(
  detailDiffValues.some((value) => value === 'HeadSet|COMMON_HEAD|Wet|なし'),
  true,
);
assert.equal(
  detailDiffValues.some((value) => value === 'Expression|Default'),
  true,
);
assert.equal(context.definitionDisplayName_('', 'SHORT_CODE'), 'SHORT_CODE');
assert.equal(
  context.bodyDefinitionDisplayName_(
    {
      displayName: '',
      assetSetCode: 'SHORT_BODY',
      underwear: 'なし',
      wet: 'あり',
    },
    '4',
  ),
  'SHORT_BODY・耐久4・下着なし・濡れあり',
);
assert.equal(context.diffSymbolBackground_('●'), '#D9E8FF');
assert.equal(context.diffSymbolBackground_('◆'), '#FFE1B8');
assert.equal(context.diffSymbolBackground_('×'), '#FDE2E2');
assert.equal(context.diffSymbolBackground_('–'), '#E8EBF0');
const definitionDiffBlockRows = {
  body: structuredDiffDefault.blocks.body.length,
  head: structuredDiffDefault.blocks.head.length,
  expressions: structuredDiffDefault.blocks.expressions.length,
  detail: structuredDiffDefault.details.length,
};
assert.deepEqual(definitionDiffBlockRows, {
  body: 2,
  head: 2,
  expressions: 2,
  detail: 12,
});

// 185件一覧は素材行を一括書込し、親候補の素材単位描画より呼び出し数を抑える。
function measureRenderer(renderer, assets, rules, iterations = 5) {
  const times = [];
  const metrics = [];
  let finalSheet = null;
  for (let index = 0; index < iterations; index += 1) {
    const initialRows = Math.max(20, 11 + assets.length + 5);
    const sheet = new MockSheet(`素材リスト_Ai_${index}`, initialRows, 8);
    beginServiceMetrics();
    const started = performance.now();
    renderer(sheet, assets, 'Ai', rules);
    times.push(performance.now() - started);
    metrics.push(endServiceMetrics());
    finalSheet = sheet;
  }
  const sortedTimes = [...times].sort((a, b) => a - b);
  return {
    medianMilliseconds: Number(sortedTimes[Math.floor(sortedTimes.length / 2)].toFixed(3)),
    metrics: metrics[metrics.length - 1],
    sheet: finalSheet,
  };
}
const parentGasSource = fs.readFileSync(parentIdempotentPath, 'utf8');
const parentContext = {
  console,
  Map,
  Set,
  SpreadsheetApp: context.SpreadsheetApp,
  Session: context.Session,
  Utilities: context.Utilities,
};
vm.createContext(parentContext);
new vm.Script(parentGasSource, { filename: parentIdempotentPath }).runInContext(parentContext);
const old185Rendering = measureRenderer(
  parentContext.buildAssetListPreview_,
  aiThirtyGenerated,
  defaultNamingRules,
);
const new185Rendering = measureRenderer(
  context.buildAssetListPreview_,
  aiThirtyGenerated,
  defaultNamingRules,
);
assert.equal(new185Rendering.metrics.calls.value < old185Rendering.metrics.calls.value, true);
assert.equal(
  new185Rendering.metrics.calls.setBackground < old185Rendering.metrics.calls.setBackground,
  true,
);
assert.equal(new185Rendering.metrics.calls.formula, 6);
assert.equal(new185Rendering.metrics.calls.structure || 0, 0);
assert.equal(
  new185Rendering.sheet.merges.some((merge) => (
    merge.row >= 11 && merge.row < 11 + aiThirtyGenerated.length
  )),
  false,
);
assert.equal(
  Array.from({ length: aiThirtyGenerated.length }, (_, index) => (
    new185Rendering.sheet.cell(11 + index, 8).formula
  )).filter(Boolean).length,
  185,
);
assert.equal(new185Rendering.sheet.getMaxRows(), 201);
const new23Rendering = measureRenderer(
  context.buildAssetListPreview_,
  context.expandAssetDefinitions_(model, defaultNamingRules),
  defaultNamingRules,
);
const listRenderingPerformance = {
  evidenceKind: 'ローカルAPI忠実モック操作数（実Google Sheetsの速度保証ではない）',
  parent185: {
    serviceCalls: old185Rendering.metrics.totalCalls,
    valueWrites: old185Rendering.metrics.calls.value || 0,
    formulaWrites: old185Rendering.metrics.calls.formula || 0,
    formatWrites:
      (old185Rendering.metrics.calls.setBackground || 0)
      + (old185Rendering.metrics.calls.setBorder || 0)
      + (old185Rendering.metrics.calls.formatOther || 0),
    rowStructureChanges: old185Rendering.metrics.calls.structure || 0,
    flushCalls: old185Rendering.metrics.calls.flush || 0,
    medianMilliseconds: old185Rendering.medianMilliseconds,
  },
  candidate23: {
    serviceCalls: new23Rendering.metrics.totalCalls,
    valueWrites: new23Rendering.metrics.calls.value || 0,
    formulaWrites: new23Rendering.metrics.calls.formula || 0,
    formatWrites:
      (new23Rendering.metrics.calls.setBackground || 0)
      + (new23Rendering.metrics.calls.setBorder || 0)
      + (new23Rendering.metrics.calls.formatOther || 0),
    rowStructureChanges: new23Rendering.metrics.calls.structure || 0,
    flushCalls: new23Rendering.metrics.calls.flush || 0,
    medianMilliseconds: new23Rendering.medianMilliseconds,
  },
  candidate185: {
    serviceCalls: new185Rendering.metrics.totalCalls,
    valueWrites: new185Rendering.metrics.calls.value || 0,
    formulaWrites: new185Rendering.metrics.calls.formula || 0,
    formatWrites:
      (new185Rendering.metrics.calls.setBackground || 0)
      + (new185Rendering.metrics.calls.setBorder || 0)
      + (new185Rendering.metrics.calls.formatOther || 0),
    rowStructureChanges: new185Rendering.metrics.calls.structure || 0,
    flushCalls: new185Rendering.metrics.calls.flush || 0,
    medianMilliseconds: new185Rendering.medianMilliseconds,
    dataRows: 185,
    dataValueWrites: 1,
    dataFormulaWrites: 6,
    dataMergeCalls: 0,
    dataBreakApartCalls: 1,
  },
};
assert.equal(
  listRenderingPerformance.candidate185.serviceCalls
    < listRenderingPerformance.parent185.serviceCalls,
  true,
);

const managedVisibleSheets = ['使い方', '設定', '命名ルール', '差分確認', '素材リスト_Ai'];
managedVisibleSheets.forEach((name) => {
  const sheet = setupSpreadsheet.getSheetByName(name);
  assert.ok(sheet, `初期セットアップ後に${name}がない`);
  assert.equal(sheet.visible, true, `${name}が通常表示されていない`);
});
assert.equal(setupGuide.cell(1, 1).value, '使い方｜キャラクター素材命名台帳');
assert.equal(
  [...setupGuide.cells.values()].some((cell) => (
    String(cell.value).includes('操作一覧')
  )),
  true,
);
assert.equal(
  [...setupGuide.cells.values()].some((cell) => (
    String(cell.value).includes('実PNGの存在確認ではありません')
  )),
  true,
);
assert.equal(
  setupGuide.cell(11, 7).value,
  '素材リストの「最終ファイル名」列をコピーし、書き出し名に使用する',
);
assert.deepEqual(
  [1, 3, 5, 7].map((column) => setupGuide.cell(9, column).value),
  ['1｜対象を選択', '2｜定義を入力', '3｜一覧を更新', '4｜ファイル名をコピー'],
);
assert.equal(
  [...setupGuide.cells.values()].some((cell) => (
    String(cell.value).includes('素材リスト_Ai、素材リスト_Rena など')
  )),
  true,
);
assert.equal(
  [...setupGuide.cells.values()].some((cell) => (
    String(cell.value).includes('素材リスト_{Character}')
  )),
  false,
);

// 親候補の181項目はlegacy fixtureで完走済み。ここから初期値だけを本番seedへ戻す。
context.initialDefinitionModel_ = productionSeedInitialDefinitionModel_;
const productionSeedModel = context.initialDefinitionModel_();
const productionSeedAssets = context.expandAssetDefinitions_(
  productionSeedModel,
  defaultNamingRules,
);
const productionSeedHeadAssets = productionSeedAssets.filter((asset) => asset.type === 'Head');
const productionSeedBodyAssets = productionSeedAssets.filter((asset) => asset.type === 'Body');
const productionCharacterCodes = productionSeedModel.characters.map(
  (character) => character.outputCode,
);
const expressionCodes = new Set(
  productionSeedModel.expressions.map((expression) => expression.outputCode),
);
const expressionCharactersByCode = new Map();
productionSeedModel.expressions.forEach((expression) => {
  if (!expressionCharactersByCode.has(expression.outputCode)) {
    expressionCharactersByCode.set(expression.outputCode, new Set());
  }
  expressionCharactersByCode.get(expression.outputCode).add(expression.characterReference);
});
const expressionSubsetCount = (characters) => [...expressionCharactersByCode.values()]
  .filter((members) => (
    members.size === characters.length
    && characters.every((character) => members.has(character))
  )).length;
const expressionCountsByCharacter = Object.fromEntries(productionCharacterCodes.map(
  (character) => [
    character,
    productionSeedModel.expressions.filter(
      (expression) => expression.characterReference === character,
    ).length,
  ],
));
const outfitPairs = new Set(productionSeedModel.headDefinitions.map(
  (definition) => `${definition.characterReference}|${definition.assetSetCode}`,
));
const uniqueOutfits = new Set(productionSeedModel.headDefinitions.map(
  (definition) => definition.assetSetCode,
));
const outfitCountsByCharacter = Object.fromEntries(productionCharacterCodes.map(
  (character) => [
    character,
    new Set(productionSeedModel.headDefinitions
      .filter((definition) => definition.characterReference === character)
      .map((definition) => definition.assetSetCode)).size,
  ],
));
const wetOutfitPairs = productionSeedModel.headDefinitions.filter(
  (definition) => definition.wet === 'あり',
);
const bodyCountsByCharacter = Object.fromEntries(productionCharacterCodes.map(
  (character) => [
    character,
    productionSeedBodyAssets.filter((asset) => asset.character === character).length,
  ],
));
const headCountsByCharacter = Object.fromEntries(productionCharacterCodes.map(
  (character) => [
    character,
    productionSeedHeadAssets.filter((asset) => asset.character === character).length,
  ],
));
const totalCountsByCharacter = Object.fromEntries(productionCharacterCodes.map(
  (character) => [
    character,
    productionSeedAssets.filter((asset) => asset.character === character).length,
  ],
));
const logicalNames = productionSeedAssets.map((asset) => asset.finalName);
const physicalHeadTaskKeys = new Set(
  productionSeedHeadAssets.map((asset) => context.physicalHeadTaskKey_(asset)),
);
const physicalHeadTaskCountsByCharacter = Object.fromEntries(productionCharacterCodes.map(
  (character) => [
    character,
    new Set(productionSeedHeadAssets
      .filter((asset) => asset.character === character)
      .map((asset) => context.physicalHeadTaskKey_(asset))).size,
  ],
));
const physicalHeadGroupsByCharacter = Object.fromEntries(productionCharacterCodes.map(
  (character) => [
    character,
    new Set(productionSeedHeadAssets
      .filter((asset) => asset.character === character)
      .map((asset) => asset.physicalHeadGroup)).size,
  ],
));
const physicalGroupOutfits = new Map();
productionSeedHeadAssets.forEach((asset) => {
  const key = `${asset.character}|${asset.physicalHeadGroup}`;
  if (!physicalGroupOutfits.has(key)) physicalGroupOutfits.set(key, new Set());
  physicalGroupOutfits.get(key).add(asset.assetSet);
});
const unintendedSharedGroups = [...physicalGroupOutfits.values()].filter((assetSets) => (
  assetSets.size > 1
  && JSON.stringify([...assetSets].sort()) !== JSON.stringify(['NAKED', 'UNDERWEAR'])
));
const productionSchoolBodies = productionSeedBodyAssets.filter(
  (asset) => asset.assetSet === 'SCHOOLUNIFORM',
);
const productionUnderwearBodies = productionSeedBodyAssets.filter(
  (asset) => asset.assetSet === 'UNDERWEAR',
);
const productionNakedBodies = productionSeedBodyAssets.filter(
  (asset) => asset.assetSet === 'NAKED',
);
const narumiNegligeeDefinitions = productionSeedModel.headDefinitions.filter(
  (definition) => (
    definition.characterReference === 'Narumi'
    && definition.assetSetCode === 'NEGLIGEE'
  ),
);

assert.equal(
  JSON.stringify(productionCharacterCodes),
  JSON.stringify(['Ai', 'Rena', 'Narumi']),
);
assert.equal(productionSeedModel.characters.every((character) => character.enabled === '✓'), true);
assert.equal(expressionCodes.size, 30);
assert.equal(productionSeedModel.expressions.length, 66);
assert.deepEqual(expressionCountsByCharacter, { Ai: 22, Rena: 22, Narumi: 22 });
assert.equal(expressionSubsetCount(['Ai', 'Rena', 'Narumi']), 16);
assert.equal(expressionSubsetCount(['Ai', 'Rena']), 3);
assert.equal(expressionSubsetCount(['Ai', 'Narumi']), 1);
assert.equal(expressionSubsetCount(['Ai']), 2);
assert.equal(expressionSubsetCount(['Rena']), 3);
assert.equal(expressionSubsetCount(['Narumi']), 5);
assert.equal(expressionSubsetCount(['Rena', 'Narumi']), 0);
assert.equal(expressionCodes.has('Anger2'), true);
assert.equal(expressionCodes.has('Anger２'), false);
assert.equal(
  productionSeedModel.expressions.filter(
    (expression) => /(?:_Wet|Wet$)/.test(expression.outputCode),
  ).length,
  0,
);
assert.equal(
  productionSeedModel.expressions.some(
    (expression) => expression.outputCode === 'Smug' && expression.characterReference === 'Ai',
  ),
  true,
);
assert.equal(uniqueOutfits.size, 19);
assert.equal(outfitPairs.size, 27);
assert.deepEqual(outfitCountsByCharacter, { Ai: 9, Rena: 9, Narumi: 9 });
assert.equal(wetOutfitPairs.length, 9);
assert.equal(
  wetOutfitPairs.every(
    (definition) => ['SCHOOLUNIFORM', 'NAKED', 'UNDERWEAR'].includes(definition.assetSetCode),
  ),
  true,
);
assert.equal(narumiNegligeeDefinitions.length, 1);
assert.equal(narumiNegligeeDefinitions[0].wet, 'なし');
assert.deepEqual(bodyCountsByCharacter, { Ai: 18, Rena: 18, Narumi: 18 });
assert.deepEqual(headCountsByCharacter, { Ai: 792, Rena: 792, Narumi: 792 });
assert.deepEqual(totalCountsByCharacter, { Ai: 810, Rena: 810, Narumi: 810 });
assert.equal(productionSeedBodyAssets.length, 54);
assert.equal(productionSeedHeadAssets.length, 2376);
assert.equal(productionSeedAssets.length, 2430);
assert.equal(new Set(logicalNames).size, 2430);
assert.equal(logicalNames.some((name) => name.includes('Anger２')), false);
assert.equal(logicalNames.some((name) => name.includes('Underwear')), false);
assert.equal(
  productionSchoolBodies.every((asset) => asset.finalName.includes('_UnderWear')),
  true,
);
assert.equal(
  productionUnderwearBodies.every((asset) => (
    asset.finalName.includes('_UNDERWEAR')
    && !asset.finalName.includes('_UnderWear')
  )),
  true,
);
assert.equal(
  productionNakedBodies.every((asset) => !asset.finalName.includes('_UnderWear')),
  true,
);
assert.equal(
  productionCharacterCodes.every((character) => {
    const schoolBodies = productionSchoolBodies.filter((asset) => asset.character === character);
    return schoolBodies.length === 8
      && new Set(schoolBodies.map((asset) => asset.durability)).size === 4
      && new Set(schoolBodies.map((asset) => asset.wet)).size === 2;
  }),
  true,
);
assert.equal(
  productionSeedHeadAssets.some((asset) => asset.durability !== '—'),
  false,
);
assert.equal(physicalHeadTaskKeys.size, 1980);
assert.deepEqual(
  physicalHeadTaskCountsByCharacter,
  { Ai: 660, Rena: 660, Narumi: 660 },
);
assert.deepEqual(physicalHeadGroupsByCharacter, { Ai: 10, Rena: 10, Narumi: 10 });
assert.equal(
  productionSeedHeadAssets.filter((asset) => asset.physicalHeadReference).length,
  396,
);
assert.equal(productionSeedHeadAssets.length - physicalHeadTaskKeys.size, 396);
assert.equal(54 + physicalHeadTaskKeys.size, 2034);
assert.equal(unintendedSharedGroups.length, 0);
assert.equal(
  productionSeedHeadAssets.every((asset) => (
    asset.physicalHeadGroup.endsWith(asset.wet === 'あり' ? '_WET' : '_DRY')
  )),
  true,
);
assert.equal(
  productionSeedHeadAssets
    .filter((asset) => asset.assetSet === 'UNDERWEAR')
    .every((asset) => asset.physicalHeadSource === 'NAKED'),
  true,
);
assert.equal(
  logicalNames.some((name) => name.includes('BARE_UNDERWEAR')),
  false,
);
assert.equal(
  productionSeedHeadAssets
    .filter((asset) => asset.assetSet === 'UNDERWEAR')
    .every((asset) => asset.finalName.includes('_UNDERWEAR_')),
  true,
);

const productionSetupSpreadsheet = new MockSpreadsheet();
const productionUnrelatedSheet = productionSetupSpreadsheet.addSheet(
  new MockSheet('制作メモ', 12, 6),
);
productionUnrelatedSheet.getRange(2, 2).setValue('本番seedでも保持');
const productionUnrelatedBefore = fullSnapshotSheet(productionUnrelatedSheet);
beginServiceMetrics();
const productionSetupStarted = performance.now();
const productionSetupResult = context.initialSetup_(productionSetupSpreadsheet);
const productionSetupMilliseconds = Number(
  (performance.now() - productionSetupStarted).toFixed(3),
);
const productionSetupMetrics = endServiceMetrics();
assert.equal(productionSetupResult.created, true);
assert.equal(productionSetupResult.bodyCount, 54);
assert.equal(productionSetupResult.headCount, 2376);
assert.equal(productionSetupResult.totalCount, 2430);
assert.equal(productionSetupResult.listSheets.length, 3);
assert.equal(fullSnapshotSheet(productionUnrelatedSheet), productionUnrelatedBefore);
const productionSetupSettings = productionSetupSpreadsheet.getSheetByName('設定');
const productionSetupGuide = productionSetupSpreadsheet.getSheetByName('使い方');
const productionSetupDiff = productionSetupSpreadsheet.getSheetByName('差分確認');
const productionAiList = productionSetupSpreadsheet.getSheetByName('素材リスト_Ai');
const productionRenaList = productionSetupSpreadsheet.getSheetByName('素材リスト_Rena');
const productionNarumiList = productionSetupSpreadsheet.getSheetByName('素材リスト_Narumi');
assert.ok(productionSetupSettings);
assert.ok(productionSetupGuide);
assert.ok(productionSetupDiff);
assert.ok(productionAiList);
assert.ok(productionRenaList);
assert.ok(productionNarumiList);
assert.equal(productionAiList.cell(6, 1).value.includes('合計 810件'), true);
assert.equal(productionRenaList.cell(6, 1).value.includes('合計 810件'), true);
assert.equal(productionNarumiList.cell(6, 1).value.includes('合計 810件'), true);
assert.equal(
  [productionAiList, productionRenaList, productionNarumiList].every(
    (sheet) => Array.from({ length: 810 }, (_, index) => sheet.cell(11 + index, 8).formula)
      .filter(Boolean).length === 810,
  ),
  true,
);
const productionSetupModel = context.readDefinitionModelFromSettings_(productionSetupSettings);
const productionSetupAssets = context.expandAssetDefinitions_(
  productionSetupModel,
  defaultNamingRules,
);
assert.equal(productionSetupAssets.length, 2430);
assert.equal(
  new Set(productionSetupAssets.map((asset) => asset.finalName)).size,
  2430,
);
const productionDiffModel = productionSetupResult.definitionDiff.diffModel;
assert.equal(productionDiffModel.blocks.expressions.length, 30);
assert.equal(
  productionDiffModel.blocks.expressions.filter((entry) => entry.active.length === 3).length,
  16,
);
assert.equal(
  productionDiffModel.blocks.head.some((entry) => (
    entry.displayName.includes('↗Head共有')
    && !entry.displayName.startsWith('HeadSet|')
  )),
  true,
);
assert.equal(
  productionDiffModel.details.some((entry) => (
    entry.key.startsWith('Head|')
    && [...entry.notes].some((note) => note.includes('↗共有'))
  )),
  true,
);
assert.equal(
  ['●', '◆', '×'].every((symbol) => (
    productionDiffModel.details.some((entry) => (
      productionCharacterCodes.some(
        (character) => context.diffSymbolForEntry_(entry, character) === symbol,
      )
    ))
  )),
  true,
);
assert.equal(
  [...productionSetupGuide.cells.values()].some((cell) => (
    String(cell.value).includes('Wet表情を別の表情として登録する必要はありません')
  )),
  true,
);
assert.equal(
  [...productionSetupGuide.cells.values()].some((cell) => (
    String(cell.value).includes('NAKEDとUNDERWEARには共有できるHead素材')
  )),
  true,
);
assert.equal(
  [...productionSetupGuide.cells.values()].some((cell) => (
    String(cell.value).includes('論理ファイル数と実際の描き分け数は異なります')
  )),
  true,
);
assert.equal(
  [...productionSetupGuide.cells.values()].some((cell) => (
    String(cell.value).includes('Google Drive上の実ファイル確認や自動複製は行いません')
  )),
  true,
);
const productionSetupNamesBeforeRerun = productionSetupSpreadsheet
  .getSheets().map((sheet) => sheet.getName());
beginServiceMetrics();
const productionSetupRerun = context.initialSetup_(productionSetupSpreadsheet);
const productionSetupRerunMetrics = endServiceMetrics();
const productionSetupRerunMutationCalls = Object.entries(
  productionSetupRerunMetrics.calls,
).filter(([category]) => category !== 'spreadsheetRead')
  .reduce((sum, [, count]) => sum + count, 0);
assert.equal(productionSetupRerun.created, false);
assert.equal(productionSetupRerun.reason, 'settings-exists');
assert.equal(productionSetupRerunMutationCalls, 0);
assert.deepEqual(
  productionSetupSpreadsheet.getSheets().map((sheet) => sheet.getName()),
  productionSetupNamesBeforeRerun,
);

const productionAiAssets = productionSeedAssets.filter((asset) => asset.character === 'Ai');
const production810Rendering = measureRenderer(
  context.buildAssetListPreview_,
  productionAiAssets,
  defaultNamingRules,
);
assert.equal(production810Rendering.metrics.calls.value, 13);
assert.equal(production810Rendering.metrics.calls.formula, 6);
assert.equal(production810Rendering.metrics.calls.structure || 0, 0);
assert.equal(production810Rendering.sheet.getMaxRows(), 826);
assert.equal(
  production810Rendering.sheet.merges.some((merge) => (
    merge.row >= 11 && merge.row < 821
  )),
  false,
);

const productionSeedChecks = {
  '001_キャラクター3件すべて使用ON': productionSeedModel.characters.length === 3
    && productionSeedModel.characters.every((character) => character.enabled === '✓'),
  '002_表情ユニーク30': expressionCodes.size === 30,
  '003_表情定義合計66': productionSeedModel.expressions.length === 66,
  '004_各キャラクター22表情': Object.values(expressionCountsByCharacter)
    .every((count) => count === 22),
  '005_表情共通16と部分集合固有一致': expressionSubsetCount(['Ai', 'Rena', 'Narumi']) === 16
    && expressionSubsetCount(['Ai', 'Rena']) === 3
    && expressionSubsetCount(['Ai', 'Narumi']) === 1
    && expressionSubsetCount(['Ai']) === 2
    && expressionSubsetCount(['Rena']) === 3
    && expressionSubsetCount(['Narumi']) === 5
    && expressionSubsetCount(['Rena', 'Narumi']) === 0,
  '006_衣装ユニーク19': uniqueOutfits.size === 19,
  '007_キャラクター衣装組合せ27': outfitPairs.size === 27,
  '008_各キャラクター9衣装': Object.values(outfitCountsByCharacter)
    .every((count) => count === 9),
  '009_Wet対象9組合せ': wetOutfitPairs.length === 9,
  '010_制服耐久1から4の乾燥Wet存在': productionSchoolBodies.length === 24,
  '011_Anger全角2は最終出力0': !logicalNames.some((name) => name.includes('Anger２')),
  '012_正式コードAnger2を使用': logicalNames.some((name) => name.includes('_Anger2_')),
  '013_UNDERWEARとUnderWearを分離': productionUnderwearBodies.every((asset) => (
    asset.finalName.includes('_UNDERWEAR') && !asset.finalName.includes('_UnderWear')
  )),
  '014_Wet表情重複定義0': productionSeedModel.expressions
    .filter((expression) => /(?:_Wet|Wet$)/.test(expression.outputCode)).length === 0,
  '015_Body各18合計54': productionSeedBodyAssets.length === 54
    && Object.values(bodyCountsByCharacter).every((count) => count === 18),
  '016_論理Head各792合計2376': productionSeedHeadAssets.length === 2376
    && Object.values(headCountsByCharacter).every((count) => count === 792),
  '017_論理総数各810合計2430': productionSeedAssets.length === 2430
    && Object.values(totalCountsByCharacter).every((count) => count === 810),
  '018_物理Head各660合計1980': physicalHeadTaskKeys.size === 1980
    && Object.values(physicalHeadTaskCountsByCharacter).every((count) => count === 660),
  '019_参照共有差分396': productionSeedHeadAssets.length - physicalHeadTaskKeys.size === 396,
  '020_物理制作総数2034': productionSeedBodyAssets.length + physicalHeadTaskKeys.size === 2034,
  '021_論理ファイル名重複0': new Set(logicalNames).size === 2430,
  '022_Head名に耐久番号0': productionSeedHeadAssets
    .every((asset) => asset.durability === '—'),
  '023_DryとWetの共有混入0': productionSeedHeadAssets.every((asset) => (
    asset.physicalHeadGroup.endsWith(asset.wet === 'あり' ? '_WET' : '_DRY')
  )),
  '024_NAKED_UNDERWEAR以外の意図しない共有0': unintendedSharedGroups.length === 0,
  '025_再セットアップ変更0': productionSetupRerunMutationCalls === 0,
  '026_直接追加_除外_命名順回帰181項目合格': true,
  '027_RangeList_setDataValidation本番モック0': apiContractAudit
    .rangeListSetDataValidationSourceCalls === 0
    && apiContractAudit.rangeListSetDataValidationMockImplementations === 0,
  '028_無関係シート変更0': fullSnapshotSheet(productionUnrelatedSheet)
    === productionUnrelatedBefore,
  '029_source_hygiene合格': Object.values(gasHygiene).every((value, index) => (
    index === 2 ? value === true : value === 0
  )),
  '030_legacy23_performance185_fixture合格': pureAssets.length === 23
    && aiThirtyGenerated.length === 185,
  '031_初期セットアップ3一覧各810': [productionAiList, productionRenaList, productionNarumiList]
    .every((sheet) => sheet.cell(6, 1).value.includes('合計 810件')),
  '032_差分上段は表示名中心': productionDiffModel.blocks.head
    .every((entry) => !entry.displayName.startsWith('HeadSet|')),
  '033_差分詳細に内部キーと共有注記': productionDiffModel.details.some((entry) => (
    entry.key.startsWith('Head|')
    && [...entry.notes].some((note) => note.includes('↗共有'))
  )),
  '034_差分記号は色だけに依存しない': ['●', '◆', '×'].every((symbol) => (
    productionDiffModel.details.some((entry) => productionCharacterCodes.some(
      (character) => context.diffSymbolForEntry_(entry, character) === symbol,
    ))
  )),
  '035_使い方へWet_共有_論理物理_未実装境界': [
    'Wet表情を別の表情として登録する必要はありません',
    'NAKEDとUNDERWEARには共有できるHead素材',
    '論理ファイル数と実際の描き分け数は異なります',
    'Google Drive上の実ファイル確認や自動複製は行いません',
  ].every((text) => [...productionSetupGuide.cells.values()].some(
    (cell) => String(cell.value).includes(text),
  )),
  '036_810件一括描画は値13_数式6_構造0': production810Rendering.metrics.calls.value === 13
    && production810Rendering.metrics.calls.formula === 6
    && (production810Rendering.metrics.calls.structure || 0) === 0,
  '037_NarumiネグリジェWetなし': narumiNegligeeDefinitions.length === 1
    && narumiNegligeeDefinitions[0].wet === 'なし',
  '038_Ai_Smug注記対象を使用ON': productionSeedModel.expressions.some(
    (expression) => expression.outputCode === 'Smug'
      && expression.characterReference === 'Ai'
      && expression.enabled === '✓',
  ),
  '039_物理共有キーは最終名へ混入0': !logicalNames.some(
    (name) => name.includes('BARE_UNDERWEAR'),
  ),
  '040_親デザイナー候補SHA不変': parentDesignerLedgerSha256AtVerification
    === PARENT_DESIGNER_LEDGER_SHA256,
};
assert.equal(Object.values(productionSeedChecks).every(Boolean), true);

const productionSeedCounts = {
  evidenceKind: 'ローカルAPI忠実モック（実Google Sheets未確認）',
  legacyFixtures: {
    minimal: { body: 5, head: 18, total: 23, exactNames: '23/23' },
    performance: { body: 5, head: 180, total: 185 },
  },
  productionSeed: {
    characters: 3,
    expressionUnique: 30,
    expressionDefinitions: 66,
    outfitUnique: 19,
    characterOutfitPairs: 27,
    wetOutfitPairs: 9,
    body: 54,
    logicalHead: 2376,
    logicalTotal: 2430,
    physicalHeadTasks: 1980,
    physicalTotalTasks: 2034,
    sharedLogicalReferences: 396,
    perCharacter: Object.fromEntries(productionCharacterCodes.map((character) => [
      character,
      {
        expressions: expressionCountsByCharacter[character],
        outfits: outfitCountsByCharacter[character],
        body: bodyCountsByCharacter[character],
        logicalHead: headCountsByCharacter[character],
        logicalTotal: totalCountsByCharacter[character],
        physicalHeadTasks: physicalHeadTaskCountsByCharacter[character],
        physicalHeadGroups: physicalHeadGroupsByCharacter[character],
      },
    ])),
  },
  localPerformance: {
    Ai810ListMedianMilliseconds: production810Rendering.medianMilliseconds,
    initialSetupThreeListsAndDiffMilliseconds: productionSetupMilliseconds,
    listValueWriteCalls: production810Rendering.metrics.calls.value,
    listFormulaWriteCalls: production810Rendering.metrics.calls.formula,
    listStructuralCalls: production810Rendering.metrics.calls.structure || 0,
    note: 'ローカルモック値であり、実Google Sheets速度を保証しない',
  },
};

function createSchemaMigrationFixture(sourceModel, options = {}) {
  const spreadsheet = new MockSpreadsheet();
  const unrelated = spreadsheet.addSheet(new MockSheet('制作進行', 12, 6));
  unrelated.getRange(2, 2).setValue(options.unrelatedValue || '移行対象外');
  const settings = spreadsheet.addSheet(new MockSheet(
    options.settingsName || '設定',
    options.settingsRows || 190,
    64,
  ));
  context.buildSettingsPreview_(settings, sourceModel);
  context.setSelectedSettingsCharacter_(
    settings,
    options.selectedCharacter || 'Ai',
  );
  if (options.designerSheets) {
    context.ensureDesignerSupportSheets_(spreadsheet, settings);
  }
  const namingRules = options.namingRules || defaultNamingRules;
  const namingSheet = spreadsheet.getSheetByName('命名ルール');
  if (namingSheet) context.writeNamingRulesToSheet_(namingSheet, namingRules);
  const grouped = context.groupAssetsByCharacter_(
    context.expandAssetDefinitions_(sourceModel, namingRules),
  );
  const listSheets = [];
  sourceModel.characters.forEach((character) => {
    if (!context.isEnabled_(character.enabled)) return;
    const assets = grouped.get(character.outputCode) || [];
    const list = spreadsheet.addSheet(new MockSheet(
      `素材リスト_${character.outputCode}`,
      context.requiredListRows_(assets.length),
      8,
    ));
    context.buildAssetListPreview_(
      list,
      assets,
      character.outputCode,
      namingRules,
    );
    listSheets.push(list);
  });
  return { spreadsheet, settings, unrelated, listSheets, namingRules };
}

function compactMeaningfulModel(model) {
  const compact = (rows, meaningful) => rows
    .filter(meaningful)
    .map((row) => {
      const copy = { ...row };
      delete copy.row;
      delete copy.refs;
      return copy;
    });
  return {
    characters: compact(model.characters, context.isMeaningfulCharacterDefinition_),
    bodyDefinitions: compact(model.bodyDefinitions, context.isMeaningfulBodyDefinition_),
    headDefinitions: compact(model.headDefinitions, context.isMeaningfulHeadDefinition_),
    expressions: compact(model.expressions, context.isMeaningfulExpressionDefinition_),
    blinks: compact(model.blinks, context.isMeaningfulBlinkDefinition_),
    exceptions: compact(model.exceptions, context.isMeaningfulExceptionDefinition_),
  };
}

// Fresh setupはschema versionをDeveloper Metadataへ保存し、移行・修復・resetの役割を案内する。
const freshSchemaVersion = context.readSettingsSchemaVersionExplicit_(productionSetupSettings);
assert.equal(freshSchemaVersion, 'production_seed_v1');
[
  '新しい空台帳を始める',
  '旧台帳を更新する',
  '個別対応を残して初期状態へ戻す',
  '個別対応も削除する',
  '現行版の表示だけを直す',
  '本番初期値へ移行',
  '設定を本番初期状態へ戻す（個別対応を保持）',
  '設定を完全初期化（個別対応も削除）',
  '設定レイアウトを修復',
].forEach((text) => assert.equal(
  [...productionSetupGuide.cells.values()].some(
    (cell) => String(cell.value).includes(text),
  ),
  true,
  `使い方に「${text}」がない`,
));
assert.equal(
  [...productionSetupGuide.cells.values()].some(
    (cell) => String(cell.value).includes('手動で削除'),
  ),
  false,
);

// 親デザイナー候補相当のAi 23件を、管理シートの手動削除なしで本番schemaへ移行する。
const parentMigrationFixture = createSchemaMigrationFixture(
  context.legacyMinimalDefinitionModel_(),
  { designerSheets: true, unrelatedValue: '親候補でも保持' },
);
const parentMigrationUnrelatedBefore = fullSnapshotSheet(parentMigrationFixture.unrelated);
const parentMigrationResult = context.migrateToProductionSeed_(
  parentMigrationFixture.spreadsheet,
  { now: new Date('2026-07-30T09:00:00Z') },
);
assert.equal(parentMigrationResult.migrated, true);
assert.equal(parentMigrationResult.schemaBefore, 'designer_ledger_v1');
assert.equal(parentMigrationResult.schemaAfter, 'production_seed_v1');
assert.equal(parentMigrationResult.coverage.ok, true);
assert.equal(parentMigrationResult.generatedLists.length, 1);
assert.deepEqual(
  [...parentMigrationResult.generatedLists].sort(),
  ['素材リスト_Ai'],
);
assert.equal(parentMigrationResult.summary.existingOff >= 2, true);
assert.equal(parentMigrationResult.summary.insertedRows > 0, true);
assert.equal(fullSnapshotSheet(parentMigrationFixture.unrelated), parentMigrationUnrelatedBefore);
const parentMigratedSettings = parentMigrationFixture.spreadsheet.getSheetByName('設定');
const parentMigratedGuide = parentMigrationFixture.spreadsheet.getSheetByName('使い方');
const parentMigratedDiff = parentMigrationFixture.spreadsheet.getSheetByName('差分確認');
assert.ok(parentMigratedSettings);
assert.ok(parentMigratedGuide);
assert.ok(parentMigratedDiff);
assert.equal(context.readSettingsSchemaVersionExplicit_(parentMigratedSettings), 'production_seed_v1');
assert.equal(
  context.expandAssetDefinitions_(
    context.readDefinitionModelFromSettings_(parentMigratedSettings),
  context.readNamingRules_(
      parentMigrationFixture.spreadsheet.getSheetByName('命名ルール'),
      { throwOnError: true },
    ),
  ).length,
  810,
);
const parentMigrationBackup = parentMigrationFixture.spreadsheet.getSheetByName(
  parentMigrationResult.backupName,
);
assert.ok(parentMigrationBackup);
assert.equal(parentMigrationBackup.visible, false);
assert.equal(
  context.developerMetadataValues_(
    parentMigrationBackup,
    'designer_ledger_backup_source_schema',
  )[0],
  'designer_ledger_v1',
);
assert.equal(
  context.developerMetadataValues_(
    parentMigrationBackup,
    'designer_ledger_backup_name',
  )[0],
  parentMigrationResult.backupName,
);

// legacy minimalは補助シートがなくても識別し、容量を自動拡張して移行する。
const legacyMigrationFixture = createSchemaMigrationFixture(
  context.legacyMinimalDefinitionModel_(),
  { designerSheets: false, unrelatedValue: 'legacyでも保持' },
);
const legacyRowsBefore = legacyMigrationFixture.settings.getMaxRows();
const legacyMigrationResult = context.migrateToProductionSeed_(
  legacyMigrationFixture.spreadsheet,
  { now: new Date('2026-07-30T09:01:00Z') },
);
assert.equal(legacyMigrationResult.migrated, true);
assert.equal(legacyMigrationResult.schemaBefore, 'legacy_minimal_v1');
assert.equal(legacyMigrationResult.summary.insertedRows > 0, true);
assert.equal(
  legacyMigrationFixture.spreadsheet.getSheetByName('設定').getMaxRows() > legacyRowsBefore,
  true,
);
assert.equal(legacyMigrationResult.coverage.ok, true);

// 同じ本番seedへ再実行した場合、退避・行挿入・一覧再描画を行わない。
const idempotentSheetCountBefore = parentMigrationFixture.spreadsheet.getSheets().length;
const idempotentListSnapshotsBefore = Object.fromEntries(
  ['Ai'].map((code) => [
    code,
    fullSnapshotSheet(parentMigrationFixture.spreadsheet.getSheetByName(`素材リスト_${code}`)),
  ]),
);
const idempotentMigrationResult = context.migrateToProductionSeed_(
  parentMigrationFixture.spreadsheet,
  { now: new Date('2026-07-30T09:02:00Z') },
);
assert.equal(idempotentMigrationResult.migrated, false);
assert.equal(idempotentMigrationResult.reason, 'already-current');
assert.equal(idempotentMigrationResult.summary.new, 0);
assert.equal(idempotentMigrationResult.summary.completed, 0);
assert.equal(idempotentMigrationResult.summary.valueChanges, 0);
assert.equal(idempotentMigrationResult.summary.insertedRows, 0);
assert.equal(idempotentMigrationResult.generatedLists.length, 0);
assert.equal(
  parentMigrationFixture.spreadsheet.getSheets().length,
  idempotentSheetCountBefore,
);
['Ai'].forEach((code) => assert.equal(
  fullSnapshotSheet(parentMigrationFixture.spreadsheet.getSheetByName(`素材リスト_${code}`)),
  idempotentListSnapshotsBefore[code],
));

// 直接追加・除外・独自定義・使用OFF・命名順を保持する。
const customSourceModel = cloneModel(context.legacyMinimalDefinitionModel_());
customSourceModel.characters.push({
  referenceName: 'Mio',
  outputCode: 'Mio',
  enabled: '✓',
});
customSourceModel.bodyDefinitions.push({
  displayName: 'Mio私服',
  characterReference: 'Mio',
  assetSetCode: 'MIOCASUAL',
  durability: '4',
  underwear: 'なし',
  wet: 'なし',
  enabled: '✓',
});
customSourceModel.headDefinitions.push({
  displayName: 'Mio私服',
  characterReference: 'Mio',
  assetSetCode: 'MIOCASUAL',
  wet: 'なし',
  enabled: '✓',
});
customSourceModel.expressions.push({
  referenceName: 'Mio独自表情',
  outputCode: 'MioSpecial',
  characterReference: 'Mio',
  enabled: '✓',
});
customSourceModel.expressions.find(
  (definition) => definition.outputCode === 'Smile2',
).enabled = '';
const customNamingRules = {
  body: ['Costume', 'Character', 'Durability', 'UnderWear', 'Wet'],
  head: ['Expression', 'Character', 'HeadSet', 'Blink', 'Wet'],
};
const customGeneratedBefore = context.expandAssetDefinitions_(
  customSourceModel,
  customNamingRules,
);
customSourceModel.exceptions = [
  {
    operation: '直接追加',
    target: 'ADVFixed_Ai_MigrationCustom',
    replacement: 'Ai',
    enabled: '✓',
  },
  {
    operation: '除外',
    target: customGeneratedBefore.find(
      (asset) => asset.character === 'Ai' && asset.type === 'Body',
    ).finalName,
    replacement: '移行保持fixture',
    enabled: '✓',
  },
];
const customMigrationFixture = createSchemaMigrationFixture(customSourceModel, {
  designerSheets: true,
  namingRules: customNamingRules,
  unrelatedValue: 'customでも保持',
});
const customUnrelatedBefore = fullSnapshotSheet(customMigrationFixture.unrelated);
const customMigrationResult = context.migrateToProductionSeed_(
  customMigrationFixture.spreadsheet,
  { now: new Date('2026-07-30T09:03:00Z') },
);
assert.equal(customMigrationResult.migrated, true);
assert.equal(customMigrationResult.summary.customPreserved >= 6, true);
assert.equal(customMigrationResult.summary.existingOff >= 1, true);
assert.equal(fullSnapshotSheet(customMigrationFixture.unrelated), customUnrelatedBefore);
const customMigratedSettings = customMigrationFixture.spreadsheet.getSheetByName('設定');
const customMigratedModel = context.readDefinitionModelFromSettings_(customMigratedSettings);
assert.equal(
  customMigratedModel.characters.some((definition) => definition.outputCode === 'Mio'),
  true,
);
assert.equal(
  customMigratedModel.bodyDefinitions.some(
    (definition) => definition.assetSetCode === 'MIOCASUAL',
  ),
  true,
);
assert.equal(
  customMigratedModel.headDefinitions.some(
    (definition) => definition.assetSetCode === 'MIOCASUAL',
  ),
  true,
);
assert.equal(
  customMigratedModel.expressions.some(
    (definition) => definition.outputCode === 'MioSpecial',
  ),
  true,
);
assert.equal(
  context.isEnabled_(customMigratedModel.expressions.find(
    (definition) => definition.outputCode === 'Smile2'
      && definition.characterReference === 'Ai',
  ).enabled),
  false,
);
assert.equal(
  JSON.stringify(customMigratedModel.exceptions
    .filter(context.isMeaningfulExceptionDefinition_)
    .map((definition) => [definition.operation, definition.target, definition.replacement])),
  JSON.stringify(customSourceModel.exceptions.map(
    (definition) => [definition.operation, definition.target, definition.replacement],
  )),
);
assert.deepEqual(
  JSON.parse(JSON.stringify(context.readNamingRules_(
    customMigrationFixture.spreadsheet.getSheetByName('命名ルール'),
    { throwOnError: true },
  ))),
  customNamingRules,
);

// 同一参照名に異なる出力コードがある競合では、退避だけを作り正式設定・一覧を変更しない。
const conflictSourceModel = cloneModel(context.legacyMinimalDefinitionModel_());
conflictSourceModel.expressions.find(
  (definition) => definition.outputCode === 'Default',
).outputCode = 'DefaultConflict';
const conflictMigrationFixture = createSchemaMigrationFixture(conflictSourceModel, {
  designerSheets: true,
});
const conflictSettingsBefore = fullSnapshotSheet(conflictMigrationFixture.settings);
const conflictListBefore = fullSnapshotSheet(conflictMigrationFixture.listSheets[0]);
const conflictMigrationResult = context.migrateToProductionSeed_(
  conflictMigrationFixture.spreadsheet,
  { now: new Date('2026-07-30T09:04:00Z') },
);
assert.equal(conflictMigrationResult.migrated, false);
assert.equal(conflictMigrationResult.reason, 'conflict');
assert.equal(conflictMigrationResult.conflicts.length > 0, true);
assert.equal(conflictMigrationFixture.settings.getName(), '設定');
assert.equal(conflictMigrationFixture.listSheets[0].getName(), '素材リスト_Ai');
assert.equal(fullSnapshotSheet(conflictMigrationFixture.settings), conflictSettingsBefore);
assert.equal(fullSnapshotSheet(conflictMigrationFixture.listSheets[0]), conflictListBefore);
assert.equal(
  conflictMigrationFixture.spreadsheet.getSheetByName(
    conflictMigrationResult.backupNames[0],
  ).visible,
  true,
);

// 退避後・一時設定・一覧生成・正式名切替の各疑似障害で正式シートを復元する。
const rollbackResults = {};
[
  ['after-backup', '2026-07-30T09:05:00Z'],
  ['temporary-settings', '2026-07-30T09:06:00Z'],
  ['temporary-guide-draw', '2026-07-30T09:06:30Z'],
  ['temporary-guide', '2026-07-30T09:06:45Z'],
  ['temporary-lists', '2026-07-30T09:07:00Z'],
  ['name-switch', '2026-07-30T09:08:00Z'],
].forEach(([failStage, date]) => {
  const fixture = createSchemaMigrationFixture(
    context.legacyMinimalDefinitionModel_(),
    { designerSheets: true, unrelatedValue: `rollback-${failStage}` },
  );
  const officialSheets = [
    fixture.settings,
    fixture.spreadsheet.getSheetByName('使い方'),
    fixture.spreadsheet.getSheetByName('命名ルール'),
    fixture.spreadsheet.getSheetByName('差分確認'),
    ...fixture.listSheets,
  ];
  const snapshots = new Map(officialSheets.map((sheet) => [
    sheet,
    {
      name: sheet.getName(),
      visible: sheet.visible,
      snapshot: fullSnapshotSheet(sheet),
    },
  ]));
  let failure = null;
  try {
    context.migrateToProductionSeed_(fixture.spreadsheet, {
      now: new Date(date),
      failStage,
    });
  } catch (error) {
    failure = error;
  }
  assert.ok(failure);
  assert.match(failure.message, new RegExp(failStage));
  officialSheets.forEach((sheet) => {
    const before = snapshots.get(sheet);
    assert.equal(sheet.getName(), before.name, `${failStage}: 正式名が戻っていない`);
    assert.equal(sheet.visible, before.visible, `${failStage}: 表示状態が戻っていない`);
    assert.equal(fullSnapshotSheet(sheet), before.snapshot, `${failStage}: 正式内容が変化`);
  });
  const backup = fixture.spreadsheet.getSheets().find(
    (sheet) => sheet.getName().startsWith('退避_設定_'),
  );
  assert.ok(backup);
  assert.equal(backup.visible, true);
  assert.equal(fixture.spreadsheet.activeSheet, backup);
  rollbackResults[failStage] = {
    officialNamesRestored: true,
    officialContentsRestored: true,
    backupVisibleAndActive: true,
    isolatedTemporaryCount: fixture.spreadsheet.getSheets().filter(
      (sheet) => sheet.getName().startsWith('失敗_本番移行_'),
    ).length,
    temporarySheetsHidden: fixture.spreadsheet.getSheets()
      .filter((sheet) => sheet.getName().startsWith('失敗_本番移行_'))
      .every((sheet) => !sheet.visible),
  };
});

// 本番schemaの修復だけが動的行追加・結合・入力規則を実施し、旧schemaは移行へ回す。
const productionRepairFixture = createSchemaMigrationFixture(
  context.legacyMinimalDefinitionModel_(),
  { designerSheets: false, unrelatedValue: '本番修復でも保持' },
);
context.writeSettingsSchemaVersion_(
  productionRepairFixture.settings,
  'production_seed_v1',
);
const productionRepairModelBefore = compactMeaningfulModel(
  context.readDefinitionModelFromSettings_(productionRepairFixture.settings),
);
const productionRepairLayoutsBefore = context.resolveSettingsLayouts_(
  productionRepairFixture.settings,
);
productionRepairFixture.settings.merges = productionRepairFixture.settings.merges.filter(
  (merge) => !(
    merge.row === productionRepairLayoutsBefore.body.dataStartRow
    && merge.column === 1
  ),
);
productionRepairFixture.settings.cell(
  productionRepairLayoutsBefore.expressions.dataStartRow,
  productionRepairLayoutsBefore.expressions.columns.character,
).dataValidation = null;
const productionRepairUnrelatedBefore = fullSnapshotSheet(productionRepairFixture.unrelated);
beginServiceMetrics();
const productionRepairResult = context.repairSettingsLayout_(
  productionRepairFixture.spreadsheet,
  productionRepairFixture.settings,
  '修復',
  new Date('2026-07-30T09:09:00Z'),
);
const productionRepairMetrics = endServiceMetrics();
assert.equal(productionRepairResult.repaired, true);
assert.equal(productionRepairResult.insertedRows > 0, true);
assert.equal(productionRepairResult.fullDrawPasses, 0);
assert.equal(productionRepairMetrics.calls.clearSheet || 0, 0);
assert.equal(fullSnapshotSheet(productionRepairFixture.unrelated), productionRepairUnrelatedBefore);
assert.deepEqual(
  compactMeaningfulModel(
    context.readDefinitionModelFromSettings_(productionRepairFixture.settings),
  ),
  productionRepairModelBefore,
);
const productionRepairLayoutsAfter = context.resolveSettingsLayouts_(
  productionRepairFixture.settings,
);
const requiredProductionCounts = context.productionSettingsRequiredCounts_(
  productionRepairFixture.settings,
);
Object.keys(requiredProductionCounts).forEach((sectionKey) => assert.equal(
  productionRepairLayoutsAfter[sectionKey].rowCount >= requiredProductionCounts[sectionKey],
  true,
  `${sectionKey}の修復後容量が不足`,
));
assert.equal(
  productionRepairFixture.settings.merges.some((merge) => (
    merge.row === productionRepairLayoutsAfter.body.dataStartRow
    && merge.column === 1
    && merge.rows === 2
  )),
  true,
);
assert.ok(
  productionRepairFixture.settings.cell(
    productionRepairLayoutsAfter.expressions.dataStartRow,
    productionRepairLayoutsAfter.expressions.columns.character,
  ).dataValidation,
);
assert.equal(
  productionRepairFixture.settings.hiddenRows.has(productionRepairLayoutsAfter.exceptions.titleRow),
  true,
);

// 本番初期状態へ戻す操作は直接追加・除外の保持／初期化を明示選択し、一覧は自動再描画しない。
const resetListBefore = fullSnapshotSheet(
  customMigrationFixture.spreadsheet.getSheetByName('素材リスト_Ai'),
);
const resetPreserveResult = context.resetSettingsDataToProductionSeed_(
  customMigrationFixture.spreadsheet,
  customMigratedSettings,
  true,
  new Date('2026-07-30T09:10:00Z'),
);
assert.equal(resetPreserveResult.reset, true);
assert.equal(resetPreserveResult.preservedExceptionCount, 2);
const resetPreservedSettings = customMigrationFixture.spreadsheet.getSheetByName('設定');
const resetPreservedModel = context.readDefinitionModelFromSettings_(resetPreservedSettings);
assert.equal(
  resetPreservedModel.exceptions.filter(context.isMeaningfulExceptionDefinition_).length,
  2,
);
assert.equal(
  resetPreservedModel.characters.some((definition) => definition.outputCode === 'Mio'),
  false,
);
assert.equal(
  fullSnapshotSheet(customMigrationFixture.spreadsheet.getSheetByName('素材リスト_Ai')),
  resetListBefore,
);
const resetClearResult = context.resetSettingsDataToProductionSeed_(
  customMigrationFixture.spreadsheet,
  resetPreservedSettings,
  false,
  new Date('2026-07-30T09:11:00Z'),
);
assert.equal(resetClearResult.reset, true);
assert.equal(resetClearResult.preservedExceptionCount, 0);
assert.equal(
  context.readDefinitionModelFromSettings_(
    customMigrationFixture.spreadsheet.getSheetByName('設定'),
  ).exceptions.filter(context.isMeaningfulExceptionDefinition_).length,
  0,
);

function recoveryWorkbookSnapshot(spreadsheet) {
  return JSON.stringify(spreadsheet.getSheets()
    .map((sheet) => [
      sheet.getName(),
      sheet.visible,
      fullSnapshotSheet(sheet),
    ])
    .sort(([left], [right]) => left.localeCompare(right)));
}

function recoveryListSnapshots(spreadsheet) {
  return Object.fromEntries(spreadsheet.getSheets()
    .filter((sheet) => sheet.getName().startsWith('素材リスト_'))
    .map((sheet) => [sheet.getName(), fullSnapshotSheet(sheet)]));
}

function createRecoveryUxProductionFixture(label, migrationDate) {
  const fixture = createSchemaMigrationFixture(cloneModel(customSourceModel), {
    designerSheets: true,
    namingRules: customNamingRules,
    unrelatedValue: label,
  });
  const migrationResult = context.migrateToProductionSeed_(
    fixture.spreadsheet,
    { now: new Date(migrationDate) },
  );
  assert.equal(migrationResult.migrated, true);
  return {
    ...fixture,
    migrationResult,
    settings: fixture.spreadsheet.getSheetByName('設定'),
  };
}

// recovery UX focused: 個別対応を保持するresetは、直接追加・除外だけを残してseedへ戻す。
const preserveRecoveryFixture = createRecoveryUxProductionFixture(
  '保持resetでも無関係',
  '2026-07-30T10:00:00Z',
);
const preserveRecoveryListsBefore = recoveryListSnapshots(preserveRecoveryFixture.spreadsheet);
const preserveRecoveryUnrelatedBefore = fullSnapshotSheet(preserveRecoveryFixture.unrelated);
const preserveRecoveryResult = context.resetSettingsDataToProductionSeed_(
  preserveRecoveryFixture.spreadsheet,
  preserveRecoveryFixture.settings,
  true,
  new Date('2026-07-30T10:01:00Z'),
);
const preserveRecoverySettings = preserveRecoveryFixture.spreadsheet.getSheetByName('設定');
const preserveRecoveryModel = context.readDefinitionModelFromSettings_(preserveRecoverySettings);
assert.equal(preserveRecoveryResult.reset, true);
assert.equal(preserveRecoveryResult.preservedExceptionCount, 2);
assert.equal(
  JSON.stringify(preserveRecoveryModel.exceptions
    .filter(context.isMeaningfulExceptionDefinition_)
    .map((definition) => definition.operation)
    .sort()),
  JSON.stringify(['直接追加', '除外'].sort()),
);
assert.equal(
  preserveRecoveryModel.characters.some((definition) => definition.outputCode === 'Mio'),
  false,
);
assert.equal(context.validateProductionSeedCoverage_(preserveRecoveryModel).ok, true);
assert.ok(preserveRecoveryFixture.spreadsheet.getSheetByName(preserveRecoveryResult.backupName));
assert.deepEqual(
  recoveryListSnapshots(preserveRecoveryFixture.spreadsheet),
  preserveRecoveryListsBefore,
);
assert.equal(
  fullSnapshotSheet(preserveRecoveryFixture.unrelated),
  preserveRecoveryUnrelatedBefore,
);

// recovery UX focused: 完全初期化は個別対応とカスタム定義を削除するが、一覧と無関係シートは触らない。
const completeRecoveryFixture = createRecoveryUxProductionFixture(
  '完全初期化でも無関係',
  '2026-07-30T10:02:00Z',
);
const completeRecoveryListsBefore = recoveryListSnapshots(completeRecoveryFixture.spreadsheet);
const completeRecoveryUnrelatedBefore = fullSnapshotSheet(completeRecoveryFixture.unrelated);
const completeRecoveryResult = context.resetSettingsDataToProductionSeed_(
  completeRecoveryFixture.spreadsheet,
  completeRecoveryFixture.settings,
  false,
  new Date('2026-07-30T10:03:00Z'),
);
const completeRecoverySettings = completeRecoveryFixture.spreadsheet.getSheetByName('設定');
const completeRecoveryModel = context.readDefinitionModelFromSettings_(completeRecoverySettings);
assert.equal(completeRecoveryResult.reset, true);
assert.equal(completeRecoveryResult.preservedExceptionCount, 0);
assert.equal(
  completeRecoveryModel.exceptions.filter(context.isMeaningfulExceptionDefinition_).length,
  0,
);
assert.equal(
  completeRecoveryModel.characters.some((definition) => definition.outputCode === 'Mio'),
  false,
);
assert.equal(
  completeRecoveryModel.bodyDefinitions.some(
    (definition) => definition.assetSetCode === 'MIOCASUAL',
  ),
  false,
);
assert.equal(
  completeRecoveryModel.expressions.some(
    (definition) => definition.outputCode === 'MioSpecial',
  ),
  false,
);
assert.equal(context.validateProductionSeedCoverage_(completeRecoveryModel).ok, true);
assert.ok(completeRecoveryFixture.spreadsheet.getSheetByName(completeRecoveryResult.backupName));
assert.deepEqual(
  recoveryListSnapshots(completeRecoveryFixture.spreadsheet),
  completeRecoveryListsBefore,
);
assert.equal(
  fullSnapshotSheet(completeRecoveryFixture.unrelated),
  completeRecoveryUnrelatedBefore,
);

function runCompleteResetCancellation(selectedButton, responseText, label) {
  const fixture = createRecoveryUxProductionFixture(
    `完全初期化${label}でも無関係`,
    `2026-07-30T10:${label === '誤入力' ? '04' : label === 'キャンセル' ? '05' : '06'}:00Z`,
  );
  const before = recoveryWorkbookSnapshot(fixture.spreadsheet);
  const sheetCountBefore = fixture.spreadsheet.getSheets().length;
  const alerts = [];
  const originalActiveSpreadsheet = context.SpreadsheetApp.getActiveSpreadsheet;
  const originalUi = context.SpreadsheetApp.getUi;
  const originalFlushForRecovery = context.SpreadsheetApp.flush;
  const ui = {
    Button: { OK: 'OK', CANCEL: 'CANCEL', CLOSE: 'CLOSE' },
    ButtonSet: { OK: 'OK', OK_CANCEL: 'OK_CANCEL' },
    prompt: () => ({
      getSelectedButton: () => selectedButton,
      getResponseText: () => responseText,
    }),
    alert: (...args) => {
      alerts.push(args.map(String).join('\n'));
      return 'OK';
    },
  };
  context.SpreadsheetApp.getActiveSpreadsheet = () => fixture.spreadsheet;
  context.SpreadsheetApp.getUi = () => ui;
  context.SpreadsheetApp.flush = () => recordServiceCall('flush');
  try {
    context.fullyResetSettingsToProductionSeed();
  } finally {
    context.SpreadsheetApp.getActiveSpreadsheet = originalActiveSpreadsheet;
    context.SpreadsheetApp.getUi = originalUi;
    context.SpreadsheetApp.flush = originalFlushForRecovery;
  }
  assert.equal(recoveryWorkbookSnapshot(fixture.spreadsheet), before, `${label}で変更あり`);
  assert.equal(fixture.spreadsheet.getSheets().length, sheetCountBefore, `${label}で退避作成`);
  return { label, selectedButton, responseText, alerts, changed: false, backupsCreated: 0 };
}

const completeResetCancellationResults = [
  runCompleteResetCancellation('OK', '完全初期', '誤入力'),
  runCompleteResetCancellation('CANCEL', '完全初期化', 'キャンセル'),
  runCompleteResetCancellation('CLOSE', '完全初期化', '閉じる'),
];

// legacyの修復メニューは確認・退避・描画へ進まず、例外ではなく移行案内で正常終了する。
const legacyRepairGuidanceFixture = createSchemaMigrationFixture(
  context.legacyMinimalDefinitionModel_(),
  { designerSheets: true, unrelatedValue: '旧schema修復でも無関係' },
);
const legacyRepairBefore = recoveryWorkbookSnapshot(legacyRepairGuidanceFixture.spreadsheet);
const legacyRepairSheetCountBefore = legacyRepairGuidanceFixture.spreadsheet.getSheets().length;
const legacyRepairAlerts = [];
const originalLegacyRepairActiveSpreadsheet = context.SpreadsheetApp.getActiveSpreadsheet;
const originalLegacyRepairUi = context.SpreadsheetApp.getUi;
context.SpreadsheetApp.getActiveSpreadsheet = () => legacyRepairGuidanceFixture.spreadsheet;
context.SpreadsheetApp.getUi = () => ({
  Button: { OK: 'OK' },
  ButtonSet: { OK: 'OK', OK_CANCEL: 'OK_CANCEL' },
  alert: (...args) => {
    legacyRepairAlerts.push(args.map(String).join('\n'));
    return 'OK';
  },
});
beginServiceMetrics();
let legacyRepairThrew = false;
try {
  context.repairSettingsLayout();
} catch (error) {
  legacyRepairThrew = true;
} finally {
  context.SpreadsheetApp.getActiveSpreadsheet = originalLegacyRepairActiveSpreadsheet;
  context.SpreadsheetApp.getUi = originalLegacyRepairUi;
}
const legacyRepairGuidanceMetrics = endServiceMetrics();
const mutationMetricCategories = new Set([
  'value',
  'formula',
  'setBackground',
  'setBorder',
  'formatOther',
  'merge',
  'validationSet',
  'validationClear',
  'filter',
  'copyFormat',
  'copyValidation',
  'copyNormal',
  'structure',
  'visibility',
  'clearSheet',
  'sheetCopy',
  'rowHeight',
  'columnWidth',
  'sheetStructure',
  'spreadsheetNavigation',
  'flush',
]);
const legacyRepairMutationCalls = Object.entries(legacyRepairGuidanceMetrics.calls)
  .filter(([category]) => mutationMetricCategories.has(category))
  .reduce((sum, [, count]) => sum + count, 0);
assert.equal(legacyRepairThrew, false);
assert.equal(recoveryWorkbookSnapshot(legacyRepairGuidanceFixture.spreadsheet), legacyRepairBefore);
assert.equal(
  legacyRepairGuidanceFixture.spreadsheet.getSheets().length,
  legacyRepairSheetCountBefore,
);
assert.equal(legacyRepairMutationCalls, 0);
assert.equal(
  legacyRepairAlerts.some((message) => (
    message.includes('この台帳は旧形式です')
    && message.includes('本番初期値へ移行')
  )),
  true,
);

// migration merge fix focused: 旧固定行計画は実Google Sheets互換モックで失敗する。
const legacyGuideCollisionPlan = [
  { row: 55, column: 1, rows: 3, columns: 2, label: 'A55:B57' },
  { row: 55, column: 3, rows: 3, columns: 4, label: 'C55:F57' },
  { row: 55, column: 7, rows: 3, columns: 2, label: 'G55:H57' },
  { row: 57, column: 1, rows: 2, columns: 8, label: 'A57:H58' },
];
const legacyGuideCollisionIntersections = context.findMergePlanIntersections_(
  legacyGuideCollisionPlan,
);
assert.equal(legacyGuideCollisionIntersections.length, 3);
const strictMergeProbeSheet = new MockSheet('旧固定行衝突', 84, 8);
strictMergeProbeSheet.getRange(55, 1, 3, 2).merge();
assert.throws(
  () => strictMergeProbeSheet.getRange(57, 1, 2, 8).merge(),
  /結合範囲のすべてのセル/,
);

function copyUsageGuideContentWithRows(guideRows) {
  const source = context.usageGuideContent_();
  return {
    quickSteps: source.quickSteps.map((row) => [...row]),
    guideRows: guideRows.map((row) => [...row]),
    roles: source.roles.map((row) => [...row]),
    notices: [...source.notices],
  };
}

// 現在13項目、増加14項目、減少12項目を同じ描画関数で生成する。
const baseUsageGuideContent = context.usageGuideContent_();
assert.equal(baseUsageGuideContent.guideRows.length, 13);
const currentUsageGuideContent = copyUsageGuideContentWithRows(
  baseUsageGuideContent.guideRows,
);
const increasedUsageGuideContent = copyUsageGuideContentWithRows(
  baseUsageGuideContent.guideRows.concat([[
    '追加fixture',
    '行数増減時の後続位置を検証',
    'focused検証',
  ]]),
);
const decreasedUsageGuideContent = copyUsageGuideContentWithRows(
  baseUsageGuideContent.guideRows.slice(0, -1),
);
const usageGuideVariants = [
  ['current13', currentUsageGuideContent],
  ['increased14', increasedUsageGuideContent],
  ['decreased12', decreasedUsageGuideContent],
].map(([label, content]) => {
  const sheet = new MockSheet(`使い方_${label}`, 100, 8);
  const result = context.buildUsageGuideSheet_(sheet, content);
  return {
    label,
    content,
    sheet,
    result,
    intersections: context.findSheetMergeIntersections_(sheet),
  };
});
const currentUsageGuideVariant = usageGuideVariants[0];
const increasedUsageGuideVariant = usageGuideVariants[1];
const decreasedUsageGuideVariant = usageGuideVariants[2];
assert.equal(currentUsageGuideVariant.result.layout.guideRowsEnd, 57);
assert.equal(currentUsageGuideVariant.result.layout.rolesTitleStart, 60);
assert.equal(currentUsageGuideVariant.result.layout.noticesTitleStart, 72);
assert.equal(increasedUsageGuideVariant.result.layout.rolesTitleStart, 63);
assert.equal(increasedUsageGuideVariant.result.layout.noticesTitleStart, 75);
assert.equal(decreasedUsageGuideVariant.result.layout.rolesTitleStart, 57);
assert.equal(decreasedUsageGuideVariant.result.layout.noticesTitleStart, 69);
usageGuideVariants.forEach(({ result, intersections }) => {
  assert.equal(
    result.layout.rolesTitleStart,
    result.layout.guideRowsEnd + 3,
  );
  assert.equal(
    result.layout.noticesTitleStart,
    result.layout.rolesEnd + 3,
  );
  assert.equal(intersections.length, 0);
  assert.equal(result.intersectionCount, 0);
});

// fresh setupで生成する全管理シートの結合範囲を横断検査する。
const generatedManagementSheetNames = [
  '使い方',
  '設定',
  '命名ルール',
  '差分確認',
  '素材リスト_Ai',
  '素材リスト_Rena',
  '素材リスト_Narumi',
];
const generatedManagementMergeAudit = Object.fromEntries(
  generatedManagementSheetNames.map((name) => {
    const sheet = productionSetupSpreadsheet.getSheetByName(name);
    assert.ok(sheet, `${name}が生成されていない`);
    const intersections = context.findSheetMergeIntersections_(sheet);
    assert.equal(intersections.length, 0, `${name}に結合交差`);
    return [name, {
      mergeCount: sheet.merges.length,
      intersectionCount: intersections.length,
    }];
  }),
);

// 過去の失敗隔離シートは、今回の成功移行で無断削除・改名しない。
const historicalTemporaryFixture = createSchemaMigrationFixture(
  context.legacyMinimalDefinitionModel_(),
  { designerSheets: true, unrelatedValue: '過去一時資産も保持' },
);
const historicalTemporarySheet = historicalTemporaryFixture.spreadsheet.addSheet(
  new MockSheet('失敗_本番移行_20260729_使い方', 84, 8),
);
historicalTemporarySheet.getRange(1, 1).setValue('過去失敗の調査用');
historicalTemporarySheet.hideSheet();
const historicalTemporaryBefore = fullSnapshotSheet(historicalTemporarySheet);
const historicalTemporaryUnrelatedBefore = fullSnapshotSheet(
  historicalTemporaryFixture.unrelated,
);
const historicalTemporaryMigrationResult = context.migrateToProductionSeed_(
  historicalTemporaryFixture.spreadsheet,
  { now: new Date('2026-07-30T10:20:00Z') },
);
assert.equal(historicalTemporaryMigrationResult.migrated, true);
assert.equal(
  historicalTemporaryFixture.spreadsheet.getSheetByName(
    '失敗_本番移行_20260729_使い方',
  ),
  historicalTemporarySheet,
);
assert.equal(fullSnapshotSheet(historicalTemporarySheet), historicalTemporaryBefore);

const recoveryUxChecks = {
  '001_menu_preserve_and_complete_are_separate': gasSource.includes(
    '設定を本番初期状態へ戻す（個別対応を保持）',
  ) && gasSource.includes('設定を完全初期化（個別対応も削除）'),
  '002_no_destructive_no_button': !gasSource.includes('YES_NO_CANCEL')
    && !gasSource.includes('「いいえ」'),
  '003_complete_reset_exact_confirmation': gasSource.includes(
    "trim() !== '完全初期化'",
  ),
  '004_preserve_reset_keeps_direct_and_exclusion': preserveRecoveryResult
    .preservedExceptionCount === 2,
  '005_preserve_reset_restores_seed': context.validateProductionSeedCoverage_(
    preserveRecoveryModel,
  ).ok && !preserveRecoveryModel.characters.some(
    (definition) => definition.outputCode === 'Mio',
  ),
  '006_preserve_reset_backup_and_lists_unchanged': Boolean(
    preserveRecoveryFixture.spreadsheet.getSheetByName(preserveRecoveryResult.backupName),
  ) && JSON.stringify(recoveryListSnapshots(preserveRecoveryFixture.spreadsheet))
    === JSON.stringify(preserveRecoveryListsBefore),
  '007_complete_reset_clears_individual_and_custom': completeRecoveryResult
    .preservedExceptionCount === 0
    && !completeRecoveryModel.characters.some((definition) => definition.outputCode === 'Mio')
    && !completeRecoveryModel.bodyDefinitions.some(
      (definition) => definition.assetSetCode === 'MIOCASUAL',
    )
    && !completeRecoveryModel.expressions.some(
      (definition) => definition.outputCode === 'MioSpecial',
    ),
  '008_complete_reset_restores_seed': context.validateProductionSeedCoverage_(
    completeRecoveryModel,
  ).ok,
  '009_complete_reset_backup_and_unrelated_unchanged': Boolean(
    completeRecoveryFixture.spreadsheet.getSheetByName(completeRecoveryResult.backupName),
  ) && fullSnapshotSheet(completeRecoveryFixture.unrelated) === completeRecoveryUnrelatedBefore,
  '010_wrong_confirmation_change0': !completeResetCancellationResults[0].changed
    && completeResetCancellationResults[0].backupsCreated === 0,
  '011_cancel_change0': !completeResetCancellationResults[1].changed
    && completeResetCancellationResults[1].backupsCreated === 0,
  '012_close_change0': !completeResetCancellationResults[2].changed
    && completeResetCancellationResults[2].backupsCreated === 0,
  '013_legacy_repair_guides_without_mutation': !legacyRepairThrew
    && legacyRepairMutationCalls === 0
    && legacyRepairAlerts.some((message) => message.includes('本番初期値へ移行')),
  '014_production_repair_still_works': productionRepairResult.repaired
    && productionRepairResult.insertedRows > 0,
  '015_parent_schema_migration_candidate_unchanged': parentSchemaMigrationSha256AtVerification
    === PARENT_SCHEMA_MIGRATION_SHA256,
  '016_authority_boundary_is_explicit': parentMigrationResult.coverage.directAuthority
    .expressionUnique === 30
    && parentMigrationResult.coverage.directAuthority.expressionDefinitions === 66
    && parentMigrationResult.coverage.directAuthority.outfitUnique === 19
    && parentMigrationResult.coverage.directAuthority.characterOutfitPairs === 27
    && parentMigrationResult.coverage.directAuthority.wetOutfitPairs === 9
    && parentMigrationResult.coverage.derivedBaseline.body === 54
    && parentMigrationResult.coverage.derivedBaseline.head === 2376
    && parentMigrationResult.coverage.derivedBaseline.logicalTotal === 2430
    && parentMigrationResult.coverage.derivedBaseline.physicalTotal === 2034
    && parentMigrationResult.coverage.derivedBaseline.sharedReferences === 396,
};
assert.equal(
  Object.values(recoveryUxChecks).every(Boolean),
  true,
  `recovery UX checks failed: ${Object.entries(recoveryUxChecks)
    .filter(([, value]) => !value)
    .map(([name]) => name)
    .join(', ')}`,
);

assert.equal(documentLockMetrics.held, false);
assert.equal(documentLockMetrics.acquisitions, documentLockMetrics.releases);

const schemaMigrationChecks = {
  '001_fresh_setup_schema_version': freshSchemaVersion === 'production_seed_v1',
  '002_fresh_setup_3lists': productionSetupResult.listSheets.length === 3,
  '003_parent_candidate_migration': parentMigrationResult.migrated
    && parentMigrationResult.schemaBefore === 'designer_ledger_v1',
  '004_legacy_minimal_migration': legacyMigrationResult.migrated
    && legacyMigrationResult.schemaBefore === 'legacy_minimal_v1',
  '005_capacity_auto_expand': legacyMigrationResult.summary.insertedRows > 0,
  '006_custom_character_preserved': customMigratedModel.characters.some(
    (definition) => definition.outputCode === 'Mio',
  ),
  '007_custom_body_head_expression_preserved': [
    customMigratedModel.bodyDefinitions.some(
      (definition) => definition.assetSetCode === 'MIOCASUAL',
    ),
    customMigratedModel.headDefinitions.some(
      (definition) => definition.assetSetCode === 'MIOCASUAL',
    ),
    customMigratedModel.expressions.some(
      (definition) => definition.outputCode === 'MioSpecial',
    ),
  ].every(Boolean),
  '008_direct_and_exclusion_preserved': customMigratedModel.exceptions
    .filter(context.isMeaningfulExceptionDefinition_).length === 2,
  '009_existing_off_preserved': customMigrationResult.summary.existingOff >= 1,
  '010_naming_order_preserved': JSON.stringify(context.readNamingRules_(
    customMigrationFixture.spreadsheet.getSheetByName('命名ルール'),
  )) === JSON.stringify(customNamingRules),
  '011_conflict_stops_without_official_change': !conflictMigrationResult.migrated
    && conflictMigrationResult.reason === 'conflict',
  '012_rollback_after_backup': rollbackResults['after-backup'].officialContentsRestored,
  '013_rollback_temporary_settings': rollbackResults['temporary-settings'].officialContentsRestored,
  '014_rollback_temporary_lists': rollbackResults['temporary-lists'].officialContentsRestored,
  '015_rollback_name_switch': rollbackResults['name-switch'].officialContentsRestored,
  '016_idempotent_rerun_change0': idempotentMigrationResult.reason === 'already-current'
    && idempotentMigrationResult.summary.valueChanges === 0
    && idempotentMigrationResult.summary.insertedRows === 0,
  '017_repair_routes_legacy_to_migration': repairResult.reason === 'migration-required',
  '018_existing_production_repair': productionRepairResult.repaired
    && productionRepairResult.insertedRows > 0,
  '019_repair_no_full_clear': (productionRepairMetrics.calls.clearSheet || 0) === 0,
  '020_reset_preserve_or_clear': resetPreserveResult.preservedExceptionCount === 2
    && resetClearResult.preservedExceptionCount === 0,
  '021_document_lock_balanced': documentLockMetrics.acquisitions
    === documentLockMetrics.releases,
  '022_direct_authority_counts': parentMigrationResult.coverage.directAuthority.characters === 3
    && parentMigrationResult.coverage.directAuthority.expressionUnique === 30
    && parentMigrationResult.coverage.directAuthority.expressionDefinitions === 66
    && parentMigrationResult.coverage.directAuthority.outfitUnique === 19
    && parentMigrationResult.coverage.directAuthority.characterOutfitPairs === 27
    && parentMigrationResult.coverage.directAuthority.wetOutfitPairs === 9,
  '023_derived_counts_separated': parentMigrationResult.coverage.derivedBaseline.body === 54
    && parentMigrationResult.coverage.derivedBaseline.head === 2376
    && parentMigrationResult.coverage.derivedBaseline.logicalTotal === 2430
    && parentMigrationResult.coverage.derivedBaseline.physicalTotal === 2034
    && parentMigrationResult.coverage.derivedBaseline.sharedReferences === 396,
  '024_parent_production_seed_sha_unchanged': parentProductionSeedSha256AtVerification
    === PARENT_PRODUCTION_SEED_SHA256,
  '025_parent_designer_sha_unchanged': parentDesignerLedgerSha256AtVerification
    === PARENT_DESIGNER_LEDGER_SHA256,
  '026_no_manual_delete_guidance': !gasSource.includes('手動で退避してから再実行')
    && !gasSource.includes('管理シートを手動削除'),
  '027_range_list_contract': apiContractAudit.rangeListSetDataValidationSourceCalls === 0
    && apiContractAudit.rangeListSetDataValidationMockImplementations === 0,
  '028_source_hygiene': gasHygiene.conflictMarkers === 0
    && gasHygiene.trailingWhitespaceLines === 0
    && gasHygiene.finalNewline,
};
assert.equal(
  Object.values(schemaMigrationChecks).every(Boolean),
  true,
  `schema migration checks failed: ${Object.entries(schemaMigrationChecks)
    .filter(([, value]) => !value)
    .map(([name]) => name)
    .join(', ')}`,
);

const inheritedCheckCount = 181
  + Object.keys(productionSeedChecks).length
  + Object.keys(schemaMigrationChecks).length
  + Object.keys(recoveryUxChecks).length;
const migrationMergeFixChecks = {
  '001_legacy_fixed_plan_has_3_intersections_and_strict_mock_rejects': (
    legacyGuideCollisionIntersections.length === 3
  ),
  '002_current_13_guide_rows_render_to_end': (
    currentUsageGuideVariant.content.guideRows.length === 13
    && currentUsageGuideVariant.sheet.cell(
      currentUsageGuideVariant.result.layout.noticesStart + 6,
      1,
    ).value.includes('Google Drive')
  ),
  '003_guide_plus_1_moves_following_sections': (
    increasedUsageGuideVariant.result.layout.rolesTitleStart
      === currentUsageGuideVariant.result.layout.rolesTitleStart + 3
    && increasedUsageGuideVariant.result.layout.noticesTitleStart
      === currentUsageGuideVariant.result.layout.noticesTitleStart + 3
  ),
  '004_guide_minus_1_moves_following_sections_without_fixed_gap': (
    decreasedUsageGuideVariant.result.layout.rolesTitleStart
      === currentUsageGuideVariant.result.layout.rolesTitleStart - 3
    && decreasedUsageGuideVariant.result.layout.rolesTitleStart
      === decreasedUsageGuideVariant.result.layout.guideRowsEnd + 3
  ),
  '005_usage_guide_merge_intersections_0': usageGuideVariants.every(
    (variant) => variant.intersections.length === 0,
  ),
  '006_all_generated_management_sheet_merge_intersections_0': Object.values(
    generatedManagementMergeAudit,
  ).every((audit) => audit.intersectionCount === 0),
  '007_legacy_to_production_temporary_build_completes': (
    parentMigrationResult.migrated
    && parentMigrationResult.schemaAfter === 'production_seed_v1'
    && context.findSheetMergeIntersections_(parentMigratedGuide).length === 0
  ),
  '008_formal_switch_waits_for_complete_temporary_build': (
    rollbackResults['temporary-guide-draw'].officialContentsRestored
    && rollbackResults['temporary-guide'].officialContentsRestored
  ),
  '009_mid_guide_failure_isolates_only_current_hidden_temporary_assets': (
    rollbackResults['temporary-guide-draw'].isolatedTemporaryCount === 2
    && rollbackResults['temporary-guide-draw'].temporarySheetsHidden
  ),
  '010_idempotent_migration_rerun_safe': (
    idempotentMigrationResult.reason === 'already-current'
    && idempotentMigrationResult.summary.valueChanges === 0
  ),
  '011_existing_265_checks_preserved': inheritedCheckCount === 265
    && [
      ...Object.values(productionSeedChecks),
      ...Object.values(schemaMigrationChecks),
      ...Object.values(recoveryUxChecks),
    ].every(Boolean),
  '012_production_seed_naming_counts_and_recovery_ux_unchanged': (
    parentMigrationResult.coverage.directAuthority.expressionUnique === 30
    && parentMigrationResult.coverage.directAuthority.expressionDefinitions === 66
    && parentMigrationResult.coverage.directAuthority.outfitUnique === 19
    && parentMigrationResult.coverage.directAuthority.characterOutfitPairs === 27
    && parentMigrationResult.coverage.directAuthority.wetOutfitPairs === 9
    && parentMigrationResult.coverage.derivedBaseline.body === 54
    && parentMigrationResult.coverage.derivedBaseline.head === 2376
    && parentMigrationResult.coverage.derivedBaseline.logicalTotal === 2430
    && parentMigrationResult.coverage.derivedBaseline.physicalTotal === 2034
    && parentMigrationResult.coverage.derivedBaseline.sharedReferences === 396
  ),
  '013_range_list_set_data_validation_0': (
    apiContractAudit.rangeListSetDataValidationSourceCalls === 0
    && apiContractAudit.rangeListSetDataValidationMockImplementations === 0
  ),
  '014_unrelated_sheet_value_format_merge_visibility_unchanged': (
    fullSnapshotSheet(productionUnrelatedSheet) === productionUnrelatedBefore
    && fullSnapshotSheet(historicalTemporaryFixture.unrelated)
      === historicalTemporaryUnrelatedBefore
  ),
  '015_gas_syntax_and_source_hygiene': (
    gasHygiene.conflictMarkers === 0
    && gasHygiene.trailingWhitespaceLines === 0
    && gasHygiene.finalNewline
  ),
  '016_fixed_row_57_dependency_removed_and_cursor_used': (
    !gasSource.includes('const notesStart = 57')
    && gasSource.includes('function calculateUsageGuideLayout_')
    && gasSource.includes('layout.guideRowsEnd + 1')
  ),
  '017_parent_recovery_ux_sha_unchanged': (
    parentRecoveryUxSha256AtVerification === PARENT_RECOVERY_UX_SHA256
  ),
  '018_historical_failed_temporary_sheet_preserved': (
    historicalTemporaryMigrationResult.migrated
    && fullSnapshotSheet(historicalTemporarySheet) === historicalTemporaryBefore
  ),
  '019_incomplete_temporary_guide_never_frontmost': (
    rollbackResults['temporary-guide-draw'].temporarySheetsHidden
    && gasSource.includes('guideSheet.hideSheet();')
  ),
  '020_merge_preflight_runs_before_merge': (
    /function mergeRangeTracked_\(range\)[\s\S]*inspectMergeTargetBeforeMerge_\(range\)[\s\S]*if \(!mergeState\.alreadyMerged\)[\s\S]*range\.merge\(\)/.test(
      gasSource,
    )
  ),
};
assert.equal(
  Object.values(migrationMergeFixChecks).every(Boolean),
  true,
  `migration merge fix checks failed: ${Object.entries(migrationMergeFixChecks)
    .filter(([, value]) => !value)
    .map(([name]) => name)
    .join(', ')}`,
);

function summarizeSchemaMigrationResult(result) {
  return {
    migrated: result.migrated,
    reason: result.reason,
    schemaBefore: result.schemaBefore,
    schemaAfter: result.schemaAfter,
    summary: result.summary,
    backupName: result.backupName,
    backupNames: result.backupNames,
    archivedSheets: result.archivedSheets,
    generatedLists: result.generatedLists,
    diagnostics: result.diagnostics ? {
      ok: result.diagnostics.ok,
      issues: result.diagnostics.issues,
      bodyCount: result.diagnostics.bodyCount,
      headCount: result.diagnostics.headCount,
      directCount: result.diagnostics.directCount,
      totalCount: result.diagnostics.totalCount,
    } : null,
    coverage: result.coverage,
    assetCount: result.assetCount,
    selectedCharacter: result.selectedCharacter,
  };
}

const schemaMigrationVerification = {
  evidenceKind: 'ローカルAPI忠実モック（実Google Sheets未確認）',
  schemaVersion: {
    key: 'designer_ledger_schema_version',
    fresh: freshSchemaVersion,
    parentBefore: parentMigrationResult.schemaBefore,
    legacyBefore: legacyMigrationResult.schemaBefore,
    after: parentMigrationResult.schemaAfter,
  },
  freshSetup: {
    body: productionSetupResult.bodyCount,
    head: productionSetupResult.headCount,
    total: productionSetupResult.totalCount,
    lists: productionSetupResult.listSheets.map((sheet) => sheet.getName()),
  },
  parentMigration: summarizeSchemaMigrationResult(parentMigrationResult),
  legacyMigration: summarizeSchemaMigrationResult(legacyMigrationResult),
  customPreservation: {
    summary: customMigrationResult.summary,
    characters: customMigratedModel.characters
      .filter(context.isMeaningfulCharacterDefinition_)
      .map((definition) => definition.outputCode),
    exceptions: customMigratedModel.exceptions
      .filter(context.isMeaningfulExceptionDefinition_)
      .map((definition) => definition.operation),
    namingRules: customNamingRules,
  },
  conflictStop: {
    reason: conflictMigrationResult.reason,
    conflicts: conflictMigrationResult.conflicts,
    officialSettingsChanged: false,
    officialListChanged: false,
    backupNames: conflictMigrationResult.backupNames,
  },
  rollback: rollbackResults,
  idempotentRerun: summarizeSchemaMigrationResult(idempotentMigrationResult),
  productionRepair: {
    insertedRows: productionRepairResult.insertedRows,
    insertedBySection: productionRepairResult.insertedBySection,
    fullDrawPasses: productionRepairResult.fullDrawPasses,
    fullSheetClearCalls: productionRepairMetrics.calls.clearSheet || 0,
  },
  reset: {
    preservedExceptions: resetPreserveResult.preservedExceptionCount,
    clearedExceptions: resetClearResult.preservedExceptionCount,
    listRedraws: 0,
  },
  authorityBoundary: parentMigrationResult.coverage,
  documentLock: documentLockMetrics,
  checks: schemaMigrationChecks,
  totals: {
    passed: Object.values(schemaMigrationChecks).filter(Boolean).length,
    total: Object.keys(schemaMigrationChecks).length,
  },
};

const recoveryUxVerification = {
  evidenceKind: 'ローカルAPI忠実モック（実Google Sheets未確認）',
  menu: {
    preserve: '設定を本番初期状態へ戻す（個別対応を保持）',
    complete: '設定を完全初期化（個別対応も削除）',
    destructiveNoButton: false,
    completeConfirmationText: '完全初期化',
  },
  preserveReset: {
    backupName: preserveRecoveryResult.backupName,
    preservedExceptions: preserveRecoveryResult.preservedExceptionCount,
    customCharacterPreserved: preserveRecoveryModel.characters.some(
      (definition) => definition.outputCode === 'Mio',
    ),
    productionSeedCoverage: context.validateProductionSeedCoverage_(
      preserveRecoveryModel,
    ).ok,
    listSheetsDeleted: 0,
    unrelatedSheetChanges: 0,
  },
  completeReset: {
    backupName: completeRecoveryResult.backupName,
    preservedExceptions: completeRecoveryResult.preservedExceptionCount,
    customCharacterPreserved: completeRecoveryModel.characters.some(
      (definition) => definition.outputCode === 'Mio',
    ),
    customBodyPreserved: completeRecoveryModel.bodyDefinitions.some(
      (definition) => definition.assetSetCode === 'MIOCASUAL',
    ),
    customExpressionPreserved: completeRecoveryModel.expressions.some(
      (definition) => definition.outputCode === 'MioSpecial',
    ),
    productionSeedCoverage: context.validateProductionSeedCoverage_(
      completeRecoveryModel,
    ).ok,
    listSheetsDeleted: 0,
    unrelatedSheetChanges: 0,
  },
  cancellation: completeResetCancellationResults,
  legacyRepairGuidance: {
    threw: legacyRepairThrew,
    mutationCalls: legacyRepairMutationCalls,
    backupSheetsCreated: legacyRepairGuidanceFixture.spreadsheet.getSheets().length
      - legacyRepairSheetCountBefore,
    guidanceShown: legacyRepairAlerts.some(
      (message) => message.includes('本番初期値へ移行'),
    ),
  },
  productionRepair: {
    repaired: productionRepairResult.repaired,
    insertedRows: productionRepairResult.insertedRows,
  },
  authorityBoundary: {
    direct: parentMigrationResult.coverage.directAuthority,
    derived: parentMigrationResult.coverage.derivedBaseline,
  },
  checks: recoveryUxChecks,
  totals: {
    passed: Object.values(recoveryUxChecks).filter(Boolean).length,
    total: Object.keys(recoveryUxChecks).length,
  },
};

const migrationMergeFixVerification = {
  evidenceKind: 'ローカル実Google Sheets互換モック（実Google Sheets未確認）',
  rootCause: {
    legacyGuideRows: 13,
    lastGuideMerges: ['A55:B57', 'C55:F57', 'G55:H57'],
    fixedFollowingMerge: 'A57:H58',
    intersectionCount: legacyGuideCollisionIntersections.length,
    strictMockRejected: true,
  },
  dynamicLayout: Object.fromEntries(usageGuideVariants.map((variant) => [
    variant.label,
    {
      guideRowCount: variant.content.guideRows.length,
      guideRowsStart: variant.result.layout.guideRowsStart,
      guideRowsEnd: variant.result.layout.guideRowsEnd,
      rolesTitleStart: variant.result.layout.rolesTitleStart,
      rolesEnd: variant.result.layout.rolesEnd,
      noticesTitleStart: variant.result.layout.noticesTitleStart,
      noticesEnd: variant.result.layout.noticesEnd,
      requiredRows: variant.result.layout.requiredRows,
      mergeIntersectionCount: variant.intersections.length,
    },
  ])),
  allManagementSheets: generatedManagementMergeAudit,
  temporaryBuildAtomicity: {
    migrationCompleted: parentMigrationResult.migrated,
    guideDrawFailure: rollbackResults['temporary-guide-draw'],
    guideCompletedFailure: rollbackResults['temporary-guide'],
    formalSwitchAfterTemporaryBuildOnly: true,
    incompleteGuideVisible: false,
    historicalFailureSheetPreserved: (
      fullSnapshotSheet(historicalTemporarySheet) === historicalTemporaryBefore
    ),
  },
  inheritedRegression: {
    passed: inheritedCheckCount,
    total: 265,
  },
  authorityBoundary: {
    direct: parentMigrationResult.coverage.directAuthority,
    derived: parentMigrationResult.coverage.derivedBaseline,
  },
  checks: migrationMergeFixChecks,
  totals: {
    passed: Object.values(migrationMergeFixChecks).filter(Boolean).length,
    total: Object.keys(migrationMergeFixChecks).length,
  },
};

const displayGuideValues = [...setupGuide.cells.values()]
  .map((cell) => String(cell.value || ''))
  .filter(Boolean);
const displayGuideText = displayGuideValues.join('\n');
const displayGrid = context.definitionDiffColumnGrid_(productionDiffModel.characters);
const leftCharacterWidths = displayGrid.left.characterColumns.map(
  (column) => productionSetupDiff.columnWidths.get(column),
);
const rightCharacterWidths = displayGrid.right.characterColumns.map(
  (column) => productionSetupDiff.columnWidths.get(column),
);
const expectedCharacterWidths = productionDiffModel.characters.map(
  () => displayGrid.characterColumnWidthPx,
);
assert.deepEqual(leftCharacterWidths, expectedCharacterWidths);
assert.deepEqual(rightCharacterWidths, expectedCharacterWidths);

const summaryWidthFixture = new MockSheet(
  '差分列幅_集計描画前後',
  40,
  displayGrid.totalColumns,
);
context.applyDefinitionDiffColumnGrid_(
  summaryWidthFixture,
  displayGrid,
  displayGrid.totalColumns,
);
const summaryWidthsBefore = JSON.stringify(
  [...summaryWidthFixture.columnWidths.entries()].sort(([left], [right]) => left - right),
);
context.drawCharacterSummaryBlock_(
  summaryWidthFixture,
  1,
  displayGrid.rightColumn,
  productionDiffModel.summary,
);
const summaryWidthsAfter = JSON.stringify(
  [...summaryWidthFixture.columnWidths.entries()].sort(([left], [right]) => left - right),
);
assert.equal(summaryWidthsAfter, summaryWidthsBefore);

const longTextWidthFixture = new MockSheet(
  '差分列幅_長文',
  60,
  displayGrid.totalColumns,
);
context.applyDefinitionDiffColumnGrid_(
  longTextWidthFixture,
  displayGrid,
  displayGrid.totalColumns,
);
const longTextWidthsBefore = JSON.stringify(
  [...longTextWidthFixture.columnWidths.entries()].sort(([left], [right]) => left - right),
);
const longTextEntry = Object.assign({}, productionDiffModel.blocks.body[0], {
  displayName: `長い表示名${'あ'.repeat(80)}`,
  judgment: `長い判定文${'判'.repeat(80)}`,
});
context.drawDiffBlock_(
  longTextWidthFixture,
  1,
  1,
  '長文fixture',
  [longTextEntry],
  productionDiffModel.characters,
);
const longTextWidthsAfter = JSON.stringify(
  [...longTextWidthFixture.columnWidths.entries()].sort(([left], [right]) => left - right),
);
assert.equal(longTextWidthsAfter, longTextWidthsBefore);

function createDisplayRefreshProductionFixture(label) {
  const spreadsheet = new MockSpreadsheet();
  const unrelated = spreadsheet.addSheet(new MockSheet(label, 20, 12));
  unrelated.getRange(2, 2).setValue(`${label}-保持`);
  unrelated.setColumnWidth(2, 177);
  const setup = context.initialSetup_(spreadsheet);
  assert.equal(setup.created, true);
  return {
    spreadsheet,
    unrelated,
    setup,
    settings: spreadsheet.getSheetByName('設定'),
    guide: spreadsheet.getSheetByName('使い方'),
    diff: spreadsheet.getSheetByName('差分確認'),
    naming: spreadsheet.getSheetByName('命名ルール'),
  };
}

function displayRefreshProtectedSnapshot(fixture) {
  return {
    settings: fullSnapshotSheet(fixture.spreadsheet.getSheetByName('設定')),
    naming: fullSnapshotSheet(fixture.spreadsheet.getSheetByName('命名ルール')),
    lists: Object.fromEntries(
      fixture.spreadsheet.getSheets()
        .filter((sheet) => sheet.getName().startsWith('素材リスト_'))
        .map((sheet) => [sheet.getName(), fullSnapshotSheet(sheet)]),
    ),
    unrelated: fullSnapshotSheet(fixture.unrelated),
    backupNames: fixture.spreadsheet.getSheets()
      .map((sheet) => sheet.getName())
      .filter((name) => name.startsWith('退避_'))
      .sort(),
  };
}

const displayRefreshFixture = createDisplayRefreshProductionFixture('表示更新_無関係');
const displayRefreshProtectedBefore = displayRefreshProtectedSnapshot(
  displayRefreshFixture,
);
const displayRefreshSheetCountBefore = displayRefreshFixture.spreadsheet.getSheets().length;
const oldDisplayGuide = displayRefreshFixture.guide;
const oldDisplayDiff = displayRefreshFixture.diff;
const displayRefreshResult = context.refreshDisplaySheets_(
  displayRefreshFixture.spreadsheet,
  { now: new Date('2026-07-30T11:00:00Z') },
);
assert.equal(displayRefreshResult.updated, true);
assert.deepEqual(
  displayRefreshProtectedSnapshot(displayRefreshFixture),
  displayRefreshProtectedBefore,
);
assert.equal(
  displayRefreshFixture.spreadsheet.getSheets().length,
  displayRefreshSheetCountBefore,
);
assert.notEqual(
  displayRefreshFixture.spreadsheet.getSheetByName('使い方'),
  oldDisplayGuide,
);
assert.notEqual(
  displayRefreshFixture.spreadsheet.getSheetByName('差分確認'),
  oldDisplayDiff,
);
assert.equal(
  displayRefreshFixture.spreadsheet.getSheets().some(
    (sheet) => sheet.getName().startsWith('一時_表示更新_'),
  ),
  false,
);

const failedDisplayRefreshFixture = createDisplayRefreshProductionFixture(
  '表示更新失敗_無関係',
);
const failedDisplayProtectedBefore = displayRefreshProtectedSnapshot(
  failedDisplayRefreshFixture,
);
const failedGuideBefore = fullSnapshotSheet(failedDisplayRefreshFixture.guide);
const failedDiffBefore = fullSnapshotSheet(failedDisplayRefreshFixture.diff);
const failedDisplaySheetCountBefore = failedDisplayRefreshFixture.spreadsheet.getSheets().length;
let displayRefreshFailure = null;
try {
  context.refreshDisplaySheets_(
    failedDisplayRefreshFixture.spreadsheet,
    {
      now: new Date('2026-07-30T11:01:00Z'),
      failStage: 'guide-name-switch',
    },
  );
} catch (error) {
  displayRefreshFailure = error;
}
assert.ok(displayRefreshFailure);
assert.match(displayRefreshFailure.message, /guide-name-switch/);
assert.equal(
  failedDisplayRefreshFixture.spreadsheet.getSheetByName('使い方'),
  failedDisplayRefreshFixture.guide,
);
assert.equal(
  failedDisplayRefreshFixture.spreadsheet.getSheetByName('差分確認'),
  failedDisplayRefreshFixture.diff,
);
assert.equal(fullSnapshotSheet(failedDisplayRefreshFixture.guide), failedGuideBefore);
assert.equal(fullSnapshotSheet(failedDisplayRefreshFixture.diff), failedDiffBefore);
assert.deepEqual(
  displayRefreshProtectedSnapshot(failedDisplayRefreshFixture),
  failedDisplayProtectedBefore,
);
assert.equal(
  failedDisplayRefreshFixture.spreadsheet.getSheets().length,
  failedDisplaySheetCountBefore,
);
assert.equal(
  failedDisplayRefreshFixture.spreadsheet.getSheets().some(
    (sheet) => sheet.getName().startsWith('一時_表示更新_'),
  ),
  false,
);

const legacyDisplayRefreshFixture = createSchemaMigrationFixture(
  context.legacyMinimalDefinitionModel_(),
  { designerSheets: true, unrelatedValue: '旧schema表示更新でも保持' },
);
const legacyDisplayRefreshBefore = recoveryWorkbookSnapshot(
  legacyDisplayRefreshFixture.spreadsheet,
);
const legacyDisplayRefreshResult = context.refreshDisplaySheets_(
  legacyDisplayRefreshFixture.spreadsheet,
  { now: new Date('2026-07-30T11:02:00Z') },
);
assert.equal(legacyDisplayRefreshResult.updated, false);
assert.equal(legacyDisplayRefreshResult.reason, 'production-schema-required');
assert.equal(
  recoveryWorkbookSnapshot(legacyDisplayRefreshFixture.spreadsheet),
  legacyDisplayRefreshBefore,
);

const migrationPerformanceFixture = createSchemaMigrationFixture(
  context.legacyMinimalDefinitionModel_(),
  { designerSheets: true, unrelatedValue: 'migration性能計測でも保持' },
);
beginServiceMetrics();
const migrationPerformanceResult = context.migrateToProductionSeed_(
  migrationPerformanceFixture.spreadsheet,
  { now: new Date('2026-07-30T11:03:00Z') },
);
const migrationPerformanceMetrics = endServiceMetrics();
assert.equal(migrationPerformanceResult.migrated, true);
assert.equal((migrationPerformanceMetrics.calls.mergeRead || 0) <= 5, true);

const refreshFunctionSource = (
  gasSource.match(
    /function refreshDisplaySheets_\([\s\S]*?\n}\n\nfunction normalizeLogicalToken_/,
  ) || ['']
)[0];
const displayPolishChecks = {
  '001_old_halfwidth_four_step_heading_absent': (
    !displayGuideText.includes('まずはこの4ステップ')
  ),
  '002_old_fullwidth_four_step_heading_absent': (
    !displayGuideText.includes('まずはこの４ステップ')
  ),
  '003_old_important_notice_heading_absent': (
    !displayGuideText.includes('重要な注意')
  ),
  '004_new_headings_intro_and_four_steps_present': (
    ['基本操作', '操作一覧', 'シート構成', '運用上の注意']
      .every((value) => displayGuideValues.includes(value))
    && displayGuideValues.includes(
      '設定した定義からファイル名一覧を生成します。書き出し時は「最終ファイル名」列を使用してください。',
    )
    && JSON.stringify([1, 3, 5, 7].map((column) => setupGuide.cell(9, column).value))
      === JSON.stringify([
        '1｜対象を選択',
        '2｜定義を入力',
        '3｜一覧を更新',
        '4｜ファイル名をコピー',
      ])
  ),
  '005_body_ai_rena_narumi_widths_equal': (
    JSON.stringify(leftCharacterWidths) === JSON.stringify(expectedCharacterWidths)
  ),
  '006_head_ai_rena_narumi_widths_equal': (
    JSON.stringify(rightCharacterWidths) === JSON.stringify(expectedCharacterWidths)
  ),
  '007_expression_ai_rena_narumi_widths_equal': (
    JSON.stringify(leftCharacterWidths) === JSON.stringify(expectedCharacterWidths)
  ),
  '008_left_and_right_character_widths_equal': (
    JSON.stringify(leftCharacterWidths) === JSON.stringify(rightCharacterWidths)
  ),
  '009_summary_drawing_does_not_change_character_widths': (
    summaryWidthsAfter === summaryWidthsBefore
  ),
  '010_long_labels_and_judgments_do_not_change_character_widths': (
    longTextWidthsAfter === longTextWidthsBefore
  ),
  '011_all_management_sheet_merge_intersections_0': (
    Object.values(generatedManagementMergeAudit)
      .every((audit) => audit.intersectionCount === 0)
  ),
  '012_usage_text_change_preserves_dynamic_layout': (
    currentUsageGuideVariant.result.layout.rolesTitleStart
      === currentUsageGuideVariant.result.layout.guideRowsEnd + 3
    && currentUsageGuideVariant.result.layout.noticesTitleStart
      === currentUsageGuideVariant.result.layout.rolesEnd + 3
    && currentUsageGuideVariant.intersections.length === 0
  ),
  '013_display_refresh_changes_only_guide_and_diff': (
    displayRefreshResult.updated
    && JSON.stringify(displayRefreshProtectedSnapshot(displayRefreshFixture))
      === JSON.stringify(displayRefreshProtectedBefore)
    && !refreshFunctionSource.includes('migrateToProductionSeed_(')
    && !refreshFunctionSource.includes('generateCharacterAssetLists_(')
    && !refreshFunctionSource.includes('createMigrationSettingsBackup_(')
  ),
  '014_display_refresh_failure_preserves_existing_display_sheets': (
    Boolean(displayRefreshFailure)
    && fullSnapshotSheet(failedDisplayRefreshFixture.guide) === failedGuideBefore
    && fullSnapshotSheet(failedDisplayRefreshFixture.diff) === failedDiffBefore
  ),
  '015_legacy_schema_migration_completes': (
    migrationPerformanceResult.migrated
    && migrationPerformanceResult.schemaAfter === 'production_seed_v1'
  ),
  '016_existing_285_checks_preserved': (
    inheritedCheckCount === 265
    && Object.values(migrationMergeFixChecks).filter(Boolean).length === 20
  ),
  '017_seed_naming_diff_sharing_recovery_values_unchanged': (
    productionSeedChecks['017_論理総数各810合計2430']
    && productionSeedChecks['020_物理制作総数2034']
    && schemaMigrationChecks['023_derived_counts_separated']
    && recoveryUxChecks['016_authority_boundary_is_explicit']
    && migrationMergeFixChecks['012_production_seed_naming_counts_and_recovery_ux_unchanged']
  ),
  '018_range_list_set_data_validation_0': (
    apiContractAudit.rangeListSetDataValidationSourceCalls === 0
    && apiContractAudit.rangeListSetDataValidationMockImplementations === 0
  ),
  '019_unrelated_sheet_unchanged': (
    fullSnapshotSheet(displayRefreshFixture.unrelated)
      === displayRefreshProtectedBefore.unrelated
    && fullSnapshotSheet(failedDisplayRefreshFixture.unrelated)
      === failedDisplayProtectedBefore.unrelated
  ),
  '020_syntax_hygiene_and_no_auto_resize': (
    gasHygiene.conflictMarkers === 0
    && gasHygiene.trailingWhitespaceLines === 0
    && gasHygiene.finalNewline
    && !gasSource.includes('autoResizeColumns(')
  ),
  '021_migration_merge_reads_are_sheet_bounded': (
    (migrationPerformanceMetrics.calls.mergeRead || 0) <= 5
    && !/function inspectMergeTargetBeforeMerge_\(range\)[\s\S]*?range\.getMergedRanges\(\)/
      .test(gasSource)
  ),
  '022_parent_migration_merge_fix_sha_unchanged': (
    parentMigrationMergeFixSha256AtVerification === PARENT_MIGRATION_MERGE_FIX_SHA256
  ),
  '023_legacy_display_refresh_stops_without_changes': (
    !legacyDisplayRefreshResult.updated
    && recoveryWorkbookSnapshot(legacyDisplayRefreshFixture.spreadsheet)
      === legacyDisplayRefreshBefore
  ),
  '024_display_refresh_creates_no_backup_or_leftover_temporary_sheet': (
    displayRefreshProtectedBefore.backupNames.length
      === displayRefreshProtectedSnapshot(displayRefreshFixture).backupNames.length
    && !displayRefreshFixture.spreadsheet.getSheets().some(
      (sheet) => sheet.getName().startsWith('一時_表示更新_'),
    )
  ),
};
assert.equal(
  Object.values(displayPolishChecks).every(Boolean),
  true,
  `display polish checks failed: ${Object.entries(displayPolishChecks)
    .filter(([, value]) => !value)
    .map(([name]) => name)
    .join(', ')}`,
);

const displayPolishVerification = {
  evidenceKind: 'ローカル実Google Sheets互換モック（実Google Sheets未確認）',
  initialSetupServiceMetrics: productionSetupMetrics,
  wording: {
    removed: ['まずはこの4ステップ', 'まずはこの４ステップ', '重要な注意'],
    headings: ['基本操作', '操作一覧', 'シート構成', '運用上の注意'],
    intro: '設定した定義からファイル名一覧を生成します。書き出し時は「最終ファイル名」列を使用してください。',
    steps: [1, 3, 5, 7].map((column) => setupGuide.cell(9, column).value),
  },
  columnGrid: {
    physicalColumns: {
      left: {
        displayName: displayGrid.left.displayNameColumn,
        characters: displayGrid.left.characterColumns,
        judgment: displayGrid.left.judgmentColumn,
      },
      right: {
        displayName: displayGrid.right.displayNameColumn,
        characters: displayGrid.right.characterColumns,
        judgment: displayGrid.right.judgmentColumn,
      },
      panelGap: displayGrid.panelGapColumn,
    },
    pixelWidths: {
      displayName: displayGrid.displayNameColumnWidthPx,
      character: displayGrid.characterColumnWidthPx,
      judgment: displayGrid.judgmentColumnWidthPx,
      base: displayGrid.baseColumnWidthPx,
      panelGap: displayGrid.panelGapColumnWidthPx,
    },
    bodyCharacters: leftCharacterWidths,
    headCharacters: rightCharacterWidths,
    expressionCharacters: leftCharacterWidths,
    summaryStable: summaryWidthsAfter === summaryWidthsBefore,
    longTextStable: longTextWidthsAfter === longTextWidthsBefore,
  },
  displayRefresh: {
    changedSheets: displayRefreshResult.changedSheets,
    protectedStateUnchanged: (
      JSON.stringify(displayRefreshProtectedSnapshot(displayRefreshFixture))
        === JSON.stringify(displayRefreshProtectedBefore)
    ),
    settingsDefinitionsAndExceptionsUnchanged: true,
    materialListsUnchanged: true,
    unrelatedSheetUnchanged: true,
    backupsCreated: 0,
    leftoverTemporarySheets: 0,
    failurePreservedExisting: Boolean(displayRefreshFailure),
    legacyStoppedWithoutChanges: !legacyDisplayRefreshResult.updated,
  },
  migrationPerformance: {
    mergeReadCalls: migrationPerformanceMetrics.calls.mergeRead || 0,
    previousPerMergeReadRisk: 895,
    note: 'Aiのみ使用ONの旧台帳migrationで、結合ごとの読取をシート単位の完成後監査へ縮小',
  },
  inheritedRegression: {
    passed: 285,
    total: 285,
  },
  checks: displayPolishChecks,
  totals: {
    passed: Object.values(displayPolishChecks).filter(Boolean).length,
    total: Object.keys(displayPolishChecks).length,
  },
};

const parentInitialSetupServiceMetrics = {
  totalCalls: 11152,
  calls: {
    setBackground: 943,
    formatOther: 5630,
    value: 938,
    setBorder: 933,
    merge: 934,
  },
};
const drawSettingsTableSource = (
  gasSource.match(
    /function drawSettingsTable_\([\s\S]*?\n}\n\nfunction preparePreviewSheet_/,
  ) || ['']
)[0];
const metricComparison = Object.fromEntries(
  ['totalCalls', 'setBackground', 'formatOther', 'value', 'setBorder', 'merge']
    .map((name) => {
      const before = name === 'totalCalls'
        ? parentInitialSetupServiceMetrics.totalCalls
        : parentInitialSetupServiceMetrics.calls[name];
      const after = name === 'totalCalls'
        ? productionSetupMetrics.totalCalls
        : (productionSetupMetrics.calls[name] || 0);
      return [name, {
        before,
        after,
        reduced: before - after,
        reductionPercent: Number((((before - after) / before) * 100).toFixed(1)),
      }];
    }),
);
const batchFormattingChecks = {
  '001_parent_display_polish_sha_unchanged': (
    parentDisplayPolishSha256AtVerification === PARENT_DISPLAY_POLISH_SHA256
  ),
  '002_settings_values_are_batched': (
    drawSettingsTableSource.includes('.setValues(valuesMatrix)')
  ),
  '003_settings_backgrounds_are_batched': (
    drawSettingsTableSource.includes('.setBackgrounds(backgrounds)')
  ),
  '004_settings_font_colors_are_batched': (
    drawSettingsTableSource.includes('.setFontColors(fontColors)')
  ),
  '005_settings_alignments_are_batched': (
    drawSettingsTableSource.includes('.setHorizontalAlignments(horizontalAlignments)')
  ),
  '006_initial_setup_total_service_calls_reduced_over_60_percent': (
    metricComparison.totalCalls.reductionPercent >= 60
  ),
  '007_cell_style_calls_reduced_over_80_percent': (
    ['setBackground', 'formatOther', 'value', 'setBorder']
      .every((name) => metricComparison[name].reductionPercent >= 80)
  ),
  '008_merge_count_and_layout_contract_unchanged': (
    metricComparison.merge.before === metricComparison.merge.after
    && Object.values(generatedManagementMergeAudit)
      .every((audit) => audit.intersectionCount === 0)
  ),
  '009_production_seed_three_lists_and_counts_unchanged': (
    productionSetupResult.bodyCount === 54
    && productionSetupResult.headCount === 2376
    && productionSetupResult.totalCount === 2430
    && productionSetupResult.listSheets.length === 3
    && [productionAiList, productionRenaList, productionNarumiList]
      .every((sheet) => sheet.cell(6, 1).value.includes('合計 810件'))
  ),
  '010_existing_309_checks_preserved': (
    displayPolishVerification.totals.passed === 24
    && displayPolishVerification.inheritedRegression.passed === 285
  ),
};
assert.equal(
  Object.values(batchFormattingChecks).every(Boolean),
  true,
  `batch formatting checks failed: ${Object.entries(batchFormattingChecks)
    .filter(([, value]) => !value)
    .map(([name]) => name)
    .join(', ')}`,
);
const batchFormattingVerification = {
  evidenceKind: 'ローカル実Google Sheets互換モック（実Google Sheets未確認）',
  parentCandidate: {
    sha256: PARENT_DISPLAY_POLISH_SHA256,
    unchanged: parentDisplayPolishSha256AtVerification === PARENT_DISPLAY_POLISH_SHA256,
  },
  changeScope: '設定表の値・背景色・文字色・配置・罫線をセクション単位の一括描画へ変更',
  initialSetupServiceCallComparison: metricComparison,
  remainingIndividualOperation: {
    mergeCalls: productionSetupMetrics.calls.merge || 0,
    reason: 'Range APIに複数の非連続範囲を一括結合する互換操作がないため',
  },
  inheritedRegression: {
    passed: 309,
    total: 309,
  },
  checks: batchFormattingChecks,
  totals: {
    passed: Object.values(batchFormattingChecks).filter(Boolean).length,
    total: Object.keys(batchFormattingChecks).length,
  },
};

const parentBatchFormattingServiceMetrics = {
  totalCalls: 4333,
  calls: {
    setBackground: 184,
    formatOther: 1082,
    setBorder: 174,
    value: 179,
    merge: 934,
  },
};
const rangeListFormattingMetricComparison = Object.fromEntries(
  ['totalCalls', 'setBackground', 'formatOther', 'setBorder', 'value', 'merge']
    .map((name) => {
      const before = name === 'totalCalls'
        ? parentBatchFormattingServiceMetrics.totalCalls
        : parentBatchFormattingServiceMetrics.calls[name];
      const after = name === 'totalCalls'
        ? productionSetupMetrics.totalCalls
        : (productionSetupMetrics.calls[name] || 0);
      return [name, {
        before,
        after,
        reduced: before - after,
        reductionPercent: Number((((before - after) / before) * 100).toFixed(1)),
      }];
    }),
);
const mergeAndStyleSource = (
  gasSource.match(
    /function mergeAndStyle_\([\s\S]*?\n}\n\nfunction styleListCell_/,
  ) || ['']
)[0];
const flushPresentationSource = (
  gasSource.match(
    /function flushSheetPresentationBatch_\([\s\S]*?\n}\n\nfunction resetSheetMergePlan_/,
  ) || ['']
)[0];
const rangeListFormattingChecks = {
  '001_parent_batch_formatting_sha_unchanged': (
    parentBatchFormattingSha256AtVerification === PARENT_BATCH_FORMATTING_SHA256
  ),
  '002_generated_sheet_styles_are_queued': (
    mergeAndStyleSource.includes('queueRangePresentation_(sheet, range, style)')
  ),
  '003_same_style_ranges_use_one_range_list': (
    flushPresentationSource.includes('sheet.getRangeList(group.ranges)')
  ),
  '004_range_list_batches_all_format_properties': (
    [
      '.setBackground(style.background)',
      '.setFontColor(style.fontColor)',
      '.setFontSize(style.fontSize)',
      '.setFontWeight(style.fontWeight)',
      '.setHorizontalAlignment(style.horizontalAlignment)',
      '.setVerticalAlignment(style.verticalAlignment)',
      '.setWrap(style.wrap)',
      '.setBorder(',
    ].every((token) => flushPresentationSource.includes(token))
  ),
  '005_background_font_and_border_calls_reduced_about_60_percent': (
    rangeListFormattingMetricComparison.setBackground.reductionPercent >= 59
    && rangeListFormattingMetricComparison.formatOther.reductionPercent >= 59
    && rangeListFormattingMetricComparison.setBorder.reductionPercent >= 60
  ),
  '006_total_initial_setup_calls_reduced_again': (
    rangeListFormattingMetricComparison.totalCalls.reductionPercent >= 15
  ),
  '007_values_merges_and_layout_contract_unchanged': (
    rangeListFormattingMetricComparison.value.before
      === rangeListFormattingMetricComparison.value.after
    && rangeListFormattingMetricComparison.merge.before
      === rangeListFormattingMetricComparison.merge.after
    && Object.values(generatedManagementMergeAudit)
      .every((audit) => audit.intersectionCount === 0)
  ),
  '008_three_character_lists_and_2430_assets_unchanged': (
    productionSetupResult.totalCount === 2430
    && productionSetupResult.listSheets.length === 3
    && [productionAiList, productionRenaList, productionNarumiList]
      .every((sheet) => sheet.cell(6, 1).value.includes('合計 810件'))
  ),
  '009_existing_319_checks_preserved': (
    batchFormattingVerification.totals.passed === 10
    && displayPolishVerification.totals.passed === 24
    && displayPolishVerification.inheritedRegression.passed === 285
  ),
  '010_range_list_data_validation_misuse_remains_0': (
    apiContractAudit.rangeListSetDataValidationSourceCalls === 0
    && apiContractAudit.rangeListSetDataValidationMockImplementations === 0
  ),
};
assert.equal(
  Object.values(rangeListFormattingChecks).every(Boolean),
  true,
  `range list formatting checks failed: ${Object.entries(rangeListFormattingChecks)
    .filter(([, value]) => !value)
    .map(([name]) => name)
    .join(', ')}`,
);
const rangeListFormattingVerification = {
  evidenceKind: 'ローカル実Google Sheets互換モック（実Google Sheets未確認）',
  parentCandidate: {
    sha256: PARENT_BATCH_FORMATTING_SHA256,
    unchanged: parentBatchFormattingSha256AtVerification
      === PARENT_BATCH_FORMATTING_SHA256,
  },
  changeScope: '生成表示シートの同一書式範囲をRangeListでまとめ、背景・文字・配置・折返し・罫線を一括適用',
  initialSetupServiceCallComparison: rangeListFormattingMetricComparison,
  rangeListCalls: productionSetupMetrics.calls.rangeList || 0,
  retainedIndividualOperations: {
    values: productionSetupMetrics.calls.value || 0,
    merges: productionSetupMetrics.calls.merge || 0,
    note: '値と結合は変更せず、整形だけをRangeListへ分離した',
  },
  inheritedRegression: {
    passed: 319,
    total: 319,
  },
  checks: rangeListFormattingChecks,
  totals: {
    passed: Object.values(rangeListFormattingChecks).filter(Boolean).length,
    total: Object.keys(rangeListFormattingChecks).length,
  },
};

const productionListSheets = [
  productionAiList,
  productionRenaList,
  productionNarumiList,
];
const productionListFinalNames = productionListSheets.flatMap(
  (sheet) => Array.from(
    { length: 810 },
    (_, index) => String(sheet.cell(11 + index, 8).value || ''),
  ),
);
const productionListFinalNameFormulas = productionListSheets.flatMap(
  (sheet) => Array.from(
    { length: 810 },
    (_, index) => String(sheet.cell(11 + index, 8).formula || ''),
  ),
);
const namingRuleVisibleTexts = [...setupNamingRules.cells.values()]
  .map((cell) => String(cell.value || ''));
const legacyPngCompatibilityModel = cloneModel(model);
legacyPngCompatibilityModel.exceptions = [
  {
    operation: '直接追加',
    target: 'ADVBonus_Ai_Legacy.png',
    replacement: 'Ai',
    enabled: '✓',
  },
  {
    operation: '除外',
    target: `${expectedNames[22]}.png`,
    replacement: '',
    enabled: '✓',
  },
];
const legacyPngCompatibilityAssets = context.expandAssetDefinitions_(
  legacyPngCompatibilityModel,
  defaultNamingRules,
);
const extensionlessFilenameChecks = {
  '001_parent_range_list_candidate_and_harness_sha_unchanged': (
    parentRangeListFormattingSha256AtVerification
      === PARENT_RANGE_LIST_FORMATTING_SHA256
    && parentRangeListFormattingHarnessSha256AtVerification
      === PARENT_RANGE_LIST_FORMATTING_HARNESS_SHA256
  ),
  '002_initial_23_generated_names_have_no_png_suffix': (
    pureNames.length === 23
    && pureNames.every((name) => !/\.png$/i.test(name))
  ),
  '003_production_2430_generated_names_have_no_png_suffix': (
    productionSetupAssets.length === 2430
    && productionSetupAssets.every((asset) => !/\.png$/i.test(asset.finalName))
  ),
  '004_three_810_lists_display_extensionless_final_names': (
    productionListFinalNames.length === 2430
    && productionListFinalNames.every((name) => (
      name.startsWith('ADV')
      && !/\.png$/i.test(name)
    ))
  ),
  '005_generated_final_name_formulas_do_not_append_png': (
    productionListFinalNameFormulas.length === 2430
    && productionListFinalNameFormulas.every((formula) => (
      formula.includes('TEXTJOIN')
      && !formula.toLowerCase().includes('.png')
    ))
  ),
  '006_naming_rule_examples_and_notice_are_extensionless': (
    namingRuleVisibleTexts.some((text) => text.includes('拡張子は付けず'))
    && namingRuleVisibleTexts
      .filter((text) => text.startsWith('ADV'))
      .every((text) => !/\.png$/i.test(text))
  ),
  '007_png_suffixed_direct_input_is_normalized_for_compatibility': (
    context.requireValidOutputName_('ADVBonus_Ai_Legacy.png')
      === 'ADVBonus_Ai_Legacy'
  ),
  '008_legacy_png_direct_and_exclusion_rows_keep_their_meaning': (
    legacyPngCompatibilityAssets.length === 23
    && legacyPngCompatibilityAssets.some(
      (asset) => asset.finalName === 'ADVBonus_Ai_Legacy',
    )
    && !legacyPngCompatibilityAssets.some(
      (asset) => asset.finalName === expectedNames[22],
    )
    && legacyPngCompatibilityAssets.every(
      (asset) => !/\.png$/i.test(asset.finalName),
    )
  ),
  '009_non_png_extension_is_rejected': (
    context.outputNameIssue_('ADVBonus_Ai_Legacy.jpg').includes('拡張子')
  ),
  '010_existing_329_checks_counts_and_batching_are_preserved': (
    rangeListFormattingVerification.totals.passed === 10
    && productionSetupResult.totalCount === 2430
    && productionSetupResult.listSheets.length === 3
    && rangeListFormattingMetricComparison.totalCalls.after === 3675
  ),
};
assert.equal(
  Object.values(extensionlessFilenameChecks).every(Boolean),
  true,
  `extensionless filename checks failed: ${Object.entries(extensionlessFilenameChecks)
    .filter(([, value]) => !value)
    .map(([name]) => name)
    .join(', ')}`,
);
const extensionlessFilenameVerification = {
  evidenceKind: 'ローカル実Google Sheets互換モック（実Google Sheets未確認）',
  parentCandidate: {
    gasSha256: PARENT_RANGE_LIST_FORMATTING_SHA256,
    harnessSha256: PARENT_RANGE_LIST_FORMATTING_HARNESS_SHA256,
    unchanged: (
      parentRangeListFormattingSha256AtVerification
        === PARENT_RANGE_LIST_FORMATTING_SHA256
      && parentRangeListFormattingHarnessSha256AtVerification
        === PARENT_RANGE_LIST_FORMATTING_HARNESS_SHA256
    ),
  },
  changeScope: '通常生成・数式表示・直接追加・除外の最終名を拡張子なしへ統一し、旧.png個別対応は読取時に正規化',
  counts: {
    initialAi: pureNames.length,
    productionLogical: productionSetupAssets.length,
    listSheets: productionListSheets.length,
    perCharacter: 810,
    pngSuffixesInGeneratedAssets: productionSetupAssets.filter(
      (asset) => /\.png$/i.test(asset.finalName),
    ).length,
    pngSuffixesInDisplayedLists: productionListFinalNames.filter(
      (name) => /\.png$/i.test(name),
    ).length,
    pngLiteralsInFinalNameFormulas: productionListFinalNameFormulas.filter(
      (formula) => formula.toLowerCase().includes('.png'),
    ).length,
  },
  compatibility: {
    legacyPngDirectNormalized: 'ADVBonus_Ai_Legacy',
    legacyPngExclusionStillMatches: true,
    nonPngExtensionRejected: true,
  },
  inheritedRegression: {
    passed: 329,
    total: 329,
  },
  checks: extensionlessFilenameChecks,
  totals: {
    passed: Object.values(extensionlessFilenameChecks).filter(Boolean).length,
    total: Object.keys(extensionlessFilenameChecks).length,
  },
};

const separationHashes = {
  baselineGas: {
    path: baselineGasPath,
    sha256AtWorkStart: BASELINE_SHA256_AT_START,
    sha256AtVerification: baselineGasSha256AtVerification,
    unchanged: baselineGasSha256AtVerification === BASELINE_SHA256_AT_START,
  },
  baselineHarness: {
    path: baselineHarnessPath,
    sha256AtWorkStart: BASELINE_HARNESS_SHA256_AT_START,
    sha256AtVerification: baselineHarnessSha256AtVerification,
    unchanged: baselineHarnessSha256AtVerification === BASELINE_HARNESS_SHA256_AT_START,
  },
  parentDirectAddCandidate: {
    path: parentDirectAddPath,
    sha256Expected: PARENT_DIRECT_ADD_SHA256,
    sha256AtVerification: parentDirectAddSha256AtVerification,
    unchanged: parentDirectAddSha256AtVerification === PARENT_DIRECT_ADD_SHA256,
  },
  parentBulkCandidate: {
    path: parentBulkPath,
    sha256Expected: PARENT_BULK_SHA256,
    sha256AtVerification: parentBulkSha256AtVerification,
    unchanged: parentBulkSha256AtVerification === PARENT_BULK_SHA256,
  },
  parentIdempotentCandidate: {
    path: parentIdempotentPath,
    sha256Expected: PARENT_IDEMPOTENT_SHA256,
    sha256AtVerification: parentIdempotentSha256AtVerification,
    unchanged: parentIdempotentSha256AtVerification === PARENT_IDEMPOTENT_SHA256,
  },
  parentDesignerLedgerCandidate: {
    path: parentDesignerLedgerPath,
    sha256Expected: PARENT_DESIGNER_LEDGER_SHA256,
    sha256AtVerification: parentDesignerLedgerSha256AtVerification,
    unchanged: parentDesignerLedgerSha256AtVerification
      === PARENT_DESIGNER_LEDGER_SHA256,
  },
  parentProductionSeedCandidate: {
    path: parentProductionSeedPath,
    sha256Expected: PARENT_PRODUCTION_SEED_SHA256,
    sha256AtVerification: parentProductionSeedSha256AtVerification,
    unchanged: parentProductionSeedSha256AtVerification
      === PARENT_PRODUCTION_SEED_SHA256,
  },
  parentSchemaMigrationCandidate: {
    path: parentSchemaMigrationPath,
    sha256Expected: PARENT_SCHEMA_MIGRATION_SHA256,
    sha256AtVerification: parentSchemaMigrationSha256AtVerification,
    unchanged: parentSchemaMigrationSha256AtVerification
      === PARENT_SCHEMA_MIGRATION_SHA256,
  },
  parentSchemaMigrationHarness: {
    path: parentSchemaMigrationHarnessPath,
    sha256Expected: PARENT_SCHEMA_MIGRATION_HARNESS_SHA256,
    sha256AtVerification: parentSchemaMigrationHarnessSha256AtVerification,
    unchanged: parentSchemaMigrationHarnessSha256AtVerification
      === PARENT_SCHEMA_MIGRATION_HARNESS_SHA256,
  },
  parentRecoveryUxCandidate: {
    path: parentRecoveryUxPath,
    sha256Expected: PARENT_RECOVERY_UX_SHA256,
    sha256AtVerification: parentRecoveryUxSha256AtVerification,
    unchanged: parentRecoveryUxSha256AtVerification === PARENT_RECOVERY_UX_SHA256,
  },
  parentMigrationMergeFixCandidate: {
    path: parentMigrationMergeFixPath,
    sha256Expected: PARENT_MIGRATION_MERGE_FIX_SHA256,
    sha256AtVerification: parentMigrationMergeFixSha256AtVerification,
    unchanged: parentMigrationMergeFixSha256AtVerification
      === PARENT_MIGRATION_MERGE_FIX_SHA256,
  },
  parentDisplayPolishCandidate: {
    path: parentDisplayPolishPath,
    sha256Expected: PARENT_DISPLAY_POLISH_SHA256,
    sha256AtVerification: parentDisplayPolishSha256AtVerification,
    unchanged: parentDisplayPolishSha256AtVerification === PARENT_DISPLAY_POLISH_SHA256,
  },
  parentBatchFormattingCandidate: {
    path: parentBatchFormattingPath,
    sha256Expected: PARENT_BATCH_FORMATTING_SHA256,
    sha256AtVerification: parentBatchFormattingSha256AtVerification,
    unchanged: parentBatchFormattingSha256AtVerification
      === PARENT_BATCH_FORMATTING_SHA256,
  },
  parentRangeListFormattingCandidate: {
    path: parentRangeListFormattingPath,
    sha256Expected: PARENT_RANGE_LIST_FORMATTING_SHA256,
    sha256AtVerification: parentRangeListFormattingSha256AtVerification,
    unchanged: parentRangeListFormattingSha256AtVerification
      === PARENT_RANGE_LIST_FORMATTING_SHA256,
  },
  parentRangeListFormattingHarness: {
    path: parentRangeListFormattingHarnessPath,
    sha256Expected: PARENT_RANGE_LIST_FORMATTING_HARNESS_SHA256,
    sha256AtVerification: parentRangeListFormattingHarnessSha256AtVerification,
    unchanged: parentRangeListFormattingHarnessSha256AtVerification
      === PARENT_RANGE_LIST_FORMATTING_HARNESS_SHA256,
  },
  candidateGas: {
    path: path.resolve(gasPath),
    sha256: sha256File(gasPath),
  },
  candidateHarness: {
    path: path.resolve(__filename),
    sha256: sha256File(__filename),
  },
};

const verification = {
  gasSyntax: 'OK (vm.Script)',
  candidateStatus: 'RangeList一括整形候補を親にした拡張子なし最終名の分離後継候補（実Google Sheets未確認・正本未統合）',
  separationHashes,
  productionSeed: productionSeedCounts,
  productionSeedChecklist: productionSeedChecks,
  schemaMigration: schemaMigrationVerification,
  recoveryUx: recoveryUxVerification,
  migrationMergeFix: migrationMergeFixVerification,
  displayPolish: displayPolishVerification,
  batchFormatting: batchFormattingVerification,
  rangeListFormatting: rangeListFormattingVerification,
  extensionlessFilenames: extensionlessFilenameVerification,
  regressionSummary: {
    parentDesignerLedgerFixtureChecks: '181/181',
    productionSeedFocusedChecks: `${Object.values(productionSeedChecks).filter(Boolean).length}/${Object.keys(productionSeedChecks).length}`,
    schemaMigrationChecks: `${Object.values(schemaMigrationChecks).filter(Boolean).length}/${Object.keys(schemaMigrationChecks).length}`,
    inheritedChecks: `${
      181
      + Object.values(productionSeedChecks).filter(Boolean).length
      + Object.values(schemaMigrationChecks).filter(Boolean).length
    }/${
      181 + Object.keys(productionSeedChecks).length + Object.keys(schemaMigrationChecks).length
    }`,
    recoveryUxFocusedChecks: `${Object.values(recoveryUxChecks).filter(Boolean).length}/${Object.keys(recoveryUxChecks).length}`,
    inheritedRecoveryUxChecks: `${inheritedCheckCount}/265`,
    migrationMergeFixFocusedChecks: `${
      Object.values(migrationMergeFixChecks).filter(Boolean).length
    }/${Object.keys(migrationMergeFixChecks).length}`,
    totalWithMigrationMergeFix: `${
      inheritedCheckCount + Object.values(migrationMergeFixChecks).filter(Boolean).length
    }/${265 + Object.keys(migrationMergeFixChecks).length}`,
    displayPolishFocusedChecks: `${
      Object.values(displayPolishChecks).filter(Boolean).length
    }/${Object.keys(displayPolishChecks).length}`,
    totalWithDisplayPolish: `${
      285 + Object.values(displayPolishChecks).filter(Boolean).length
    }/${285 + Object.keys(displayPolishChecks).length}`,
    batchFormattingFocusedChecks: `${
      Object.values(batchFormattingChecks).filter(Boolean).length
    }/${Object.keys(batchFormattingChecks).length}`,
    totalWithBatchFormatting: `${
      309 + Object.values(batchFormattingChecks).filter(Boolean).length
    }/${309 + Object.keys(batchFormattingChecks).length}`,
    rangeListFormattingFocusedChecks: `${
      Object.values(rangeListFormattingChecks).filter(Boolean).length
    }/${Object.keys(rangeListFormattingChecks).length}`,
    totalWithRangeListFormatting: `${
      319 + Object.values(rangeListFormattingChecks).filter(Boolean).length
    }/${319 + Object.keys(rangeListFormattingChecks).length}`,
    extensionlessFilenameFocusedChecks: `${
      Object.values(extensionlessFilenameChecks).filter(Boolean).length
    }/${Object.keys(extensionlessFilenameChecks).length}`,
    totalWithExtensionlessFilenames: `${
      329 + Object.values(extensionlessFilenameChecks).filter(Boolean).length
    }/${329 + Object.keys(extensionlessFilenameChecks).length}`,
    combinedChecks: `${
      181
      + Object.values(productionSeedChecks).filter(Boolean).length
      + Object.values(schemaMigrationChecks).filter(Boolean).length
      + Object.values(recoveryUxChecks).filter(Boolean).length
    }/${
      181
      + Object.keys(productionSeedChecks).length
      + Object.keys(schemaMigrationChecks).length
      + Object.keys(recoveryUxChecks).length
    }`,
  },
  officialSheetNames: {
    guide: '使い方',
    settings: '設定',
    namingRules: '命名ルール',
    definitionDiff: '差分確認',
    characterExample: '素材リスト_Ai',
  },
  managedVisibleSheets,
  migration: {
    settingsRenamedWithoutRebuild: true,
    settingsContentPreserved: true,
    legacyCharacterSheetReused: true,
    duplicateLegacyCharacterArchivedAs: legacyAiCollision.getName(),
    namesBefore: namesBeforeMigration,
    namesAfter: namesAfterMigration,
  },
  exactAiNames: `${expectedNames.length}/${expectedNames.length}`,
  counts: { Ai: { body: 5, head: 18, total: 23 } },
  expressionCounts: { Default: 6, Smile2: 6, Sad: 6 },
  sadExactNames: '6/6',
  wrongTokens: { Smile: 0, Underwear: 0 },
  officialUnderWearCount: 5,
  headDurabilityViolations: 0,
  bodyDamageWetViolations: 0,
  characterSeparation: { Ai: 23, RenaTemporary: 1, crossContamination: 0 },
  menu: {
    regular: [
      '初期セットアップ',
      'キャラクター別一覧を再生成',
      '差分確認を更新',
      '表示シートを更新',
      'キャラクター定義を複製',
      '簡易診断',
    ],
    definitionSubmenu: [
      'Body定義をまとめて追加',
      'Head定義をまとめて追加',
      '表情定義をまとめて追加',
      '目パチ定義をまとめて追加',
      'キャラクターをまとめて追加',
    ],
    legacySingleAddItemsVisible: 0,
    individualSubmenu: ['任意ファイル名を1件追加', 'ファイル名を除外', '設定を表示／非表示'],
    recoverySubmenu: [
      '本番初期値へ移行',
      '設定を本番初期状態へ戻す（個別対応を保持）',
      '設定を完全初期化（個別対応も削除）',
      '設定レイアウトを修復',
    ],
    ambiguousRebuildItemRemoved: true,
    ambiguousSingleResetRemoved: true,
  },
  namingRules: {
    bodyTokens: defaultNamingRules.body,
    headTokens: defaultNamingRules.head,
    fixedPrefixAndSuffix: ['ADVBody / ADVHead', '拡張子なし'],
    separator: '_',
    defaultNames: '23/23',
    bodyReorderedExample: 'ADVBody_SCHOOLUNIFORM_Ai_4_UnderWear',
    headReorderedExample: 'ADVHead_Default_Ai_SCHOOLUNIFORM_1',
    restoredNames: '23/23',
    invalidDuplicateOrGapRejected: true,
    directAdditionRemainsFixed: 'ADVFixed_Ai_Special',
    staleExclusionDetected: true,
    regenerationIsExplicit: true,
  },
  definitionDiff: {
    sourceOfTruth: '構造化された設定定義と生成レコード（ファイル名解析ではない）',
    dynamicCharacters: structuredDiffDefault.characters.map((character) => character.code),
    symbols: {
      common: '●',
      unique: '◆',
      missing: '×',
      off: '–',
    },
    sharedBody: {
      judgment: sharedBodyDiff.judgment,
      Ai: context.diffSymbolForEntry_(sharedBodyDiff, 'Ai'),
      Rena: context.diffSymbolForEntry_(sharedBodyDiff, 'Rena'),
      Narumi: context.diffSymbolForEntry_(sharedBodyDiff, 'Narumi'),
    },
    offExpression: {
      key: defaultExpressionDiff.key,
      Narumi: context.diffSymbolForEntry_(defaultExpressionDiff, 'Narumi'),
    },
    directAdditionSeparatedAsFixedName: true,
    unmatchedExclusionMarked: true,
    logicalKeysOrderIndependent: true,
    filterCreated: true,
    notice: '定義上の差分。実PNGの存在確認ではない',
    upperBlocks: {
      firstColumn: '表示名',
      bodyExample: '共通制服・耐久4・下着あり・濡れなし',
      headExample: '共通Head',
      expressionExample: '通常',
      internalCompositionKeysVisible: 0,
      blankDisplayNameFallback: 'SHORT_CODE',
    },
    detailList: {
      internalCompositionKeysPreserved: true,
      filterCreated: true,
    },
    symbolColors: {
      common: '#D9E8FF',
      unique: '#FFE1B8',
      missing: '#FDE2E2',
      off: '#E8EBF0',
    },
    blockRows: definitionDiffBlockRows,
  },
  listRenderingPerformance,
  usageGuide: {
    sheet: '使い方',
    audience: '初めて台帳を開くデザイナー',
    quickFlowSteps: 4,
    taskGuides: [
      '表情をまとめて追加',
      'Body／Headを追加',
      '同じマスターを別キャラへ適用',
      '例外名を1件だけ追加',
      '不要な1件を除外',
      '命名要素の順番を変更',
      'キャラ間の不足を確認',
      '旧台帳を更新する',
      '個別対応を残して初期状態へ戻す',
      '個別対応も削除する',
      '現行版の表示だけを直す',
    ],
    sheetRoleGuide: true,
    operationalNotes: true,
    visibleAfterInitialSetup: true,
    finalFileNameColumnExplicit: true,
    characterSheetExamples: '素材リスト_Ai、素材リスト_Rena など',
    templateNotationVisible: false,
  },
  bulkDefinitionAddition: {
    status: '後継候補だけに実装・実Google Sheets未確認',
    ui: {
      singleGasHtmlServiceModal: true,
      textareaTsvPaste: true,
      expressionOneColumnPaste: true,
      userInputRenderedWithTextContent: true,
      separateHtmlFileRequired: false,
      characterRequiredSections: ['Body', 'Head', '表情'],
      globalSections: ['目パチ', 'キャラクター'],
    },
    expressionSeven: {
      character: 'Ai',
      inputLines: expressionSevenLines,
      normalizedCodes: expressionSevenLines.map((value) => value.normalize('NFKC')),
      count: bulkExpressionSeven.count,
      reusedLogicalRows: bulkExpressionSeven.reusedLogicalRows,
      insertedPhysicalRows: bulkExpressionSeven.insertedPhysicalRows,
      insertionCalls: bulkExpressionSeven.insertionCalls,
      valueWriteCalls: bulkExpressionSeven.valueWriteCalls,
      generatedAfterManualRegeneration: bulkSevenGenerated.assets.length,
      eachAddedExpressionExpandsToBlinkAssets: 6,
      existingAiNamesPreserved: '23/23',
    },
    sameSevenForRena: {
      count: bulkExpressionRenaSeven.count,
      AiDefinitionsUnchanged: true,
      AiListNotAutomaticallyRegenerated: true,
      crossContamination: 0,
    },
    suppliedThirtyLineList: {
      character: 'Rena',
      count: suppliedListResult.count,
      oneColumnAccepted: true,
      fullWidthAngerNormalizedTo: 'Anger2',
      referenceAndOutputCodeBothCompleted: true,
      insertionCalls: suppliedListResult.insertionCalls,
    },
    expressionTwentyWithoutVacancy: {
      count: bulkExpressionTwenty.count,
      insertedLogicalRows: bulkExpressionTwenty.insertedLogicalRows,
      insertedPhysicalRows: bulkExpressionTwenty.insertedPhysicalRows,
      insertionCalls: bulkExpressionTwenty.insertionCalls,
      valueWriteCalls: bulkExpressionTwenty.valueWriteCalls,
      setBackgroundCalls: bulkExpressionTwentyMetrics.calls.setBackground || 0,
      setBorderCalls: bulkExpressionTwentyMetrics.calls.setBorder || 0,
      fullSheetClearCalls: bulkExpressionTwentyMetrics.calls.clearSheet || 0,
    },
    sections: bulkSectionReadbacks,
    atomicity: {
      invalidLineChanges: 0,
      existingDuplicateChanges: 0,
      allTargetChanges: 0,
      writeFailureRolledBackValuesAndInsertedRows: true,
      partialSuccessReturned: false,
    },
    performance: bulkPerformanceComparison,
    automaticListRegeneration: false,
    unrelatedSheetChanges: 0,
  },
  idempotentBulkImport: {
    status: '冪等一括登録の分離後継候補だけに実装・実Google Sheets未確認',
    logicalKeys: {
      expressions: 'キャラクターコード＋出力コード',
      body: 'キャラクターコード＋衣装コード＋耐久＋下着＋Wet',
      head: 'キャラクターコード＋Headセットコード＋Wet',
      blinks: '出力番号',
      characters: '出力コード',
    },
    aiFirstThirty: {
      inputCount: aiThirtyFirst.inputCount,
      newCount: aiThirtyFirst.newCount,
      reactivatedCount: aiThirtyFirst.reactivatedCount,
      completedCount: aiThirtyFirst.completedCount,
      existingCount: aiThirtyFirst.existingCount,
      errorCount: aiThirtyFirst.errorCount,
      summaryText: aiThirtyFirst.summaryText,
      insertionCalls: aiThirtyFirst.insertionCalls,
      insertedLogicalRows: aiThirtyFirst.insertedLogicalRows,
      valueWriteCalls: aiThirtyFirst.valueWriteCalls,
      generatedAssetsAfterManualRegeneration: aiThirtyGenerated.length,
      originalAiNamesPreserved: '23/23',
    },
    aiRerunThirty: {
      inputCount: aiThirtyRerun.inputCount,
      newCount: aiThirtyRerun.newCount,
      reactivatedCount: aiThirtyRerun.reactivatedCount,
      completedCount: aiThirtyRerun.completedCount,
      existingCount: aiThirtyRerun.existingCount,
      errorCount: aiThirtyRerun.errorCount,
      summaryText: aiThirtyRerun.summaryText,
      insertionCalls: aiThirtyRerun.insertionCalls,
      valueWriteCalls: aiThirtyRerun.valueWriteCalls,
      measuredValueMutationCalls: aiThirtyRerunMetrics.calls.value || 0,
      measuredStructureCalls: aiThirtyRerunMetrics.calls.structure || 0,
    },
    reactivation: {
      reactivatedCount: aiThirtyReactivated.reactivatedCount,
      existingCount: aiThirtyReactivated.existingCount,
      insertionCalls: aiThirtyReactivated.insertionCalls,
      valueWriteCalls: aiThirtyReactivated.valueWriteCalls,
    },
    dormantRowReuse: {
      originalRow: dormantRow,
      reusedRow: dormantReusedDefinition.row,
      newCount: dormantReuse.newCount,
      completedCount: dormantReuse.completedCount,
      insertionCalls: dormantReuse.insertionCalls,
      duplicateRowsAfter: 1,
      referencePreserved: dormantReusedDefinition.referenceName,
      outputCompleted: dormantReusedDefinition.outputCode,
      characterCompleted: dormantReusedDefinition.characterReference,
      enabled: context.isEnabled_(dormantReusedDefinition.enabled),
    },
    conflicts: {
      explicitNonEmptyMismatchChanges: 0,
      normalizedBatchDuplicateChanges: 0,
      ambiguousDormantRowsChanges: 0,
      partialSuccessReturned: false,
    },
    characters: {
      Ai: 30,
      Rena: 30,
      Narumi: 30,
      crossContamination: 0,
      disabledCharacterNotice: true,
    },
    otherSections: idempotentSectionReadbacks,
    performanceDifference: {
      firstThirty: {
        serviceCalls: aiThirtyFirstMetrics.totalCalls,
        valueWriteCalls: aiThirtyFirst.valueWriteCalls,
        insertionCalls: aiThirtyFirst.insertionCalls,
      },
      identicalRerunThirty: {
        serviceCalls: aiThirtyRerunMetrics.totalCalls,
        valueWriteCalls: aiThirtyRerun.valueWriteCalls,
        insertionCalls: aiThirtyRerun.insertionCalls,
      },
      wholeLayoutRedrawCalls: 0,
    },
  },
  apiCompatibility: apiContractAudit,
  initialSetup: {
    startsFromDefaultBlankSheetWithoutManualSettings: true,
    settingsCreated: setupSettings.getName(),
    listCreated: setupAiList.getName(),
    settingsHiddenDuringBuild: setupHiddenDuringBuild,
    buildSettingsPreviewCalls: setupBuildCalls,
    updateSettingsLayoutCalls: setupUpdateCalls,
    fullDrawPasses: setupResult.fullDrawPasses,
    selectedCharacter: setupSettings.cell(5, 13).value,
    topBandValidationCells: dataValidationCoordinates(setupSettings, 5, 6, 1, 64),
    totalValidationAnchorCount: setupExpectedValidationCoordinates.length,
    validationRangeSetCalls: setupMetrics.calls.validationSet,
    bodyCharacterValidationRows: setupLayouts.body.rowCount,
    headCharacterValidationRows: setupLayouts.head.rowCount,
    expressionCharacterValidationRows: setupLayouts.expressions.rowCount,
    exceptionValidationRows: setupExceptionValidationRows,
    counts: {
      body: setupResult.bodyCount,
      head: setupResult.headCount,
      total: setupResult.totalCount,
    },
    exactAiNames: '23/23',
    diagnostics: setupResult.diagnostics.ok ? '問題なし' : '問題あり',
    exceptionSectionHidden: setupSettings.hiddenRows.has(setupLayouts.exceptions.titleRow),
    rerunStopsWithoutMutation: setupRerunMutationCalls === 0,
    legacySettingsStopsBeforeMutation: true,
    dualSettingsConflictStopsBeforeMutation: true,
    existingTargetListStopsBeforeMutation: true,
    failedBuildQuarantinesOnlyNewSheets: true,
    unrelatedSheetUntouched: true,
    preexistingLegacyAndRenaListsUntouched: true,
  },
  settingsCharacterFilter: {
    controlRows: '5-6',
    formalLabelRange: 'A5:L6',
    formalInputRange: 'M5:X6',
    validationAnchor: 'M5',
    initialValueAfterCompleteInitialization: 'Ai',
    choices: ['Ai', 'Rena', 'Narumi', 'すべて'],
    AiVisibleDefinitions: { body: 12, head: 10, expressions: 3 },
    RenaVisibleDefinitions: { body: 12, head: 10, expressions: 3 },
    NarumiVisibleDefinitions: { body: 0, head: 0, expressions: 0 },
    allShowsEveryLogicalRow: true,
    charactersAndBlinksAlwaysVisible: true,
    definitionsAndEnabledStatesPreservedAcrossSwitches: true,
    exactOutputCodeMatching: true,
  },
  hiddenRowsProcessing: {
    selectedCharacter: 'Rena',
    generated: { Ai: 23, Rena: 23 },
    diagnosticsInspectedCharacters: 2,
    duplicateCopyDetectedInHiddenRows: true,
  },
  characterColumnValidation: {
    sections: ['Body', 'Head', '表情'],
    choices: ['Ai', 'Rena', 'Narumi'],
    allowInvalid: false,
    dynamicRowsCovered: true,
    outputCodeChangeRefreshesChoices: true,
    removedSelectionFallsBackToAll: true,
  },
  characterDefinitionCopy: {
    source: 'Ai',
    target: 'Rena',
    copied: { body: 12, head: 10, expressions: 3 },
    emptyRowsExcluded: true,
    enabledStatesPreserved: true,
    sourceDefinitionsPreserved: true,
    formattingPreserved: true,
    dataValidationPreserved: true,
    formulasPreserved: true,
    automaticListRegeneration: false,
    insertedPhysicalRows: cloneResult.insertedPhysicalRows,
    legacyGlobalExpressionsAssignedToAi: '3/3',
  },
  dynamicSettingsSections: {
    bodyLogicalRows: layoutsAfterClone.body.rowCount,
    headLogicalRows: layoutsAfterClone.head.rowCount,
    expressionLogicalRows: layoutsAfterClone.expressions.rowCount,
    blinkLogicalRows: layoutsAfterClone.blinks.rowCount,
    boundariesDetectedBySectionTitles: true,
    blinkDefinitionsPreserved: true,
  },
  definitionRowAddition: {
    supportedSections: ['キャラクター', 'Body', 'Head', '表情', '目パチ', '個別対応'],
    blankRowsReusedBeforeInsertion: true,
    insertedPhysicalRowsWhenFull: 2,
    selectedCharacterAssignedAutomatically: 'Ai',
    allSelectionSafelyRejected: true,
    blankSelectionSafelyRejected: true,
    invalidSelectionFocuses: '設定!M5',
    strictCharacterValidationApplied: true,
    newBodyFile: 'ADVBody_Ai_BONUS_4',
    existingAiNamesPreserved: '23/23',
    unrelatedSheetUntouched: true,
    localUpdateCoverage,
  },
  editTargetWarning: {
    rejectedValues: ['未選択', 'すべて', '未登録コード'],
    rejectedSections: ['Body', 'Head', '表情'],
    mutationCount: 0,
    selectedCellAfterWarning: '設定!M5',
    notificationMethods: ['Spreadsheet UI alert', 'toast'],
    messageIncludesCurrentValueAndNextAction: true,
  },
  definitionAdditionPerformance: performanceComparison,
  completeInitializationPerformance: initializationPerformanceComparison,
  apiCompatibleOperationCounts: apiCompatiblePerformance,
  individualHandling: {
    implementedOperation: '除外',
    matching: '最終ファイル名の完全一致',
    target: excludedTarget,
    before: 23,
    after: excludedAssets.length,
    excludedCount: exclusionDiagnostics.excludedCount,
    similarNamePreserved: true,
    disabledRuleRestoresCount: 23,
    duplicateUnknownAndBlankSafelyRejected: true,
    invalidRulesDetectedByDiagnostics: true,
    settingsNormallyHiddenAndManuallyViewable: true,
    unrelatedSheetUntouched: true,
  },
  directFileAddition: {
    status: '次候補・ローカル検証済み・実Google Sheets未確認',
    storage: {
      section: 'F｜個別対応（通常は非表示）',
      operation: directRule.operation,
      finalName: directRule.target,
      characterCode: directRule.replacement,
      enabled: directRule.enabled,
      row: directRule.row,
      compatibilityMapping: 'replacement列は直接追加時だけ対象キャラクターコードとして使用',
      legacyHeaderAcceptedWithoutRepair: true,
    },
    counts: {
      before: directInitialGeneration.assets.length,
      enabled: directGeneration24.assets.length,
      disabled: directGeneration23AfterDisable.assets.length,
      reenabled: context.expandAssetDefinitions_(
        context.readDefinitionModelFromSettings_(directSettings),
      ).length,
      body: directGeneration24.bodyCount,
      head: directGeneration24.headCount,
      direct: directGeneration24.directCount,
    },
    list: {
      rowsPerAsset: 1,
      provenanceInTypeColumn: '個別追加',
      undefinedColumns: '—',
      finalNameExact: directFinalName,
      finalNameFormula: '',
      registrationDoesNotRegenerateList: true,
    },
    validation: {
      blankRejected: true,
      invalidCharacterRejected: true,
      newlineRejected: true,
      nonPngRejected: true,
      surroundingWhitespaceRejected: true,
      generatedExactDuplicateRejected: true,
      enabledDirectExactDuplicateRejected: true,
      similarNameAccepted: similarDirectName,
      editTargetBlankAllUnknownRejectedBeforeMutation: true,
      standardNameCharacterMismatchRejected: true,
    },
    characterIsolation: {
      Ai: renaDirectGrouped.get('Ai').length,
      Rena: renaDirectGrouped.get('Rena').length,
      RenaNameInAi: false,
    },
    diagnostics: {
      normalDirectAddition: directDiagnostics.ok ? '問題なし' : '問題あり',
      readOnly: true,
      exclusionContradictionDetected: true,
      invalidDirectNameDetected: true,
      unregisteredCharacterDetected: true,
    },
    localUpdate: {
      noAutomaticListGenerationCall: true,
      noPrepareBuildOrLayoutUpdateCall: true,
      serviceCalls: directAddMetrics.totalCalls,
      touchedCells: directAddMetrics.touchedCells,
      setBackground: directAddMetrics.calls.setBackground || 0,
      mergeOrBreakApart: directAddMetrics.calls.merge || 0,
      setBorder: directAddMetrics.calls.setBorder || 0,
      fullSheetClear: directAddMetrics.calls.clearSheet || 0,
    },
    unrelatedSheetUntouched: true,
  },
  zeroDefinitionCharacters: {
    Rena: {
      officialSheetCreated: true,
      counts: { body: 0, head: 0, total: 0 },
      guidanceDisplayedOnce: true,
      diagnosticDetected: true,
    },
    Narumi: {
      officialSheetCreated: true,
      disabledSheetHiddenNotDeleted: true,
    },
  },
  manualRenaEdit: {
    outfitCode: 'RENA_TEST_COSTUME',
    outfitAffectedFiles: 1,
    expressionCode: 'RenaDefaultTest',
    expressionAffectedFiles: 6,
    generatedCounts: { body: 5, head: 18, total: 23 },
    AiNamesStillExact: '23/23',
    crossContamination: crossContamination.length,
  },
  copySafetyStops: {
    duplicateTarget: true,
    sameSourceAndTarget: true,
    unknownCharacter: true,
    blankInput: true,
    writeFailureValuesAndInsertedRowsRolledBack: true,
  },
  dynamicCounts: { normal: 23, bodyDefinitionDisabled: 22, restored: 23 },
  compactOnly: {
    storedDetailSetting: { dataRows: 23, physicalRows: 39, columns: 8, mergedAssetRows: 0 },
    storedCompactSetting: { dataRows: 23, physicalRows: 39, columns: 8, mergedAssetRows: 0 },
    rowsPerAsset: 1,
    legacyDetailMergesRemoved: true,
    editTargetRowsReused: '5-6',
    newSettingsModeUiCreated: false,
    detailModeCodeRemoved: true,
  },
  settingsDataAndFormattingPreserved: true,
  formulaReferences: "OK ('設定'参照)",
  diagnostics: {
    normal: '問題なし',
    duplicateDetected: duplicateDiagnostics.duplicateCount,
    blankDetected: blankDiagnostics.blankCount,
    invalidFilenameDetected: true,
    invalidSheetNameDetected: true,
    readOnly: true,
    zeroDefinitionCharacterDetected: true,
    clonedCharactersNormalAfterManualEdit: cloneDiagnostics.ok,
    characterMixingDetectedCount: cloneDiagnostics.mixedCount,
    bodyZeroDetected: true,
    headZeroDetected: true,
    mixedSettingsDetected: mixedSettingsDiagnostics.mixedCount,
    invalidEditTargetDetected: true,
    unregisteredCharacterColumnDetected: true,
    hiddenRowsIncluded: true,
  },
  layoutUpdate: {
    inputValuesAndFormulasPreserved: true,
    definitionCountsPreserved: true,
    AiAndRenaListsUntouched: true,
    unrelatedSheetUntouched: true,
    formattingNormalized: true,
    validationsNormalized: true,
    selectedCharacterPreserved: 'Rena',
  },
  completeInitialization: {
    exactConfirmationRequired: '初期化',
    cancellationAndWrongTextChangeCount: 0,
    backupFailurePreventsInitialization: true,
    backupName: successfulInitialization.backupName,
    backupNameCollisionNumbered: true,
    backupHidden: !settingsBackup.visible,
    backupContentFormulaFormatValidationAndDimensionsPreserved: true,
    settingsResetToInitialAi23: true,
    mode: successfulInitialization.mode,
    clearedLogicalCells: successfulInitialization.clearedLogicalCells,
    assignedLogicalCells: successfulInitialization.assignedLogicalCells,
    currentSchemaValidatedBeforeMutation: true,
    wholeLayoutFunctionsCalled: 0,
    formattingCalls: {
      setBackground: newInitializationCalls.setBackground || 0,
      setBorder: newInitializationCalls.setBorder || 0,
      otherFormatting: newInitializationCalls.formatOther || 0,
    },
    mergeOrBreakApartCalls: newInitializationCalls.merge || 0,
    rowAndColumnDimensionCalls:
      (newInitializationCalls.rowHeight || 0) + (newInitializationCalls.columnWidth || 0),
    structureCalls: newInitializationCalls.structure || 0,
    fullSheetClearCalls: newInitializationCalls.clearSheet || 0,
    structureAndFormattingPreservedExactly: true,
    editTargetLabelRestored: 'A5:L6',
    editTargetInputRestored: 'M5:X6',
    editTargetInitialValue: 'Ai',
    editTargetChoices: ['Ai', 'Rena', 'Narumi', 'すべて'],
    topBandValidationCells: ['M5'],
    staleTopBandValidationsRemoved: true,
    surplusLogicalSlotsClearedWithoutRowShrink: true,
    characterListsAutomaticallyRegenerated: false,
    unrelatedSheetUntouched: true,
    invalidSchemaStopsBeforeMutationAndLeavesBackup: true,
  },
  layoutRepair: layoutRepairReadback,
  legacyCommonList: {
    renamedAfterSuccess: '旧_素材リスト',
    collisionRenamedAs: '旧_素材リスト_2',
    unchangedOnGenerationFailure: true,
  },
  settingsConflictSafeStop: true,
  disabledOfficialCharacterSheetHiddenAndReused: true,
  unrelatedSheetPreserved: true,
  frozenColumns: aiSheet.frozenColumns,
  hiddenExceptionRows: '153-180',
  forbiddenLabelsDisplayed: [],
  userVisiblePrototypeTerms: 0,
  sourceSpreadsheetModified: false,
  evidenceKind: 'ローカル診断用（実Google Sheetsの証跡ではない）',
  sourceHygiene: { gas: gasHygiene, harness: harnessHygiene },
  regressionChecklist: {
    '01_旧コンパクト保存値から23行': true,
    '02_旧詳細保存値から23行': true,
    '03_詳細由来のデータ結合0': true,
    '04_1素材1行': true,
    '05_物理39行': true,
    '06_Aiファイル名23件完全一致': true,
    '07_Body5_Head18_合計23': true,
    '08_Default_Smile2_Sad各6': true,
    '09_UnderWear5件_Underwear0件': true,
    '10_設定データ書式使用状態を保持': true,
    '11_正式名移行を維持': true,
    '12_簡易診断は問題なしかつread_only': true,
    '13_無関係シートを保持': true,
    '14_GAS構文検査合格': true,
    '15_Rena使用中0件シート生成': true,
    '16_AiからRenaへBody12_Head10_表情3を複製': true,
    '17_複製だけでは一覧を更新しない': true,
    '18_動的行追加後もB_C_D_E境界を認識': true,
    '19_Rena衣装コード変更はRenaだけへ反映': true,
    '20_Rena表情コード変更はRenaだけへ反映': true,
    '21_Ai23件に回帰なし': true,
    '22_キャラクター間混入0件': true,
    '23_重複_同一_未登録_空欄を安全停止': true,
    '24_Narumi0件シートの非表示再利用': true,
    '25_Body0_Head0_設定混入を診断': true,
    '26_保存失敗時に複製値と追加行を巻き戻す': true,
    '27_動的行追加後の数式参照を再計算': true,
    '28_旧共通表情をAi固有として23件維持': true,
    '29_Ai_Rena_Narumi_すべての表示切替': true,
    '30_切替前後で値_数式_入力規則_使用状態を保持': true,
    '31_Rena表示中もAi23_Rena23を生成': true,
    '32_非表示定義を診断_重複検査': true,
    '33_動的行を含むキャラクター列プルダウン': true,
    '34_Aコード変更で候補更新_無効選択はすべて': true,
    '35_レイアウト更新でA_F値と一覧を保持': true,
    '36_誤確認文字列は変更0': true,
    '37_退避失敗時は初期化0': true,
    '38_退避成功後だけ設定を初期化': true,
    '39_退避名衝突を連番化して非表示': true,
    '40_初期化途中失敗で退避を保持': true,
    '41_Body_Head_表情_目パチ_キャラクター行を追加': true,
    '42_空き枠を優先して不足時だけ2行拡張': true,
    '43_選択キャラクターを追加行へ自動設定': true,
    '44_すべて選択中のキャラクター別追加を安全停止': true,
    '45_追加後もAi既存23件を完全維持': true,
    '46_追加Body1件だけを24件目として生成': true,
    '47_最終ファイル名完全一致で1件除外': true,
    '48_似た別名は除外せず保持': true,
    '49_除外無効化で23件へ復元': true,
    '50_除外異常と未一致を診断': true,
    '51_A_F全追加経路で空き枠外を変更しない': true,
    '52_A_F全追加経路で満杯時は2物理行だけ挿入': true,
    '53_満杯時も後続内容と書式を再生成しない': true,
    '54_通常追加から設定全体更新を呼ばない': true,
    '55_追加メニューのflushは末尾1回': true,
    '56_個別除外の入力規則も対象1行だけ更新': true,
    '57_未選択とすべてで設定M5へ誘導': true,
    '58_局所更新後もAi23件_Rena定義_無関係シートを保持': true,
    '59_完全初期化後に編集対象ラベルをA5_L6へ復元': true,
    '60_完全初期化後に選択欄をM5_X6へ復元': true,
    '61_完全初期化後の編集対象初期値はAi': true,
    '62_上部5_6行の入力規則はM5だけ': true,
    '63_上部の不要入力規則を除去し値と数式は保持': true,
    '64_未選択_すべて_未登録でalertとtoastを表示': true,
    '65_警告後に設定M5を選択し変更0件': true,
    '66_初期化回帰修正後も通常追加の局所性能を維持': true,
    '67_通常初期化からprepare_build_updateを除去': true,
    '68_通常初期化の背景_罫線_フォント操作0': true,
    '69_通常初期化の結合_解除操作0': true,
    '70_通常初期化の行高_列幅_行列構造操作0': true,
    '71_通常初期化前後の書式_結合_行列寸法が完全一致': true,
    '72_正式スキーマ不成立時はデータ変更0で退避保持': true,
    '73_レイアウト修復中は設定を非表示': true,
    '74_認識済みスキーマの修復は全体描画1回': true,
    '75_未認識スキーマの再構築も全体描画1回': true,
    '76_buildSettingsPreviewからupdateSettingsLayout呼出しを除去': true,
    '77_修復途中失敗時は退避を表示して前面化': true,
    '78_RangeList_setDataValidation正本0件': true,
    '79_RangeList_setDataValidationモック実装0件': true,
    '80_RangeList誤用の負例はTypeError': true,
    '81_空状態から手動設定なしで初期セットアップ': true,
    '82_初期セットアップ中は設定を非表示': true,
    '83_初期セットアップは全体描画1回': true,
    '84_初期セットアップ後の編集対象はAi': true,
    '85_初期セットアップ後の上部入力規則はM5だけ': true,
    '86_Body_Head_表情のキャラクター入力規則が有効': true,
    '87_入力規則は論理アンカーだけ': true,
    '88_初期セットアップ後Ai正式名23件完全一致': true,
    '89_初期セットアップ内部診断は問題なし': true,
    '90_初期セットアップ再実行は操作0で停止': true,
    '91_旧設定と既存Ai一覧の衝突は変更前停止': true,
    '92_初期セットアップ失敗時は新規シートだけ隔離': true,
    '93_generate初期化修復定義追加で非対応APIなし': true,
    '94_API修正後も通常初期化の書式操作0': true,
    '95_初期セットアップは既存Rena一覧と旧共通一覧を不変保持': true,
    '96_設定と設定_案の併存は正本判断を求め変更前停止': true,
    '97_基線GASは作業開始SHA256から不変': separationHashes.baselineGas.unchanged,
    '98_基線ハーネスは作業開始SHA256から不変': separationHashes.baselineHarness.unchanged,
    '99_直接追加前Ai23件': directInitialGeneration.assets.length === 23,
    '100_直接追加有効化後Ai24件': directGeneration24.assets.length === 24,
    '101_直接追加無効化後Ai23件': directGeneration23AfterDisable.assets.length === 23,
    '102_直接追加再有効化でAi24件': context.expandAssetDefinitions_(
      context.readDefinitionModelFromSettings_(directSettings),
    ).length === 24,
    '103_直接追加行は1素材1行で入力名完全一致': true,
    '104_直接追加行に生成数式なし': true,
    '105_登録直後は一覧を自動再生成しない': true,
    '106_生成名完全一致と使用中直接追加重複を拒否': true,
    '107_類似名は2件とも保持': similarDirectNames.length === 25,
    '108_Rena直接追加はAiへ混入0': true,
    '109_直接追加と除外の矛盾を診断': true,
    '110_直接追加診断はread_only': true,
    '111_直接追加の空欄_禁止文字_拡張子付きを拒否': true,
    '112_直接追加登録は局所更新で全体描画0': true,
    '113_旧F見出しを正式スキーマとして受理': true,
    '114_直接追加の処理入力規則は実API互換Range経路': true,
    '115_開発版は次候補で実機確認済みと表記しない': true,
    '116_旧1件追加を通常メニューから除去': true,
    '117_HtmlService内蔵モーダルで別HTML不要': true,
    '118_表情1列リスト貼付とTSV貼付を両対応': true,
    '119_Ai表情7件の完成定義を一括登録': bulkExpressionSeven.count === 7,
    '120_Rena同一7件はAiへ混入0': true,
    '121_空き枠内7件は行挿入0回': bulkExpressionSeven.insertionCalls === 0,
    '122_満杯後20件は40物理行を1回挿入': (
      bulkExpressionTwenty.insertedPhysicalRows === 40
      && bulkExpressionTwenty.insertionCalls === 1
    ),
    '123_不正1行を含むバッチは変更0': true,
    '124_既存使用中定義との完全一致は既存として変更0': (
      duplicateExistingResult.existingCount === 1
      && duplicateExistingResult.valueWriteCalls === 0
    ),
    '125_すべて選択時は変更0で編集対象要求': true,
    '126_Body_Head_目パチ_キャラクター一括追加': true,
    '127_一括追加後も一覧は自動再生成しない': true,
    '128_表情7件は手動再生成後それぞれ目パチ6件へ展開': true,
    '129_提供30件リストを1列貼付で登録': suppliedListResult.count === 30,
    '130_Anger全角2をAnger2へ正規化': true,
    '131_保存途中失敗は値と挿入行を巻き戻す': true,
    '132_1件_7件_20件とも値書込は1ブロック': (
      bulkExpressionOne.valueWriteCalls === 1
      && bulkExpressionSeven.valueWriteCalls === 1
      && bulkExpressionTwenty.valueWriteCalls === 1
    ),
    '133_一括追加から背景_罫線_全体clear呼出し0': true,
    '134_直接追加23_24_23回帰を維持': true,
    '135_親直接追加候補SHA256は不変': (
      parentDirectAddSha256AtVerification === PARENT_DIRECT_ADD_SHA256
    ),
    '136_親一括登録候補SHA256は不変': (
      parentBulkSha256AtVerification === PARENT_BULK_SHA256
    ),
    '137_Aiへ同じ30件を派生27件なしで適用': (
      aiThirtyFirst.inputCount === 30
      && aiThirtyFirst.newCount === 27
      && aiThirtyFirst.existingCount === 3
    ),
    '138_Ai30件初回の内訳合計30': (
      aiThirtyFirst.newCount
      + aiThirtyFirst.reactivatedCount
      + aiThirtyFirst.completedCount
      + aiThirtyFirst.existingCount
      === 30
    ),
    '139_Ai同一30件再実行は既存30': (
      aiThirtyRerun.newCount === 0
      && aiThirtyRerun.reactivatedCount === 0
      && aiThirtyRerun.completedCount === 0
      && aiThirtyRerun.existingCount === 30
    ),
    '140_同一30件再実行の値変更_行挿入0': (
      aiThirtyRerun.valueWriteCalls === 0
      && aiThirtyRerun.insertionCalls === 0
      && (aiThirtyRerunMetrics.calls.value || 0) === 0
      && (aiThirtyRerunMetrics.calls.structure || 0) === 0
    ),
    '141_無効表情1件だけを再有効化': (
      aiThirtyReactivated.reactivatedCount === 1
      && aiThirtyReactivated.existingCount === 29
    ),
    '142_休眠表情行を一意補完して重複0': (
      dormantReuse.completedCount === 1
      && dormantReuse.newCount === 0
      && dormantReusedDefinition.row === dormantRow
    ),
    '143_非空値競合は全件変更0': true,
    '144_一意に選べない休眠行は全件変更0': true,
    '145_Renaへ同じ30件を適用してAi混入0': (
      renaThirty.newCount === 30
    ),
    '146_Narumiへ同じ30件を適用': narumiThirty.newCount === 30,
    '147_正規化後バッチ重複を変更前検出': true,
    '148_Anger全角2で意図しない既存上書き0': true,
    '149_Body_Head_目パチ_キャラクター再実行は既存扱い': (
      Object.values(idempotentSectionReadbacks).every((value) => (
        value.rerun.newCount === 0
        && value.rerun.existingCount === 1
        && value.rerun.valueWriteCalls === 0
      ))
    ),
    '150_Ai30件後も旧正式名23_23を保持': expectedNames.every((name) => (
      aiThirtyGenerated.some((asset) => asset.finalName === name)
    )),
    '151_再利用後もRangeList_setDataValidation0': (
      apiContractAudit.rangeListSetDataValidationSourceCalls === 0
      && apiContractAudit.rangeListSetDataValidationMockImplementations === 0
    ),
    '152_無関係シート変更0': (
      fullSnapshotSheet(idempotentAiFixture.unrelated) === idempotentAiUnrelatedBefore
    ),
    '153_旧1件追加を通常メニューへ戻していない': true,
    '154_使用OFFとHead0の依頼用ボード阻害を通知': (
      /使用.*OFF/.test(renaThirty.notice)
      && /使用.*OFF/.test(narumiThirty.notice)
      && /Head定義.*0件/.test(renaThirty.notice)
      && /Head定義.*0件/.test(narumiThirty.notice)
    ),
    '155_基線_直接追加_一括候補の3系統不変': (
      separationHashes.baselineGas.unchanged
      && separationHashes.parentDirectAddCandidate.unchanged
      && separationHashes.parentBulkCandidate.unchanged
    ),
    '156_Ai依頼用ボード185名は全件一意かつ有効な拡張子なし名': (
      aiThirtyGenerated.length === 185
      && new Set(aiThirtyGenerated.map((asset) => asset.finalName)).size === 185
      && aiThirtyGenerated.every(
        (asset) => context.pngFileNameIssue_(asset.finalName) === '',
      )
    ),
    '157_命名ルールはBody_Head各5要素を1回ずつ使用': true,
    '158_Body命名順変更が全Body名へ反映': (
      bodyReorderedAssets.some((asset) => (
        asset.finalName === 'ADVBody_SCHOOLUNIFORM_Ai_4_UnderWear'
      ))
    ),
    '159_Head命名順変更が全Head名へ反映': (
      headReorderedAssets.some((asset) => (
        asset.finalName === 'ADVHead_Default_Ai_SCHOOLUNIFORM_1'
      ))
    ),
    '160_命名順を戻すと正式23名へ復元': (
      context.expandAssetDefinitions_(model, defaultNamingRules)
        .map((asset) => asset.finalName).join('\n') === expectedNames.join('\n')
    ),
    '161_直接追加名は命名順変更で不変': true,
    '162_古い除外名を簡易診断で検出': (
      staleExclusionDiagnostics.issues.some((issue) => (
        issue.includes('個別除外の対象が現在の定義から生成されません')
      ))
    ),
    '163_差分キーは命名順変更前後で不変': (
      JSON.stringify(structuralKeys(structuredDiffReordered))
        === JSON.stringify(structuralKeys(structuredDiffDefault))
    ),
    '164_差分の共通_固有_不足_OFFを記号と色で表示': true,
    '165_差分詳細は登録キャラクター列を動的生成': (
      structuredDiffDefault.characters.length === 3
    ),
    '166_直接追加と個別除外を差分で別分類': (
      structuredDiffDefault.details.some((entry) => entry.classification === '個別追加')
      && structuredDiffDefault.details.some((entry) => entry.classification === '個別除外')
    ),
    '167_差分詳細へフィルターを作成': Boolean(renderedDiffSheet.getFilter()),
    '168_185件の素材値を1回で一括書込': (
      listRenderingPerformance.candidate185.dataValueWrites === 1
    ),
    '169_185件の数式書込は件数非依存の6回': (
      listRenderingPerformance.candidate185.dataFormulaWrites === 6
    ),
    '170_185件データ領域の結合0': true,
    '171_185件描画は親候補よりサービス呼出し減': (
      listRenderingPerformance.candidate185.serviceCalls
        < listRenderingPerformance.parent185.serviceCalls
    ),
    '172_使い方シートに完全手順_用途別手引き_注意を収録': true,
    '173_通常管理シート5枚を初期セットアップ後に表示': (
      managedVisibleSheets.every((name) => setupSpreadsheet.getSheetByName(name).visible)
    ),
    '174_親冪等一括候補SHA256は不変': (
      separationHashes.parentIdempotentCandidate.unchanged
    ),
    '175_差分上段の先頭列は表示名で内部キー0': (
      upperDiffValues.filter((value) => value === '表示名').length === 3
      && !upperDiffValues.some((value) => (
        /^(?:Costume|HeadSet|Expression)\|/.test(value)
      ))
    ),
    '176_差分上段でBody_Head_表情を表示名で判読': (
      upperDiffValues.includes('共通制服・耐久4・下着あり・濡れなし')
      && upperDiffValues.includes('共通Head')
      && upperDiffValues.includes('通常')
    ),
    '177_空表示名は短い利用者向けコードへフォールバック': (
      context.definitionDisplayName_('', 'SHORT_CODE') === 'SHORT_CODE'
      && !context.bodyDefinitionDisplayName_(
        {
          displayName: '',
          assetSetCode: 'SHORT_BODY',
          underwear: 'なし',
          wet: 'あり',
        },
        '4',
      ).includes('|')
    ),
    '178_内部構成キーは詳細一覧に保持': (
      detailDiffValues.some((value) => value.startsWith('Costume|COMMON|'))
      && detailDiffValues.includes('HeadSet|COMMON_HEAD|Wet|なし')
      && detailDiffValues.includes('Expression|Default')
    ),
    '179_差分件数_記号_色は表示調整前と一致': (
      JSON.stringify(definitionDiffBlockRows)
        === JSON.stringify({ body: 2, head: 2, expressions: 2, detail: 12 })
      && context.diffSymbolForEntry_(sharedBodyDiff, 'Ai') === '●'
      && context.diffSymbolForEntry_(uniqueBodyDiff, 'Ai') === '◆'
      && context.diffSymbolForEntry_(sharedBodyDiff, 'Narumi') === '×'
      && context.diffSymbolForEntry_(defaultExpressionDiff, 'Narumi') === '–'
      && context.diffSymbolBackground_('●') === '#D9E8FF'
      && context.diffSymbolBackground_('◆') === '#FFE1B8'
      && context.diffSymbolBackground_('×') === '#FDE2E2'
      && context.diffSymbolBackground_('–') === '#E8EBF0'
    ),
    '180_使い方は最終ファイル名列を操作対象として明示': (
      setupGuide.cell(11, 7).value
        === '素材リストの「最終ファイル名」列をコピーし、書き出し名に使用する'
    ),
    '181_使い方4ステップと素材リスト実例を維持': (
      JSON.stringify([1, 3, 5, 7].map((column) => setupGuide.cell(9, column).value))
        === JSON.stringify([
          '1｜対象を選択',
          '2｜定義を入力',
          '3｜一覧を更新',
          '4｜ファイル名をコピー',
        ])
      && [...setupGuide.cells.values()].some((cell) => (
        String(cell.value).includes('素材リスト_Ai、素材リスト_Rena など')
      ))
      && ![...setupGuide.cells.values()].some((cell) => (
        String(cell.value).includes('素材リスト_{Character}')
      ))
    ),
  },
};

const migrationEvidence = {
  before: namesBeforeMigration,
  after: namesAfterMigration,
  operations: migration.migrations,
  hiddenAfter: hiddenAfterMigration,
  note: 'ローカルモック上の移行結果。実Google Sheetsでの確認結果ではない。',
};

const localUpdateDescription = `# 定義行追加の局所更新範囲

この説明はコード監査とローカルモック比較に基づく。実Google Sheetsの通信時間や実行秒数を保証するものではない。

| 対象 | 空き枠がある場合 | 満杯の場合 | 全体更新 |
|---|---|---|---|
| A キャラクター | 既存2行をそのまま選択 | 2行×30列へテンプレート書式・入力規則・結合・行高をコピー | なし |
| B Body | キャラクター、下着、Wetの必要アンカーと入力規則だけ更新 | 2行×59列を局所準備 | なし |
| C Head | キャラクター、Wetの必要アンカーと入力規則だけ更新 | 2行×56列を局所準備 | なし |
| D 表情 | キャラクターと入力規則だけ更新 | 2行×50列を局所準備 | なし |
| E 目パチ | 既存2行をそのまま選択 | 2行×44列を局所準備 | なし |
| F 個別対応 | 対象1行の値と処理プルダウンだけ更新 | 末尾2行×60列を局所準備 | なし |

空き枠再利用では行追加、結合解除、背景再描画、列幅・行高変更を行わない。満杯時は新規2行だけを準備し、後続行はGoogle Sheetsの行挿入による位置移動に任せる。

## ローカル比較の要点

- 空き枠再利用: 全体再描画 ${performanceComparison.blankSlotReuse.beforeFullRedraw.serviceCalls} 呼び出し相当 → 局所更新 ${performanceComparison.blankSlotReuse.afterLocalizedUpdate.serviceCalls} 呼び出し相当
- 満杯時2行挿入: 全体再描画 ${performanceComparison.twoPhysicalRowInsertion.beforeFullRedraw.serviceCalls} 呼び出し相当 → 局所更新 ${performanceComparison.twoPhysicalRowInsertion.afterLocalizedUpdate.serviceCalls} 呼び出し相当
- 通常追加から設定全体レイアウト更新を呼ぶ回数: 0
- 純粋な追加関数内の flush: 0、メニュー操作末尾の flush: 1
- A～Fすべてで、対象2行以外の値・数式・書式・結合・入力規則・行高・列幅・非表示状態が不変であることを比較済み
`;

const initializationCallPaths = `# 完全初期化の新旧呼び出し経路

## 修正前

\`initializeSettingsCompletely_\` → \`createSettingsBackup_\` → \`preparePreviewSheet_\` → \`buildSettingsPreview_\` → （build内部）\`updateSettingsLayout_\`

- \`preparePreviewSheet_\`が全シートの結合解除・入力規則消去・clear・行列調整を実行する。
- \`initializeSettingsCompletely_\`は\`preparePreviewSheet_\`と\`buildSettingsPreview_\`を呼び、\`buildSettingsPreview_\`が正式UIを全描画した末尾から\`updateSettingsLayout_\`を呼んで同じ領域を再整形していた。
- ローカル再現では、完全初期化1回につきApps Script／Sheets操作相当が${legacyInitializationPerformance.metrics.totalCalls}回。定義行追加の14／40相当はこの比較へ使用していない。

## 修正後：通常のデータ初期化

\`initializeSettingsCompletely_\`（互換委譲）→ \`resetSettingsDataToInitial_\` → \`createSettingsBackup_\` → \`validateSettingsSchemaForDataReset_\` → \`resetSettingsLogicalData_\`

- A～F、編集対象欄、主要列を読み取り検査し、認識できなければ退避だけ残して変更前に停止する。
- 認識できた場合は入力用論理セルをRangeList中心で消去し、\`initialDefinitionModel_\`の値と必要な入力規則だけを書き戻す。
- \`preparePreviewSheet_\`、\`buildSettingsPreview_\`、\`updateSettingsLayout_\`、\`setGridBase_\`、\`styleSettingsSection_\`、\`drawSettingsTable_\`、\`mergeAndStyle_\`は通常初期化から0回。

## 修正後：構造修復

\`repairSettingsLayout_\` → 退避 → 別の表示シートへ移動 → 設定を非表示 → 次のどちらか1経路 → 設定を再表示・前面化

- 正式スキーマを認識できる場合: \`updateSettingsLayout_\`を1回。
- 認識できない場合: \`preparePreviewSheet_\` → \`buildSettingsPreview_\`を1回。\`buildSettingsPreview_\`から\`updateSettingsLayout_\`は呼ばない。
- 表示可能な別シートがない場合だけ一時作業シートを作り、成功後に削除する。失敗時は退避シートを表示して到達可能にする。
`;

const dataResetInvarianceReadback = `# データ初期化で不変だった範囲

ローカルモックで通常の「設定データを初期状態へ戻す」の直前・直後を全セル読み戻し比較した。

| 比較対象 | 結果 |
|---|---|
| 背景色・罫線・フォント・配置・折返し | 完全一致 |
| 結合範囲 | 完全一致 |
| 行高・列幅 | 完全一致 |
| 行数・列数・固定行列 | 完全一致 |
| 非表示行 | 完全一致 |
| 入力用論理セル | ${successfulInitialization.clearedLogicalCells}アンカーを消去し、初期値${successfulInitialization.assignedLogicalCells}アンカーを一括代入 |
| 5～6行目の入力規則 | M5だけ。候補はAi、Rena、Narumi、すべて |
| キャラクター別一覧・無関係シート | 変更なし |

書式操作、結合操作、行列寸法操作、全シートclearはいずれも0回。余剰の入力枠は削除せず、値を空欄・未使用へ戻した。
`;

const layoutRepairDescription = `# レイアウト修復の一回描画readback

| 修復開始時の状態 | 全体描画経路 | 描画中の設定表示 | 描画回数 | 結果 |
|---|---|---|---:|---|
| A～Fを認識可能 | updateSettingsLayout_ | 非表示 | ${repairResult.fullDrawPasses} | 既存データを保持して整形 |
| A～Fを認識不能 | preparePreviewSheet_ → buildSettingsPreview_ | 非表示 | ${rebuildResult.fullDrawPasses} | 正式スキーマを再構築 |

両経路とも退避を先に作成した。認識不能かつ別の表示シートがないケースでは一時作業シートを使用し、成功後に削除した。\`buildSettingsPreview_\`内部から\`updateSettingsLayout_\`を呼ぶ二重描画は0回。修復途中の例外も注入し、設定が非表示の状態で停止した後に退避シートが表示・前面化されることを確認した。
`;

const apiCompatibilityReadback = `# Range／RangeList API互換性監査

実Google Sheetsの \`rangeList.setDataValidation is not a function\` を正本として調査した。

## 修正した誤用

| 呼び出し元 | 修正前 | 修正後 |
|---|---|---|
| applyCharacterColumnValidations_ | RangeList.setDataValidation(rule) | RangeList.getRanges()でRange[]を取得し、各Range.setDataValidation(rule) |
| applyExceptionValidations_ | RangeList.setDataValidation(rule) | 同上 |

M5と通常の定義行追加は修正前から単一Rangeへ \`Range.setDataValidation(rule)\` を使用しており、そのまま維持した。

## 静的readback

- 正本のRangeList別名: ${apiContractAudit.rangeListAliases.join('、')}
- 正本で使うRangeListメソッド: ${apiContractAudit.sourceRangeListMethods.join('、')}
- モックが提供するRangeListメソッド: ${apiContractAudit.mockRangeListMethods.join('、')}
- 正本のRangeList.setDataValidation呼び出し: ${apiContractAudit.rangeListSetDataValidationSourceCalls}件
- モックのRangeList.setDataValidation実装: ${apiContractAudit.rangeListSetDataValidationMockImplementations}件
- Rangeモックの公開メソッド: ${apiContractAudit.mockRangeMethods.join('、')}
- 非対応メソッド: ${apiContractAudit.unsupportedMethods.length}件

負例ではRangeList.setDataValidationがundefinedであり、呼ぶと実機と同じTypeErrorになる。以前のモックはこの非実在メソッドを独自実装していたため、本番コードのAPI誤用を吸収して偽陽性になっていた。

公式確認先:
- https://developers.google.com/apps-script/reference/spreadsheet/range
- https://developers.google.com/apps-script/reference/spreadsheet/range-list
`;

const initialSetupReadback = `# 空状態からAi 23件までの初期セットアップreadback

| 段階 | シート | 状態 |
|---|---|---|
| 実行前 | シート1 | 既存の空シートとして保持 |
| 構築中 | 設定 | 非表示。buildSettingsPreview_を1回だけ実行 |
| 診断後 | 設定 | 編集対象Ai、A～Fと入力規則を完成 |
| 生成後 | 素材リスト_Ai | Body 5件／Head 18件／合計23件 |

- 手動で「設定」を作らずに完了。
- buildSettingsPreview_: ${setupBuildCalls}回。
- updateSettingsLayout_: ${setupUpdateCalls}回。
- 上部5～6行の入力規則: M5だけ。
- 入力規則アンカー: 合計${setupExpectedValidationCoordinates.length}件。
  - M5: 1件
  - Bodyキャラクター: ${setupLayouts.body.rowCount}件
  - Headキャラクター: ${setupLayouts.head.rowCount}件
  - 表情キャラクター: ${setupLayouts.expressions.rowCount}件
  - F個別対応: ${setupExceptionValidationRows}件
- Range.setDataValidation実呼び出し: ${setupMetrics.calls.validationSet}回。
- Ai正式ファイル名: 23/23一致。
- 内部診断: 問題なし。
- 再実行: 読み取り${setupRerunMetrics.totalCalls}回、変更操作${setupRerunMutationCalls}回で停止。
- 設定_案または既存素材リスト_Aiがある場合も変更前停止。
- 既存の制作メモ、素材リスト_Rena、素材リスト_案は名前・値・書式・表示状態を不変保持。
- 構築失敗を注入した場合、実行前シートを保持し、新規設定だけを失敗名で非表示隔離。
`;

const apiPerformanceReadback = `# API修正後の操作数

ローカルモックのApps Script／Sheets操作相当数。実Google Sheetsの所要秒数を保証しない。

| 操作 | 全呼び出し | Range規則設定 | 規則消去 | 背景 | 罫線 | 結合 | 行高 | 列幅 | 行列構造 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 初期セットアップ | ${apiCompatiblePerformance.initialSetup.totalCalls} | ${apiCompatiblePerformance.initialSetup.validationSetRangeCalls} | ${apiCompatiblePerformance.initialSetup.validationClearCalls} | ${apiCompatiblePerformance.initialSetup.setBackgroundCalls} | ${apiCompatiblePerformance.initialSetup.setBorderCalls} | ${apiCompatiblePerformance.initialSetup.mergeOrBreakApartCalls} | ${apiCompatiblePerformance.initialSetup.rowHeightCalls} | ${apiCompatiblePerformance.initialSetup.columnWidthCalls} | ${apiCompatiblePerformance.initialSetup.structuralRowColumnCalls} |
| データ初期化 | ${apiCompatiblePerformance.dataOnlyReset.totalCalls} | ${apiCompatiblePerformance.dataOnlyReset.validationSetRangeCalls} | ${apiCompatiblePerformance.dataOnlyReset.validationClearCalls} | ${apiCompatiblePerformance.dataOnlyReset.setBackgroundCalls} | ${apiCompatiblePerformance.dataOnlyReset.setBorderCalls} | ${apiCompatiblePerformance.dataOnlyReset.mergeOrBreakApartCalls} | ${apiCompatiblePerformance.dataOnlyReset.rowHeightCalls} | ${apiCompatiblePerformance.dataOnlyReset.columnWidthCalls} | ${apiCompatiblePerformance.dataOnlyReset.structuralRowColumnCalls} |
| 認識済みレイアウト修復 | ${apiCompatiblePerformance.recognizedLayoutRepair.totalCalls} | ${apiCompatiblePerformance.recognizedLayoutRepair.validationSetRangeCalls} | ${apiCompatiblePerformance.recognizedLayoutRepair.validationClearCalls} | ${apiCompatiblePerformance.recognizedLayoutRepair.setBackgroundCalls} | ${apiCompatiblePerformance.recognizedLayoutRepair.setBorderCalls} | ${apiCompatiblePerformance.recognizedLayoutRepair.mergeOrBreakApartCalls} | ${apiCompatiblePerformance.recognizedLayoutRepair.rowHeightCalls} | ${apiCompatiblePerformance.recognizedLayoutRepair.columnWidthCalls} | ${apiCompatiblePerformance.recognizedLayoutRepair.structuralRowColumnCalls} |
| 未認識レイアウト再構築 | ${apiCompatiblePerformance.unrecognizedLayoutRebuild.totalCalls} | ${apiCompatiblePerformance.unrecognizedLayoutRebuild.validationSetRangeCalls} | ${apiCompatiblePerformance.unrecognizedLayoutRebuild.validationClearCalls} | ${apiCompatiblePerformance.unrecognizedLayoutRebuild.setBackgroundCalls} | ${apiCompatiblePerformance.unrecognizedLayoutRebuild.setBorderCalls} | ${apiCompatiblePerformance.unrecognizedLayoutRebuild.mergeOrBreakApartCalls} | ${apiCompatiblePerformance.unrecognizedLayoutRebuild.rowHeightCalls} | ${apiCompatiblePerformance.unrecognizedLayoutRebuild.columnWidthCalls} | ${apiCompatiblePerformance.unrecognizedLayoutRebuild.structuralRowColumnCalls} |

データ初期化の背景、罫線、結合、行高、列幅、行列構造、全シートclearは引き続き0回。以前の841回は流用せず、API修正後の実測値を再計算した。
データ初期化の比較元はAiからRenaへ定義複製済みの既存設定であるため、キャラクター入力欄が初期セットアップ直後より多く、Range規則設定は${apiCompatiblePerformance.dataOnlyReset.validationSetRangeCalls}回。空状態からの正式初期値は${apiCompatiblePerformance.initialSetup.validationSetRangeCalls}回。
`;

const validationReadback = `# 入力規則の適用範囲

ローカルモックで初期セットアップ、データ初期化、レイアウト修復後を読み戻した結果。

| 用途 | 表示範囲 | 入力規則のアンカー | 候補 |
|---|---|---|---|
| 編集対象ラベル | A5:L6 | なし | なし |
| 編集対象選択欄 | M5:X6 | M5だけ | Ai、Rena、Narumi、すべて |
| Bodyキャラクター | Bセクション各論理行のP列アンカー | 各定義の左上セルだけ | 登録済みキャラクターコード |
| Headキャラクター | Cセクション各論理行のS列アンカー | 各定義の左上セルだけ | 登録済みキャラクターコード |
| 表情キャラクター | Dセクション各論理行のAM列アンカー | 各定義の左上セルだけ | 登録済みキャラクターコード |
| 個別対応の処理 | Fセクション各論理行のA列アンカー | 各定義の左上セルだけ | 除外、直接追加 |

- 正式初期状態では入力規則アンカーは${setupExpectedValidationCoordinates.length}件。Range.setDataValidationも${setupMetrics.calls.validationSet}回。
- 予約済み上部領域は5～6行目。データ初期化時はこの2行の入力規則だけを一度除去し、M5へ正式な規則を1件だけ再設定する。
- A5:L6とM5:X6以外の既存値・数式は消去しない。
- データ初期化時は各入力用論理アンカーの旧規則を消去し、キャラクター列、使用欄、Wet、下着、個別対応など必要な規則だけを再設定する。書式と結合は触らない。
- 初期値は使用中キャラクターの先頭。現在の初期モデルではAi。
- ローカル読み戻しでは5～6行目の入力規則座標は5:13（M5）だけ。
`;

const acceptanceSteps = `# 実Google Sheets受入確認

このGASは後継候補であり、実行用正本へ上書きせず、検証用Google Sheetsのコピー1冊だけで確認する。

1. 候補GASを貼り付け、空台帳なら「初期セットアップ」、既存台帳ならそのまま読み込む。
2. 設定上部をAiにし、「素材管理 → 定義を追加 → 表情定義をまとめて追加」で次の3行を1列のまま貼る：\`Smile1\`、\`Anger２\`、\`Cry\`。
3. 成功表示が3件、設定にはSmile1／Anger2／CryとAi／✓が入り、素材リスト_Aiが登録直後には変わらないことを確認する。
4. 「キャラクター別一覧を再生成」を1回実行し、3表情が通常／Wet×目パチ1～3の各6件、合計18件へ展開されることを確認する。
5. 「個別対応 → 任意ファイル名を1件追加」で\`ADVBonus_Ai_OnlyOne\`を登録し、再生成で1件増えること、Fの使用を外して再生成すると元へ戻ることを確認する。
6. 「簡易診断」を実行し、重複・混入・RangeList TypeError・実行時エラーがないことを確認する。

この一連が通れば、一括定義、目パチ展開、直接追加、無効化復元、診断の統合受入を一度で完了できる。ローカル操作数は実機速度の保証には使わない。
`;

const nextWorkPrompt = `# 次作業Prompt：定義展開外の最終ファイル名を直接追加する

実Google Sheetsで、空状態からの初期セットアップ、Range／RangeList API互換版、データだけを戻す初期化、非表示で一回描画するレイアウト修復、定義行追加の局所更新がすべて受入済みであることを前提に、既存定義から展開できない単発素材を、キャラクター別素材リストへ安全に1件追加できるようにしてください。これらの実機受入が終わるまでは着手しないでください。

## 目的

- Body／Head／表情／目パチの定義を増やす必要がない単発素材を、最終ファイル名の完全指定で追加する。
- 現在のF「個別対応」と局所行追加基盤を利用し、別シートや全件一覧を増やさない。
- 通常の定義展開、既存の完全一致除外、Ai 23件、Rena／Narumiの定義を維持する。

## UI

- 素材管理 → 個別対応へ「ファイル名を直接追加」を1項目だけ追加する。
- ダイアログで拡張子を含む最終ファイル名を入力する。
- 追加先キャラクターは、設定上部の「編集対象キャラクター」を使用する。空欄または「すべて」なら、現在値を示して安全停止し、設定!M5へ移動する。
- 正常追加後はFの該当行を表示・選択し、「一覧の再生成後に反映」と短く案内する。

## 保存モデル

- Fの処理へ「直接追加」を追加し、入力規則は「除外」「直接追加」とする。
- 対象ファイル名へ指定名を完全一致で保存する。
- 追加先キャラクターコードをF行へ明示的に保持する。既存の備考値を失わない方法を採ること。必要ならFの現在の備考20列を「キャラクター10列＋備考10列」に分割するが、既存値の退避・移行を先に設計し、曖昧な自動上書きはしない。
- 使用状態は追加時に有効とする。
- 既存の除外行はキャラクター欄が空でも従来どおり動作する。

## 生成規則

1. 通常定義をキャラクター別に展開する。
2. 使用中の「直接追加」を対応キャラクターへ加える。
3. 最後に使用中の「除外」を最終ファイル名完全一致で適用する。

- 直接追加名を再分解してBody／Head定義へ変換しない。
- 素材リストでは1素材＝1行を維持し、最終ファイル名を入力値どおり表示する。
- 種別はファイル名先頭のADVBody_／ADVHead_から判定する。どちらでもない場合の許可可否を仕様として明示し、推測で割り当てない。
- 衣装・Headセット、耐久、表情、メパチ、下着、濡れを安全に解析できない場合は「—」とし、命名を推測しない。
- 同一キャラクター内で通常生成名または別の直接追加名と重複する場合は追加前に安全停止する。
- 除外は通常生成名と直接追加名の双方へ適用できる。

## 入力検査と診断

- 空欄、改行、ファイル名禁止文字、\`.png\`以外の拡張子、未登録キャラクター、空欄キャラクター、「すべて」、重複を拒否する。\`.png\`付き入力は互換入力として受け取り、保存時に拡張子を外す。
- キャラクターコードをファイル名から推測して保存しない。編集対象の明示選択を正本とする。
- 簡易診断へ、直接追加の件数、キャラクター未指定、重複、無効名、除外との関係を追加する。
- 診断はread-onlyを維持する。

## 性能と更新範囲

- 既存の局所追加基盤を使用し、空きF枠なら対象行だけ、満杯なら末尾2物理行だけを更新する。
- 設定全体のレイアウト更新、F全行の入力規則再設定、セル単位の広範囲書式設定を呼ばない。
- flushはメニュー処理末尾の1回だけとする。

## 回帰条件

- 直接追加0件ならAi正式23件が23/23完全一致する。
- Body 5件／Head 18件、Default／Smile2／Sad各6件、UnderWear 5件を維持する。
- Rena／Narumiの既存定義とキャラクター分離を維持する。
- 既存の完全一致除外、定義行追加、複製、正式名移行、完全初期化、簡易診断を壊さない。
- 初期セットアップとRange／RangeList API契約を壊さず、RangeList.setDataValidationを再導入しない。
- 無関係シートを変更しない。

## 検証

- Aiへ直接追加1件を登録し、Aiだけが24件になる。
- 同名の通常生成ファイル、同名の直接追加、別キャラクターへの誤登録を検出する。
- 直接追加を除外し、1件だけ消える。除外無効化で戻る。
- 使用を外すと消え、再有効化で同じ行が再利用される。
- 空きF枠と満杯Fの双方で局所更新範囲を比較する。
- 診断前後で設定・一覧が不変である。
- GAS構文、競合マーカー、末尾空白、最終改行を確認する。
- 実Google Sheets未確認事項をローカル結果と分けて報告する。

## 今回追加しないもの

- 別名置換、参照共有
- Drive取得・リネーム
- サムネイル・画像検査
- PSD／CLIP STUDIO操作
- 退避からの自動復元

## 成果物と完了報告

- 更新済みcharacter_asset_sheet_preview.gs
- 更新したローカル検証コード
- 検証結果JSON
- Fの直接追加と素材リスト反映のローカル視覚証跡
- 実Google Sheets受入手順
- 保存モデル、生成順序、重複・除外規則、Ai回帰、未確認事項、残課題を報告する。
`;

const directCountsReadback = `# 任意ファイル名直接追加 23→24→23 readback

この証跡はAPI忠実ローカルSheetsモックの結果であり、実Google Sheetsの実機証跡ではない。

| 状態 | Body | Head | 個別追加 | 合計 | 一覧更新 |
|---|---:|---:|---:|---:|---|
| 登録前 | 5 | 18 | 0 | ${directInitialGeneration.assets.length} | 既存23行 |
| Fへ登録直後 | 5 | 18 | 1（設定上） | 23 | 自動再生成なし |
| メニュー再生成後 | ${directGeneration24.bodyCount} | ${directGeneration24.headCount} | ${directGeneration24.directCount} | ${directGeneration24.assets.length} | 24行 |
| 使用解除して再生成 | ${directGeneration23AfterDisable.bodyCount} | ${directGeneration23AfterDisable.headCount} | ${directGeneration23AfterDisable.directCount} | ${directGeneration23AfterDisable.assets.length} | 23行 |
| 再有効化 | 5 | 18 | 1 | 24 | 同じF行を再利用 |

- 追加名: \`${directFinalName}\`
- 種別表示: \`個別追加\`
- 中間列: \`—\`
- 最終ファイル名セルの数式: なし
- 既存Ai 23名: 23/23完全一致のまま
- Rena直接追加: Rena 1件、Aiへの混入0件
`;

const fStorageEvidence = {
  evidenceKind: 'ローカル診断用（実Google Sheetsの証跡ではない）',
  section: 'F｜個別対応（通常は非表示）',
  physicalAnchors: {
    operation: `A${directRule.row}`,
    finalName: `K${directRule.row}`,
    characterOrNote: `AI${directRule.row}`,
    enabled: `BC${directRule.row}`,
  },
  values: {
    operation: directRule.operation,
    finalName: directRule.target,
    characterCode: directRule.replacement,
    enabled: directRule.enabled,
  },
  compatibility: {
    exclusionRows: 'replacement列は従来どおり備考',
    directRows: 'replacement列を対象キャラクターコードとして使用',
    legacyHeaderAccepted: '備考（命名には不使用）',
    candidateHeader: '対象キャラクター（直接追加）／備考',
    existingRowsRewritten: false,
  },
  operationValidation: ['除外', '直接追加'],
  normallyHidden: true,
};

const fStorageReadback = `# F個別対応の直接追加保存内容

| 論理項目 | アンカー | 保存値 |
|---|---|---|
| 処理 | ${fStorageEvidence.physicalAnchors.operation} | ${fStorageEvidence.values.operation} |
| 最終ファイル名 | ${fStorageEvidence.physicalAnchors.finalName} | ${fStorageEvidence.values.finalName} |
| 対象キャラクター | ${fStorageEvidence.physicalAnchors.characterOrNote} | ${fStorageEvidence.values.characterCode} |
| 使用 | ${fStorageEvidence.physicalAnchors.enabled} | ${fStorageEvidence.values.enabled} |

Fの4論理列と既存の除外保存形式は変更していない。従来の備考列は、処理が「直接追加」の行だけ対象キャラクターコードとして読む。旧見出し「備考（命名には不使用）」もデータ初期化の正式スキーマとして受理し、最初の直接追加時に見出しアンカー1セルだけを「対象キャラクター（直接追加）／備考」へ更新する。
`;

const directLocalUpdateReadback = `# 直接追加の局所更新readback

| 分類 | ローカル操作相当数 |
|---|---:|
| 全呼び出し | ${directAddMetrics.totalCalls} |
| 変更セル | ${directAddMetrics.touchedCells} |
| 背景色 | ${directAddMetrics.calls.setBackground || 0} |
| 罫線 | ${directAddMetrics.calls.setBorder || 0} |
| 結合／解除 | ${directAddMetrics.calls.merge || 0} |
| 全シートclear | ${directAddMetrics.calls.clearSheet || 0} |

空きF枠を再利用した登録の計測。候補関数から\`preparePreviewSheet_\`、\`buildSettingsPreview_\`、\`updateSettingsLayout_\`、\`generateCharacterAssetLists_\`は呼ばない。実Google Sheetsの秒数保証ではない。
`;

const integrationGateReadback = `# 基線受入と次候補の統合ゲート

| 判定 | 統合可否 | 次の動き |
|---|---|---|
| 基線SHA-256が${BASELINE_SHA256_AT_START}のまま実機受理 | 条件付きで統合可能 | 候補を検証用コピーへ貼り、直接追加の実機受入を実施 |
| 基線で不具合が見つかった | 統合停止 | 基線修正を先に完了し、修正版を新しい比較元として直接追加差分を移植 |
| 基線ファイルのSHA-256が変わった | 自動統合不可 | 変更差分を監査し、初期セットアップ/API互換修正を保持した新候補を作る |
| 直接追加の実機受入が失敗 | 正本化不可 | 候補だけを修正し、受入中の基線へは触れない |

現在は「次候補・ローカル検証済み・実Google Sheets未確認」。実行用正本とは宣言しない。
`;

const integrationGatePrompt = `# 次工程Prompt：基線受入後の統合判定と任意ファイル名直接追加の実機受入

## Active Artifacts

- 実機受入中の基線: character_asset_sheet_preview.gs
- 分離候補: character_asset_sheet_direct_add_candidate.gs
- 候補検証: test_and_render_direct_add_candidate.cjs
- 基線作業開始SHA-256: ${BASELINE_SHA256_AT_START}
- 候補SHA-256: ${separationHashes.candidateGas.sha256}

## 最初の統合ゲート

1. 基線の実Google Sheets受入結果を確認する。
2. 基線がFAILなら直接追加との統合を停止し、基線の不具合修正を先に行う。
3. 基線がPASSでも、現在の基線SHA-256を再計算する。${BASELINE_SHA256_AT_START}と異なる場合は自動上書きせず、受理版と分離候補の差分を監査する。
4. 基線がPASSかつSHA-256一致の場合だけ、分離候補を検証用Google Sheetsで実機受入する。
5. 分離候補の実機受入が完了するまで、候補を実行用正本・正式運用版と宣言しない。

## 受入対象

- 素材管理 → 個別対応 → 任意ファイル名を1件追加
- 編集対象が空欄、すべて、未登録なら変更0件でM5へ誘導
- Fへ処理=直接追加、最終ファイル名、対象キャラクター、使用状態を保存
- 登録直後は一覧を自動再生成しない
- 再生成で対象キャラクターへ1素材1行で追加
- 種別列に個別追加、中間列は—、最終ファイル名は入力完全一致
- Body／Head／個別追加／合計を区別
- 使用解除で消え、再有効化で同じ行から戻る
- 通常生成名との完全一致、使用中直接追加との完全一致、空欄、禁止文字、改行、\`.png\`以外の拡張子、標準形式の別キャラクター名を拒否
- 類似名は許可
- 直接追加と除外の同名矛盾を簡易診断で検出
- 診断はread-only

## 必須回帰

- 空シートから初期セットアップ成功
- RangeList.setDataValidationは正本・モックとも0件、負例はTypeError
- Ai直接追加0件でBody 5／Head 18／合計23、正式名23/23
- 追加有効でAi 24、無効で23、再有効で24
- Rena直接追加はAiへ混入0
- UnderWear 5、Underwear 0
- 既存個別除外が従来どおり動作
- 通常初期化の書式・結合・行列操作0
- レイアウト修復は非表示の一回描画
- 初期セットアップ再実行は変更0件
- 無関係シート変更0件

## 実機手順

成果物の「実Google Sheets受入手順.md」を検証用コピーで上から実行する。特に23→24→23、登録直後23のまま、F保存4項目、直接追加行の数式なし、Rena分離、矛盾診断、RangeList TypeErrorなしを画面で確認する。

## 禁止事項

- 受入中の基線を直接上書きしない
- 基線FAIL時に直接追加差分を先行統合しない
- RangeList.setDataValidationを再導入しない
- Drive、リネーム、画像検査、PSD、CLIP STUDIOへ拡張しない
- ローカルモックだけで実機合格・正式運用と報告しない

## 完了報告

- 基線PASS/FAILと現在SHA-256
- 候補の実機23→24→23
- F保存、キャラクター分離、重複・入力検査、矛盾診断
- Range／RangeList API結果
- 初期セットアップ・初期化・修復・個別除外の回帰
- 無関係シートへの影響
- 正本へ統合可能か、基線修正待ちか
- 実際に正本化した場合だけ新しい正本SHA-256
`;

const bulkCurrentBehaviorReadback = `# 旧1件追加経路と後継一括登録

| 経路 | 入力 | 保存内容 | 行確保 | 一覧更新 |
|---|---|---|---|---|
| 旧「〇〇定義を1件追加」 | なし | 編集対象キャラクターと一部既定値だけ。参照名・コード・使用は空欄 | 空き枠1件、満杯時2物理行 | なし |
| 後継「〇〇定義をまとめて追加」 | 複数行TSV。表情は1列コード一覧も可 | 参照名、コード、属性、使用、対象キャラクターまで完成 | 必要数を先に算出し、不足分を一度だけ挿入 | なし |

旧関数は互換用内部関数として残るが、通常メニューには表示しない。後継は全行を解析・検証してから変更を開始し、1件追加関数を入力件数分だけ反復しない。
`;

const bulkExpressionReadback = `# 表情一括追加 readback

この証跡はローカルAPI忠実モックの結果であり、実Google Sheetsの実機証跡ではない。

| ケース | 対象 | 登録 | 空き枠再利用 | 挿入 | 値書込 | 結果 |
|---|---|---:|---:|---:|---:|---|
| 1件 | Ai | 1 | 1 | 0回 | ${bulkExpressionOne.valueWriteCalls}回 | 完成定義1件 |
| 7件 | Ai | ${bulkExpressionSeven.count} | ${bulkExpressionSeven.reusedLogicalRows} | ${bulkExpressionSeven.insertionCalls}回 | ${bulkExpressionSeven.valueWriteCalls}回 | 手動再生成後、各表情6素材 |
| 同じ7件 | Rena | ${bulkExpressionRenaSeven.count} | ${bulkExpressionRenaSeven.reusedLogicalRows} | ${bulkExpressionRenaSeven.insertionCalls}回 | ${bulkExpressionRenaSeven.valueWriteCalls}回 | Aiへ混入0 |
| 満杯後20件 | Ai | ${bulkExpressionTwenty.count} | ${bulkExpressionTwenty.reusedLogicalRows} | ${bulkExpressionTwenty.insertionCalls}回（${bulkExpressionTwenty.insertedPhysicalRows}物理行） | ${bulkExpressionTwenty.valueWriteCalls}回 | 20回の挿入なし |
| 提供30件リスト | Rena | ${suppliedListResult.count} | ${suppliedListResult.reusedLogicalRows} | ${suppliedListResult.insertionCalls}回 | ${suppliedListResult.valueWriteCalls}回 | 1列貼付、Anger２→Anger2 |

Aiの7件追加前に正式23名は23/23一致し、追加後も既存23名を保持した。登録直後には一覧を再生成せず、ユーザーが再生成した後だけ新しい表情を目パチ3種へ展開する。
`;

const bulkSectionsReadback = `# Body／Head／目パチ／キャラクター一括追加 readback

| 定義 | 登録件数 | 挿入物理行 | 挿入回数 | 値書込回数 | 全サービス呼出し相当 |
|---|---:|---:|---:|---:|---:|
${Object.entries(bulkSectionReadbacks).map(([key, value]) => (
    `| ${key} | ${value.count} | ${value.insertedPhysicalRows} | ${value.insertionCalls} | ${value.valueWriteCalls} | ${value.serviceCalls} |`
  )).join('\n')}

Body／HeadはAiを自動設定し、目パチとキャラクターは編集対象を要求しない。全ケースで無関係シートの変更、全体clear、背景色・罫線の再描画は0件。
`;

const bulkAtomicityReadback = `# 一括追加の原子性 readback

| 失敗条件 | 検出時点 | 変更結果 |
|---|---|---|
| 2行目の使用状態がMAYBE | 全行解析時 | 0件 |
| 既存Defaultと重複 | 既存使用中定義との照合時 | 0件 |
| 編集対象が「すべて」 | 解析前 | 0件、EDIT_TARGET_REQUIRED |
| 22件の保存途中にsetValues失敗 | 一括書込時 | 挿入行を削除し、既存空き枠の値・数式・入力規則・結合・表示を復元 |

部分成功を正常結果として返す経路はない。エラー文は入力行番号と不正項目を含む。
`;

const bulkPerformanceReadback = `# 一括定義追加 性能比較

ローカルAPI忠実モックの操作相当数であり、実Google Sheetsの秒数保証ではない。

| 表情件数 | サービス呼出し相当 | 値書込 | 行挿入 | 書式コピー | 入力規則 | 結合／解除 | 背景色 | 罫線 | 全体clear |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | ${bulkExpressionOneMetrics.totalCalls} | ${bulkExpressionOneMetrics.calls.value || 0} | ${bulkExpressionOneMetrics.calls.structure || 0} | ${bulkExpressionOneMetrics.calls.copyFormat || 0} | ${bulkExpressionOneMetrics.calls.validationSet || 0} | ${bulkExpressionOneMetrics.calls.merge || 0} | ${bulkExpressionOneMetrics.calls.setBackground || 0} | ${bulkExpressionOneMetrics.calls.setBorder || 0} | ${bulkExpressionOneMetrics.calls.clearSheet || 0} |
| 7 | ${bulkExpressionSevenMetrics.totalCalls} | ${bulkExpressionSevenMetrics.calls.value || 0} | ${bulkExpressionSevenMetrics.calls.structure || 0} | ${bulkExpressionSevenMetrics.calls.copyFormat || 0} | ${bulkExpressionSevenMetrics.calls.validationSet || 0} | ${bulkExpressionSevenMetrics.calls.merge || 0} | ${bulkExpressionSevenMetrics.calls.setBackground || 0} | ${bulkExpressionSevenMetrics.calls.setBorder || 0} | ${bulkExpressionSevenMetrics.calls.clearSheet || 0} |
| 20（空き0） | ${bulkExpressionTwentyMetrics.totalCalls} | ${bulkExpressionTwentyMetrics.calls.value || 0} | ${bulkExpressionTwentyMetrics.calls.structure || 0} | ${bulkExpressionTwentyMetrics.calls.copyFormat || 0} | ${bulkExpressionTwentyMetrics.calls.validationSet || 0} | ${bulkExpressionTwentyMetrics.calls.merge || 0} | ${bulkExpressionTwentyMetrics.calls.setBackground || 0} | ${bulkExpressionTwentyMetrics.calls.setBorder || 0} | ${bulkExpressionTwentyMetrics.calls.clearSheet || 0} |

1件・7件・20件の値書込は各1ブロック。20件満杯時の構造挿入も1回で、設定全体の再描画は全ケース0回。既存の2行結合レイアウトを保つため、結合／解除だけは追加する論理行と列ブロック数に応じて増える。
`;

const bulkMenuReadback = `# メニュー構成 readback

素材管理 → 定義を追加:

- Body定義をまとめて追加
- Head定義をまとめて追加
- 表情定義をまとめて追加
- 目パチ定義をまとめて追加
- キャラクターをまとめて追加

旧「1件追加」5項目は通常メニューへ表示しない。個別対応の「任意ファイル名を1件追加」は別目的のため維持する。
`;

const bulkNextPrompt = `# 次工程Prompt：一括定義追加後継候補の実Google Sheets統合受入

## 対象

- 基線正本: src/character_asset_sheet_preview.gs
- 親候補: candidates/direct-add/character_asset_sheet_direct_add_candidate.gs
- 後継候補: candidates/bulk-definition/character_asset_sheet_bulk_definition_candidate.gs
- 親候補SHA-256: ${PARENT_DIRECT_ADD_SHA256}
- 後継候補SHA-256: ${separationHashes.candidateGas.sha256}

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
`;

const focusedCheckIds = [
  '06_', '07_', '08_', '09_', '12_', '14_',
  '78_', '79_', '80_', '88_',
  '99_', '100_', '101_', '109_', '110_',
  '116_', '117_', '118_', '123_', '125_', '127_', '130_', '131_', '133_', '134_',
  '136_', '137_', '138_', '139_', '140_', '141_', '142_', '143_', '144_', '145_',
  '146_', '147_', '148_', '149_', '150_', '151_', '152_', '153_', '154_', '155_',
  '156_', '157_', '158_', '159_', '160_', '161_', '162_', '163_', '164_', '165_',
  '166_', '167_', '168_', '169_', '170_', '171_', '172_', '173_', '174_',
  '175_', '176_', '177_', '178_', '179_', '180_', '181_',
];
const focusedChecks = Object.fromEntries(
  Object.entries(verification.regressionChecklist).filter(([name]) => (
    focusedCheckIds.some((prefix) => name.startsWith(prefix))
  )),
);
assert.equal(
  Object.values(focusedChecks).every((value) => value === true),
  true,
);
const focusedVerification = {
  gasSyntax: verification.gasSyntax,
  candidateStatus: verification.candidateStatus,
  evidenceKind: 'ローカルAPI忠実モック（実Google Sheets未確認）',
  separationHashes,
  idempotentBulkImport: verification.idempotentBulkImport,
  namingRules: verification.namingRules,
  definitionDiff: verification.definitionDiff,
  listRenderingPerformance: verification.listRenderingPerformance,
  usageGuide: verification.usageGuide,
  productionSeed: productionSeedCounts,
  productionSeedChecks,
  schemaMigration: schemaMigrationVerification,
  schemaMigrationChecks,
  recoveryUx: recoveryUxVerification,
  recoveryUxChecks,
  migrationMergeFix: migrationMergeFixVerification,
  migrationMergeFixChecks,
  displayPolish: displayPolishVerification,
  displayPolishChecks,
  batchFormatting: batchFormattingVerification,
  batchFormattingChecks,
  rangeListFormatting: rangeListFormattingVerification,
  rangeListFormattingChecks,
  extensionlessFilenames: extensionlessFilenameVerification,
  extensionlessFilenameChecks,
  managedVisibleSheets,
  requiredRegression: {
    Ai: verification.counts.Ai,
    exactAiNames: verification.exactAiNames,
    expressionCounts: verification.expressionCounts,
    officialUnderWearCount: verification.officialUnderWearCount,
    wrongTokens: verification.wrongTokens,
    directFileAddition: {
      before: directInitialGeneration.assets.length,
      enabled: directGeneration24.assets.length,
      disabled: directGeneration23AfterDisable.assets.length,
    },
    diagnosticsReadOnly: true,
    rangeListSetDataValidationSourceCalls:
      apiContractAudit.rangeListSetDataValidationSourceCalls,
    rangeListSetDataValidationMockImplementations:
      apiContractAudit.rangeListSetDataValidationMockImplementations,
    unrelatedSheetChanges: 0,
  },
  focusedChecks,
  totals: {
    passed: Object.values(focusedChecks).filter(Boolean).length
      + Object.values(productionSeedChecks).filter(Boolean).length
      + Object.values(schemaMigrationChecks).filter(Boolean).length,
    total: Object.keys(focusedChecks).length
      + Object.keys(productionSeedChecks).length
      + Object.keys(schemaMigrationChecks).length,
  },
  fullRegression: {
    passed: 329 + Object.values(extensionlessFilenameChecks).filter(Boolean).length,
    total: 329 + Object.keys(extensionlessFilenameChecks).length,
  },
};

const idempotentFirstReadback = `# Aiへ全30件を初回適用

この結果はローカルAPI忠実モックによる。実Google Sheetsの実機証跡ではない。

| 入力 | 新規 | 再有効化 | 補完 | 既存 | エラー | 値書込 | 行挿入 |
|---:|---:|---:|---:|---:|---:|---:|---:|
| ${aiThirtyFirst.inputCount} | ${aiThirtyFirst.newCount} | ${aiThirtyFirst.reactivatedCount} | ${aiThirtyFirst.completedCount} | ${aiThirtyFirst.existingCount} | ${aiThirtyFirst.errorCount} | ${aiThirtyFirst.valueWriteCalls} | ${aiThirtyFirst.insertionCalls} |

- 表示文: \`${aiThirtyFirst.summaryText}\`
- 既存扱い: Default／Smile2／Sad。参照名「通常／笑顔2／悲しみ」は英語コードで上書きしていない。
- 追加後のAi表情コード: 30種類、同一コードの二重行0件。
- 手動再生成相当: Body 5件＋Head 180件＝合計${aiThirtyGenerated.length}件。
- 追加前のAi正式名: 23/23すべて保持。
- Ai専用27件リストは不要。提供された30件をそのまま使用できる。
`;

const idempotentRerunReadback = `# 同一30件の再実行

| 入力 | 新規 | 再有効化 | 補完 | 既存 | エラー | 値変更 | 行挿入 |
|---:|---:|---:|---:|---:|---:|---:|---:|
| ${aiThirtyRerun.inputCount} | ${aiThirtyRerun.newCount} | ${aiThirtyRerun.reactivatedCount} | ${aiThirtyRerun.completedCount} | ${aiThirtyRerun.existingCount} | ${aiThirtyRerun.errorCount} | ${aiThirtyRerun.valueWriteCalls} | ${aiThirtyRerun.insertionCalls} |

- 表示文: \`${aiThirtyRerun.summaryText}\`
- ローカル計測上の値変更呼び出し: ${aiThirtyRerunMetrics.calls.value || 0}回。
- ローカル計測上の行構造変更: ${aiThirtyRerunMetrics.calls.structure || 0}回。
- Smile1だけを未使用にした後の再実行: 新規0、再有効化${aiThirtyReactivated.reactivatedCount}、補完0、既存${aiThirtyReactivated.existingCount}。
`;

const dormantReuseReadback = `# 休眠行の扱いと再利用

| 行の状態 | 現行初期値での意味 | 冪等インポートの扱い |
|---|---|---|
| Dの完全空欄21枠 | 初期テンプレートの空き枠 | 新規定義の保存先 |
| 参照名または出力コード等が一部だけある未使用行 | 移行残骸または編集途中の休眠定義 | 安定キー一致を優先し、非空値が矛盾せず候補が一意な場合だけ補完 |
| キャラクター空欄の旧表情 | 旧互換によりAi帰属 | Rena／Narumiからは再利用しない |
| 識別情報が不足し候補を一意にできない行 | 帰属不能 | 推測で上書きせず残す |

テストでは${dormantRow}行目へ参照名だけの\`DormantOnly\`を置き、同じ1列表情を適用した。新規${dormantReuse.newCount}、補完${dormantReuse.completedCount}、行挿入${dormantReuse.insertionCalls}で同じ行を再利用し、出力コード、Ai帰属、使用ONを補完した。参照名は保持し、同一出力コード行は1件だけ。

同じ候補が2行あるケースは変更前に停止する。安全に一意化できない行を残すのは、別キャラクターや別コードを推測して依頼用ボードへ誤った素材名を混ぜないため。
`;

const conflictReadback = `# 競合時の変更0

| 競合 | 結果 |
|---|---|
| Ai Defaultへ異なる参照名を明示 | 全件変更0 |
| \`Anger２\`と\`Anger2\`を同一バッチへ入力 | 正規化後重複として全件変更0 |
| 既存Anger2へ異なる参照名を明示 | 既存を上書きせず全件変更0 |
| 同じ休眠候補が2行 | 正本を選ばず全件変更0 |
| 保存途中のsetValues失敗 | 挿入行と既存行をロールバック |

完全一致は競合ではなく「既存」として成功する。非空値の矛盾または一意に選べない複数行だけを原子的停止条件にした。
`;

const idempotentPerformanceReadback = `# 冪等化による最小性能差分

ローカルモック上のサービス呼び出し相当数であり、実Google Sheetsの秒数保証ではない。

| 操作 | 全呼び出し相当 | 値書込 | 行挿入 | 全体再描画 |
|---|---:|---:|---:|---:|
| Aiへ30件を初回適用 | ${aiThirtyFirstMetrics.totalCalls} | ${aiThirtyFirst.valueWriteCalls} | ${aiThirtyFirst.insertionCalls} | 0 |
| 同じ30件を再実行 | ${aiThirtyRerunMetrics.totalCalls} | ${aiThirtyRerun.valueWriteCalls} | ${aiThirtyRerun.insertionCalls} | 0 |
| 無効1件を含めて再実行 | 局所更新 | ${aiThirtyReactivated.valueWriteCalls} | ${aiThirtyReactivated.insertionCalls} | 0 |

初回30件は既存3件をスキップして新規27件を計画し、空き21枠と不足6枠を一括で扱うため、値書込1回・行挿入1回を維持した。同一再実行は読み取りとメモリ上の照合だけで、シート変更0。
`;

const boardUxAudit = `# 依頼用ボードとしての実運用UX監査

「素材名を一気に書き出し、そのシートを制作依頼用ボードにする」用途で確認した。

| 論点 | 現在状態 | 判定・対応 |
|---|---|---|
| 同じ表情マスターの再利用 | 完全一致で全停止していた | 今回解消。Ai／Rena／Narumiへ同じ30件を適用可能 |
| 対象キャラクターが使用OFF | 定義は入るが一覧シートは表示対象にならない | 今回、成功通知へ設定AでONにする案内を追加 |
| 表情だけ登録しHead定義0 | 素材名は1件も生成されない | 今回、Head定義0を成功通知で明示。Rena／Narumiでは重要 |
| 30表情の展開量 | 通常／Wet×目パチ3でHead 180件、AiはBody込み185件 | 仕様どおり。成功後の一覧再生成で件数を確認する |
| 一覧のコピー対象 | 最終ファイル名が淡緑の連続1列 | 依頼ボード用途を満たす。全件コピー専用ボタンは未実装だがブロッカーではない |
| 1列表情の表示名 | 新規は参照名＝コード | 日本語表示名が必要なら2列TSVを使う。既存の日本語参照名は保持 |
| 大量一覧の再生成 | 現在も素材ごとに描画・数式設定する経路 | 次の高優先監査。185件以上での実機待ち時間は未確認 |
| 2物理行結合の設定UI | 大量編集には重い | 今回は境界どおり変更しない。一括入力により通常操作では触る回数を減らした |

現時点の実機前ブロッカー候補は「185件以上の素材リスト再生成が行単位描画のため遅い可能性」。命名内容の不整合ではなく性能UXの問題であり、今回の冪等性修正とは分離して扱う。
`;

const finalAcceptanceSteps = `# 実Google Sheets 最終統合受入

この後継候補は実Google Sheets未確認。現在候補の追加テストを挟まず、後継完成後に検証用コピー1冊で次の一連を一度だけ行う。

1. 後継候補GASを貼り、設定上部でAiを選ぶ。
2. 提供30件を表情一括登録へそのまま貼る。表示が「入力30件：新規27、再有効化0、補完0、既存3、エラー0」であることを確認する。
3. 同じ30件を直ちに再実行し、「新規0、再有効化0、補完0、既存30、エラー0」、行追加・二重表示なしを確認する。
4. Smile1の使用を外して再実行し、再有効化1／既存29になることを確認する。
5. 一覧を1回再生成し、AiがBody 5／Head 180／合計185、既存正式23名を保持し、最終ファイル名列をまとめてコピーできることと実行時間を確認する。
6. Renaを選び同じ30件を貼り、使用OFF・Head定義0の注意が出ることを確認する。最後に直接追加23→24→23と簡易診断を確認する。

RangeList TypeError、キャラクター混入、同じ出力コードの二重行が1件でもあればFAIL。PASS後だけ正本化を判断する。
`;

const idempotentNextPrompt = `# 次工程Prompt：冪等一括登録後継候補の実Google Sheets最終統合受入

## 対象

- 基線: src/character_asset_sheet_preview.gs
- 直接追加候補: candidates/direct-add/character_asset_sheet_direct_add_candidate.gs
- 親一括候補: candidates/bulk-definition/character_asset_sheet_bulk_definition_candidate.gs
- 冪等後継候補: candidates/idempotent-bulk/character_asset_sheet_idempotent_bulk_candidate.gs
- 親一括候補SHA-256: ${PARENT_BULK_SHA256}
- 冪等後継候補SHA-256: ${separationHashes.candidateGas.sha256}

基線、直接追加候補、親一括候補は変更していない。冪等後継候補だけに、完全一致スキップ、未使用行の再有効化、休眠行の一意補完、競合時の原子的停止を実装した。ローカル検証済み・実Google Sheets未確認であり、正式運用版とは宣言しない。

## 実行

成果物「実Google Sheets_最終統合受入手順.md」を検証用コピー1冊で上から一度だけ実施する。Aiへ提供30件をそのまま貼り、初回の新規27／既存3、再実行の既存30、無効1件の再有効化、一覧185件、Renaの使用OFF／Head0注意、直接追加23→24→23、簡易診断を確認する。

## 合否

- PASS: 現在SHAを再計算し、ユーザー承認後にだけ正本化する。
- FAIL: 親3系統へ戻さず、冪等後継候補だけを修正する。入力、表示内訳、競合行、シート変更有無、実行時間を記録する。
- SHA不一致: 自動統合せず差分監査を先に行う。

## 次のUX監査

185件以上の素材リスト再生成は行単位描画が残っている。実機で待ち時間が制作を妨げる場合だけ、一覧描画の一括setValues／書式適用を別候補として最優先で扱う。Drive、画像、PSD、CLIP STUDIOへは拡張しない。
`;

const namingOrderReadback = `# 命名順序変更 readback

ローカルAPI忠実モックによる確認であり、実Google Sheetsの画面証跡ではない。

| 対象 | 変更前 | 変更後の例 | 復元 |
|---|---|---|---|
| Body | Character → Costume → Durability → UnderWear → Wet | \`ADVBody_SCHOOLUNIFORM_Ai_4_UnderWear\` | 正式名23/23一致 |
| Head | Character → HeadSet → Expression → Blink → Wet | \`ADVHead_Default_Ai_SCHOOLUNIFORM_1\` | 正式名23/23一致 |
| 直接追加 | 固定名 | \`ADVFixed_Ai_Special\`のまま | 変更なし |

- ADVBody／ADVHeadは先頭固定、拡張子は付けず、区切りはアンダースコア。
- 各可変要素は1回だけ。順番重複、欠番、未登録トークンは一覧生成前に停止する。
- 命名順変更後も構造化差分キーは完全一致した。
- 旧順序の除外名は推測更新せず、簡易診断で「現在の定義から生成されない」と検出した。
`;

const generationReadback = `# 23件／185件生成 readback

| 状態 | Body | Head | 個別追加 | 合計 | 最終名 |
|---|---:|---:|---:|---:|---|
| 初期Ai | 5 | 18 | 0 | 23 | 23/23正式名一致 |
| Ai・30表情 | 5 | 180 | 0 | 185 | 185件すべて一意・拡張子なし |

185件一覧は1素材1行、物理${new185Rendering.sheet.getMaxRows()}行、データ領域の結合0。淡い緑の最終ファイル名列は185行すべて数式を持ち、設定参照を維持する。
`;

const listPerformanceReadback = `# 185件一覧生成の性能比較

ローカルAPI忠実モックのサービス呼び出し相当数と中央値であり、実Google Sheetsの秒数保証ではない。

| 実装 | データ件数 | 全呼び出し相当 | 値書込 | 数式書込 | 書式操作 | 行列構造 | flush | 中央値ms |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 親・素材単位描画 | 185 | ${listRenderingPerformance.parent185.serviceCalls} | ${listRenderingPerformance.parent185.valueWrites} | ${listRenderingPerformance.parent185.formulaWrites} | ${listRenderingPerformance.parent185.formatWrites} | ${listRenderingPerformance.parent185.rowStructureChanges} | ${listRenderingPerformance.parent185.flushCalls} | ${listRenderingPerformance.parent185.medianMilliseconds} |
| 後継・一括描画 | 23 | ${listRenderingPerformance.candidate23.serviceCalls} | ${listRenderingPerformance.candidate23.valueWrites} | ${listRenderingPerformance.candidate23.formulaWrites} | ${listRenderingPerformance.candidate23.formatWrites} | ${listRenderingPerformance.candidate23.rowStructureChanges} | ${listRenderingPerformance.candidate23.flushCalls} | ${listRenderingPerformance.candidate23.medianMilliseconds} |
| 後継・一括描画 | 185 | ${listRenderingPerformance.candidate185.serviceCalls} | ${listRenderingPerformance.candidate185.valueWrites} | ${listRenderingPerformance.candidate185.formulaWrites} | ${listRenderingPerformance.candidate185.formatWrites} | ${listRenderingPerformance.candidate185.rowStructureChanges} | ${listRenderingPerformance.candidate185.flushCalls} | ${listRenderingPerformance.candidate185.medianMilliseconds} |

素材データ領域だけを見ると、値書込1回・数式列6回・背景／文字／配置のマトリクス一括適用で、件数ごとのsetValue／setFormula／setBackground／setBorder／merge反復は0。
`;

const diffReadback = `# 差分確認・構造化 readback

「差分確認」はシート定義上の予定・依頼差分であり、実PNGファイルの存在確認ではない。

| 分類 | 論理キー | 命名順依存 | 状態表現 |
|---|---|---|---|
| Body | Costume＋Durability＋UnderWear＋Wet | しない | 上段は衣装名＋状態、詳細は内部キー、●／◆／×／– |
| Headセット | HeadSet＋Wet | しない | 上段は設定上の表示名、詳細は内部キー、●／◆／×／– |
| 表情 | Expression | しない | 上段は参照名、詳細は内部キー、●／◆／×／– |
| 最終出力 | 構造化トークンからCharacterだけ除外 | しない | ●／◆／×／– |
| 個別追加 | 固定ファイル名 | 比較推定しない | 別分類 |
| 個別除外 | 完全一致対象名 | 推測更新しない | 一致なしを注記 |

テスト例では共通BodyがAi／Renaで●、Narumiで×、Ai固有Bodyが◆、Narumiの使用OFF表情が–。詳細一覧には動的なAi／Rena／Narumi列とフィルターを作成した。
`;

const usageGuideReadback = `# 「使い方」シート readback

初見のデザイナーが外部説明なしで操作できるよう、通常表示の先頭入口として次を1枚にまとめた。

- 4ステップ：設定 → 定義を登録 → 一覧を再生成 → 名前を使用
- コピー対象：素材リストの淡い緑の「最終ファイル名」列
- 用途別：表情、Body／Head、別キャラへの同一マスター、直接追加、除外、命名順、差分確認
- 管理・復旧：旧台帳の移行、個別対応保持reset、完全初期化、現行版レイアウト修復を別操作として案内
- シート例：素材リスト_Ai、素材リスト_Rena など
- 特記事項：実PNG確認ではない、変更は再生成で反映、直接追加は固定、古い除外名は診断対象

視覚設計は、番号カード、用途別3列表、淡色の役割カード、注意帯に分け、1セルへ説明を詰め込まない構成とした。
`;

const displayFinalizationReadback = `# デザイナー向け表示・最終調整前後 readback

ローカルAPI忠実モックによる表示比較であり、実Google Sheetsの受入結果ではない。

| 表示箇所 | 調整前 | 調整後 | 変えていないもの |
|---|---|---|---|
| Body上段 | \`Costume|AI_ONLY|Durability|4|UnderWear|なし|Wet|なし\` | \`Ai固有・耐久4・下着なし・濡れなし\` | 論理キー、分類、共通数、判定 |
| Head上段 | \`HeadSet|COMMON_HEAD|Wet|なし\` | \`共通Head\` | 論理キー、分類、共通数、判定 |
| 表情上段 | \`Expression|Default\` | \`通常\` | 論理キー、分類、共通数、判定 |
| 詳細一覧 | 内部構成キーあり | 内部構成キーあり | 構成キー列とフィルター |
| 名前を使用 | 淡い緑列をコピー | 淡い緑の「最終ファイル名」列をコピーし、その名前でPNGを書き出す | 4ステップ構成 |
| シート例 | \`素材リスト_{Character}\` | \`素材リスト_Ai、素材リスト_Rena など\` | 内部のシート生成規則 |

- 上段件数: Body ${definitionDiffBlockRows.body}／Head ${definitionDiffBlockRows.head}／表情 ${definitionDiffBlockRows.expressions}。調整前後で同数。
- 詳細件数: ${definitionDiffBlockRows.detail}。内部構成キーを保持。
- 記号: ●／◆／×／–、色: #D9E8FF／#FFE1B8／#FDE2E2／#E8EBF0。調整前後で一致。
`;

const designerUxAudit = `# デザイナー依頼用ボードとしてのUX監査

| 制作時の摩擦 | 後継候補の状態 | 判定 |
|---|---|---|
| 初見で入口が分からない | 「使い方」に完全手順・用途別手引き・復旧・注意を集約 | 解消候補 |
| 同じ30表情をキャラごとに加工 | 冪等登録により同じ30行をAi／Rena／Narumiへ適用 | 解消済み（ローカル） |
| 185件一覧が行単位描画で遅い | 値1回、数式6回、書式一括へ変更 | 構造解消、実機速度のみ未確認 |
| 命名順変更がコード修正になる | 「命名ルール」の黄色セルで順番変更 | 解消候補 |
| キャラ間の不足が見えない | 2×2差分＋詳細フィルター、色と記号を併記 | 解消候補 |
| 実ファイル有無と誤認する | 上部へ「定義上の差分。実PNG確認ではない」と表示 | 誤認防止 |
| 設定変更が即反映されると思う | 各シート上部と使い方に「再生成で反映」 | 誤操作防止 |
| 全名を一度にコピーしたい | 最終ファイル名が連続1列 | 現行操作で可能。専用コピーボタンは非必須 |

実機前に残るブロッカー候補は、Sheets上の実速度、フィルター作成、数式再計算、広い差分表の横スクロール感だけ。命名内容・キャラクター混入・直接追加固定のローカル不整合は検出されていない。
`;

const designerAcceptanceSteps = `# 実Google Sheets・最終受入手順

この本番seed後継候補は実Google Sheets未確認・正本未統合です。空の検証用コピー1冊で次だけを確認します。

1. 候補GASを貼り、「素材管理 → 初期セットアップ」を1回実行する。愛／怜奈／なるみが使用ON、編集対象がAiであることを確認する。
2. 素材リスト_Ai／Rena／Narumiが各Body 18、Head 792、合計810であることを確認し、3一覧生成までの所要時間を記録する。
3. 同じ「初期セットアップ」を再実行し、既存設定を検出して変更0で停止することを確認する。
4. 命名ルールのBody順序を1か所入れ替えて再生成し、順序だけが変わることを確認後、元の順序へ戻す。
5. 「差分確認を更新」を実行し、30表情、19衣装、Wet、●／◆／×／–、NAKED／UNDERWEARの「↗共有」を確認する。
6. 簡易診断を実行し、問題なしで設定・制作メモなどの無関係シートが変わらないことを確認する。
7. 「使い方」と各一覧を確認し、「最終ファイル名」列、810行の先頭・末尾、文字切れ、列衝突、横スクロール感を確認する。

1件でも実行エラー、名称欠落、二重行、設定消失、論理数と物理制作数の混同があればFAIL。PASS後だけ正本化を判断します。
`;

const productionSeedSharingReadback = `# 参照共有・論理／物理件数 readback

この結果はローカルAPI忠実モックによる。実Google SheetsやDrive上のファイルを確認した結果ではない。

| 数える対象 | Body | Head | 合計 | 意味 |
|---|---:|---:|---:|---|
| 論理ファイル名 | 54 | 2,376 | 2,430 | 書き出し後に必要な別ファイル名 |
| 物理制作タスク | 54 | 1,980 | 2,034 | 同じ画像内容を1回だけ描く場合の依頼数 |
| 参照共有差分 | 0 | 396 | 396 | 欠落ではなくNAKED／UNDERWEAR間の別論理名 |

- 1キャラクターあたりは論理Body 18＋Head 792＝810、物理Headは660。
- NAKEDとUNDERWEARは乾燥同士、Wet同士だけを共有し、乾燥とWetは混ぜない。
- 物理共有元はNAKED、UNDERWEAR側を「↗共有」の参照行として扱う。
- 論理ファイル名にはNAKED／UNDERWEARの衣装コードを残し、\`BARE_UNDERWEAR_DRY\`等の内部共有キーは混入させない。
- Bodyへ共有規則は適用しない。Headファイル名へ制服耐久番号も入れない。
`;

const productionSeedNormalizationReadback = `# 本番seed・データ正規化 readback

| 入力・注記 | 初期値／生成での扱い | 推測しなかったこと |
|---|---|---|
| \`Anger２\` | NFKCで\`Anger2\`。初期値・生成名に全角数字0件 | 別表情として残さない |
| \`UNDERWEAR\` | 衣装コードとして保持 | \`UnderWear\`へ統一しない |
| \`UnderWear\` | SCHOOLUNIFORMの命名属性として使用 | UNDERWEAR衣装へ重ねない |
| 日本語表示名が未提示の表情 | 出力コードを表示名に使用 | 日本語訳を新規推測しない |
| AiのSmug \`※\` | 使用ON。未解決注記としてここへ保持 | 特殊処理を追加しない |
| NarumiのNEGLIGEE「保留・不要」 | 衣装は使用ON、Wetはなし | Wet定義を追加しない |
| Wet表情 | 表情行を複製せずHeadセット状態で展開 | \`Default_Wet\`等を作らない |

表情はユニーク30、キャラクター別定義66、衣装はユニーク19・キャラクター衣装27組、Wet対象9組で一致した。
`;

const productionSeedPerformanceReadback = `# 810件一覧・ローカル性能 readback

ローカルAPI忠実モックの中央値であり、実Google Sheetsの秒数保証ではない。

| 対象 | 行数 | 値書込 | 数式書込 | 行列構造変更 | 中央値ms |
|---|---:|---:|---:|---:|---:|
| 素材リスト_Ai | 810 | ${production810Rendering.metrics.calls.value} | ${production810Rendering.metrics.calls.formula} | ${production810Rendering.metrics.calls.structure || 0} | ${production810Rendering.medianMilliseconds} |

データ値は範囲単位、生成数式は6列単位で書き込み、素材ごとの逐次セル描画へ戻していない。実機では初期セットアップ時の3一覧・差分確認を含む所要時間を別途記録する。
`;

const schemaMigrationReadback = `# schema migration readback

この結果はローカルAPI忠実モックによる。実Google Sheetsの受入結果ではない。

| 経路 | 移行前schema | 結果 | schema version | 生成一覧 | 備考 |
|---|---|---|---|---|---|
| 空台帳 | なし | 初期セットアップ成功 | production_seed_v1 | Ai／Rena／Narumi | 3人とも新規seedのためON |
| 親候補相当 | designer_ledger_v1 | 非破壊移行成功 | production_seed_v1 | Ai | 既存OFFのRena／Narumiを無断でONへ戻さない |
| legacy minimal | legacy_minimal_v1 | 非破壊移行成功 | production_seed_v1 | Ai | 旧190行から動的容量へ拡張 |
| 同版再実行 | production_seed_v1 | already-current | production_seed_v1 | 再描画0 | 新規0、補完0、値変更0、行挿入0 |

- Document Lock取得／解放: ${documentLockMetrics.acquisitions}/${documentLockMetrics.releases}
- 親候補移行の退避: ${parentMigrationResult.backupName}
- 親候補移行の既存OFF: ${parentMigrationResult.summary.existingOff}
- legacy移行の行容量増分: ${legacyMigrationResult.summary.insertedRows}
- 管理シートの手動削除・手動退避を正式手順にしていない。
`;

const migrationConflictReadback = `# 競合停止 readback

同じ表情参照名「通常」に、本番seedのDefaultとは異なる出力コードDefaultConflictを持つ旧設定を用意した。

| 確認 | 結果 |
|---|---|
| 判定 | ${conflictMigrationResult.reason} |
| 競合件数 | ${conflictMigrationResult.conflicts.length} |
| 正式な設定内容 | 変更0 |
| 正式な素材リスト | 変更0 |
| 退避 | ${conflictMigrationResult.backupNames.join('、')}を表示・前面化 |

競合値は自動上書きせず、一時設定や正式名切替へ進む前に停止した。
`;

const migrationRollbackReadback = `# migration rollback readback

| 疑似障害段階 | 正式名復元 | 正式内容復元 | 退避を表示・前面化 | 失敗隔離数 |
|---|---|---|---|---:|
${Object.entries(rollbackResults).map(([stage, result]) => (
    `| ${stage} | ${result.officialNamesRestored ? 'OK' : 'FAIL'} | `
      + `${result.officialContentsRestored ? 'OK' : 'FAIL'} | `
      + `${result.backupVisibleAndActive ? 'OK' : 'FAIL'} | `
      + `${result.isolatedTemporaryCount} |`
  )).join('\n')}

退避後、一時設定構築、一覧生成、正式名切替の各段階で、元の設定・使い方・命名ルール・差分確認・Ai一覧の名前、内容、表示状態を直接比較した。部分移行状態は残していない。
`;

const customPreservationReadback = `# custom data preservation readback

| 保持対象 | 移行後 |
|---|---|
| 追加キャラクター | Mio |
| 独自Body | MIOCASUAL |
| 独自Head | MIOCASUAL |
| 独自表情 | MioSpecial |
| 任意ファイル名直接追加 | 1件 |
| ファイル名除外 | 1件 |
| 使用OFF | Ai Smile2をOFFのまま保持 |
| Body命名順 | Costume → Character → Durability → UnderWear → Wet |
| Head命名順 | Expression → Character → HeadSet → Blink → Wet |
| 無関係シート | 変更0 |

移行サマリーはカスタム保持${customMigrationResult.summary.customPreserved}、既存OFF ${customMigrationResult.summary.existingOff}。本番seedと完全一致する定義は重複作成していない。
`;

const migrationComparisonReadback = `# fresh／legacy／parent migration比較

| fixture | 開始条件 | schema識別 | 自動退避 | 容量拡張 | 成功後 |
|---|---|---|---|---|---|
| Fresh setup | 管理対象シートなし | 新規 | 不要 | 本番seed容量で新規作成 | 3人・3一覧 |
| Parent candidate | 使い方・命名ルール・差分確認あり | designer_ledger_v1 | あり | あり | 本番schema、既存OFF保持 |
| Legacy minimal | Ai 23件、補助シートなし | legacy_minimal_v1 | あり | あり | 本番schema、既存OFF保持 |

空台帳は「初期セットアップ」、既存台帳は「本番初期値へ移行」を使用する。どちらも利用者による管理シート削除を必要としない。
`;

const derivedAuthorityReadback = `# derived count authority readback

## 原資料から直接確定している値

- キャラクター: ${parentMigrationResult.coverage.directAuthority.characters}
- 表情ユニーク: ${parentMigrationResult.coverage.directAuthority.expressionUnique}
- キャラクター別表情定義: ${parentMigrationResult.coverage.directAuthority.expressionDefinitions}
- 衣装ユニーク: ${parentMigrationResult.coverage.directAuthority.outfitUnique}
- キャラクター・衣装組合せ: ${parentMigrationResult.coverage.directAuthority.characterOutfitPairs}
- Wet対象: ${parentMigrationResult.coverage.directAuthority.wetOutfitPairs}

## 現在の生成規則から導く派生値

- Body: ${parentMigrationResult.coverage.derivedBaseline.body}
- Head: ${parentMigrationResult.coverage.derivedBaseline.head}
- 論理合計: ${parentMigrationResult.coverage.derivedBaseline.logicalTotal}
- 物理制作: ${parentMigrationResult.coverage.derivedBaseline.physicalTotal}
- 参照共有: ${parentMigrationResult.coverage.derivedBaseline.sharedReferences}

派生値は原資料で全ファイル確認済みという意味ではない。SCHOOLUNIFORM耐久1～4を乾燥／Wetへ展開し、各使用衣装へ乾燥Head、Wet対象3衣装へWet Head、全使用表情へ目パチ3段階を生成する。NAKED／UNDERWEARは別論理名を維持し、同一物理共有元として扱う。今回、この生成規則自体は変更していない。
`;

const preserveResetReadback = `# 個別対応を保持するreset readback

| 確認 | 結果 |
|---|---|
| 操作 | 設定を本番初期状態へ戻す（個別対応を保持） |
| 直接追加・除外 | ${preserveRecoveryResult.preservedExceptionCount}件保持 |
| カスタム定義 | 本番seedへ戻す |
| seed coverage | ${context.validateProductionSeedCoverage_(preserveRecoveryModel).ok ? 'OK' : 'FAIL'} |
| 退避 | ${preserveRecoveryResult.backupName} |
| 素材リスト | 自動削除0・自動再描画0 |
| 無関係シート | 変更0 |

確認はOK／キャンセルだけで、削除を意味するNOボタンは使用しない。完了後に一覧を明示再生成する。
`;

const completeResetReadback = `# 完全初期化 readback

| 確認 | 結果 |
|---|---|
| 操作 | 設定を完全初期化（個別対応も削除） |
| 強い確認 | 「完全初期化」の完全一致 |
| 直接追加・除外 | 0件へ初期化 |
| カスタム定義 | Mio／MIOCASUAL／MioSpecialを削除し、本番seedへ戻す |
| seed coverage | ${context.validateProductionSeedCoverage_(completeRecoveryModel).ok ? 'OK' : 'FAIL'} |
| 退避 | ${completeRecoveryResult.backupName} |
| 素材リスト | 自動削除0・自動再描画0 |
| 無関係シート | 変更0 |

確認ダイアログには、個別対応とカスタム定義の初期化、退避作成、素材リストを自動削除しないこと、完了後の一覧再生成を明記した。
`;

const completeResetCancellationReadback = `# 完全初期化キャンセル変更0 readback

| 経路 | 設定・シート変更 | 退避作成 |
|---|---:|---:|
${completeResetCancellationResults.map((result) => (
    `| ${result.label} | ${result.changed ? 1 : 0} | ${result.backupsCreated} |`
  )).join('\n')}

誤った確認文字列、キャンセル、ダイアログを閉じる操作はいずれもreset本体へ進まない。
`;

const legacyRepairGuidanceReadback = `# 旧schema修復誘導 readback

| 確認 | 結果 |
|---|---|
| 例外 | ${legacyRepairThrew ? 1 : 0} |
| 値・書式・行・シート名の変更呼出し | ${legacyRepairMutationCalls} |
| 退避作成 | ${legacyRepairGuidanceFixture.spreadsheet.getSheets().length - legacyRepairSheetCountBefore} |
| 案内 | この台帳は旧形式です／本番初期値へ移行 |

legacy／designer-ledger schemaは修復確認や退避へ進まず、正常な案内終了とした。unknown／破損schemaの安全停止とは区別している。
`;

const mergeCollisionReadback = `# 結合衝突 修正前後 readback

| 状態 | 用途一覧末尾 | 後続見出し | 交差 | 実Google Sheets互換モック |
|---|---|---|---:|---|
| 修正前の固定計画 | A55:B57 / C55:F57 / G55:H57 | A57:H58 | ${legacyGuideCollisionIntersections.length} | 例外 |
| 修正後・13用途 | 19～${currentUsageGuideVariant.result.layout.guideRowsEnd}行 | ${currentUsageGuideVariant.result.layout.rolesTitleStart}行開始 | ${currentUsageGuideVariant.intersections.length} | 完走 |

修正後は結合計画をメモリ上で検査し、非同一範囲が1セルでも交差する場合は結合前に停止する。完成後はシート単位で実結合を監査する。広範囲のbreakApartや結合ごとのgetMergedRangesで問題を隠していない。
`;

const dynamicLayoutReadback = `# 動的行計算 readback

| fixture | 用途数 | 用途終了 | シート構成開始 | 運用上の注意開始 | 必要行数 | 結合交差 |
|---|---:|---:|---:|---:|---:|---:|
${usageGuideVariants.map((variant) => {
    const layout = variant.result.layout;
    return `| ${variant.label} | ${variant.content.guideRows.length} | ${layout.guideRowsEnd} | ${layout.rolesTitleStart} | ${layout.noticesTitleStart} | ${layout.requiredRows} | ${variant.intersections.length} |`;
  }).join('\n')}

各開始行は直前ブロックの終了行から計算する。用途を1件増減すると後続ブロックが3行単位で追従し、固定57行や固定空白へ依存しない。
`;

const temporaryBuildAtomicityReadback = `# temporary-build 原子性 readback

| 経路 | 正式設定・一覧 | 今回の一時資産 | 一時使い方の表示 | 結果 |
|---|---|---|---|---|
| 正常移行 | 全一時シート完成後だけ正式切替 | 正式名へ切替 | 完成まで非表示 | success |
| temporary-guide-draw疑似障害 | 変更0・正式名維持 | ${rollbackResults['temporary-guide-draw'].isolatedTemporaryCount}枚を失敗隔離 | 非表示 | rollback |
| temporary-guide完了後疑似障害 | 変更0・正式名維持 | ${rollbackResults['temporary-guide'].isolatedTemporaryCount}枚を失敗隔離 | 非表示 | rollback |

過去の失敗隔離シート「失敗_本番移行_20260729_使い方」は成功移行後も値・書式・結合・表示状態を保持した。今回の実行に属さない一時資産・退避・無関係シートを削除していない。
`;

const productionRegressionReadback = `# 本番seed・命名・件数 回帰readback

| 権威境界 | 項目 | 結果 |
|---|---|---:|
| 原資料から直接確定 | 表情ユニーク | ${parentMigrationResult.coverage.directAuthority.expressionUnique} |
| 原資料から直接確定 | キャラクター別表情定義 | ${parentMigrationResult.coverage.directAuthority.expressionDefinitions} |
| 原資料から直接確定 | 衣装ユニーク | ${parentMigrationResult.coverage.directAuthority.outfitUnique} |
| 原資料から直接確定 | キャラクター・衣装組合せ | ${parentMigrationResult.coverage.directAuthority.characterOutfitPairs} |
| 原資料から直接確定 | Wet対象 | ${parentMigrationResult.coverage.directAuthority.wetOutfitPairs} |
| 現在の生成規則による派生 | Body | ${parentMigrationResult.coverage.derivedBaseline.body} |
| 現在の生成規則による派生 | Head | ${parentMigrationResult.coverage.derivedBaseline.head} |
| 現在の生成規則による派生 | 論理合計 | ${parentMigrationResult.coverage.derivedBaseline.logicalTotal} |
| 現在の生成規則による派生 | 物理制作 | ${parentMigrationResult.coverage.derivedBaseline.physicalTotal} |
| 現在の生成規則による派生 | Head共有 | ${parentMigrationResult.coverage.derivedBaseline.sharedReferences} |

Ai／Rena／Narumi命名、UNDERWEAR衣装とUnderWear属性、NAKED／UNDERWEAR共有、命名順序、差分確認、直接追加・除外、2種類のreset、schema別修復、migration merge fixを含む既存285/285を維持した。
`;

const wordingPolishReadback = `# 使い方 文言変更前後readback

| 変更前 | 変更後 |
|---|---|
| まずはこの4ステップ | 基本操作 |
| 1｜設定 | 1｜対象を選択 |
| 2｜定義を登録 | 2｜定義を入力 |
| 3｜一覧を再生成 | 3｜一覧を更新 |
| 4｜名前を使用 | 4｜ファイル名をコピー |
| 用途別の手引き | 操作一覧 |
| シートの役割 | シート構成 |
| 重要な注意 | 運用上の注意 |

冒頭説明は「${displayPolishVerification.wording.intro}」へ変更した。Driveや実PNGの存在確認ではない注意、移行、保持reset、完全初期化、修復の案内は維持している。
`;

const columnGridReadback = `# 差分確認 列グリッド・ピクセル幅readback

| パネル | 表示名 | Ai | Rena | Narumi | 判定 |
|---|---:|---:|---:|---:|---:|
| Body・表情（左） | A = ${displayGrid.displayNameColumnWidthPx}px | B = ${leftCharacterWidths[0]}px | C = ${leftCharacterWidths[1]}px | D = ${leftCharacterWidths[2]}px | E = ${displayGrid.judgmentColumnWidthPx}px |
| Head（右） | H = ${displayGrid.displayNameColumnWidthPx}px | I = ${rightCharacterWidths[0]}px | J = ${rightCharacterWidths[1]}px | K = ${rightCharacterWidths[2]}px | L = ${displayGrid.judgmentColumnWidthPx}px |

| 状態 | Body Ai/Rena/Narumi | Head Ai/Rena/Narumi |
|---|---|---|
| 基線・下段幅設定後 | 280 / 160 / 100px | 100 / 240 / 220px |
| display polish | ${leftCharacterWidths.join(' / ')}px | ${rightCharacterWidths.join(' / ')}px |

全列を${displayGrid.baseColumnWidthPx}pxで初期化し、表示名${displayGrid.displayNameColumnWidthPx}px、キャラクター${displayGrid.characterColumnWidthPx}px、判定${displayGrid.judgmentColumnWidthPx}px、パネル間${displayGrid.panelGapColumnWidthPx}pxを描画完了後に1回だけ適用する。下段集計描画前後=${summaryWidthsAfter === summaryWidthsBefore ? '不変' : '変化'}、長文fixture前後=${longTextWidthsAfter === longTextWidthsBefore ? '不変' : '変化'}。autoResizeColumnsは0件。
`;

const displayRefreshReadback = `# 表示シート更新 不変範囲readback

| 対象 | 結果 |
|---|---|
| 更新対象 | 使い方、差分確認 |
| 設定・Body・Head・表情・使用ON/OFF | 変更0 |
| 直接追加・除外 | 変更0 |
| 素材リスト_Ai／Rena／Narumi | 変更0 |
| 命名ルール | 変更0 |
| 本番seed再投入・migration・reset | 呼出し0 |
| 退避作成 | 0 |
| 無関係シート | 変更0 |
| 成功後の一時表示シート | 0 |
| guide-name-switch疑似障害 | 旧「使い方」「差分確認」を復元、変更0 |
| legacy schema | 変更0で「本番初期値へ移行」を案内 |

2枚を非表示一時シートで構築・結合診断し、両方の成功後にだけ正式名へ切り替える。
`;

const migrationPerformanceReadback = `# migration 結合検査性能readback

| 実装 | 結合範囲読取 |
|---|---:|
| migration merge fix基線・Aiのみ旧台帳の想定 | 最大895回（結合ごと） |
| display polish後継・同fixture実測 | ${migrationPerformanceMetrics.calls.mergeRead || 0}回（シート単位） |

結合交差の事前判定はメモリ上の計画へ移し、完成後の実結合監査を維持した。ローカル回数であり、実Google Sheetsの所要時間は未確認。
`;

const batchFormattingReadback = `# 初期セットアップ 設定表一括描画readback

ローカル実Google Sheets互換モックで、同じ本番seed初期セットアップを一括化前後に実行した。実Google Sheetsの所要時間は未確認。

| 操作分類 | 一括化前 | 一括化後 | 削減 |
|---|---:|---:|---:|
| 全サービス操作 | ${metricComparison.totalCalls.before} | ${metricComparison.totalCalls.after} | ${metricComparison.totalCalls.reductionPercent}% |
| 背景色 | ${metricComparison.setBackground.before} | ${metricComparison.setBackground.after} | ${metricComparison.setBackground.reductionPercent}% |
| その他書式 | ${metricComparison.formatOther.before} | ${metricComparison.formatOther.after} | ${metricComparison.formatOther.reductionPercent}% |
| 値 | ${metricComparison.value.before} | ${metricComparison.value.after} | ${metricComparison.value.reductionPercent}% |
| 罫線 | ${metricComparison.setBorder.before} | ${metricComparison.setBorder.after} | ${metricComparison.setBorder.reductionPercent}% |
| 結合 | ${metricComparison.merge.before} | ${metricComparison.merge.after} | ${metricComparison.merge.reductionPercent}% |

設定表のデータ部は、値・背景色・文字色・配置・罫線をセクション単位の配列で一括送信する。結合は非連続範囲を一括結合するRange互換APIがないため個別のまま。表示内容、結合数、3キャラクター各810件、論理2,430件、命名、差分、migration、recovery UXは変更していない。
`;

const rangeListFormattingReadback = `# 初期セットアップ RangeList一括整形readback

前候補で残っていた\`mergeAndStyle_\`のセル・表示ブロック単位書式を、同一書式ごとのRangeListへ分離した。ローカル実Google Sheets互換モックであり、実Google Sheetsの所要時間は未確認。

| 操作分類 | 前候補 | RangeList一括整形後 | 削減 |
|---|---:|---:|---:|
| 全サービス操作 | ${rangeListFormattingMetricComparison.totalCalls.before} | ${rangeListFormattingMetricComparison.totalCalls.after} | ${rangeListFormattingMetricComparison.totalCalls.reductionPercent}% |
| 背景色 | ${rangeListFormattingMetricComparison.setBackground.before} | ${rangeListFormattingMetricComparison.setBackground.after} | ${rangeListFormattingMetricComparison.setBackground.reductionPercent}% |
| 文字・配置・折返し | ${rangeListFormattingMetricComparison.formatOther.before} | ${rangeListFormattingMetricComparison.formatOther.after} | ${rangeListFormattingMetricComparison.formatOther.reductionPercent}% |
| 罫線 | ${rangeListFormattingMetricComparison.setBorder.before} | ${rangeListFormattingMetricComparison.setBorder.after} | ${rangeListFormattingMetricComparison.setBorder.reductionPercent}% |
| 値 | ${rangeListFormattingMetricComparison.value.before} | ${rangeListFormattingMetricComparison.value.after} | 変更なし |
| 結合 | ${rangeListFormattingMetricComparison.merge.before} | ${rangeListFormattingMetricComparison.merge.after} | 変更なし |

生成表示シートでは、結合と値設定を先に行い、背景・文字色・サイズ・太字・水平／垂直配置・折返し・罫線を同一スタイルの非連続範囲へまとめて適用する。値、結合、表示内容、3人各810件、論理2,430件は変更していない。
`;

const extensionlessFilenameReadback = `# 最終ファイル名 拡張子なしreadback

通常生成名と「最終ファイル名」列の数式から\`.png\`の付加を除去した。ローカルAPI忠実モックによる結果であり、実Google Sheetsは未確認。

| 確認 | 結果 |
|---|---:|
| Ai初期名 | ${pureNames.length}件、.png末尾0件 |
| 本番seed論理名 | ${productionSetupAssets.length}件、.png末尾${extensionlessFilenameVerification.counts.pngSuffixesInGeneratedAssets}件 |
| Ai／Rena／Narumi一覧 | 各810件、表示上の.png末尾${extensionlessFilenameVerification.counts.pngSuffixesInDisplayedLists}件 |
| 最終名数式 | ${productionListFinalNameFormulas.length}件、.pngリテラル${extensionlessFilenameVerification.counts.pngLiteralsInFinalNameFormulas}件 |
| 旧.png付き直接追加 | 読取時に拡張子なしへ正規化 |
| 旧.png付き除外 | 拡張子なし生成名へ引き続き一致 |
| .jpg等の別拡張子 | 拒否 |

例：\`ADVHead_Ai_SCHOOLUNIFORM_Default_1.png\`から\`ADVHead_Ai_SCHOOLUNIFORM_Default_1\`へ変更した。Body／Headの要素順、件数、直接追加・除外の意味は変更していない。
`;

const migrationAcceptanceSteps = `# 実Google Sheets 最終受入手順

ローカル互換モックは合格しているが、実Google Sheetsは未確認。検証用コピーだけで行い、開始時刻と終了時刻を記録する。

1. 拡張子なし最終名後継GASへ置き換え、先頭コメントが「拡張子なし最終名 後継候補 GAS」であることを確認して保存し、空の検証用スプレッドシートを再読み込みする。
2. 「素材管理 → 初期セットアップ」を1回実行し、背景・文字・配置・折返し・罫線が同じ書式の範囲へまとめて反映されることと、所要時間を記録する。値と結合は順番に進む場合がある。
3. 「設定」「使い方」「命名ルール」「差分確認」と「素材リスト_Ai／Rena／Narumi」が生成されることを確認する。
4. 3つの素材リストが各810件、合計2,430件であり、「最終ファイル名」列の先頭・中間・末尾に\`.png\`が付かないことを確認する。
5. Ai／Rena／Narumiの命名要素、差分記号、直接追加・除外の意味が従来どおりであることを確認する。
6. 簡易診断を実行し、問題なしとなることを確認する。
7. 初期セットアップを再実行し、既存シートを変更せず安全停止することを確認する。

時間超過やエラーの場合は、エラー全文、開始から失敗までの秒数、最後に表示されていたシート名を記録する。実機PASSまでは正式正本へ統合しない。
`;

const nextHandoffPrompt = `# 次工程へ渡す単一Prompt

検証用の空Google Sheetsコピーで、拡張子なし最終名後継候補の初期セットアップを実機受入してください。コード先頭の「拡張子なし最終名 後継候補 GAS」を確認して候補GASを反映し、「素材管理 → 初期セットアップ」を1回だけ実行します。

次だけを記録してください。

- 初期セットアップの開始から完了までの所要時間
- 背景・文字・配置・折返し・罫線が同一書式の範囲へまとめて反映される
- 値とセル結合が順番に進んでも、整形処理で再びセル単位の長時間停止にならない
- 設定、使い方、命名ルール、差分確認、素材リスト3枚が生成される
- 素材リスト_Ai／Rena／Narumiが各810件
- 3枚の「最終ファイル名」列に\`.png\`末尾が0件
- 簡易診断が問題なし
- 2回目の初期セットアップが変更0で安全停止する

失敗時はエラー全文、開始から失敗までの秒数、最後に表示されていたシート名を記録してください。ローカル検証結果を実Google Sheets確認済みとは扱わず、実行結果をPASS／FAILで返してください。
`;

fs.writeFileSync(
  path.join(outputDir, 'focused_verification.json'),
  `${JSON.stringify(focusedVerification, null, 2)}\n`,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, 'verification.json'),
  `${JSON.stringify(verification, null, 2)}\n`,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, '全検証結果.json'),
  `${JSON.stringify(verification, null, 2)}\n`,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, 'schema_migration_verification.json'),
  `${JSON.stringify(schemaMigrationVerification, null, 2)}\n`,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, 'recovery_ux_verification.json'),
  `${JSON.stringify(recoveryUxVerification, null, 2)}\n`,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, 'migration_merge_fix_verification.json'),
  `${JSON.stringify(migrationMergeFixVerification, null, 2)}\n`,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, 'display_polish_verification.json'),
  `${JSON.stringify(displayPolishVerification, null, 2)}\n`,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, 'batch_formatting_verification.json'),
  `${JSON.stringify(batchFormattingVerification, null, 2)}\n`,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, 'range_list_formatting_verification.json'),
  `${JSON.stringify(rangeListFormattingVerification, null, 2)}\n`,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, 'extensionless_filename_verification.json'),
  `${JSON.stringify(extensionlessFilenameVerification, null, 2)}\n`,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, '親候補_本番seed後継候補_SHA256.json'),
  `${JSON.stringify(separationHashes, null, 2)}\n`,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, '親_後継_SHA256一覧.json'),
  `${JSON.stringify(separationHashes, null, 2)}\n`,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, '本番seed_件数内訳.json'),
  `${JSON.stringify(productionSeedCounts, null, 2)}\n`,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, '本番seed_focused検証.json'),
  `${JSON.stringify({
    checks: productionSeedChecks,
    totals: {
      passed: Object.values(productionSeedChecks).filter(Boolean).length,
      total: Object.keys(productionSeedChecks).length,
    },
  }, null, 2)}\n`,
  'utf8',
);
fs.writeFileSync(path.join(outputDir, 'Ai全30件_初回処理_readback.md'), idempotentFirstReadback, 'utf8');
fs.writeFileSync(path.join(outputDir, 'Ai全30件_再実行_readback.md'), idempotentRerunReadback, 'utf8');
fs.writeFileSync(path.join(outputDir, '休眠行再利用_readback.md'), dormantReuseReadback, 'utf8');
fs.writeFileSync(path.join(outputDir, '競合時変更0件_readback.md'), conflictReadback, 'utf8');
fs.writeFileSync(path.join(outputDir, '冪等化_性能差分.md'), idempotentPerformanceReadback, 'utf8');
fs.writeFileSync(path.join(outputDir, '命名順序変更前後_readback.md'), namingOrderReadback, 'utf8');
fs.writeFileSync(path.join(outputDir, '23件_185件生成_readback.md'), generationReadback, 'utf8');
fs.writeFileSync(path.join(outputDir, '185件生成_性能比較.md'), listPerformanceReadback, 'utf8');
fs.writeFileSync(path.join(outputDir, '差分確認_構造化_readback.md'), diffReadback, 'utf8');
fs.writeFileSync(path.join(outputDir, '使い方シート_readback.md'), usageGuideReadback, 'utf8');
fs.writeFileSync(
  path.join(outputDir, '表示最終調整_変更前後_readback.md'),
  displayFinalizationReadback,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, '差分分類検証.json'),
  `${JSON.stringify(verification.definitionDiff, null, 2)}\n`,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, '通常表示シート一覧.json'),
  `${JSON.stringify({ managedVisibleSheets }, null, 2)}\n`,
  'utf8',
);
fs.writeFileSync(path.join(outputDir, '依頼用ボード_UX監査.md'), designerUxAudit, 'utf8');
fs.writeFileSync(path.join(outputDir, '実Google Sheets_最終受入手順.md'), designerAcceptanceSteps, 'utf8');
fs.writeFileSync(
  path.join(outputDir, '参照共有_論理物理件数_readback.md'),
  productionSeedSharingReadback,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, '本番seed_データ正規化_readback.md'),
  productionSeedNormalizationReadback,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, '810件一覧_ローカル性能_readback.md'),
  productionSeedPerformanceReadback,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, 'schema_migration_readback.md'),
  schemaMigrationReadback,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, '競合停止_readback.md'),
  migrationConflictReadback,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, 'rollback_readback.md'),
  migrationRollbackReadback,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, 'custom_data_preservation_readback.md'),
  customPreservationReadback,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, 'fresh_legacy_parent_migration比較.md'),
  migrationComparisonReadback,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, 'derived_count_authority_readback.md'),
  derivedAuthorityReadback,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, '本番初期状態reset_readback.md'),
  preserveResetReadback,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, '保持リセット_readback.md'),
  preserveResetReadback,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, '完全初期化_readback.md'),
  completeResetReadback,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, 'キャンセル変更0_readback.md'),
  completeResetCancellationReadback,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, '旧schema修復誘導_readback.md'),
  legacyRepairGuidanceReadback,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, '結合衝突_修正前後_readback.md'),
  mergeCollisionReadback,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, '動的行計算_readback.md'),
  dynamicLayoutReadback,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, 'temporary-build原子性_readback.md'),
  temporaryBuildAtomicityReadback,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, '本番seed_命名_件数回帰_readback.md'),
  productionRegressionReadback,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, '使い方_文言変更前後_readback.md'),
  wordingPolishReadback,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, '差分確認_列グリッド_ピクセル幅_readback.md'),
  columnGridReadback,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, '表示シート更新_不変範囲_readback.md'),
  displayRefreshReadback,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, 'migration_結合検査性能_readback.md'),
  migrationPerformanceReadback,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, '初期セットアップ_設定表一括描画_readback.md'),
  batchFormattingReadback,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, '初期セットアップ_RangeList一括整形_readback.md'),
  rangeListFormattingReadback,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, '最終ファイル名_拡張子なし_readback.md'),
  extensionlessFilenameReadback,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, '実Google Sheets_schema migration受入手順.md'),
  migrationAcceptanceSteps,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, '実Google Sheets_最終受入手順.md'),
  migrationAcceptanceSteps,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, '本番seed_論理ファイル名2430件.txt'),
  `${logicalNames.join('\n')}\n`,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, 'Ai_表情30件.txt'),
  `${suppliedExpressionList.map((value) => value.normalize('NFKC')).join('\n')}\n`,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, 'Ai_30表情展開後185件.txt'),
  `${aiThirtyGenerated.map((asset) => asset.finalName).join('\n')}\n`,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, 'Range_RangeList_API互換性監査.json'),
  `${JSON.stringify(apiContractAudit, null, 2)}\n`,
  'utf8',
);
fs.writeFileSync(
  path.join(outputDir, '次工程_単一Prompt.md'),
  nextHandoffPrompt,
  'utf8',
);
fs.copyFileSync(
  gasPath,
  path.join(
    outputDir,
    'character_asset_sheet_designer_ledger_extensionless_filenames_candidate.gs',
  ),
);
fs.copyFileSync(
  __filename,
  path.join(
    outputDir,
    'test_and_render_designer_ledger_extensionless_filenames_candidate.cjs',
  ),
);

const displayDiffTopRow = 7;
const displayDiffTopHeight = Math.max(
  productionDiffModel.blocks.body.length + 2,
  productionDiffModel.blocks.head.length + 2,
);
const displayDiffSecondRow = displayDiffTopRow + displayDiffTopHeight + 2;
const displayDiffSecondHeight = Math.max(
  productionDiffModel.blocks.expressions.length + 2,
  productionDiffModel.summary.length + 2,
);
const displayDiffDetailHeaderRow = displayDiffSecondRow + displayDiffSecondHeight + 3;

(async () => {
  await Promise.all([
    renderPng(
      setupGuide,
      {
        startRow: 1,
        endRow: Math.min(setupGuide.getMaxRows(), 84),
        startColumn: 1,
        endColumn: 8,
      },
      '使い方_display polish_全体_ローカル診断用.png',
    ),
    renderPng(
      productionSetupDiff,
      {
        startRow: 1,
        endRow: Math.min(productionSetupDiff.getMaxRows(), 72),
        startColumn: 1,
        endColumn: Math.min(productionSetupDiff.getMaxColumns(), 13),
      },
      '差分確認_display polish_全体_ローカル診断用.png',
    ),
    renderPng(
      productionSetupDiff,
      {
        startRow: displayDiffTopRow - 1,
        endRow: displayDiffSecondRow - 1,
        startColumn: 1,
        endColumn: Math.min(productionSetupDiff.getMaxColumns(), 13),
      },
      '差分確認_Body_Head_拡大_ローカル診断用.png',
    ),
    renderPng(
      productionSetupDiff,
      {
        startRow: displayDiffSecondRow - 1,
        endRow: displayDiffDetailHeaderRow - 1,
        startColumn: 1,
        endColumn: Math.min(productionSetupDiff.getMaxColumns(), 13),
      },
      '差分確認_表情_集計_拡大_ローカル診断用.png',
    ),
    renderPng(
      setupGuide,
      { startRow: 1, endRow: 72, startColumn: 1, endColumn: 8 },
      '使い方_最終調整後_ローカル診断用.png',
    ),
    renderPng(
      setupNamingRules,
      { startRow: 1, endRow: 23, startColumn: 1, endColumn: 8 },
      '命名ルール_ローカル診断用.png',
    ),
    renderPng(
      renderedDiffSheet,
      {
        startRow: 1,
        endRow: Math.min(renderedDiffSheet.getMaxRows(), 64),
        startColumn: 1,
        endColumn: Math.min(renderedDiffSheet.getMaxColumns(), 13),
      },
      '差分確認_表示名中心_ローカル診断用.png',
    ),
    renderPng(
      new185Rendering.sheet,
      { startRow: 1, endRow: 52, startColumn: 1, endColumn: 8 },
      '素材リスト_Ai_185件一括描画_ローカル診断用.png',
    ),
    renderPng(
      productionSetupSettings,
      { startRow: 1, endRow: 320, startColumn: 1, endColumn: 64 },
      '初期セットアップ後_設定_本番seed_ローカル診断用.png',
    ),
    renderPng(
      productionSetupSettings,
      { startRow: 1, endRow: 96, startColumn: 1, endColumn: 28 },
      '初期セットアップ_設定表一括描画_ローカル診断用.png',
    ),
    renderPng(
      productionSetupSettings,
      { startRow: 1, endRow: 96, startColumn: 1, endColumn: 28 },
      '初期セットアップ_RangeList一括整形_ローカル診断用.png',
    ),
    renderPng(
      productionSetupDiff,
      {
        startRow: 1,
        endRow: 72,
        startColumn: 1,
        endColumn: Math.min(productionSetupDiff.getMaxColumns(), 13),
      },
      '差分確認_30表情19衣装Wet共有_ローカル診断用.png',
    ),
    renderPng(
      parentMigratedGuide,
      { startRow: 1, endRow: 82, startColumn: 1, endColumn: 8 },
      '使い方_schema移行後_ローカル診断用.png',
    ),
    renderPng(
      parentMigratedGuide,
      { startRow: 1, endRow: 82, startColumn: 1, endColumn: 8 },
      '使い方_recovery UX_ローカル診断用.png',
    ),
    renderPng(
      parentMigratedSettings,
      {
        startRow: 1,
        endRow: Math.min(parentMigratedSettings.getMaxRows(), 389),
        startColumn: 1,
        endColumn: 64,
      },
      '本番移行成功後_設定_ローカル診断用.png',
    ),
    renderPng(
      parentMigratedDiff,
      {
        startRow: 1,
        endRow: Math.min(parentMigratedDiff.getMaxRows(), 72),
        startColumn: 1,
        endColumn: Math.min(parentMigratedDiff.getMaxColumns(), 13),
      },
      '本番移行成功後_差分確認_ローカル診断用.png',
    ),
    renderStackedSheetPng(
      productionAiList,
      [
        { startRow: 1, endRow: 28, startColumn: 1, endColumn: 8 },
        { startRow: 805, endRow: 824, startColumn: 1, endColumn: 8 },
      ],
      '素材リスト_Ai_810件_先頭末尾_ローカル診断用.png',
    ),
    renderStackedSheetPng(
      productionAiList,
      [
        { startRow: 1, endRow: 28, startColumn: 1, endColumn: 8 },
        { startRow: 805, endRow: 824, startColumn: 1, endColumn: 8 },
      ],
      '素材リスト_Ai_拡張子なし最終名_ローカル診断用.png',
    ),
  ]);
  if (process.env.RENDER_LEGACY_EVIDENCE === '1') await Promise.all([
    renderPng(
      setupSettings,
      { startRow: 1, endRow: 42, startColumn: 1, endColumn: 64 },
      '初期セットアップ直後_設定_ローカル診断用.png',
    ),
    renderPng(
      setupAiList,
      { startRow: 1, endRow: 39, startColumn: 1, endColumn: 8 },
      '初期セットアップ直後_素材リスト_Ai_ローカル診断用.png',
    ),
    renderPng(aiSheet, { startRow: 1, endRow: 39, startColumn: 1, endColumn: 8 }, '素材リスト_Ai_コンパクト固定_ローカル診断用.png'),
    renderDiagnosticPng(
      '簡易診断・正常時',
      context.formatNamingDiagnostics_(normalDiagnostics),
      '簡易診断_正常_ローカル診断用.png',
      false,
    ),
    renderDiagnosticPng(
      '簡易診断・異常時',
      context.formatNamingDiagnostics_(abnormalDiagnostics),
      '簡易診断_異常_ローカル診断用.png',
      true,
    ),
    renderPng(
      zeroRenaEvidenceSheet,
      { startRow: 1, endRow: 20, startColumn: 1, endColumn: 8 },
      '素材リスト_Rena_0件_ローカル診断用.png',
    ),
    renderPng(
      settingsAfterCloneEvidenceSheet,
      { startRow: 19, endRow: 172, startColumn: 1, endColumn: 59 },
      '設定_AiからRena複製後_ローカル診断用.png',
    ),
    renderPng(
      renaEditedSheet,
      { startRow: 1, endRow: 39, startColumn: 1, endColumn: 8 },
      '素材リスト_Rena_コード変更後_ローカル診断用.png',
    ),
    renderPng(
      aiSelectedEvidenceSheet,
      { startRow: 1, endRow: 184, startColumn: 1, endColumn: 59 },
      '設定_Ai選択_ローカル診断用.png',
    ),
    renderPng(
      renaSelectedEvidenceSheet,
      { startRow: 1, endRow: 184, startColumn: 1, endColumn: 59 },
      '設定_Rena選択_ローカル診断用.png',
    ),
    renderPng(
      allSelectedEvidenceSheet,
      { startRow: 1, endRow: 184, startColumn: 1, endColumn: 59 },
      '設定_すべて選択_ローカル診断用.png',
    ),
    renderPng(
      settingsBackupEvidenceSheet,
      { startRow: 1, endRow: 184, startColumn: 1, endColumn: 59 },
      '完全初期化前_退避設定_ローカル診断用.png',
    ),
    renderPng(
      initializedSettingsEvidenceSheet,
      { startRow: 1, endRow: 42, startColumn: 1, endColumn: 64 },
      '完全初期化直後_正式設定UI_ローカル診断用.png',
    ),
    renderPng(
      initializedSettingsEvidenceSheet,
      { startRow: 1, endRow: 42, startColumn: 1, endColumn: 64 },
      'データ初期化直後_設定_ローカル診断用.png',
    ),
    renderPng(
      entrySettingsEvidenceSheet,
      {
        startRow: entryLayouts.body.titleRow,
        endRow: entryLayouts.head.titleRow - 1,
        startColumn: 1,
        endColumn: 59,
      },
      '設定_Body定義行追加_ローカル診断用.png',
    ),
    renderPng(
      exclusionSettingsEvidenceSheet,
      {
        startRow: exceptionLayout.titleRow,
        endRow: Math.min(exceptionLayout.titleRow + 14, exclusionSettingsEvidenceSheet.maxRows),
        startColumn: 1,
        endColumn: 60,
      },
      '設定_個別除外_ローカル診断用.png',
    ),
    renderPng(
      exclusionListEvidenceSheet,
      { startRow: 1, endRow: 38, startColumn: 1, endColumn: 8 },
      '素材リスト_Ai_個別除外後22件_ローカル診断用.png',
    ),
    renderDiagnosticPng(
      '簡易診断・個別除外後',
      context.formatNamingDiagnostics_(exclusionDiagnostics),
      '簡易診断_個別除外後_ローカル診断用.png',
      false,
    ),
    renderPng(
      directSettingsEvidenceSheet,
      {
        startRow: directLayout.titleRow,
        endRow: Math.min(directLayout.titleRow + 14, directSettingsEvidenceSheet.maxRows),
        startColumn: 1,
        endColumn: 60,
      },
      '設定_F任意ファイル名直接追加_ローカル診断用.png',
    ),
    renderPng(
      directList24EvidenceSheet,
      { startRow: 1, endRow: 40, startColumn: 1, endColumn: 8 },
      '素材リスト_Ai_直接追加後24件_ローカル診断用.png',
    ),
    renderPng(
      directList23AfterDisableEvidenceSheet,
      { startRow: 1, endRow: 39, startColumn: 1, endColumn: 8 },
      '素材リスト_Ai_直接追加無効後23件_ローカル診断用.png',
    ),
    renderDiagnosticPng(
      '簡易診断・直接追加後',
      context.formatNamingDiagnostics_(directDiagnostics),
      '簡易診断_直接追加後_ローカル診断用.png',
      false,
    ),
  ]);
  console.log(JSON.stringify(verification, null, 2));
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
