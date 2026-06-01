const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const Razorpay = require('razorpay');
const crypto = require('crypto');
require('dotenv').config();

const Subscription = require('./models/Subscription');

const app = express();
const PORT = process.env.PAYMENT_SERVICE_PORT || 3007;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/taskflow';

if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
  console.error('❌ RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET missing in environment!');
}

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

app.use(cors());
app.use(express.json());

// ─── MongoDB Connection ─────────────────────────────────
mongoose.connect(MONGODB_URI)
  .then(() => console.log('✅ Razorpay Payment Service connected to MongoDB'))
  .catch(err => console.error('❌ Payment Service MongoDB Error:', err));

// ─── Health ─────────────────────────────────────────────
app.get('/health', (req, res) => res.json({ service: 'payment-service', status: 'healthy', provider: 'Razorpay' }));

// ─── Config (Public) ────────────────────────────────────
app.get('/config', (req, res) => res.json({ razorpayKeyId: process.env.RAZORPAY_KEY_ID }));

// ─── Get Subscription Status ─────────────────────────────
app.get('/status/:userId', async (req, res) => {
  try {
    let sub = await Subscription.findOne({ userId: req.params.userId });
    if (!sub || sub.status !== 'active') {
      return res.json({ 
        userId: req.params.userId, 
        plan: 'Free', 
        status: 'active' 
      });
    }
    res.json(sub);
  } catch (err) {
    res.status(500).json({ error: 'Error fetching subscription' });
  }
});

// ─── Create Razorpay Order ──────────────────────────────
app.post('/create-order', async (req, res) => {
  try {
    const { userId, plan, amount } = req.body;
    
    const options = {
      amount: amount * 100, // amount in the smallest currency unit (paise)
      currency: "INR",
      receipt: `receipt_order_${Date.now()}`,
    };

    const order = await razorpay.orders.create(options);
    
    // Save order details to track it
    await Subscription.findOneAndUpdate(
      { userId },
      { plan, status: 'pending', paymentReference: order.id },
      { upsert: true }
    );

    res.json(order);
  } catch (err) {
    console.error('Razorpay Order Error:', err);
    res.status(500).json({ error: 'Error creating Razorpay order' });
  }
});

// ─── Verify Payment Signature (Client-side trigger) ──────
app.post('/verify-payment', async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, userId } = req.body;

    const sign = razorpay_order_id + "|" + razorpay_payment_id;
    const expectedSign = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(sign.toString())
      .digest("hex");

    if (razorpay_signature === expectedSign) {
      const sub = await Subscription.findOneAndUpdate(
        { paymentReference: razorpay_order_id }, 
        { 
          status: 'active', 
          paymentReference: razorpay_payment_id, 
          currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) 
        },
        { new: true }
      );
      
      console.log(`💰 [RAZORPAY] Payment verified for User: ${userId} | Order: ${razorpay_order_id}`);
      return res.json({ 
        success: true, 
        message: "Payment verified successfully", 
        subscription: sub 
      });
    } else {
      console.warn(`⚠️ [RAZORPAY] Invalid signature for User: ${userId}`);
      return res.status(400).json({ error: "Invalid signature" });
    }
  } catch (err) {
    console.error('Verification Error:', err);
    res.status(500).json({ error: 'Payment verification failed' });
  }
});

// ─── Razorpay Webhook ───────────────────────────────────
app.post('/webhook', async (req, res) => {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET || 'taskflow_webhook_secret';
  
  const shasum = crypto.createHmac('sha256', secret);
  shasum.update(JSON.stringify(req.body));
  const digest = shasum.digest('hex');

  if (digest === req.headers['x-razorpay-signature']) {
    const event = req.body.event;
    console.log(`🔔 [WEBHOOK] Received event: ${event}`);

    if (event === 'payment.captured') {
      const { order_id, id: payment_id } = req.body.payload.payment.entity;
      
      await Subscription.findOneAndUpdate(
        { paymentReference: order_id },
        { 
          status: 'active', 
          paymentReference: payment_id,
          currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
        }
      );
      console.log(`✅ [WEBHOOK] Payment captured for Order: ${order_id}`);
    }
    
    res.json({ status: 'ok' });
  } else {
    res.status(400).send('Invalid signature');
  }
});

// ─── Transactions & Admin ──────────────────────────────
app.get('/transactions', async (req, res) => {
  try {
    const subs = await Subscription.find().sort({ updatedAt: -1 });
    res.json(subs);
  } catch (err) {
    res.status(500).json({ error: 'Error fetching transactions' });
  }
});

// Get user-specific transactions
app.get('/transactions/:userId', async (req, res) => {
  try {
    const subs = await Subscription.find({ userId: req.params.userId }).sort({ updatedAt: -1 });
    res.json(subs);
  } catch (err) {
    res.status(500).json({ error: 'Error fetching user transactions' });
  }
});

// ─── Start ──────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n💳 ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  console.log(`   Razorpay Payment Service running on port ${PORT}`);
  console.log(`   Key ID: ${process.env.RAZORPAY_KEY_ID}`);
  console.log(`   Webhook Path: /webhook`);
  console.log(`💳 ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);
});

