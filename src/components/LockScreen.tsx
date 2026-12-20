import { useState } from 'react';
import { Delete, ScanFace } from 'lucide-react';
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
        }, 420);
      }
    }
  };

  const handleDelete = () => {
    setError(false);
    setBioError(null);
    setPin((prev) => prev.slice(0, -1));
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center bg-paper px-8 text-ink">
      {/* Tilted 4° stamp red brand tile */}
      <div className="flex h-16 w-16 rotate-[4deg] items-center justify-center rounded-inner border-2 border-ink bg-stamp text-[30px] font-black text-white shadow-btn">
        拍
      </div>

      <h1 className="mt-5 text-[24px] font-black tracking-tight text-ink">
        拍卡 <span className="text-stamp">CAL-SNAP</span>
      </h1>
      <p
        className={`mt-1.5 text-center text-xs font-medium ${
          error || bioError ? 'font-bold text-stamp' : 'text-muted'
        }`}
      >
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
          className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-full border-2 border-ink bg-ticket px-4 py-2 text-xs font-bold text-ink shadow-btn transition duration-150 active:scale-[0.97] disabled:opacity-60"
        >
          <ScanFace className="h-4 w-4 text-stamp" />
          <span>{bioPending ? '正在验证面容...' : '轻触面容解锁'}</span>
        </button>
      )}

      {/* PIN Dots (shake-x once on error, respects prefers-reduced-motion) */}
      <div
        className={`mt-6 flex items-center gap-4 ${
          error ? 'animate-[shake-x_360ms_ease-in-out]' : ''
        }`}
      >
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className={`h-3.5 w-3.5 rounded-full border-2 transition duration-150 ${
              i < pin.length
                ? error
                  ? 'border-stamp bg-stamp'
                  : 'border-ink bg-ink'
                : 'border-line bg-ticket'
            }`}
          />
        ))}
      </div>

      {/* Numeric Keypad */}
      <div className="mt-9 grid w-full max-w-[260px] grid-cols-3 gap-4">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((num) => (
          <button
            key={num}
            type="button"
            onClick={() => handleDigit(num)}
            className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-2 border-ink bg-ticket text-[22px] font-black text-ink transition duration-150 active:scale-[0.97] active:bg-paper"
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
            className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-2 border-ink bg-paper text-stamp transition duration-150 active:scale-[0.97] disabled:opacity-60"
          >
            <ScanFace className="h-6 w-6" />
          </button>
        ) : (
          <span />
        )}

        <button
          type="button"
          onClick={() => handleDigit('0')}
          className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-2 border-ink bg-ticket text-[22px] font-black text-ink transition duration-150 active:scale-[0.97] active:bg-paper"
        >
          0
        </button>
        <button
          type="button"
          aria-label="退格"
          onClick={handleDelete}
          className="mx-auto flex h-16 w-16 items-center justify-center rounded-full text-muted transition duration-150 active:scale-[0.97]"
        >
          <Delete className="h-6 w-6" />
        </button>
      </div>
    </div>
  );
}
