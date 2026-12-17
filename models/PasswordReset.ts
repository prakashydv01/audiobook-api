import { Schema, model, models, type Model, type Types } from "mongoose";

export interface PasswordResetDoc {
  user: Types.ObjectId;
  codeHash: string;
  attempts: number;
  expiresAt: Date;
}

const schema = new Schema<PasswordResetDoc>({
  user: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
  codeHash: { type: String, required: true },
  attempts: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
});

export const PasswordReset =
  (models.PasswordReset as Model<PasswordResetDoc>) || model<PasswordResetDoc>("PasswordReset", schema);