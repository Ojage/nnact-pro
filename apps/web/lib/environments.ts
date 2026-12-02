"use client";

import { apiSlice } from "@/lib/redux/api";
import type { EnvironmentChoiceDTO, EnvironmentKind } from "./environments.types";
export type { EnvironmentChoiceDTO, EnvironmentKind } from "./environments.types";

const environmentsApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    myEnvironment: builder.query<EnvironmentChoiceDTO, void>({
      query: () => "/api/environments/me",
    }),
    selectEnvironment: builder.mutation<unknown, EnvironmentKind>({
      query: (environment) => ({ url: "/api/environments/select", method: "POST", body: { environment } }),
    }),
  }),
});

export const { useMyEnvironmentQuery, useSelectEnvironmentMutation } = environmentsApi;
