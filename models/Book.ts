import { Schema, model, models, type Model, type Types } from "mongoose";
import { LANGUAGE_CODES } from "@/lib/languages";

export interface ChapterDoc {
  title: string;
  audioKey: string;
  durationSec: number;
  sizeBytes: number;
}

export interface BookDoc {
  _id: Types.ObjectId;
  title: string;
  author: string;
  description: string;
  category: string;
  language?: string; // "" or missing: not set yet
  durationSec: number; // total of all chapters
  sizeBytes: number; // total of all chapters
  coverBytes: number;
  audioKey: string; // first chapter's file; kept so books made before chapters existed still work
  coverKey: string;
  chapters: ChapterDoc[];
}

const chapterSchema = new Schema<ChapterDoc>(
  {
    title: { type: String, required: true },
    audioKey: { type: String, required: true },
    durationSec: { type: Number, required: true },
    sizeBytes: { type: Number, default: 0 },
  },
  { _id: false }
);

const schema = new Schema<BookDoc>(
  {
    title: { type: String, required: true },
    author: { type: String, required: true },
    description: { type: String, default: "" },
    category: { type: String, default: "General", index: true },
    language: { type: String, enum: [...LANGUAGE_CODES, ""], default: "", index: true },
    durationSec: { type: Number, required: true },
    sizeBytes: { type: Number, required: true },
    coverBytes: { type: Number, default: 0 },
    audioKey: { type: String, required: true, unique: true },
    coverKey: { type: String, required: true },
    chapters: { type: [chapterSchema], default: [] },
  },
  { timestamps: true }
);
schema.index({ createdAt: -1 });

export const Book = (models.Book as Model<BookDoc>) || model<BookDoc>("Book", schema);