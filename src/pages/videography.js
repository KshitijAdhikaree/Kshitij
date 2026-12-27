import MediaGalleryLayout from "@/components/MediaGalleryLayout";
import { FeaturedFilm, ShortFilmCarousel } from "@/components/ReferenceVisuals";
import { videoChannel } from "@/data/videography";

export default function Videography() {
  return (
    <MediaGalleryLayout
      title="Videography"
      description="Watch films and reels by Kshitij Adhikaree."
      intro="I make films and reels about the places I go and the little things I notice along the way."
      channel={{ href: videoChannel.href, label: "More videos on YouTube" }}
    >
      <FeaturedFilm gallery />
      <ShortFilmCarousel heading="h2" />
    </MediaGalleryLayout>
  );
}
