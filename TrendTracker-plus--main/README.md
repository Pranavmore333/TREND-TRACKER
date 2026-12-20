# TrendTracker+

TrendTracker+ is a Vite/React application with an optional Express, Firebase,
Google Cloud Vertex AI, and Python analysis backend.

## Requirements

- Node.js 24.12.0 or newer (see `package.json`)
- Python 3.10 or newer for the analysis scripts
- A Firebase project for authentication and live trend data
- A Google Cloud project with Vertex AI enabled for video summaries
- Optional YouTube Data API key to collect live videos

## Configure Firebase and Google Cloud

1. Create a Firebase project at [Firebase Console](https://console.firebase.google.com/).
2. In **Project settings > General**, register a Web app and copy its config values
   into the `VITE_FIREBASE_*` entries in `.env`.
3. In **Authentication > Sign-in method**, enable Email/Password. Add your local
   and production hostnames under **Authentication > Settings > Authorized domains**.
4. Create a Realtime Database, deploy the included rules with
   `firebase deploy --only database`, and keep the `trends` data readable/writable
   only by authenticated users as configured in `database.rules.json`.
5. In Google Cloud Console, select the same project, enable the Vertex AI API,
   and grant the runtime service account the Vertex AI User and Cloud Datastore
   User roles. The backend uses Application Default Credentials. For local
   development, either run `gcloud auth application-default login` or set
   `GOOGLE_APPLICATION_CREDENTIALS` to a service-account JSON file kept outside
   version control.
6. Copy `.env.example` to `.env` and set `PROJECT_ID`, `LOCATION`, credential
   configuration, Firebase web config, and any optional YouTube API key. Never
   put a service-account private key in a `VITE_*` variable or commit it.

`VITE_FIREBASE_API_KEY` is a Firebase web-app identifier, not a service-account
secret. Restrict its use through Firebase Authentication, database rules, and
the authorized-domain list.

## Run locally

Install dependencies once:

```sh
npm ci
```

In two terminals, run:

```sh
npm run dev
```

```sh
npm run start:backend
```

The Vite server prints its local URL. The backend listens on port 3001 by
default; set `PORT` to override it. `/api` requests from Vite are proxied to
`VITE_API_PROXY_TARGET` (default `http://127.0.0.1:3001`). For a separately
hosted API, set `VITE_API_URL` to its base URL and configure `CORS_ORIGINS` on
the backend as a comma-separated list of allowed origins.

The backend exposes `/health` even when cloud credentials are unavailable.
Cloud-dependent API routes return a clear service-unavailable response until
their configuration is supplied.

## Python analysis scripts

Install the requirements in an isolated virtual environment:

```sh
python -m venv .venv
```

```sh
.venv\Scripts\activate
```

```sh
python -m pip install -r requirements.txt
```

The bundled CSVs are small synthetic fixtures, not real market data:

- `youtube_data.csv`: video metadata including `title`, `description`,
  `view_count`, `like_count`, `comment_count`, and `publication_date`.
- `trend_timeseries.csv`: Prophet input columns `ds` (date) and `y` (numeric
  observation).
- `final_features.csv`: numeric feature columns and numeric target `view_count`.

Run the scripts from the repository root:

```sh
python youtube_collector.py --sample
python extract_text_features.py
python trend_forecaster.py
python virality_predictor.py
python extract_audio_features.py path\to\audio-file
python extract_visual_features.py path\to\video-file
```

Audio/video analysis requires a local media file. YOLOv3 object detection also
requires `yolov3.weights`, `yolov3.cfg`, and `coco.names`; without them the
visual script reports the missing model and still computes brightness.

## Deploy

### Backend on Cloud Run

Build and deploy the container from the repository root:

```sh
gcloud builds submit --tag gcr.io/PROJECT_ID/trendtracker-api
```

```sh
gcloud run deploy trendtracker-api --image gcr.io/PROJECT_ID/trendtracker-api --region us-central1 --allow-unauthenticated --set-env-vars PROJECT_ID=PROJECT_ID,LOCATION=us-central1,CORS_ORIGINS=https://YOUR_DOMAIN
```

Use the Cloud Run service account for Google credentials rather than uploading
a service-account key. Set the Firebase/GCP project appropriately and grant
that account Vertex AI and Firestore access. If deploying to another service,
mount credentials securely and set `GOOGLE_APPLICATION_CREDENTIALS` to the
mounted file path.

### Frontend on Firebase Hosting

Install the Firebase CLI and authenticate, then build and deploy:

```sh
npm install --global firebase-tools
firebase login
```

```sh
npm run build
firebase deploy --only hosting,database,firestore:rules
```

Before deploying, update the Cloud Run rewrite in `firebase.json` if you change
the API service name or region. Configure the production frontend's
`VITE_FIREBASE_*` values and set `VITE_API_URL` to the Cloud Run URL when it is
not routed through Firebase Hosting. Add the deployed domain under Firebase
Authentication's **Authorized domains**.

## Verify

```sh
npm run lint
npm run build
npm audit
```

The frontend can be built without Firebase/GCP credentials. Firebase
authentication, Firestore-backed stock data, Vertex AI summaries, and live
YouTube collection require the corresponding project credentials and API
enablement.
