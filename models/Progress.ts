import { Schema, model, models, type Model, type Types } from "mongoose";

export interface ProgressDoc {
  user: Types.ObjectId;
  book: Types.ObjectId;
  chapterIndex: number;
  positionSec: number; // position inside the chapter
  completed: boolean;
  clientUpdatedAt: Date;
}

const schema = new Schema<ProgressDoc>({
  user: { type: Schema.Types.ObjectId, ref: "User", required: true },
  book: { type: Schema.Types.ObjectId, ref: "Book", required: true },
  chapterIndex: { type: Number, default: 0 },
  positionSec: { type: Number, required: true },
  completed: { type: Boolean, default: false },
  clientUpdatedAt: { type: Date, required: true },
});
schema.index({ user: 1, book: 1 }, { unique: true });
schema.index({ user: 1, clientUpdatedAt: -1 });

export const Progress =
  (models.Progress as Model<ProgressDoc>) || model<ProgressDoc>("Progress", schema);
