import { useState } from 'react';
import { Delete, Lock } from 'lucide-react';
import { loadPrivacyLock } from '../lib/storage';

interface LockScreenProps {
  onUnlock: () => void;
}

export function LockScreen({ onUnlock }: LockScreenProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);

  const handleDigit = (digit: string) => {
    if (pin.length >= 4) return;
    const next = pin + digit;
    setPin(next);
    setError(false);

    if (next.length === 4) {
      const saved = loadPrivacyLock();
      if (next === saved.pin) {
        onUnlock();
      } else {
        setError(true);
        setTimeout(() => {
          setPin('');
        }, 350);
      }
    }
  };

  const handleDelete = () => {
    setError(false);
    setPin((prev) => prev.slice(0, -1));
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center bg-[#F7F5F0] px-8 text-stone-900">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#234E3E] text-white shadow-sm">
        <Lock className="h-6 w-6" />
      </div>
      <h1 className="mt-4 text-lg font-bold text-stone-900">拍卡已锁定</h1>
      <p className={`mt-1 text-xs ${error ? 'text-[#C85A32]' : 'text-stone-400'}`}>
        {error ? '密码不正确，请重试' : '请输入 4 位隐私密码'}
      </p>

      <div className="mt-6 flex items-center gap-4">
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className={`h-3.5 w-3.5 rounded-full transition ${
              i < pin.length
                ? error
                  ? 'bg-[#C85A32]'
                  : 'bg-[#234E3E]'
                : 'bg-stone-300'
            }`}
          />
        ))}
      </div>

      <div className="mt-10 grid w-full max-w-[260px] grid-cols-3 gap-4">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((num) => (
          <button
            key={num}
            type="button"
            onClick={() => handleDigit(num)}
            className="flex h-16 items-center justify-center rounded-full bg-white text-xl font-semibold text-stone-900 shadow-[0_1px_6px_rgba(35,40,32,0.05)] transition active:scale-95 active:bg-stone-100"
          >
            {num}
          </button>
        ))}
        <span />
        <button
          type="button"
          onClick={() => handleDigit('0')}
          className="flex h-16 items-center justify-center rounded-full bg-white text-xl font-semibold text-stone-900 shadow-[0_1px_6px_rgba(35,40,32,0.05)] transition active:scale-95 active:bg-stone-100"
        >
          0
        </button>
        <button
          type="button"
          aria-label="退格"
          onClick={handleDelete}
          className="flex h-16 items-center justify-center rounded-full text-stone-500 transition active:scale-95"
        >
          <Delete className="h-6 w-6" />
        </button>
      </div>
    </div>
  );
}
