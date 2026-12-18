import { useEffect, useMemo, useState } from 'react';

const ENCOURAGEMENTS = [
  '每一克干净饮食，都在雕刻未来的轮廓',
  '流汗会背叛懒惰，但从不会背叛你',
  '克制不是苦行，而是把选择权握回自己手里',
  '今天吃下去的每一口，都在替明天的你做决定',
  '真正的自由，是从掌控自己的身体开始的',
  '别在最能折腾的年纪，输给一时的嘴馋',
  '你流过的每一滴汗，身体都会替你记住',
  '规律作息与干净碳水，是最顶级的长期外挂',
  '别人羡慕的松弛感，背后都是日复一日的自律',
  '把热量算清楚，把汗水留给训练场',
  '别等夏天来了，才后悔冬天没动起来',
  '今天的每一组力竭，都是未来体态的底气',
  '体重秤上的数字会波动，但镜子里的线条不会骗人',
  '别用一顿放纵，毁掉一整周的坚持',
  '最好的投资，永远是自己的健康与体能',
  '越是疲惫的时候，越要守住饮食底线',
  '你有多自律，镜子里的你就有多耀眼',
  '记录不是束缚，而是看清自己走了多远',
  '不要在即将看见变化的前夜放弃',
  '多喝水、吃够蛋白、早点睡，剩下的交给时间',
  '好身材没有捷径，只有日拱一卒的复利',
  '把对身材的焦虑，换成每一次实打实的记录',
  '一顿一顿吃回自律，一天一天练出底气',
  '今天也要认真吃饭、好好训练、问心无愧',
  '种一棵树最好的时间是十年前，其次是现在',
  '所有惊艳的蜕变，都始于微不足道的坚持',
  '吃得明白，练得狠，睡得稳，赢过90%的人',
  '你的每一次克制，都在为更好的自己投票',
  '不和别人比快慢，只和昨天的自己比扎实',
  '管住嘴不是委屈自己，而是更高级的爱自己',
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
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#EDEDED] bg-[radial-gradient(ellipse_at_top,rgba(217,119,69,0.10),transparent_55%)] transition-opacity ease-out ${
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
