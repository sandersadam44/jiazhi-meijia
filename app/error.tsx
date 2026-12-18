"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main style={{ maxWidth: 480, margin: "15vh auto", padding: 24 }}>
      <h1>页面出错了</h1>
      <p>可以重试。对比点位和踩点记录还在这台设备上。</p>
      <button type="button" onClick={reset}>
        重试
      </button>
    </main>
  );
}
