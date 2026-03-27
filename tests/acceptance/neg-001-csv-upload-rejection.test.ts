import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import * as crypto from 'crypto';

/**
 * NEG-001: Upload non-CSV file and verify rejection with proper error
 * Source: REQ-002: CSV File Upload
 * Category: negative (critical)
 */

const BASE_URL = process.env.APP_BASE_URL || 'http://localhost:3000';
const UPLOAD_ENDPOINT = process.env.UPLOAD_ENDPOINT || '/api/import/upload';
const RECORDS_ENDPOINT = process.env.RECORDS_ENDPOINT || '/api/import/records';

let tmpDir: string;

interface UploadErrorResponse {
  error: string;
  message?: string;
}

async function uploadFile(filePath: string): Promise<{ status: number; body: UploadErrorResponse }> {
  const fileBuffer = fs.readFileSync(filePath);
  const fileName = path.basename(filePath);
  const boundary = `----FormBoundary${crypto.randomBytes(8).toString('hex')}`;

  const header = Buffer.from(
    `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${fileName}"\r\nContent-Type: application/octet-stream\r\n\r\n`
  );
  const footer = Buffer.from(`\r\n--${boundary}--\r\n`);
  const body = Buffer.concat([header, fileBuffer, footer]);

  const response = await fetch(`${BASE_URL}${UPLOAD_ENDPOINT}`, {
    method: 'POST',
    headers: {
      'Content-Type': `multipart/form-data; boundary=${boundary}`,
    },
    body,
  });

  const json = (await response.json()) as UploadErrorResponse;
  return { status: response.status, body: json };
}

async function getRecordCount(): Promise<number> {
  const response = await fetch(`${BASE_URL}${RECORDS_ENDPOINT}`);
  if (!response.ok) return 0;
  const json = (await response.json()) as { count?: number; data?: unknown[] };
  return json.count ?? json.data?.length ?? 0;
}

describe('NEG-001: Upload non-CSV file and verify rejection with proper error', () => {
  let txtFilePath: string;
  let xlsxFilePath: string;
  let oversizedCsvPath: string;
  let emptyCsvPath: string;
  let initialRecordCount: number;

  beforeAll(async () => {
    // Setup: prepare test files
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'neg-001-'));

    // (a) a .txt file
    txtFilePath = path.join(tmpDir, 'test-file.txt');
    fs.writeFileSync(txtFilePath, 'This is a plain text file, not a CSV.');

    // (b) a .xlsx file (minimal binary content to simulate)
    xlsxFilePath = path.join(tmpDir, 'test-file.xlsx');
    fs.writeFileSync(xlsxFilePath, Buffer.from('PK\x03\x04fake-xlsx-content'));

    // (c) a .csv file larger than 10MB
    oversizedCsvPath = path.join(tmpDir, 'oversized.csv');
    const headerLine = 'col1,col2,col3\n';
    const dataLine = 'value1,value2,value3\n';
    const fd = fs.openSync(oversizedCsvPath, 'w');
    fs.writeSync(fd, headerLine);
    const targetSize = 10 * 1024 * 1024 + 1024; // 10MB + 1KB
    let written = headerLine.length;
    const chunk = dataLine.repeat(1000);
    while (written < targetSize) {
      fs.writeSync(fd, chunk);
      written += chunk.length;
    }
    fs.closeSync(fd);

    // (d) an empty .csv file (0 bytes)
    emptyCsvPath = path.join(tmpDir, 'empty.csv');
    fs.writeFileSync(emptyCsvPath, '');

    // Capture initial record count to verify no records are created
    initialRecordCount = await getRecordCount();
  });

  afterAll(() => {
    // Cleanup temp files
    if (tmpDir && fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('should reject .txt file with invalid_file_type error', async () => {
    const { body } = await uploadFile(txtFilePath);

    expect(body.error).toBe('invalid_file_type');
    expect(body.message).toBe('Only .csv files are accepted');
  });

  it('should reject .xlsx file with invalid_file_type error', async () => {
    const { body } = await uploadFile(xlsxFilePath);

    expect(body.error).toBe('invalid_file_type');
    expect(body.message).toBe('Only .csv files are accepted');
  });

  it('should reject >10MB .csv file with file_too_large error and HTTP 413', async () => {
    const { status, body } = await uploadFile(oversizedCsvPath);

    expect(body.error).toBe('file_too_large');
    expect(status).toBe(413);
  });

  it('should reject empty .csv file with empty_file error', async () => {
    const { body } = await uploadFile(emptyCsvPath);

    expect(body.error).toBe('empty_file');
    expect(body.message).toBe('The uploaded file contains no data');
  });

  it('should not create any database records for rejected uploads', async () => {
    const currentRecordCount = await getRecordCount();
    expect(currentRecordCount).toBe(initialRecordCount);
  });

  it('should validate file extension case-insensitively, not MIME type', async () => {
    // Upload a .TXT file (uppercase) — should still be rejected as invalid type
    const upperTxtPath = path.join(tmpDir, 'test-file.TXT');
    fs.writeFileSync(upperTxtPath, 'uppercase extension text file');
    const { body: upperResult } = await uploadFile(upperTxtPath);
    expect(upperResult.error).toBe('invalid_file_type');

    // Upload a .CSV file (uppercase) — should be accepted (not rejected as invalid type)
    // This confirms extension check is case-insensitive
    const upperCsvPath = path.join(tmpDir, 'valid.CSV');
    fs.writeFileSync(upperCsvPath, 'col1,col2\nval1,val2\n');
    const { body: csvResult } = await uploadFile(upperCsvPath);
    expect(csvResult.error).not.toBe('invalid_file_type');
  });
});
