/**
 * Rise Rebuild - Page Script
 * Runs in Rise page context with access to Rise's internal APIs.
 *
 * KEY DIFFERENCE FROM S2R:
 * Published Rise JSON already contains blocks in Rise's native format
 * (family, type, variant, items, settings). We pass blocks through with
 * minimal changes rather than converting from a canonical format.
 *
 * Changes needed per block:
 * 1. Regenerate all IDs (block, item, answer)
 * 2. Re-upload images (fetch from signed URL → upload to Rise)
 * 3. Fix answer references (quiz correct/corrects after ID regen)
 * 4. Strip metadata (createdAt, updatedAt, author)
 *
 * New vs S2R:
 * - Section lessons (type: "section") handling
 * - Quiz lessons (type: "quiz") handling
 * - Direct block pass-through instead of conversion
 */

console.log('[RR Page] Page script loaded');

// Listen for build command from content script
window.addEventListener('message', function (event) {
  if (event.source !== window) return;
  if (event.data.type !== 'RR_START_BUILD') return;

  console.log('[RR Page] Build command received');
  const { courseData, signedUrls, courseId: dbCourseId } = event.data;

  try {
    const course = courseData.course || courseData;
    console.log('[RR Page] Course:', course.title);
    console.log('[RR Page] Lessons:', course.lessons?.length);

    if (!course.lessons || course.lessons.length === 0) {
      throw new Error('No lessons to rebuild');
    }

    showPageNotification(
      'Rebuilding ' + course.lessons.length + ' lessons...',
      'info'
    );

    runner(course, signedUrls || {});
  } catch (error) {
    console.error('[RR Page] Build failed:', error);
    reportError(error.message);
    showPageNotification('Build failed: ' + error.message, 'error');
  }
});

// ===== PROGRESS REPORTING =====

function reportProgress(message, percent) {
  window.postMessage({ type: 'RR_PROGRESS', message, percent }, '*');
  console.log('[RR Page] Progress:', percent + '% -', message);
}

function reportComplete(courseName) {
  window.postMessage({ type: 'RR_COMPLETE', courseName }, '*');
  console.log('[RR Page] Build complete!');
}

function reportError(error) {
  window.postMessage({ type: 'RR_ERROR', error }, '*');
}

function showPageNotification(message, type) {
  type = type || 'info';
  const existing = document.getElementById('rr-notification');
  if (existing) existing.remove();

  const notification = document.createElement('div');
  notification.id = 'rr-notification';
  notification.style.cssText =
    'position:fixed;top:20px;right:20px;padding:16px 20px;border-radius:8px;' +
    'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-size:14px;' +
    'font-weight:500;box-shadow:0 4px 12px rgba(0,0,0,0.15);z-index:999999;max-width:400px;';

  var colors = {
    info: { bg: '#eff6ff', text: '#1e40af', border: '#3b82f6' },
    error: { bg: '#fef2f2', text: '#991b1b', border: '#ef4444' },
    success: { bg: '#f0fdf4', text: '#166534', border: '#22c55e' }
  };

  var c = colors[type] || colors.info;
  notification.style.background = c.bg;
  notification.style.color = c.text;
  notification.style.border = '2px solid ' + c.border;
  notification.textContent = message;
  document.body.appendChild(notification);

  if (type !== 'error') {
    setTimeout(function () {
      notification.style.opacity = '0';
      setTimeout(function () { notification.remove(); }, 300);
    }, 5000);
  }
}

// ===== MAIN RUNNER =====

