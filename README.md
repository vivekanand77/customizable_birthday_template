# Birthday website — editable recreation
A static, independently implemented website inspired by your supplied HTML and screen recording. No package installation or server is needed for the local preview.

## Start
1. Extract the ZIP. Open `index.html` in Chrome or Edge. Preview mode is on by default.
2. **Guided Studio (Recommended):** Open `customize/index.html` (or visit `#customize` / `?customize` on `index.html`, or `/customize/` when hosted) to step through every question, check all lines, upload photos & music, preview live, and download an updated `config.js`.
3. **Manual Editing:** Or open `config.js` in a text editor and edit the recipient name, sender, birthday date, passcode, memories, quotes, wishes, and asset filenames directly.
3. Replace the twelve sample images in `assets/photos/` with your own images using the same filenames, or update the `photos` array. Use images you have permission to share; sample images were extracted from your saved reference and are for local design reference only. Remove any you do not have permission to publish.
4. Put your own licensed music at `assets/music/birthday.mp4` (or `.mp3`), or change `music` in config. Music is optional and generally requires a user gesture in browsers.
5. Set `preview: false` to enable countdown and passcode. For testing the passcode, temporarily set a date in the past. The example date is November 8, 2027 at midnight IST; replace it with the actual date.
6. Deploy the folder to any static host (GitHub Pages, Netlify or Vercel); no build command is required. Keep all files and folders together.

## Public Multi-User Sharing (Supabase)
To let anyone visit `/customize/`, upload their own photos & music, and get a short `?id=...` link to send to their recipient:
1. Create a free project at [supabase.com](https://supabase.com).
2. Open the Supabase **SQL Editor**, paste the contents of `supabase/schema.sql`, and run it (creates the `birthday_sites` table, public `birthday-media` Storage bucket, and RLS policies).
3. Copy your **Project URL** and **anon public key** from *Project Settings → API* into `supabase` inside `config.js`.
4. Deploy the folder to Netlify, Vercel, or GitHub Pages.

## Important
The passcode and countdown are client-side presentation features, not real security. Anyone with access to the site files can view the passcode and photos. Do not use this for confidential content. The original countdown and unlock screens were not captured; these are newly designed. The motion and typography are approximations, not original source code. The example messages are newly written placeholders. The original font files and music are not included.
