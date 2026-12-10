import ExcelJS from 'exceljs';
import fs from 'node:fs/promises';
import { sqlRows } from './upload.js';

const COLUMNS = [
  ['user_id', 18], ['user_name', 32], ['user_email', 40],
  ['user_phone', 22], ['phone_verified', 18], ['access_level', 16], ['date_created', 30]
];

export async function renderUsersXlsx(manifestFilename, outputFilename, expectedRows, log, exportId) {
  const started = Date.now();
  const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({
    filename: outputFilename, useStyles: true, useSharedStrings: false
  });
  let outputError;
  workbook.stream.on('error', error => { outputError = error; });
  let sheet, sheetCount = 0, sheetRows = 0, rowsWritten = 0;
  function startSheet() {
    sheetCount++;
    sheet = workbook.addWorksheet(sheetCount === 1 ? 'Users' : `Users ${sheetCount}`,
      { views: [{ state: 'frozen', ySplit: 1 }] });
    sheet.columns = COLUMNS.map(([key, width]) => ({ key, width }));
    const header = sheet.addRow(COLUMNS.map(([key]) => key));
    header.font = { bold: true };
    header.commit();
    sheetRows = 0;
  }
  function finishSheet() {
    sheet.autoFilter = { from: { row: 1, column: 1 },
      to: { row: sheetRows + 1, column: COLUMNS.length } };
    sheet.commit();
  }
  log?.info({ event: 'users_xlsx_started', exportId, totalRows: expectedRows }, 'Creating user spreadsheet');
  try {
    startSheet();
    for await (const record of sqlRows(manifestFilename)) {
      if (outputError) throw outputError;
      if (sheetRows === 1048575) { finishSheet(); startSheet(); }
      sheet.addRow(COLUMNS.map(([key]) => {
        const value = record[key];
        if (value == null) return null;
        if (key === 'user_id' || key === 'user_phone') return String(value);
        // Never pass user data as ExcelJS formula/hyperlink objects.
        return typeof value === 'number' || typeof value === 'boolean' ? value : String(value);
      })).commit();
      sheetRows++;
      rowsWritten++;
      if (rowsWritten % 5000 === 0) log?.info({ event: 'users_xlsx_progress', exportId,
        rowsWritten, totalRows: expectedRows }, 'Writing user spreadsheet');
    }
    if (rowsWritten !== expectedRows) throw new Error('users_manifest_count_mismatch');
    finishSheet();
    await workbook.commit();
    if (outputError) throw outputError;
    const { size: bytes } = await fs.stat(outputFilename);
    log?.info({ event: 'users_xlsx_completed', exportId, rowsWritten, sheetCount,
      sizeBytes: bytes, durationMs: Date.now() - started }, 'User spreadsheet created');
    return { bytes, rowsWritten, sheetCount };
  } catch (error) {
    workbook.stream.destroy();
    log?.error({ event: 'users_xlsx_failed', exportId, rowsWritten,
      errorType: error.name }, 'User spreadsheet generation failed');
    throw error;
  }
}
