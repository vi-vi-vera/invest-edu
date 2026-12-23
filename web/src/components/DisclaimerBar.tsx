import { GLOBAL_DISCLAIMER } from '../constants/nav';

export default function DisclaimerBar() {
  return (
    <footer className="fixed inset-x-0 bottom-0 z-30 min-h-[var(--disclaimer-height)] border-t border-line bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-1 px-6 py-2 text-[13px] text-ink-sub md:flex-row md:items-center md:justify-between md:px-10">
        <span>{GLOBAL_DISCLAIMER}</span>
        <span className="flex shrink-0 items-center gap-3">
          <span className="rounded-md bg-brand-mid px-2 py-0.5 text-[11px] font-medium text-white">AI 生成</span>
          <span>内容性质：教程内容 / AI 生成</span>
          <span>来源与口径：本页展开可见</span>
        </span>
      </div>
    </footer>
  );
}
