const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema({
  name: { type: String, required: true },
  description: { type: String, default: '' },
  status: { type: String, enum: ['active', 'planning', 'completed', 'archived'], default: 'planning' },
  priority: { type: String, enum: ['low', 'medium', 'high', 'critical'], default: 'medium' },
  progress: { type: Number, default: 0 },
  members: [{ type: String }],
  createdBy: { type: String, required: true },
  color: { type: String, default: '#6C5CE7' },
  deadline: { type: String, default: '' },
  tags: [{ type: String }],
  activity: [{
    userId: { type: String, required: true },
    action: { type: String, required: true },
    details: { type: String, default: '' },
    timestamp: { type: Date, default: Date.now }
  }],
  collaborationState: { type: Buffer, default: null },
  createdAt: { type: Date, default: Date.now },

});

module.exports = mongoose.model('Project', projectSchema);
