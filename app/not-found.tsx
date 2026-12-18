import Link from "next/link";

export default function NotFound() {
  return (
    <main style={{ maxWidth: 480, margin: "15vh auto", padding: 24 }}>
      <h1>没有这一页</h1>
      <p>
        <Link href="/">返回 PandaJOJO热门商圈选址</Link>
      </p>
    </main>
  );
}
