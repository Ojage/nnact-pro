import type { apiSlice } from "./api";
import type { makeStore } from "./store";

export type ApiRootState = {
  api: ReturnType<typeof apiSlice.reducer>;
};

export type RtkMeta = {
  requestId?: string;
  arg?: {
    type?: "query" | "mutation";
    endpointName?: string;
    originalArgs?: unknown;
  };
};

export type AppStore = ReturnType<typeof makeStore>;

export type RootState = ReturnType<AppStore["getState"]>;

export type AppDispatch = AppStore["dispatch"];
