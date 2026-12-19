import { Schema, model, models, type Model } from "mongoose";

// A signup waiting for its email code. The real account is only created once the code is entered,
// so nobody can take an email address they do not own.
export interface PendingSignupDoc {
  email: string;
  name: string;
  passwordHash: string;
  codeHash: string;
  attempts: number;
  expiresAt: Date;
}

const schema = new Schema<PendingSignupDoc>({
  email: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  passwordHash: { type: String, required: true },
  codeHash: { type: String, required: true },
  attempts: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
});

export const PendingSignup =
  (models.PendingSignup as Model<PendingSignupDoc>) || model<PendingSignupDoc>("PendingSignup", schema);