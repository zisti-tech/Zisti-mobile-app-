import type { Request } from 'express';
import { AppError } from '../types/errors';

export interface ParsedMultipartFile {
  fieldName: string;
  originalName: string;
  mimeType: string;
  buffer: Buffer;
}

export interface ParsedMultipartResult {
  fields: Record<string, string>;
  files: ParsedMultipartFile[];
}

export function sanitizeFilename(rawName: string): string {
  const base = rawName.split(/[/\\]/).pop() || 'document';
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/\.{2,}/g, '.');
  return cleaned.slice(0, 120) || 'document';
}

export async function parseMultipartFormData(
  req: Request,
  maxBytes: number = 6 * 1024 * 1024,
): Promise<ParsedMultipartResult> {
  const contentType = req.headers['content-type'] || '';
  const boundaryMatch = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType);
  if (!contentType.toLowerCase().includes('multipart/form-data') || !boundaryMatch) {
    throw new AppError(400, 'INVALID_CONTENT_TYPE', 'Expected multipart/form-data request.');
  }
  const boundary = (boundaryMatch[1] || boundaryMatch[2]).trim();
  const boundaryBuffer = Buffer.from(`--${boundary}`);

  const chunks: Buffer[] = [];
  let totalBytes = 0;

  await new Promise<void>((resolve, reject) => {
    req.on('data', (chunk: Buffer) => {
      totalBytes += chunk.length;
      if (totalBytes > maxBytes) {
        req.destroy();
        reject(new AppError(413, 'FILE_TOO_LARGE', 'Uploaded payload exceeds maximum size limit.'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve());
    req.on('error', (err) => reject(err));
  });

  const body = Buffer.concat(chunks);
  const fields: Record<string, string> = {};
  const files: ParsedMultipartFile[] = [];

  let cursor = body.indexOf(boundaryBuffer);
  while (cursor !== -1) {
    const partStart = cursor + boundaryBuffer.length;
    if (body.subarray(partStart, partStart + 2).equals(Buffer.from('--'))) {
      break;
    }

    const headerStart = body.indexOf(Buffer.from('\r\n'), partStart);
    if (headerStart === -1) break;
    const headerEnd = body.indexOf(Buffer.from('\r\n\r\n'), headerStart + 2);
    if (headerEnd === -1) break;

    const headersText = body.subarray(headerStart + 2, headerEnd).toString('utf8');
    const contentStart = headerEnd + 4;
    const nextBoundary = body.indexOf(boundaryBuffer, contentStart);
    if (nextBoundary === -1) break;

    // Strip trailing \r\n before the next boundary
    let contentEnd = nextBoundary;
    if (contentEnd >= 2 && body[contentEnd - 2] === 13 && body[contentEnd - 1] === 10) {
      contentEnd -= 2;
    }
    const contentBuf = body.subarray(contentStart, contentEnd);

    const nameMatch = /name="([^"]+)"/i.exec(headersText);
    const filenameMatch = /filename="([^"]*)"/i.exec(headersText);
    const mimeMatch = /Content-Type:\s*([^\r\n;]+)/i.exec(headersText);

    if (nameMatch) {
      const fieldName = nameMatch[1];
      if (filenameMatch) {
        files.push({
          fieldName,
          originalName: sanitizeFilename(filenameMatch[1] || 'upload.bin'),
          mimeType: (mimeMatch?.[1] || 'application/octet-stream').trim().toLowerCase(),
          buffer: contentBuf,
        });
      } else {
        fields[fieldName] = contentBuf.toString('utf8');
      }
    }

    cursor = nextBoundary;
  }

  return { fields, files };
}
