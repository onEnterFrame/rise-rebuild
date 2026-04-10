import { supabaseAdmin } from './supabase.js';

const BUCKET = 'course-assets';

/**
 * Upload extracted assets to Supabase Storage.
 * Returns a map of {original_filename: storage_path}.
 */
export async function uploadAssets(
  userId: string,
  courseId: string,
  assets: Array<{ path: string; data: Buffer }>
): Promise<Record<string, string>> {
  const assetsMap: Record<string, string> = {};

  for (const asset of assets) {
    const storagePath = `${userId}/${courseId}/${asset.path}`;

    // Determine content type
    const contentType = getContentType(asset.path);

    const { error } = await supabaseAdmin.storage
      .from(BUCKET)
      .upload(storagePath, asset.data, {
        contentType,
        upsert: true
      });

    if (error) {
      console.error(`[AssetProcessor] Failed to upload ${asset.path}:`, error.message);
      continue;
    }

    assetsMap[asset.path] = storagePath;
  }

  console.log(`[AssetProcessor] Uploaded ${Object.keys(assetsMap).length}/${assets.length} assets`);
  return assetsMap;
}

/**
 * Generate signed URLs for assets
 */
export async function getSignedUrls(
  assetsMap: Record<string, string>,
  expiresIn = 3600
): Promise<Record<string, string>> {
  const signedUrls: Record<string, string> = {};

  const paths = Object.entries(assetsMap);
  if (paths.length === 0) return signedUrls;

  // Batch sign URLs
  const { data, error } = await supabaseAdmin.storage
    .from(BUCKET)
    .createSignedUrls(
      paths.map(([, storagePath]) => storagePath),
      expiresIn
    );

  if (error) {
    console.error('[AssetProcessor] Failed to create signed URLs:', error.message);
    return signedUrls;
  }

  if (data) {
    paths.forEach(([originalPath], index) => {
      if (data[index]?.signedUrl) {
        signedUrls[originalPath] = data[index].signedUrl;
      }
    });
  }

  return signedUrls;
}

/**
 * Delete all assets for a course
 */
export async function deleteAssets(userId: string, courseId: string): Promise<void> {
  const prefix = `${userId}/${courseId}/`;

  const { data: files } = await supabaseAdmin.storage
    .from(BUCKET)
    .list(prefix, { limit: 1000 });

  if (files && files.length > 0) {
    const paths = files.map(f => `${prefix}${f.name}`);
    await supabaseAdmin.storage.from(BUCKET).remove(paths);
    console.log(`[AssetProcessor] Deleted ${paths.length} assets for course ${courseId}`);
  }
}

function getContentType(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase();
  const types: Record<string, string> = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    gif: 'image/gif',
    svg: 'image/svg+xml',
    webp: 'image/webp',
    mp4: 'video/mp4',
    webm: 'video/webm',
    mp3: 'audio/mpeg',
    ogg: 'audio/ogg',
    wav: 'audio/wav',
    pdf: 'application/pdf',
    json: 'application/json',
    js: 'application/javascript',
    css: 'text/css',
    html: 'text/html',
    woff: 'font/woff',
    woff2: 'font/woff2',
    ttf: 'font/ttf'
  };
  return types[ext || ''] || 'application/octet-stream';
}
