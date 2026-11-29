import { createSlice } from "@reduxjs/toolkit";
import type { UiState } from "./uiSlice.types";
export type { UiState } from "./uiSlice.types";

const initialState: UiState = {
  pendingRequests: 0,
};

const uiSlice = createSlice({
  name: "ui",
  initialState,
  reducers: {
    requestStarted(state) {
      state.pendingRequests += 1;
    },
    requestFinished(state) {
      state.pendingRequests = Math.max(0, state.pendingRequests - 1);
    },
  },
});

export const { requestStarted, requestFinished } = uiSlice.actions;
export const selectPendingRequests = (state: { ui: UiState }) => state.ui.pendingRequests;
export default uiSlice.reducer;