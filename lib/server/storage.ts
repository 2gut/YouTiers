import { put } from '@vercel/blob';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

export async function storeImage(file: File, folder: string, extension: string): Promise<string> {
  const filename = `${randomUUID()}${extension}`;
  const token = process.env.BLOB_READ_WRITE_TOKEN;

  if (token) {
    const blob = await put(folder ? `${folder}/${filename}` : filename, file, {
      access: 'public',
      token,
      addRandomSuffix: false,
      contentType: file.type,
    });
    return blob.url;
  }

  // Local development fallback. Vercel's filesystem is read-only, so production
  // requires BLOB_READ_WRITE_TOKEN.
  const directory = path.join(process.cwd(), 'public', 'uploads', folder);
  await fs.mkdir(directory, { recursive: true });
  await fs.writeFile(path.join(directory, filename), Buffer.from(await file.arrayBuffer()), { flag: 'wx' });
  return `/uploads/${folder ? `${folder}/` : ''}${filename}`;
}
