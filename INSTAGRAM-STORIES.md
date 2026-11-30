# Curating Instagram Stories for the site

The homepage Story viewer reads `instagram-stories.json` from this repository. It starts as `{"stories":[]}`. The chalet can keep `@raccoonchalet` as a personal account and publish selected Story exports manually. Entries stay on the site until removed.

1. Export a photo or video that the chalet has permission to publish. Put it in `assets/instagram-stories/` with a short, descriptive filename. For a video, a poster image in the same folder is optional.
2. Add one object per export to the `stories` array in `instagram-stories.json` (up to 20). Give every object a unique `id` made of letters, numbers, hyphens, or underscores; a `mediaType` of `IMAGE` or `VIDEO`; a `src` path under `assets/instagram-stories/`; a short visible `label`; and descriptive `alt` text. Use `.jpg`, `.jpeg`, `.png`, or `.webp` for images and `.mp4` for videos. A video may also have an image `poster` path.
3. Run `npm run check` and `npm run build`, then commit and push the manifest and media to `main`. Both commands reject invalid entries or missing media before publication. The site deployment publishes the new gallery. To retire an entry, remove it from the manifest and delete its media files.

Example:

```json
{
  "stories": [
    {
      "id": "sunrise-porch",
      "mediaType": "IMAGE",
      "src": "assets/instagram-stories/sunrise-porch.jpg",
      "alt": "Morning light over the mountains from the chalet porch",
      "label": "Morning on the porch"
    },
    {
      "id": "fireplace-tour",
      "mediaType": "VIDEO",
      "src": "assets/instagram-stories/fireplace-tour.mp4",
      "poster": "assets/instagram-stories/fireplace-tour-poster.jpg",
      "alt": "A short look around the chalet fireplace",
      "label": "A look inside the chalet"
    }
  ]
}
```

When the list is empty, the homepage still offers the local chalet tour and the official Instagram Reels. Reels can be linked or embedded directly, including the chalet's [new Reel](https://www.instagram.com/p/DgGVmlohF_5/). [Meta's Instagram oEmbed documentation](https://developers.facebook.com/documentation/instagram-platform/oembed) says Stories cannot be embedded directly, so actual Story photos and videos need exported files. The current repost from `@shenandoahtravel` is not hosted on the site; only upload it if the chalet has the right to publish that media.
