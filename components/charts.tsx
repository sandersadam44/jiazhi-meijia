import type { DimensionScore, Grade } from "../lib/types";

const GRADE_COLOR: Record<Grade, string> = {
  强烈推荐: "#b4334e",
  可考虑: "#8d6840",
  谨慎: "#a15b52",
};

export function ScoreRing({ score, grade }: { score: number; grade: Grade }) {
  const radius = 22;
  const length = 2 * Math.PI * radius;
  const offset = length * (1 - Math.max(0, Math.min(100, score)) / 100);
  return (
    <svg className="ring" viewBox="0 0 56 56" aria-hidden="true">
      <circle className="ring-track" cx="28" cy="28" r={radius} />
      <circle
        className="ring-value"
        cx="28"
        cy="28"
        r={radius}
        stroke={GRADE_COLOR[grade]}
        strokeDasharray={length}
        strokeDashoffset={offset}
      />
      <text x="28" y="33" textAnchor="middle">
        {score}
      </text>
    </svg>
  );
}

const SHORT: Record<DimensionScore["key"], string> = {
  female: "女性客群",
  beauty: "美业聚集",
  competition: "竞品格局",
  carrier: "载体交通",
  spending: "消费匹配",
  rentValue: "租金性价",
};

export function ScoreBars({ dimensions }: { dimensions: DimensionScore[] }) {
  return (
    <div className="bars">
      {dimensions.map((item) => (
        <div className="bar-row" key={item.key}>
          <span title={item.label}>{SHORT[item.key]}</span>
          <span>{Math.round(item.weight * 100)}%</span>
          <div className="track" aria-hidden="true">
            <div className={`fill ${item.score >= 80 ? "" : item.score >= 66 ? "mid" : "low"}`} style={{ width: `${item.score}%` }} />
          </div>
          <b className="num">{item.score}</b>
        </div>
      ))}
    </div>
  );
}

export function Radar({ dimensions }: { dimensions: DimensionScore[] }) {
  const cx = 160;
  const cy = 138;
  const radius = 72;
  const angleOf = (index: number) => -Math.PI / 2 + (index * 2 * Math.PI) / dimensions.length;
  const point = (index: number, score: number) => {
    const angle = angleOf(index);
    const distance = (Math.max(0, Math.min(100, score)) / 100) * radius;
    return [cx + distance * Math.cos(angle), cy + distance * Math.sin(angle)];
  };
  const polygon = dimensions.map((item, index) => point(index, item.score).join(",")).join(" ");
  const rings = [0.35, 0.65, 1];
  return (
    <div className="radar-wrap">
      <svg className="radar" viewBox="0 0 320 276" role="img" aria-label="六维评分雷达图">
        {rings.map((scale) => (
          <polygon
            key={scale}
            fill="none"
            stroke="#eadfd6"
            strokeWidth="1"
            points={dimensions
              .map((_, index) => {
                const [x, y] = point(index, scale * 100);
                return `${x},${y}`;
              })
              .join(" ")}
          />
        ))}
        {dimensions.map((_, index) => {
          const [x, y] = point(index, 100);
          return <line key={index} x1={cx} y1={cy} x2={x} y2={y} stroke="#eadfd6" />;
        })}
        <polygon points={polygon} fill="rgba(180, 51, 78, 0.22)" stroke="#b4334e" strokeWidth="2" />
        {dimensions.map((item, index) => {
          const angle = angleOf(index);
          const x = cx + (radius + 30) * Math.cos(angle);
          const y = cy + (radius + 26) * Math.sin(angle);
          const anchor = Math.cos(angle) > 0.4 ? "start" : Math.cos(angle) < -0.4 ? "end" : "middle";
          const dy = Math.sin(angle) > 0.55 ? 8 : Math.sin(angle) < -0.55 ? -2 : 4;
          return (
            <text key={item.key} className="radar-label" x={x} y={y + dy} textAnchor={anchor}>
              {SHORT[item.key]}
            </text>
          );
        })}
      </svg>
    </div>
  );
}
