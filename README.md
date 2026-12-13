# Audiobook API (Next.js + MongoDB Atlas + Tigris storage)

## Setup
1. Create the app:
   npx create-next-app@latest audiobook-api --ts --app --src-dir --eslint --no-tailwind --import-alias "@/*" --use-npm
2. Copy `src/`, `scripts/` and `.env.example` from this folder into `audiobook-api/`.
   The `expo/` folder belongs in your Expo app, not here.
3. Install packages:
   cd audiobook-api
   npm install mongoose zod jose bcryptjs @aws-sdk/client-s3 @aws-sdk/s3-request-presigner
4. MongoDB Atlas: create a free cluster and a database user, allow your IP under Network Access,
   and copy the connection string. Vercel has no fixed IP, so deploying there usually means
   allowing 0.0.0.0/0; use a long random database password.
5. Tigris (no card needed for the free tier):
   - Sign up at https://console.storage.dev and create a bucket. Keep it **private**.
   - Go to Access Keys > create a key with the Editor role on that bucket. Copy the key ID and secret
     right away; the secret is shown once.
   - The app hands out temporary signed links, so no public access or custom domain is needed.
6. Copy `.env.example` to `.env.local` and fill it in.
7. npm run dev

## Make yourself admin
Register once:
    curl -X POST http://localhost:3000/api/auth/register -H "Content-Type: application/json" \
      -d '{"name":"Me","email":"you@example.com","password":"choose-a-long-one"}'
Then in Atlas, open the `users` collection and change your `role` to `admin`.

## Add a book (admin page)
1. Allow uploads from the admin page by setting CORS on the bucket. In the Tigris dashboard open your
   bucket's CORS settings and add the rule from `tigris-cors.json` (origins, method PUT, headers *).
   Replace the Vercel address with your real one (no trailing slash). Or with the AWS CLI:
   aws s3api put-bucket-cors --bucket YOUR_BUCKET --endpoint-url https://t3.storage.dev --cors-configuration file://tigris-cors.json
   Uploads from the admin page fail without this.
2. Open http://localhost:3000/admin and log in with your admin account.
3. Drop in one or more audio files (each becomes a chapter; reorder or rename them), add a thumbnail,
   fill in the details, and press Publish. Use Edit in the library list to fix details later, and
   "Find unused files" in the Storage card to clean up leftovers from cancelled uploads.
   Books created before chapters existed keep working as one-chapter books.

Command-line alternative: see the top of `scripts/add-book.mjs`.

## Endpoints (all but register and login need `Authorization: Bearer <token>`)
| Method | Path | Purpose |
|---|---|---|
| POST | /api/auth/register, /api/auth/login | Get a token |
| GET | /api/me | Current user |
| GET | /api/books?page=&q=&category= | Library and search (includes your progress per book) |
| GET | /api/categories | Category list for the filter |
| GET | /api/books/:id | Player: chapter links, position, favorite |
| GET, POST | /api/books/:id/bookmarks | List or add bookmarks |
| DELETE | /api/bookmarks/:id | Delete a bookmark |
| GET | /api/progress | Continue listening (add ?history=1 for all) |
| PUT | /api/progress/:bookId | Save position |
| GET | /api/favorites | Favorite books |
| PUT, DELETE | /api/favorites/:bookId | Add or remove favorite |
| POST | /api/admin/uploads | Signed upload URL |
| POST | /api/admin/books | Create book with one or more chapters |
| PATCH | /api/admin/books/:id | Edit details, chapter titles, thumbnail |
| GET, DELETE | /api/admin/orphans | Find or delete unused files in storage |
| GET | /api/admin/usage | Storage used of the 5 GB free tier |
| DELETE | /api/admin/books/:id | Delete book and files |

## Tips for the Expo app
- Covers: <Image source={{ uri: book.coverUrl, cacheKey: book.coverKey }} /> from expo-image.
- Audio URLs last 6 hours. If playback fails or the URL expired, call api.player(id) again.
- Save position on the phone often; call saveProgress every 60 s, on pause and on background.
- On a real phone, use your computer's LAN IP in EXPO_PUBLIC_API_URL, not localhost.

## Before a public launch
Free tier: 5 GB storage, 10,000 writes and 100,000 reads a month, no download fees.
Add rate limiting on login and register, password reset, and account deletion
(app stores require it for apps with sign-up).
