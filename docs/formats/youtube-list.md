# The list of films on YouTube

`site.youtube` in [greenlight.json](../greenlight-json.md) names it, for example `studio/record/youtube.json`. A program of your own writes it after each upload. The site only reads it.

```json
{
  "studio/output/harbour/first-boat/boat-02.mp4": {
    "id": "AbCdEfGhIjK",
    "url": "https://youtu.be/AbCdEfGhIjK",
    "size": 18233411,
    "view": "unlisted"
  }
}
```

- The key is the film's path from the top of the production.
- `url`: https on `youtube.com` or `youtu.be`. Anything else is passed over.
- `size`: how many bytes the file had when it was uploaded. A file of another size is another film: it counts as not on YouTube.
- `view`: `unlisted` films play inside the page, and need their `id`. Every other one gets a link that opens YouTube, for a private film does not play inside another page.

With the list, the site gives no film's file to anybody outside this computer. A film that is not on it shows its still and says that it plays only at home.
