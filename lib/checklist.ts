export const PERIODS = ["落地核验"] as const;
export type Period = (typeof PERIODS)[number];

export interface CheckItem {
  id: string;
  period: Period;
  title: string;
  detail: string;
}

export const CHECKS: CheckItem[] = [
  {
    id: "access",
    period: "落地核验",
    title: "门禁与上楼可达性",
    detail: "是否刷卡、物业是否放行散客。不报房间号能不能进门，用美团顾客的视角走一次。",
  },
  {
    id: "sign",
    period: "落地核验",
    title: "门头与找店指引",
    detail: "楼道或电梯间能不能设指引，适不适合拍美团/抖音「一镜到底找店视频」。没有临街橱窗可以。",
  },
  {
    id: "license",
    period: "落地核验",
    title: "营业执照与商用合规",
    detail: "能不能顺利办照、物业是否允许美甲商用。口头答应要写进补充协议，不允许就先不要推进。",
  },
  {
    id: "prep",
    period: "落地核验",
    title: "筹备红线",
    detail: "至少 2 名美甲师到位，水电空调能否独立计量。没到位就不要把回本说成已确定。",
  },
  {
    id: "night-safety",
    period: "落地核验",
    title: "夜间女性到店安全感",
    detail: "晚上楼道亮不亮、电梯要等多久、一个人上来会不会犹豫。这是现场核验，不是客流指数。",
  },
];
