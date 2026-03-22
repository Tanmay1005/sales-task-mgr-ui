import { getStageColors } from '@/lib/design-tokens';

export function StageBadge({ stage }: { stage: string | null }) {
  if (!stage) return <span className="text-caption">{'\u2014'}</span>;
  const colors = getStageColors(stage);
  return (
    <span
      className="badge"
      style={{ backgroundColor: colors.bg, color: colors.text }}
    >
      {stage}
    </span>
  );
}
