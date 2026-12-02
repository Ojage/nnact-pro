export interface ArticleBlock {
  type: "heading" | "paragraph" | "maintenanceTip" | "safetyNotice" | "serviceCta";
  text: string;
}
