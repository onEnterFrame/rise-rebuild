import { Router, Request, Response } from 'express';
import { requireAuth, AuthenticatedRequest } from '../middleware/auth.js';
import { supabaseAdmin } from '../services/supabase.js';
import { stripe, PRICE_CENTS } from '../services/stripe.js';

export const paymentRouter = Router();

const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5177';

/**
 * POST /api/checkout
 * Create a Stripe Checkout session for a course rebuild
 */
paymentRouter.post('/checkout', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { courseId } = req.body;
    if (!courseId) {
      return res.status(400).json({ error: 'courseId is required' });
    }

    // Verify course exists and belongs to user
    const { data: course } = await supabaseAdmin
      .from('courses')
      .select('id, title, status, paid')
      .eq('id', courseId)
      .eq('user_id', req.userId!)
      .single();

    if (!course) {
      return res.status(404).json({ error: 'Course not found' });
    }

    if (course.paid) {
      return res.status(400).json({ error: 'Course already paid for' });
    }

    if (course.status !== 'ready') {
      return res.status(400).json({ error: 'Course is not ready for payment' });
    }

    // Create Stripe Checkout session
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [{
        price_data: {
          currency: 'usd',
          product_data: {
            name: `Rise Rebuild: ${course.title || 'Course'}`,
            description: 'One-time rebuild of your Rise course'
          },
          unit_amount: PRICE_CENTS
        },
        quantity: 1
      }],
      mode: 'payment',
      success_url: `${CLIENT_URL}/build/${courseId}?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${CLIENT_URL}/preview/${courseId}`,
      metadata: {
        courseId,
        userId: req.userId!
      }
    });

    // Store session ID on course
    await supabaseAdmin
      .from('courses')
      .update({ stripe_session_id: session.id })
      .eq('id', courseId);

    res.json({ success: true, url: session.url });
  } catch (error: any) {
    console.error('[Payment] Checkout error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/webhook/stripe
 * Stripe webhook - handles checkout.session.completed
 */
paymentRouter.post('/webhook/stripe', async (req: Request, res: Response) => {
  const sig = req.headers['stripe-signature'];
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!sig || !webhookSecret) {
    return res.status(400).json({ error: 'Missing signature or webhook secret' });
  }

  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
  } catch (err: any) {
    console.error('[Webhook] Signature verification failed:', err.message);
    return res.status(400).json({ error: 'Invalid signature' });
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as any;
    const courseId = session.metadata?.courseId;

    if (courseId) {
      console.log(`[Webhook] Payment completed for course ${courseId}`);

      await supabaseAdmin
        .from('courses')
        .update({
          paid: true,
          status: 'paid',
          stripe_payment_intent_id: session.payment_intent,
          paid_at: new Date().toISOString(),
          price_cents: PRICE_CENTS,
          updated_at: new Date().toISOString()
        })
        .eq('id', courseId);
    }
  }

  res.json({ received: true });
});
