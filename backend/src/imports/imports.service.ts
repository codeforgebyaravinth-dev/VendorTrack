import { InjectQueue } from '@nestjs/bullmq';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ImportStatus, ImportType } from '@prisma/client';
import { Queue } from 'bullmq';
import * as ExcelJS from 'exceljs';
import { PrismaService } from '../prisma/prisma.service';
import {
  ImportRowError,
  parseSpreadsheetBuffer,
  validateNormalizedRow,
} from './imports.parser';
import { BulkImportJobPayload } from './imports.processor';

@Injectable()
export class ImportsService {
  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue('bulk-import')
    private readonly importQueue: Queue<BulkImportJobPayload>,
  ) {}

  private normalizeType(typeParam: string): ImportType {
    const normalized = typeParam.toUpperCase() as ImportType;
    if (!Object.values(ImportType).includes(normalized)) {
      throw new BadRequestException(
        'Import type must be VENDORS, PRODUCTS, or PURCHASES',
      );
    }
    return normalized;
  }

  async preview(typeParam: string, file: Express.Multer.File, sheetName?: string) {
    if (!file) {
      throw new BadRequestException('Spreadsheet (.xlsx or .csv) is required');
    }
    const type = this.normalizeType(typeParam);
    const { sheetNames, detectedColumns, rows } = await parseSpreadsheetBuffer(
      file.buffer,
      file.originalname || 'import.xlsx',
      sheetName,
    );

    const errors: ImportRowError[] = [];
    const sampleRows: Array<Record<string, unknown>> = [];
    let validRows = 0;

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const rowNum = Number(row.__row || i + 2);
      try {
        const normalized = validateNormalizedRow(type, row);
        validRows++;
        if (sampleRows.length < 15) {
          sampleRows.push({ row: rowNum, ...normalized });
        }
      } catch (err) {
        errors.push({
          row: rowNum,
          sheet: row.__sheet,
          error: (err as Error).message,
        });
      }
    }

    return {
      type,
      fileName: file.originalname || 'import.xlsx',
      sheetNames,
      detectedColumns,
      totalRows: rows.length,
      validRows,
      errorRows: errors.length,
      sampleRows,
      errors: errors.slice(0, 50),
    };
  }

  async enqueue(
    typeParam: string,
    file: Express.Multer.File,
    userId: string,
    sheetName?: string,
  ) {
    if (!file) {
      throw new BadRequestException('Spreadsheet (.xlsx or .csv) is required');
    }
    const normalized = this.normalizeType(typeParam);

    const importJob = await this.prisma.importJob.create({
      data: {
        type: normalized,
        status: ImportStatus.PENDING,
        fileName: file.originalname || 'import.xlsx',
        createdById: userId,
      },
    });

    await this.importQueue.add('excel-import', {
      importJobId: importJob.id,
      type: normalized,
      fileName: file.originalname || 'import.xlsx',
      fileBase64: file.buffer.toString('base64'),
      userId,
      sheetName: sheetName || undefined,
    });

    return importJob;
  }

  findAll() {
    return this.prisma.importJob.findMany({
      include: { createdBy: { select: { id: true, fullName: true } } },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
  }

  async findOne(id: string) {
    const job = await this.prisma.importJob.findUnique({
      where: { id },
      include: { createdBy: { select: { id: true, fullName: true } } },
    });
    if (!job) {
      throw new NotFoundException('Import job not found');
    }
    return job;
  }

  async exportJobErrorsExcel(id: string): Promise<Buffer> {
    const job = await this.findOne(id);
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Import Errors');
    sheet.columns = [
      { header: 'Sheet', key: 'sheet', width: 18 },
      { header: 'Row Number', key: 'row', width: 14 },
      { header: 'Error Message', key: 'error', width: 65 },
    ];
    sheet.getRow(1).font = { bold: true };

    const errors = (job.errorsJson as ImportRowError[] | null) ?? [];
    for (const err of errors) {
      sheet.addRow({
        sheet: err.sheet ?? '-',
        row: err.row,
        error: err.error,
      });
    }
    if (errors.length === 0) {
      sheet.addRow({ row: '-', error: 'No errors recorded for this import job.' });
    }

    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(arrayBuffer);
  }
}
