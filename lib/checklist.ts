export const PERIODS = ["落地核验"] as const;
export type Period = (typeof PERIODS)[number];

export interface CheckItem {
  id: string;
  period: Period;
  title: string;
  detail: string;
}

export const CHECKS: CheckItem[] = [
  { id: "access", period: "落地核验", title: "门禁外客能否顺畅上楼", detail: "不报房间号能不能进门、电梯要不要住户开门。用美团顾客的视角走一次。" },
  { id: "license", period: "落地核验", title: "物业是否允许商用与办照", detail: "能不能做美甲、能不能办营业执照。口头答应要写进补充协议。不允许就一票否决。" },
  { id: "utility-bill", period: "落地核验", title: "水电口径", detail: "问清是商水商电还是民水民电，物业费是否另计。数字填进测算的水电物业，不要估。" },
  { id: "wayfinding", period: "落地核验", title: "电梯、停车和地铁步行指引", detail: "从地铁口或停车场到电梯，第一次来的客人能不能看懂。没有临街橱窗可以。" },
  { id: "night-safety", period: "落地核验", title: "夜间女性独自到店", detail: "晚上楼道亮不亮、电梯要等多久、一个人上来会不会犹豫。这是安全感，不是客流指数。" },
];
