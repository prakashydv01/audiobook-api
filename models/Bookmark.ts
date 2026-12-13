import { Schema, model, models, type Model, type Types } from "mongoose";

export interface BookmarkDoc {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  book: Types.ObjectId;
  chapterIndex: number;
  positionSec: number;
  label: string;
  createdAt: Date;
}

const schema = new Schema<BookmarkDoc>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    book: { type: Schema.Types.ObjectId, ref: "Book", required: true },
    chapterIndex: { type: Number, default: 0 },
    positionSec: { type: Number, required: true },
    label: { type: String, default: "" },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);
schema.index({ user: 1, book: 1, chapterIndex: 1, positionSec: 1 });

export const Bookmark =
  (models.Bookmark as Model<BookmarkDoc>) || model<BookmarkDoc>("Bookmark", schema);
