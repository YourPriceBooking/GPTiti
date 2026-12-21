import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { DraftChoices } from "../../lib/chat/modelSelection";

// Intentionally outside redux-persist. On reload the conversation, not an
// unsent preference, is authoritative. Pending turns have their own storage.
const draftChoices = createSlice({
  name: "draftChoices",
  initialState: {} as Record<string, DraftChoices | undefined>,
  reducers: {
    setDraftChoice(state, { payload }: PayloadAction<{ key: string; choice: DraftChoices }>) {
      state[payload.key] = payload.choice;
    },
    clearDraftChoice(state, { payload }: PayloadAction<string>) {
      delete state[payload];
    },
    releaseDraftChoice(state, { payload }: PayloadAction<string>) {
      const draft = state[payload];
      if (draft) delete draft.manual;
    },
  },
  extraReducers: builder => {
    builder.addCase("auth/logout/fulfilled", () => ({}));
  },
});

export const { setDraftChoice, releaseDraftChoice, clearDraftChoice } = draftChoices.actions;
export const draftChoicesReducer = draftChoices.reducer;
