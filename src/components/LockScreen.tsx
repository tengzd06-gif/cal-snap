import { useState } from 'react';
import { Delete, Lock, ScanFace } from 'lucide-react';
import { verifyBiometricLock } from '../lib/biometrics';
import { loadPrivacyLock } from '../lib/storage';

interface LockScreenProps {
  onUnlock: () => void;
}

export function LockScreen({ onUnlock }: LockScreenProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [bioError, setBioError] = useState<string | null>(null);
  const [bioPending, setBioPending] = useState(false);

  const lockConfig = loadPrivacyLock();
  const canBiometric = Boolean(lockConfig.biometricEnabled && lockConfig.biometricCredentialId);

  const handleBiometricUnlock = async () => {
    if (!lockConfig.biometricCredentialId || bioPending) return;
    setBioPending(true);
    setBioError(null);
    setError(false);
    try {
      const ok = await verifyBiometricLock(lockConfig.biometricCredentialId);
      if (ok) {
        onUnlock();
      } else {
        setBioError('面容验证未通过，请重试或输入密码');
      }
    } catch {
      setBioError('已取消或未完成面容验证，可输入 4 位密码');
    } finally {
      setBioPending(false);
    }
  };

  const handleDigit = (digit: string) => {
    if (pin.length >= 4) return;
    const next = pin + digit;
    setPin(next);
    setError(false);
    setBioError(null);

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
    setBioError(null);
    setPin((prev) => prev.slice(0, -1));
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center bg-[#EDEDED] px-8 text-stone-900">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#234E3E] text-white shadow-sm">
        <Lock className="h-6 w-6" />
      </div>
      <h1 className="mt-4 text-lg font-bold text-stone-900">拍卡已锁定</h1>
      <p className={`mt-1 text-center text-xs ${error || bioError ? 'text-[#C85A32]' : 'text-stone-400'}`}>
        {error
          ? '密码不正确，请重试'
          : bioError
            ? bioError
            : canBiometric
              ? '轻触面容解锁，或输入 4 位隐私密码'
              : '请输入 4 位隐私密码'}
      </p>

      {canBiometric && (
        <button
          type="button"
          disabled={bioPending}
          onClick={() => void handleBiometricUnlock()}
          className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#234E3E] shadow-[0_2px_10px_rgba(35,40,32,0.06)] transition active:scale-95 disabled:opacity-60"
        >
          <ScanFace className="h-4 w-4 text-[#234E3E]" />
          <span>{bioPending ? '正在验证面容...' : '轻触面容解锁'}</span>
        </button>
      )}

      <div className="mt-5 flex items-center gap-4">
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

      <div className="mt-9 grid w-full max-w-[260px] grid-cols-3 gap-4">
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

        {canBiometric ? (
          <button
            type="button"
            aria-label="面容解锁"
            disabled={bioPending}
            onClick={() => void handleBiometricUnlock()}
            className="flex h-16 items-center justify-center rounded-full bg-[#EEF4F1] text-[#234E3E] shadow-[0_1px_6px_rgba(35,40,32,0.05)] transition active:scale-95 disabled:opacity-60"
          >
            <ScanFace className="h-6 w-6" />
          </button>
        ) : (
          <span />
        )}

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
