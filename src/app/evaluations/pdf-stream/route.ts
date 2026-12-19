import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export async function GET() {
  try {
    // Tìm file PDF mẫu trong thư mục PDF-data-test (hoặc fallback thư mục PDF cũ)
    const candidateDirs = ['PDF-data-test', 'PDF'];
    const fileName = 'Report_DATH_Group_2433037_2310133_2310182.pdf';
    const pdfPath = candidateDirs
      .map((dir) => path.resolve(process.cwd(), '..', dir, fileName))
      .find((p) => fs.existsSync(p));

    if (!pdfPath) {
      return new NextResponse('Không tìm thấy file PDF báo cáo mẫu', { status: 404 });
    }

    const fileBuffer = fs.readFileSync(pdfPath);

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'inline; filename="Report_DATH_Group_2433037_2310133_2310182.pdf"',
        'Cache-Control': 'public, max-age=3600',
      },
    });
  } catch (error) {
    console.error('Error streaming PDF:', error);
    return new NextResponse('Lỗi khi đọc file PDF báo cáo', { status: 500 });
  }
}

