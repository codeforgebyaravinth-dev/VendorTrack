import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ImportStatus, ImportType } from '@prisma/client';
import * as ExcelJS from 'exceljs';
import { ImportsService } from './imports.service';

describe('ImportsService', () => {
  let service: ImportsService;
  let prisma: {
    importJob: { create: jest.Mock; findMany: jest.Mock; findUnique: jest.Mock };
  };
  let importQueue: { add: jest.Mock };

  beforeEach(() => {
    prisma = {
      importJob: {
        create: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn(),
      },
    };
    importQueue = { add: jest.fn().mockResolvedValue({ id: 'q1' }) };
    service = new ImportsService(prisma as never, importQueue as never);
  });

  it('validates type parameter and missing spreadsheet file', async () => {
    await expect(service.preview('INVALID', {} as Express.Multer.File)).rejects.toThrow(
      BadRequestException,
    );
    await expect(service.preview('PURCHASES', undefined as never)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('previews CSV rows accurately reporting validRows and errorRows', async () => {
    const csv = Buffer.from(
      'ITEM NAME,VENDOR,PURCHASE PRICE,DATE OF ENQUIRY\nBadam Giri,Sonu,1035/- KG,18.07.2026\n,Sonu,100,18.07.2026\n',
    );
    const res = await service.preview('PURCHASES', {
      originalname: 'rates.csv',
      buffer: csv,
    } as Express.Multer.File);

    expect(res.type).toBe(ImportType.PURCHASES);
    expect(res.totalRows).toBe(2);
    expect(res.validRows).toBe(1);
    expect(res.errorRows).toBe(1);
    expect(res.errors[0].error).toContain('Missing item / product name');
  });

  it('enqueues background import job into BullMQ and exports error report XLSX', async () => {
    prisma.importJob.create.mockResolvedValue({
      id: 'job-1',
      type: ImportType.VENDORS,
      status: ImportStatus.PENDING,
      fileName: 'vendors.xlsx',
    });

    const job = await service.enqueue(
      'vendors',
      { originalname: 'vendors.xlsx', buffer: Buffer.from('abc') } as Express.Multer.File,
      'admin-1',
      'Sheet1',
    );
    expect(job.id).toBe('job-1');
    expect(importQueue.add).toHaveBeenCalledWith(
      'excel-import',
      expect.objectContaining({
        importJobId: 'job-1',
        type: ImportType.VENDORS,
        sheetName: 'Sheet1',
      }),
    );

    prisma.importJob.findUnique.mockResolvedValue(null);
    await expect(service.findOne('none')).rejects.toThrow(NotFoundException);

    prisma.importJob.findUnique.mockResolvedValue({
      id: 'job-1',
      errorsJson: [{ sheet: 'KARYANA', row: 5, error: 'Missing item name' }],
    });
    const xlsxBuf = await service.exportJobErrorsExcel('job-1');
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(xlsxBuf as unknown as ArrayBuffer);
    expect(wb.getWorksheet('Import Errors')?.rowCount).toBe(2);
  });
});
