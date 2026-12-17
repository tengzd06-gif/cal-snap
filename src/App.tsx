import { Camera, Settings } from 'lucide-react';

export default function App() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col bg-zinc-950 text-zinc-50">
      <header className="flex items-center justify-between px-5 pt-4 pb-2">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">拍卡 CalSnap</h1>
          <p className="text-xs text-zinc-400">极简 AI 热量与营养记录</p>
        </div>
        <button
          type="button"
          aria-label="设置"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-900 text-zinc-300 transition active:scale-95"
        >
          <Settings className="h-5 w-5" />
        </button>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center px-5 text-center">
        <div className="rounded-3xl border border-zinc-800/80 bg-zinc-900/60 p-6">
          <p className="text-sm font-medium text-emerald-400">PWA 骨架已就绪</p>
          <p className="mt-2 text-xs leading-relaxed text-zinc-400">
            下一步将按 SPEC 依次接入本地存储、仪表盘、相机 AI 识图与设置页。
          </p>
        </div>
      </main>

      <footer className="sticky bottom-0 flex justify-center bg-gradient-to-t from-zinc-950 via-zinc-950/95 to-transparent px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <button
          type="button"
          className="flex h-14 items-center gap-2.5 rounded-full bg-emerald-500 px-7 font-semibold text-zinc-950 shadow-lg shadow-emerald-500/25 transition active:scale-95"
        >
          <Camera className="h-5 w-5" />
          <span>拍照记一餐</span>
        </button>
      </footer>
    </div>
  );
}
