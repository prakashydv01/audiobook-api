import { Schema, model, models, type Model, type Types } from "mongoose";

export interface UserDoc {
  _id: Types.ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  role: "user" | "admin";
  tokenVersion: number;
  favorites: Types.ObjectId[];
}

const schema = new Schema<UserDoc>(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ["user", "admin"], default: "user" },
    // Raising this number cancels every login token issued before (password reset, "log out everywhere").
    tokenVersion: { type: Number, default: 0 },
    favorites: [{ type: Schema.Types.ObjectId, ref: "Book" }],
  },
  { timestamps: true }
);

export const User = (models.User as Model<UserDoc>) || model<UserDoc>("User", schema);