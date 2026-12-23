import mongoose from 'mongoose';
const schema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    matchId: { type: String, required: true, index: true },
    username: { type: String, required: true },
    text: { type: String, required: true, minlength: 1, maxlength: 300 },
    moderationStatus: { type: String, enum: ['approved'], default: 'approved' },
  },
  { timestamps: true },
);
schema.index({ matchId: 1, createdAt: -1 });
export default mongoose.model('ChatMessage', schema);
