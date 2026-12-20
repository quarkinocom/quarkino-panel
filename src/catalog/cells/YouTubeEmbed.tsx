import YouTubeEmbed from "@/components/ui/youtube-embed";
import { sampleVideo } from "@/catalog/fixtures";
import { type CatalogRenderer } from "../cell-kit";

export const youTubeEmbedCell: CatalogRenderer = ({ variant }) => (
  <div className="w-64">
    <YouTubeEmbed
      videoId={sampleVideo.id}
      title={sampleVideo.title}
      aspectRatio={(variant.aspectRatio ?? "16:9") as "16:9"}
    />
  </div>
);
