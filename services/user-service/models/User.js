const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name:          { type: String, required: true },
  email:         { type: String, required: true, unique: true },
  password:      { type: String, required: true },
  role:          { type: String, enum: ['Admin', 'Manager', 'Developer', 'Designer', 'Member'], default: 'Developer' },
  avatar:        { type: String, default: 'AM' },
  bio:           { type: String, default: '' },
  department:    { type: String, default: '' },
  skills:        [{ type: String }],
  lastSeen:      { type: Date, default: null },

  isOnline:      { type: Boolean, default: false },
  createdAt:     { type: Date, default: Date.now },
});

// Text index for search
userSchema.index({ name: 'text', email: 'text', bio: 'text' });

module.exports = mongoose.model('User', userSchema);
