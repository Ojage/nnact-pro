import type { ChannelPublicationStatus } from "@nnact/shared";

export type ValidTransition = { from: ChannelPublicationStatus[]; to: ChannelPublicationStatus };
