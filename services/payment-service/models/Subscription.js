const mongoose = require('mongoose');

const subscriptionSchema = new mongoose.Schema({
  userId:           { type: String, required: true, unique: true },
  plan:             { type: String, enum: ['Free', 'Starter', 'Basic', 'Pro', 'Team', 'Business', 'Enterprise', 'Ultimate'], default: 'Free' },
  status:           { type: String, enum: ['active', 'canceled', 'past_due', 'none', 'pending'], default: 'none' },
  paymentReference: { type: String }, // Stores Razorpay Order ID or Payment ID
  currentPeriodEnd: { type: Date },
}, { timestamps: true }); // auto-manages createdAt & updatedAt

module.exports = mongoose.model('Subscription', subscriptionSchema);
