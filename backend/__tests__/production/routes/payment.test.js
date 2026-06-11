/**
 * Tests for production/backend/routes/payment.js
 * Stripe webhook handler for subscription management.
 */

const mockConstructEvent = jest.fn();
jest.mock('stripe', () => {
  return jest.fn(() => ({
    webhooks: {
      constructEvent: mockConstructEvent,
    },
  }));
}, { virtual: true });

jest.mock('../../../../production/backend/services/db', () => ({
  query: jest.fn(),
}), { virtual: true });

const request = require('supertest');
const express = require('express');
const db = require('../../../../production/backend/services/db');

process.env.STRIPE_SECRET_KEY = 'sk_test_fake';
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test_fake';

const paymentRoutes = require('../../../../production/backend/routes/payment');

function buildApp() {
  const app = express();
  app.use('/payment', paymentRoutes);
  return app;
}

describe('POST /payment/webhook', () => {
  let app;

  beforeEach(() => {
    app = buildApp();
    jest.clearAllMocks();
  });

  it('should return 400 when Stripe signature verification fails', async () => {
    mockConstructEvent.mockImplementation(() => {
      throw new Error('Invalid signature');
    });

    const res = await request(app)
      .post('/payment/webhook')
      .set('stripe-signature', 'bad-sig')
      .set('content-type', 'application/json')
      .send('{}');

    expect(res.status).toBe(400);
    expect(res.text).toContain('Webhook Error');
  });

  it('should handle checkout.session.completed and activate subscription', async () => {
    mockConstructEvent.mockReturnValue({
      type: 'checkout.session.completed',
      data: {
        object: {
          client_reference_id: 'user-42',
          customer: 'cus_stripe_123',
        },
      },
    });
    db.query.mockResolvedValue({ rows: [] });

    const res = await request(app)
      .post('/payment/webhook')
      .set('stripe-signature', 'valid-sig')
      .set('content-type', 'application/json')
      .send('{}');

    expect(res.status).toBe(200);
    expect(res.body.received).toBe(true);

    expect(db.query).toHaveBeenCalledTimes(2);
    expect(db.query.mock.calls[0][0]).toContain('UPDATE users SET stripe_customer_id');
    expect(db.query.mock.calls[0][1]).toEqual(['cus_stripe_123', 'user-42']);
    expect(db.query.mock.calls[1][0]).toContain('INSERT INTO subscriptions');
    expect(db.query.mock.calls[1][1]).toEqual(['user-42', 'premium', 'active']);
  });

  it('should handle invoice.payment_failed and set subscription to past_due', async () => {
    mockConstructEvent.mockReturnValue({
      type: 'invoice.payment_failed',
      data: {
        object: {
          customer: 'cus_stripe_456',
        },
      },
    });
    db.query.mockResolvedValue({ rows: [] });

    const res = await request(app)
      .post('/payment/webhook')
      .set('stripe-signature', 'valid-sig')
      .set('content-type', 'application/json')
      .send('{}');

    expect(res.status).toBe(200);
    expect(res.body.received).toBe(true);

    expect(db.query).toHaveBeenCalledTimes(1);
    expect(db.query.mock.calls[0][0]).toContain("status = 'past_due'");
    expect(db.query.mock.calls[0][1]).toEqual(['cus_stripe_456']);
  });

  it('should handle unknown event types gracefully', async () => {
    mockConstructEvent.mockReturnValue({
      type: 'customer.deleted',
      data: { object: {} },
    });

    const res = await request(app)
      .post('/payment/webhook')
      .set('stripe-signature', 'valid-sig')
      .set('content-type', 'application/json')
      .send('{}');

    expect(res.status).toBe(200);
    expect(res.body.received).toBe(true);
    expect(db.query).not.toHaveBeenCalled();
  });
});
