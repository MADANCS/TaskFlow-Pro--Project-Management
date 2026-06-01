const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema({
  userId: { type: String, required: true },
  text: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});

const taskSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, default: '' },
  status: { type: String, enum: ['todo', 'in-progress', 'review', 'done'], default: 'todo' },
  priority: { type: String, enum: ['low', 'medium', 'high', 'critical'], default: 'medium' },
  projectId: { type: String, required: true },
  assignee: { type: String, required: true },
  reporter: { type: String, required: true },
  tags: [{ type: String }],
  dueDate: { type: String, default: '' },
  comments: [commentSchema],
  subtasks: [{
    title: { type: String, required: true },
    done: { type: Boolean, default: false }
  }],
  activity: [{
    userId: { type: String, required: true },
    action: { type: String, required: true },
    details: { type: String, default: '' },
    timestamp: { type: Date, default: Date.now }
  }],
  collaborationState: { type: Buffer, default: null },
  createdAt: { type: Date, default: Date.now },

});

module.exports = mongoose.model('Task', taskSchema);
