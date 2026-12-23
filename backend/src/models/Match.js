import mongoose from 'mongoose';
const schema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, unique: true, index: true },
    teamA: { type: String, default: 'India' },
    teamB: { type: String, default: 'Australia' },
    status: { type: String, enum: ['live', 'complete'], default: 'live' },
    innings: { type: Number, default: 1 },
    battingTeam: { type: String, default: 'India' },
    bowlingTeam: { type: String, default: 'Australia' },
    currentScore: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    legalBalls: { type: Number, default: 0 },
    currentOver: { type: Number, default: 1 },
    currentOverStarted: { type: Boolean, default: false },
    predictionVersion: { type: Number, default: 0 },
    nextSeq: { type: Number, default: 1 },
    target: { type: Number, default: null },
  },
  { timestamps: true },
);
export default mongoose.model('Match', schema);
