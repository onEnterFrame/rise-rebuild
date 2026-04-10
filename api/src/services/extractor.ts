import JSZip from 'jszip';

export interface ExtractionResult {
  courseData: Record<string, unknown>;
  format: 'courseData' | 'fetchCourse' | 'resolveJsonp';
  assets: Array<{ path: string; data: Buffer }>;
}

/**
 * Extract course data from a Rise SCORM/xAPI ZIP package.
 * Supports 3 published formats:
 *   A) window.courseData = "base64..."        (older)
 *   B) deserialize("base64...")              (newer)
 *   C) window.i18n + locales/[lang].js       (localized)
 */
export async function extractFromZip(zipBuffer: Buffer): Promise<ExtractionResult> {
  const zip = await JSZip.loadAsync(zipBuffer);

  // Find scormcontent/index.html
  const indexPath = findFile(zip, 'scormcontent/index.html');
  if (!indexPath) {
    throw new Error('Could not find scormcontent/index.html in ZIP');
  }

  const indexHtml = await zip.file(indexPath)!.async('string');

  // Try each format in order
  let courseData: Record<string, unknown> | null = null;
  let format: ExtractionResult['format'] = 'courseData';

  // Format A: window.courseData = "base64..."
  const formatA = indexHtml.match(/window\.courseData\s*=\s*"([^"]+)"/);
  if (formatA) {
    console.log('[Extractor] Detected Format A: window.courseData');
    courseData = decodeBase64Json(formatA[1]);
    format = 'courseData';
  }

  // Format B: deserialize("base64...")
  if (!courseData) {
    const formatB = indexHtml.match(/deserialize\("([^"]+)"\)/);
    if (formatB) {
      console.log('[Extractor] Detected Format B: deserialize/fetchCourse');
      courseData = decodeBase64Json(formatB[1]);
      format = 'fetchCourse';
    }
  }

  // Format C: window.i18n + locales/[lang].js with __resolveJsonp
  if (!courseData) {
    const i18nMatch = indexHtml.match(/window\.i18n\s*=\s*(\{[^}]+\})/);
    if (i18nMatch) {
      console.log('[Extractor] Detected Format C: i18n/resolveJsonp');
      format = 'resolveJsonp';

      // Parse available locales
      let i18nConfig: { available?: string[]; default?: string };
      try {
        i18nConfig = JSON.parse(i18nMatch[1].replace(/'/g, '"'));
      } catch {
        i18nConfig = { available: ['und'], default: 'und' };
      }

      const defaultLang = i18nConfig.default || (i18nConfig.available?.[0]) || 'und';

      // Find locale file
      const localePath = findFile(zip, `scormcontent/locales/${defaultLang}.js`);
      if (!localePath) {
        throw new Error(`Could not find locale file for "${defaultLang}"`);
      }

      const localeJs = await zip.file(localePath)!.async('string');

      // Extract base64 from __resolveJsonp("course:lang", "base64...")
      const jsonpMatch = localeJs.match(/__resolveJsonp\s*\(\s*"[^"]+"\s*,\s*"([^"]+)"\s*\)/);
      if (!jsonpMatch) {
        throw new Error('Could not find __resolveJsonp data in locale file');
      }

      courseData = decodeBase64Json(jsonpMatch[1]);
    }
  }

  if (!courseData) {
    throw new Error('Could not detect Rise course data format in index.html');
  }

  // Extract assets from scormcontent/assets/
  const assets: Array<{ path: string; data: Buffer }> = [];
  const assetPrefix = findAssetPrefix(zip);

  if (assetPrefix) {
    for (const [path, file] of Object.entries(zip.files)) {
      if (path.startsWith(assetPrefix) && !file.dir) {
        const data = await file.async('nodebuffer');
        // Store relative path from scormcontent/assets/
        const relativePath = path.substring(assetPrefix.length);
        if (relativePath) {
          assets.push({ path: relativePath, data });
        }
      }
    }
  }

  console.log(`[Extractor] Extracted ${assets.length} assets, format: ${format}`);

  return { courseData, format, assets };
}

/**
 * Decode base64 string to JSON object
 */
function decodeBase64Json(base64: string): Record<string, unknown> {
  const buffer = Buffer.from(base64, 'base64');
  const json = buffer.toString('utf-8');
  return JSON.parse(json);
}

/**
 * Find a file in the ZIP, handling case-insensitive and nested paths
 */
function findFile(zip: JSZip, targetPath: string): string | null {
  const lower = targetPath.toLowerCase();

  // Direct match
  if (zip.file(targetPath)) return targetPath;

  // Case-insensitive search
  for (const path of Object.keys(zip.files)) {
    if (path.toLowerCase() === lower) return path;
    // Handle ZIP files that have the content in a subdirectory
    if (path.toLowerCase().endsWith('/' + lower)) return path;
  }

  return null;
}

/**
 * Find the assets directory prefix in the ZIP
 */
function findAssetPrefix(zip: JSZip): string | null {
  for (const path of Object.keys(zip.files)) {
    const lower = path.toLowerCase();
    if (lower.includes('scormcontent/assets/')) {
      const idx = lower.indexOf('scormcontent/assets/');
      return path.substring(0, idx + 'scormcontent/assets/'.length);
    }
  }
  return null;
}

/**
 * Analyze extracted course data and return summary info
 */
export function analyzeCourseData(courseData: Record<string, unknown>) {
  const course = (courseData as any).course || courseData;

  const title = course.title || 'Untitled Course';
  const description = course.description || '';
  const color = course.color || '#333';

  const lessons = course.lessons || [];
  let blockCount = 0;

  for (const lesson of lessons) {
    const items = lesson.items || [];
    blockCount += items.length;
  }

  return {
    title,
    description,
    color,
    lessonCount: lessons.length,
    blockCount
  };
}
