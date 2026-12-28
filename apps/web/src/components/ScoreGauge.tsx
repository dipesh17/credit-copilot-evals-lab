// Semicircle gauge for the Quillmere Score (0 to 999).
interface Props {
  score: number;
  band: string;
}

export function ScoreGauge({ score, band }: Props) {
  const radius = 90;
  const circumference = Math.PI * radius;
  const fraction = Math.min(Math.max(score / 999, 0), 1);
  return (
    <figure className="gauge" role="img" aria-label={`Quillmere Score ${score} out of 999, ${band}`}>
      <svg viewBox="0 0 220 130" width="100%" aria-hidden="true">
        <path d="M 20 110 A 90 90 0 0 1 200 110" className="gauge-track" pathLength={circumference} />
        <path
          d="M 20 110 A 90 90 0 0 1 200 110"
          className="gauge-value"
          pathLength={circumference}
          strokeDasharray={`${fraction * circumference} ${circumference}`}
        />
      </svg>
      <figcaption>
        <span className="gauge-score">{score}</span>
        <span className="gauge-band">{band}</span>
      </figcaption>
    </figure>
  );
}
