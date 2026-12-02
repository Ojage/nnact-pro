import type { PartialBlock } from "@blocknote/core";
import type { nnactSchema } from "./block-note-editor";
import type { BodyDocument } from "@nnact/shared";

export type NnactPartialBlock = PartialBlock<
  typeof nnactSchema.blockSchema,
  typeof nnactSchema.inlineContentSchema,
  typeof nnactSchema.styleSchema
>;

export interface BlockNoteEditorHandle {
  getDocument: () => BodyDocument;
  getWordCount: () => number;
  getCharCount: () => number;
}

export interface Props {
  initialDocument?: BodyDocument | null;
  onChange?: (doc: BodyDocument) => void;
  editable?: boolean;
  placeholder?: string;
  /** Upload image files to Content Studio media and resolve them to media ids. */
  onUploadImages?: (files: File[]) => Promise<string[]>;
}
