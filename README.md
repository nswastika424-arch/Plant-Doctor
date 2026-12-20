# Plant Doctor

Plant Doctor is a simple plant-health checker powered by **Node.js, Express, and NVIDIA NIM**.

Express serves the website and handles the image-analysis API from the same local server.

## Project structure

```text
Plant-Doctor/
├── public/
│   ├── index.html
│   ├── style.css
│   └── script.js
├── server.js
├── package.json
├── .env.example
├── .gitignore
└── README.md
```

## Requirements

- Node.js 18 or newer (Node 20+ recommended)
- An NVIDIA API key for the hosted NVIDIA NIM endpoint

## Setup

1. Open this project folder in a terminal.
2. Install dependencies:

   ```bash
   npm install
   ```

3. Create your local environment file:

   **macOS / Linux:**

   ```bash
   cp .env.example .env
   ```

   **Windows PowerShell:**

   ```powershell
   Copy-Item .env.example .env
   ```

4. Open `.env` and replace `PASTE_YOUR_NVIDIA_API_KEY_HERE` with your NVIDIA API key:

   ```env
   NVIDIA_API_KEY=your_real_nvidia_api_key
   NVIDIA_MODEL=nvidia/nemotron-3-nano-omni-30b-a3b-reasoning
   PORT=3000
   ```

5. Start the Express server:

   ```bash
   npm start
   ```

6. Open the website at **http://localhost:3000**.

Keep `.env` private. It is excluded by `.gitignore`; never commit your real NVIDIA API key to GitHub or put it in frontend JavaScript.

## API

The frontend sends the selected image to the Express backend using `POST /api/v1/analyze`.

- `GET http://localhost:3000/api/v1/analyze` — health check; should return JSON with `status: "ok"`.
- `POST http://localhost:3000/api/v1/analyze` — accepts one multipart image under the field name `plantImage` and returns the plant diagnosis as JSON.

Accepted formats: JPG, PNG, and WEBP. Maximum upload size: 3 MB.

## NVIDIA NIM

The backend calls NVIDIA's hosted OpenAI-compatible chat-completions endpoint:

`https://integrate.api.nvidia.com/v1/chat/completions`

The default model is `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning`. You can override it with `NVIDIA_MODEL` in `.env`.

Official model/API references:
- https://build.nvidia.com/nvidia/nemotron-3-nano-omni-30b-a3b-reasoning
- https://docs.api.nvidia.com/nim/reference/nvidia-nemotron-3-nano-omni-30b-a3b-reasoning-infer

## Troubleshooting

- **`NVIDIA API key is missing`:** check that `.env` exists in the project root, contains `NVIDIA_API_KEY=...`, and restart `npm start`.
- **NVIDIA returns an authentication error:** check the key in `.env` and confirm that the model is available to your NVIDIA API account.
- **NVIDIA returns a model or request error:** read the details printed in the terminal where `npm start` is running.
- **Port already in use:** change `PORT=3000` in `.env` to another available port, then restart the server.
