import mongoose from 'mongoose';
const schema = new mongoose.Schema(
  {
    matchId: { type: String, required: true },
    seq: { type: Number, required: true },
    innings: { type: Number, required: true },
    over: { type: Number, required: true },
    ball: { type: Number, required: true },
    batter: { type: String, required: true },
    bowler: { type: String, required: true },
    runs: { type: Number, min: 0, max: 6, default: 0 },
    extras: { type: Map, of: Number, default: {} },
    totalRuns: { type: Number, min: 0, required: true },
    wicket: { type: Boolean, default: false },
    wicketType: { type: String, default: null },
    isLegal: { type: Boolean, required: true },
    batterBalls: { type: Number, default: 0 },
    commentary: { type: String, default: '' },
  },
  { timestamps: true },
);
schema.index({ matchId: 1, seq: 1 }, { unique: true });
schema.index({ matchId: 1, innings: 1, over: 1, ball: 1 });
export default mongoose.model('Ball', schema);
