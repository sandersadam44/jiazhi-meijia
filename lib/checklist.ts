export const PERIODS = ["工作日午", "工作日晚", "周末下午", "现场条件"] as const;
export type Period = (typeof PERIODS)[number];

export interface CheckItem {
  id: string;
  period: Period;
  title: string;
  detail: string;
}

export const CHECKS: CheckItem[] = [
  { id: "female-noon", period: "工作日午", title: "年轻女性客流", detail: "目测 18–40 岁女性是否占过店客流的四成以上，记一个大概比例。" },
  { id: "female-eve", period: "工作日晚", title: "下班高峰女性客流", detail: "看 18:00–20:30 有没有人愿意进店，而不只是路过吃饭。" },
  { id: "female-weekend", period: "周末下午", title: "周末女性客流", detail: "把本地年轻女性和游客、家庭客分开。游客多，不等于美甲会复购。" },
  { id: "seat-eve", period: "工作日晚", title: "竞品在座率", detail: "看周边美甲店工位是否坐满、有没有等位。整店空着要记下来。" },
  { id: "seat-weekend", period: "周末下午", title: "周末竞品在座率", detail: "周末下午再看一遍在座和排队，避免只凭一个时段做决定。" },
  { id: "deals", period: "现场条件", title: "三家竞品团购低价", detail: "记下美团或抖音上至少 3 家的最低团购价、主推项目和是否在做活动。" },
  { id: "vacancy", period: "现场条件", title: "空铺率", detail: "同层或同街空铺是否超过三成。空铺多，说明这条动线在掉。" },
  { id: "water", period: "现场条件", title: "上下水、排风和电路", detail: "确认上下水、排风、电量够不够。问清改造由谁出钱、要多久。" },
  { id: "property", period: "现场条件", title: "物业或房东配合", detail: "当面问清装修时段、垃圾、最晚营业时间和门头能不能做。" },
  { id: "free-rent", period: "现场条件", title: "免租期、递增和转让费", detail: "免租期、递增、转让费、物业费写进口径。不要只记一个口头月租。" },
  { id: "sign", period: "工作日晚", title: "门头和夜间照明", detail: "晚上从客人走来的方向看，门头能不能被看见。绕行和暗巷直接减分。" },
  { id: "transit", period: "现场条件", title: "接驳和 5 分钟客源", detail: "地铁、公交、停车或社区门口，步行 5 分钟内有没有稳定客源。" },
  { id: "gate", period: "周末下午", title: "社区或学校入口", detail: "大社区入口、校园或政务门口的实际步行人流。县城尤其要核这一项。" },
];
