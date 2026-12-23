import { durationText } from "../lib/movie";
import type { Episode, MovieSummary, Progress } from "../lib/types";
import { Art } from "./Art";
import { icons } from "./icons";
import { ProgressBar } from "./MovieCard";

interface Props {
  movie: MovieSummary;
  season: number;
  episode: Episode;
  playing?: boolean;
  progress?: Progress;
}

export const EpisodeThumb = ({ movie, season, episode, playing, progress }: Props) => (
  <div className="thumb">
    <Art movie={movie} width={320} height={180} />
    <span className="l">SS{season}</span>
    <span className="d">{durationText(episode.duration_min)}</span>
    {playing && <span className="pl0">{icons.play}</span>}
    <ProgressBar progress={progress} />
  </div>
);
