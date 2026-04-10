import { Router } from 'express';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import { requireAuth, AuthenticatedRequest } from '../middleware/auth.js';
import { supabaseAdmin } from '../services/supabase.js';
import { extractFromZip, analyzeCourseData } from '../services/extractor.js';
import { uploadAssets } from '../services/assetProcessor.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 200 * 1024 * 1024 } // 200MB
});

export const uploadRouter = Router();

/**
 * POST /api/upload
 * Upload a Rise SCORM/xAPI ZIP package for extraction
 */
uploadRouter.post('/upload', requireAuth, upload.single('file'), async (req: AuthenticatedRequest, res) => {
  try {
    const file = req.file;
    if (!file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    if (!file.originalname.toLowerCase().endsWith('.zip')) {
      return res.status(400).json({ error: 'File must be a ZIP package' });
    }

    const userId = req.userId!;
    const courseId = uuidv4();

    // Create course record with processing status
    const { error: insertError } = await supabaseAdmin
      .from('courses')
      .insert({
        id: courseId,
        user_id: userId,
        filename: file.originalname,
        status: 'processing'
      });

    if (insertError) {
      console.error('[Upload] Insert error:', insertError);
      return res.status(500).json({ error: 'Failed to create course record' });
    }

    // Return immediately, process in background
    res.json({
      success: true,
      courseId,
      status: 'processing',
      message: 'Upload received, extraction in progress'
    });

    // Background processing
    processUpload(userId, courseId, file.buffer).catch(err => {
      console.error('[Upload] Background processing failed:', err);
    });

  } catch (error: any) {
    console.error('[Upload] Error:', error);
    res.status(500).json({ error: error.message || 'Upload failed' });
  }
});

/**
 * Background extraction pipeline
 */
async function processUpload(userId: string, courseId: string, zipBuffer: Buffer) {
  try {
    console.log(`[Upload] Processing course ${courseId}...`);

    // Extract course data from ZIP
    const { courseData, format, assets } = await extractFromZip(zipBuffer);

    // Analyze course structure
    const analysis = analyzeCourseData(courseData);
    console.log(`[Upload] Extracted: "${analysis.title}" - ${analysis.lessonCount} lessons, ${analysis.blockCount} blocks, ${assets.length} assets`);

    // Upload assets to Supabase Storage
    let assetsMap: Record<string, string> = {};
    if (assets.length > 0) {
      assetsMap = await uploadAssets(userId, courseId, assets);
    }

    // Update course record with extracted data
    await supabaseAdmin
      .from('courses')
      .update({
        title: analysis.title,
        description: analysis.description,
        course_color: analysis.color,
        lesson_count: analysis.lessonCount,
        block_count: analysis.blockCount,
        asset_count: assets.length,
        course_data: courseData,
        assets_map: assetsMap,
        format_detected: format,
        status: 'ready',
        updated_at: new Date().toISOString()
      })
      .eq('id', courseId);

    console.log(`[Upload] Course ${courseId} ready`);

  } catch (error: any) {
    console.error(`[Upload] Extraction failed for ${courseId}:`, error);

    await supabaseAdmin
      .from('courses')
      .update({
        status: 'failed',
        error_message: error.message || 'Extraction failed',
        updated_at: new Date().toISOString()
      })
      .eq('id', courseId);
  }
}
