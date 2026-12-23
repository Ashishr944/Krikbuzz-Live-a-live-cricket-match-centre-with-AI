import mongoose from 'mongoose';
const schema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    matchId: { type: String, required: true, index: true },
    innings: { type: Number, required: true },
    over: { type: Number, required: true },
    bucket: { type: String, enum: ['0-5', '6-10', '11+'], required: true },
    actualRuns: { type: Number, default: null },
    points: { type: Number, default: 0 },
    status: { type: String, enum: ['open', 'scored'], default: 'open' },
  },
  { timestamps: true },
);
schema.index({ userId: 1, matchId: 1, innings: 1, over: 1 }, { unique: true });
schema.index({ matchId: 1, innings: 1, over: 1 });
export default mongoose.model('Prediction', schema);
