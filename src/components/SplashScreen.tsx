import { useEffect, useMemo, useState } from 'react';

const ENCOURAGEMENTS = [
  '记下每一餐，掌控每一步',
  '每一克蛋白，都在为你加分',
  '今天也慢慢来，比较快',
  '吃得明白，练得踏实',
  '一杯水，也是一次照顾自己',
  '不求完美，只求记录',
  '轻一点，再轻一点',
  '你的节奏，你说了算',
  '好好吃饭，就是自律的开始',
  '每一次记录，都算数',
];

const VISIBLE_MS = 2200;
const FADE_MS = 500;

export function SplashScreen() {
  const [phase, setPhase] = useState<'show' | 'fade' | 'done'>('show');

  const quote = useMemo(
    () => ENCOURAGEMENTS[Math.floor(Math.random() * ENCOURAGEMENTS.length)],
    [],
  );

  useEffect(() => {
    const fadeTimer = setTimeout(() => setPhase('fade'), VISIBLE_MS);
    const doneTimer = setTimeout(() => setPhase('done'), VISIBLE_MS + FADE_MS);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
    };
  }, []);

  if (phase === 'done') return null;

  return (
    <div
      aria-hidden="true"
      onClick={() => setPhase('done')}
      style={{ transitionDuration: `${FADE_MS}ms` }}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#F7F5F0] bg-[radial-gradient(ellipse_at_top,rgba(217,119,69,0.10),transparent_55%)] transition-opacity ease-out ${
        phase === 'fade' ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <div className="flex flex-col items-center animate-[splash-rise_1000ms_cubic-bezier(0.2,0.8,0.2,1)_both]">
        <img
          src={`${import.meta.env.BASE_URL}icon.svg`}
          alt=""
          className="h-[72px] w-[72px] rounded-[22px] shadow-[0_8px_24px_rgba(35,78,62,0.18)]"
        />
        <h1 className="mt-5 text-[22px] font-bold tracking-tight text-stone-900">
          拍卡 <span className="font-semibold text-[#234E3E]">CalSnap</span>
        </h1>
        <p className="mt-1.5 text-xs font-medium tracking-[0.2em] text-stone-400">
          轻盈记录每一餐
        </p>
      </div>

      <p className="absolute bottom-[max(3rem,calc(2rem+env(safe-area-inset-bottom)))] px-8 text-center text-[13px] text-[#234E3E]/70 animate-[splash-fade_900ms_ease-out_700ms_both]">
        {quote}
      </p>
    </div>
  );
}
