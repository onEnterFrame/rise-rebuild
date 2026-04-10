import { Router } from 'express';
import { requireAuth, AuthenticatedRequest } from '../middleware/auth.js';
import { supabaseAdmin } from '../services/supabase.js';
import { getSignedUrls, deleteAssets } from '../services/assetProcessor.js';

export const coursesRouter = Router();

/**
 * GET /api/courses
 * List user's courses (without course_data for performance)
 */
coursesRouter.get('/courses', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('courses')
      .select('id, filename, title, description, course_color, lesson_count, block_count, asset_count, status, format_detected, error_message, paid, build_status, build_progress, created_at, updated_at')
      .eq('user_id', req.userId!)
      .order('created_at', { ascending: false });

    if (error) throw error;
    res.json({ success: true, courses: data || [] });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/courses/:id
 * Course details + summary (no full course_data)
 */
coursesRouter.get('/courses/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('courses')
      .select('id, filename, title, description, course_color, lesson_count, block_count, asset_count, status, format_detected, error_message, paid, stripe_session_id, build_status, build_progress, created_at, updated_at')
      .eq('id', req.params.id)
      .eq('user_id', req.userId!)
      .single();

    if (error || !data) {
      return res.status(404).json({ error: 'Course not found' });
    }

    res.json({ success: true, course: data });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/courses/:id/preview
 * Full course_data for preview (available to all users with access)
 */
coursesRouter.get('/courses/:id/preview', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('courses')
      .select('id, title, course_data, assets_map, status')
      .eq('id', req.params.id)
      .eq('user_id', req.userId!)
      .single();

    if (error || !data) {
      return res.status(404).json({ error: 'Course not found' });
    }

    if (data.status === 'processing') {
      return res.status(202).json({ status: 'processing', message: 'Course is still being extracted' });
    }

    if (data.status === 'failed') {
      return res.status(400).json({ error: 'Course extraction failed' });
    }

    // Generate signed URLs for preview thumbnails
    let signedUrls: Record<string, string> = {};
    if (data.assets_map) {
      signedUrls = await getSignedUrls(data.assets_map);
    }

    res.json({
      success: true,
      course: {
        id: data.id,
        title: data.title,
        courseData: data.course_data,
        signedUrls
      }
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/courses/:id/content
 * Full course_data + signed asset URLs (requires paid=true)
 */
coursesRouter.get('/courses/:id/content', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('courses')
      .select('*')
      .eq('id', req.params.id)
      .eq('user_id', req.userId!)
      .single();

    if (error || !data) {
      return res.status(404).json({ error: 'Course not found' });
    }

    if (!data.paid) {
      return res.status(403).json({ error: 'Payment required to access full course content' });
    }

    // Generate long-lived signed URLs for extension
    let signedUrls: Record<string, string> = {};
    if (data.assets_map) {
      signedUrls = await getSignedUrls(data.assets_map, 7200); // 2 hours
    }

    res.json({
      success: true,
      course: {
        id: data.id,
        title: data.title,
        courseData: data.course_data,
        assetsMap: data.assets_map,
        signedUrls
      }
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * DELETE /api/courses/:id
 * Delete course + assets
 */
coursesRouter.delete('/courses/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.userId!;
    const courseId = req.params.id as string;

    // Verify ownership
    const { data: course } = await supabaseAdmin
      .from('courses')
      .select('id, user_id')
      .eq('id', courseId)
      .eq('user_id', userId)
      .single();

    if (!course) {
      return res.status(404).json({ error: 'Course not found' });
    }

    // Delete assets from storage
    await deleteAssets(userId, courseId);

    // Delete course record
    await supabaseAdmin
      .from('courses')
      .delete()
      .eq('id', courseId);

    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * PATCH /api/courses/:id/build-progress
 * Extension updates build progress
 */
coursesRouter.patch('/courses/:id/build-progress', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { build_status, build_progress } = req.body;

    const { error } = await supabaseAdmin
      .from('courses')
      .update({
        build_status: build_status || 'in_progress',
        build_progress: build_progress || 0,
        updated_at: new Date().toISOString()
      })
      .eq('id', req.params.id)
      .eq('user_id', req.userId!);

    if (error) throw error;
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});
