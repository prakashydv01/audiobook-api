import { Schema, model, models, type Model, type Types } from "mongoose";

export interface PushDeviceDoc {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  token: string; // Expo push token of one phone
}

const schema = new Schema<PushDeviceDoc>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    token: { type: String, required: true, unique: true },
  },
  { timestamps: true }
);

export const PushDevice =
  (models.PushDevice as Model<PushDeviceDoc>) || model<PushDeviceDoc>("PushDevice", schema);