function runner(course, signedUrls) {
  console.log('[RR Page] Runner starting');

  var BASE = 'https://rise.articulate.com/api/rise-runtime/ducks/rise';
  var sleep = function (ms) { return new Promise(function (res) { setTimeout(res, ms); }); };

  // Extract Rise courseId from URL
  var urlMatch = window.location.pathname.match(/\/authoring\/([^\/]+)/);
  if (!urlMatch) {
    throw new Error('Please open this on a Rise course authoring page');
  }
  var riseCourseId = urlMatch[1];
  console.log('[RR Page] Rise courseId:', riseCourseId);

  // Extract user ID from cookies
  function getCookie(name) {
    var value = '; ' + document.cookie;
    var parts = value.split('; ' + name + '=');
    if (parts.length === 2) return parts.pop().split(';').shift();
    return null;
  }
  var authorId = getCookie('_articulate_user_id');
  console.log('[RR Page] authorId:', authorId);

  // Generate unique IDs (Rise uses cuid-like IDs)
  function generateId() {
    return 'c' + Date.now().toString(36) + Math.random().toString(36).substring(2, 15);
  }

  // ===== API HELPERS =====

  async function post(path, body) {
    var resp = await fetch(BASE + path, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-rise-authoring-client': 'rise-authoring-web'
      },
      body: JSON.stringify(body),
      credentials: 'include'
    });
    var text = await resp.text();
    var json;
    try { json = JSON.parse(text); } catch (e) { json = { raw: text }; }
    if (!resp.ok) {
      throw new Error('POST failed ' + resp.status + ': ' + text);
    }
    return json;
  }

  // ===== IMAGE UPLOAD PIPELINE =====

  async function getUploadUrl(filename) {
    return await post('/uploads/GET_YURL', {
      type: 'rise/uploads/GET_YURL',
      payload: {
        assetPath: 'courses/' + riseCourseId,
        courseId: riseCourseId,
        filename: filename
      }
    });
  }

  async function uploadImageToUrl(uploadUrl, imageBlob, filename, contentType) {
    var url = new URL(uploadUrl);
    var headers = {};
    if (contentType) headers['Content-Type'] = contentType;

    var aclParam = url.searchParams.get('x-amz-acl');
    if (aclParam) headers['x-amz-acl'] = aclParam;

    var tokenParam = url.searchParams.get('x-amz-security-token');
    if (tokenParam) headers['x-amz-security-token'] = tokenParam;

    var resp = await fetch(uploadUrl, {
      method: 'PUT',
      body: imageBlob,
      headers: headers
    });

    if (!resp.ok) {
      var errorText = await resp.text();
      console.error('[RR Page] S3 upload error:', errorText);
      throw new Error('Image upload failed: ' + resp.status);
    }
  }

  async function crushImage(imagePath) {
    return await post('/uploads/CRUSH_IMAGE', {
      type: 'rise/uploads/CRUSH_IMAGE',
      payload: {
        courseId: riseCourseId,
        original: imagePath
      }
    });
  }

  /**
   * Upload an image from a URL to Rise
   * @param {string} imageUrl - URL to fetch image from (signed Supabase URL)
   * @param {string} filename - Filename for the uploaded image
   * @returns {{ key, crushedKey }} - Rise image keys
   */
  async function uploadImage(imageUrl, filename) {
    try {
      console.log('[RR Page] Uploading image:', filename);

      var imageResp = await fetch(imageUrl);
      if (!imageResp.ok) throw new Error('Failed to fetch image: ' + imageResp.status);
      var imageBlob = await imageResp.blob();

      var uploadData = await getUploadUrl(filename);
      var uploadUrl = uploadData.payload?.url;
      var uploadedPath = uploadData.payload?.key;
      var contentType = uploadData.payload?.type;

      if (!uploadUrl || !uploadedPath) throw new Error('No upload URL returned');

      await uploadImageToUrl(uploadUrl, imageBlob, filename, contentType);
      await sleep(200);

      var crushData = await crushImage(uploadedPath);
      var crushedKey = crushData.payload?.crushed;

      console.log('[RR Page] Image uploaded:', uploadedPath);
      return { key: uploadedPath, crushedKey: crushedKey };
    } catch (error) {
      console.error('[RR Page] Image upload failed:', error);
      return null;
    }
  }

  // ===== BLOCK PREPARATION =====

  /**
   * Resolve a media key from the original course to a signed URL.
   * Assets in published Rise courses reference keys like:
   *   "courses/COURSEID/abc123.png" (CDN key)
   * or just a filename found in scormcontent/assets/
   */
  function resolveAssetUrl(mediaImage) {
    if (!mediaImage) return null;

    // Try various key patterns against our signed URLs
    var keysToTry = [
      mediaImage.crushedKey,
      mediaImage.key,
      mediaImage.src,
      mediaImage.originalUrl
    ].filter(Boolean);

    for (var k = 0; k < keysToTry.length; k++) {
      var key = keysToTry[k];

      // Direct match
      if (signedUrls[key]) return signedUrls[key];

      // Try just the filename part
      var filename = key.split('/').pop();
      if (filename && signedUrls[filename]) return signedUrls[filename];

      // Try matching by filename across all signed URLs
      for (var origPath in signedUrls) {
        if (origPath.endsWith('/' + filename) || origPath === filename) {
          return signedUrls[origPath];
        }
      }
    }

    return null;
  }

  /**
   * Prepare a block for Rise by regenerating IDs and stripping metadata.
   * Since blocks are already in Rise's native format, we do minimal changes.
   */
  function prepareBlockForRise(block) {
    var newBlock = JSON.parse(JSON.stringify(block)); // Deep clone
    var oldToNewIds = {};

    // Generate new block ID
    newBlock.id = generateId();

    // Strip metadata
    delete newBlock.createdAt;
    delete newBlock.updatedAt;
    delete newBlock.author;
    delete newBlock.globalBlockId;

    // Regenerate item IDs and track old→new mapping
    if (newBlock.items && Array.isArray(newBlock.items)) {
      newBlock.items = newBlock.items.map(function (item) {
        var oldId = item.id;
        var newItem = Object.assign({}, item);
        newItem.id = generateId();
        oldToNewIds[oldId] = newItem.id;

        // Strip item metadata
        delete newItem.createdAt;
        delete newItem.updatedAt;
        delete newItem.author;

        // Regenerate answer IDs for knowledge checks
        if (newItem.answers && Array.isArray(newItem.answers)) {
          var answerIdMap = {};
          newItem.answers = newItem.answers.map(function (answer) {
            var oldAnswerId = answer.id;
            var newAnswer = Object.assign({}, answer);
            newAnswer.id = generateId();
            answerIdMap[oldAnswerId] = newAnswer.id;
            return newAnswer;
          });

          // Fix correct/corrects references
          if (newItem.correct && answerIdMap[newItem.correct]) {
            newItem.correct = answerIdMap[newItem.correct];
          }
          if (newItem.corrects && Array.isArray(newItem.corrects)) {
            newItem.corrects = newItem.corrects.map(function (id) {
              return answerIdMap[id] || id;
            });
          }
        }

        return newItem;
      });
    }

    return newBlock;
  }

  /**
   * Find all media references in a block that need re-uploading
   */
  function findMediaInBlock(block) {
    var media = [];

    // Check items for media.image
    if (block.items) {
      block.items.forEach(function (item, itemIdx) {
        if (item.media && item.media.image && item.media.image.key) {
          media.push({
            type: 'item_image',
            itemIndex: itemIdx,
            mediaImage: item.media.image
          });
        }
        // Flashcard front/back media
        if (item.front && item.front.media && item.front.media.image && item.front.media.image.key) {
          media.push({
            type: 'flashcard_front',
            itemIndex: itemIdx,
            mediaImage: item.front.media.image
          });
        }
        if (item.back && item.back.media && item.back.media.image && item.back.media.image.key) {
          media.push({
            type: 'flashcard_back',
            itemIndex: itemIdx,
            mediaImage: item.back.media.image
          });
        }
      });
    }

    // Block-level media (labeled graphics, etc.)
    if (block.media && block.media.image && block.media.image.key) {
      media.push({
        type: 'block_image',
        mediaImage: block.media.image
      });
    }

    return media;
  }

  /**
   * Re-upload all media in a prepared block and update references
   */
  async function reuploadBlockMedia(block) {
    var mediaRefs = findMediaInBlock(block);
    if (mediaRefs.length === 0) return block;

    // Upload all images in parallel
    var uploads = mediaRefs.map(async function (ref) {
      var url = resolveAssetUrl(ref.mediaImage);
      if (!url) {
        console.warn('[RR Page] No signed URL for:', ref.mediaImage.key || ref.mediaImage.src);
        return null;
      }

      var filename = (ref.mediaImage.key || ref.mediaImage.src || 'image.png').split('/').pop();
      var result = await uploadImage(url, filename);
      return { ref: ref, result: result };
    });

    var results = await Promise.all(uploads);

    // Apply uploaded keys back to block
    results.forEach(function (r) {
      if (!r || !r.result) return;

      var newMedia = {
        key: r.result.key,
        type: 'image',
        isSkipCrush: false,
        sourcedFrom: 'USER',
        crushedKey: r.result.crushedKey,
        useCrushedKey: true,
        dimensions: r.ref.mediaImage.dimensions || { originalWidth: 1680, originalHeight: 1120 }
      };

      if (r.ref.mediaImage.alt) newMedia.alt = r.ref.mediaImage.alt;

      switch (r.ref.type) {
        case 'item_image':
          block.items[r.ref.itemIndex].media.image = newMedia;
          break;
        case 'flashcard_front':
          block.items[r.ref.itemIndex].front.media.image = newMedia;
          break;
        case 'flashcard_back':
          block.items[r.ref.itemIndex].back.media.image = newMedia;
          break;
        case 'block_image':
          block.media.image = newMedia;
          break;
      }
    });

    return block;
  }

  // ===== MAIN EXECUTION =====

  (async function () {
    var totalLessons = course.lessons.length;
    var courseName = course.title || 'Course';

    try {
      reportProgress('Starting rebuild...', 5);
      var createdLessonIds = [];

      // Update course title
      if (course.title) {
        try {
          await post('/courses/UPDATE_COURSE_FIELD_THROTTLE', {
            type: 'rise/courses/UPDATE_COURSE_FIELD_THROTTLE',
            payload: {
              course: { id: riseCourseId, title: course.title }
            }
          });
          await sleep(200);

          // Update course color if available
          if (course.color) {
            await post('/courses/UPDATE_COURSE_FIELD_THROTTLE', {
              type: 'rise/courses/UPDATE_COURSE_FIELD_THROTTLE',
              payload: {
                course: { id: riseCourseId, color: course.color }
              }
            });
            await sleep(200);
          }

          // Update description if available
          if (course.description) {
            await post('/courses/UPDATE_COURSE_FIELD_THROTTLE', {
              type: 'rise/courses/UPDATE_COURSE_FIELD_THROTTLE',
              payload: {
                course: { id: riseCourseId, description: course.description }
              }
            });
            await sleep(200);
          }

          console.log('[RR Page] Course metadata updated');
        } catch (e) {
          console.error('[RR Page] Failed to update course metadata:', e);
        }
      }

      reportProgress('Creating lessons...', 10);

      // Create all lessons
      for (var li = 0; li < course.lessons.length; li++) {
        var lesson = course.lessons[li];
        var progress = 10 + Math.floor((li / totalLessons) * 85);
        reportProgress('Lesson ' + (li + 1) + '/' + totalLessons + ': ' + (lesson.title || 'Untitled'), progress);

        console.log('[RR Page] Creating lesson:', lesson.title, 'type:', lesson.type);

        // Determine lesson type
        var lessonType = lesson.type || 'blocks';

        // 1. Create lesson shell
        var createPayload = {
          type: 'rise/lessons/CREATE_LESSON',
          payload: {
            author: authorId,
            courseId: riseCourseId,
            position: li,
            selectedAuthorId: authorId,
            title: lesson.title || 'Lesson ' + (li + 1),
            type: null
          }
        };

        var lessonRes = await post('/lessons/CREATE_LESSON', createPayload);
        var lessonId = lessonRes?.payload?.lesson?.id;
        var lessonUpdatedAt = lessonRes?.payload?.lesson?.updatedAt;

        if (!lessonId) {
          console.error('[RR Page] No lessonId returned:', lessonRes);
          continue;
        }

        await sleep(150);

        // 2. Handle different lesson types
        if (lessonType === 'section') {
          // Section lessons - just title dividers, no blocks
          var sectionRes = await post('/lessons/UPDATE_LESSON', {
            type: 'rise/lessons/UPDATE_LESSON',
            payload: {
              id: lessonId,
              type: 'section',
              updatedAt: lessonUpdatedAt,
              courseId: riseCourseId
            }
          });
          await sleep(100);
          createdLessonIds.push(lessonId);
          console.log('[RR Page] Section lesson created');
          continue;
        }

        if (lessonType === 'quiz') {
          // Quiz lessons - items are question objects
          var quizInitRes = await post('/lessons/UPDATE_LESSON', {
            type: 'rise/lessons/UPDATE_LESSON',
            payload: {
              items: [],
              icon: lesson.icon || 'Star',
              id: lessonId,
              type: 'quiz',
              updatedAt: lessonUpdatedAt,
              courseId: riseCourseId
            }
          });
          var quizUpdatedAt = quizInitRes?.payload?.lesson?.updatedAt || lessonUpdatedAt;

          // Prepare quiz items (regenerate IDs, fix answer refs)
          var quizItems = (lesson.items || []).map(function (item) {
            var newItem = JSON.parse(JSON.stringify(item));
            var answerIdMap = {};

            newItem.id = generateId();

            // Regenerate answer IDs
            if (newItem.answers) {
              newItem.answers = newItem.answers.map(function (a) {
                var oldId = a.id;
                var newA = Object.assign({}, a);
                newA.id = generateId();
                answerIdMap[oldId] = newA.id;
                return newA;
              });
            }

            // Fix correct/corrects references
            if (newItem.correct && answerIdMap[newItem.correct]) {
              newItem.correct = answerIdMap[newItem.correct];
            }
            if (newItem.corrects && Array.isArray(newItem.corrects)) {
              newItem.corrects = newItem.corrects.map(function (id) {
                return answerIdMap[id] || id;
              });
            }

            // Strip metadata
            delete newItem.createdAt;
            delete newItem.updatedAt;
            delete newItem.author;

            return newItem;
          });

          if (quizItems.length > 0) {
            await post('/lessons/UPDATE_LESSON_DEBOUNCE', {
              type: 'rise/lessons/UPDATE_LESSON_DEBOUNCE',
              payload: {
                id: lessonId,
                items: quizItems,
                updatedAt: quizUpdatedAt,
                courseId: riseCourseId
              }
            });
          }

          await sleep(100);
          createdLessonIds.push(lessonId);
          console.log('[RR Page] Quiz lesson created with', quizItems.length, 'questions');
          continue;
        }

        // 3. Standard blocks lesson
        var initRes = await post('/lessons/UPDATE_LESSON', {
          type: 'rise/lessons/UPDATE_LESSON',
          payload: {
            items: [],
            icon: lesson.icon || 'Article',
            id: lessonId,
            type: 'blocks',
            updatedAt: lessonUpdatedAt,
            courseId: riseCourseId
          }
        });
        var latestUpdatedAt = initRes?.payload?.lesson?.updatedAt || lessonUpdatedAt;
        await sleep(100);

        // 4. Prepare all blocks (regenerate IDs, strip metadata)
        var blocks = lesson.items || [];
        var preparedBlocks = blocks.map(function (block) {
          return prepareBlockForRise(block);
        });

        // 5. Re-upload images in parallel
        console.log('[RR Page] Re-uploading images for', preparedBlocks.length, 'blocks...');
        var uploadPromises = preparedBlocks.map(function (block) {
          return reuploadBlockMedia(block);
        });
        var finalBlocks = await Promise.all(uploadPromises);

        // 6. Add all blocks to lesson
        if (finalBlocks.length > 0) {
          console.log('[RR Page] Adding', finalBlocks.length, 'blocks to lesson');
          await post('/lessons/UPDATE_LESSON_DEBOUNCE', {
            type: 'rise/lessons/UPDATE_LESSON_DEBOUNCE',
            payload: {
              id: lessonId,
              items: finalBlocks,
              updatedAt: latestUpdatedAt,
              courseId: riseCourseId
            }
          });
          await sleep(100);
        }

        createdLessonIds.push(lessonId);
        console.log('[RR Page] Lesson created with', finalBlocks.length, 'blocks');
      }

      // Unlock all lessons
      console.log('[RR Page] Unlocking', createdLessonIds.length, 'lessons...');
      for (var u = 0; u < createdLessonIds.length; u++) {
        try {
          await post('/locks/DEL_LOCK', {
            type: 'rise/locks/DEL_LOCK',
            payload: { id: createdLessonIds[u], courseId: riseCourseId }
          });
        } catch (unlockErr) {
          console.warn('[RR Page] Failed to unlock:', createdLessonIds[u]);
        }
      }

      reportProgress('Complete!', 100);
      reportComplete(courseName);
      showPageNotification(
        'Rebuilt: ' + courseName + ' (' + totalLessons + ' lessons)',
        'success'
      );

    } catch (err) {
      console.error('[RR Page] Runner error:', err);
      reportError(err.message);
      showPageNotification('Build failed: ' + err.message, 'error');
    }
  })();
}

console.log('[RR Page] Page script ready');
