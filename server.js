// Plant Doctor — plain Node.js + Express backend.
// The NVIDIA NIM API key is loaded from the local .env file.

require("dotenv").config();

const express = require("express");
const multer = require("multer");
const path = require("path");

const app = express();
const PORT = Number(process.env.PORT) || 3000;

const NVIDIA_API_URL = "https://api.groq.com/openai/v1/chat/completions";
const NVIDIA_MODEL =
    process.env.NVIDIA_MODEL ||
    "qwen/qwen3.8-27b";

const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const NVIDIA_TIMEOUT_MS = 240000;
const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];

// Serve the existing frontend from /public.
app.use(express.static(path.join(__dirname, "public")));

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: MAX_IMAGE_BYTES,
        files: 1
    },
    fileFilter: (_req, file, callback) => {
        if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
            const error = new Error("Please upload a JPG, PNG or WEBP image.");
            error.code = "UNSUPPORTED_FILE_TYPE";
            return callback(error);
        }

        callback(null, true);
    }
});

function detectImageMime(buffer) {
    // JPEG signature
    if (
        buffer.length >= 3 &&
        buffer[0] === 0xff &&
        buffer[1] === 0xd8 &&
        buffer[2] === 0xff
    ) {
        return "image/jpeg";
    }

    // PNG signature
    const pngSignature = Buffer.from([
        0x89, 0x50, 0x4e, 0x47,
        0x0d, 0x0a, 0x1a, 0x0a
    ]);
    if (buffer.length >= 8 && buffer.subarray(0, 8).equals(pngSignature)) {
        return "image/png";
    }

    // WEBP signature
    if (
        buffer.length >= 12 &&
        buffer.toString("ascii", 0, 4) === "RIFF" &&
        buffer.toString("ascii", 8, 12) === "WEBP"
    ) {
        return "image/webp";
    }

    return null;
}

function extractJsonObject(text) {
    if (typeof text !== "string" || !text.trim()) {
        throw new Error("The AI returned an empty response.");
    }

    for (let start = 0; start < text.length; start += 1) {
        if (text[start] !== "{") continue;

        let depth = 0;
        let inString = false;
        let escaped = false;

        for (let end = start; end < text.length; end += 1) {
            const character = text[end];

            if (inString) {
                if (escaped) {
                    escaped = false;
                } else if (character === "\\") {
                    escaped = true;
                } else if (character === '"') {
                    inString = false;
                }
                continue;
            }

            if (character === '"') {
                inString = true;
            } else if (character === "{") {
                depth += 1;
            } else if (character === "}") {
                depth -= 1;

                if (depth === 0) {
                    try {
                        const parsed = JSON.parse(text.slice(start, end + 1));
                        if (
                            parsed &&
                            typeof parsed === "object" &&
                            !Array.isArray(parsed)
                        ) {
                            return parsed;
                        }
                    } catch (_error) {
                        break;
                    }
                }
            }
        }
    }

    throw new Error("Could not understand the AI response. Please try again.");
}

function getAiText(message) {
    const content = message && message.content;

    if (typeof content === "string") return content;

    if (Array.isArray(content)) {
        return content
            .map((part) => (part && typeof part.text === "string" ? part.text : ""))
            .join("\n");
    }

    return "";
}

// Simple health check. Open this URL in your browser after starting the server.
app.get("/api/v1/analyze", (_req, res) => {
    res.status(200).json({
        status: "ok",
        service: "Plant Doctor Express API",
        model: NVIDIA_MODEL
    });
});

// Analyze an uploaded plant image with NVIDIA NIM.
app.post("/api/v1/analyze", upload.single("plantImage"), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: "Please select an image first." });
        }

        const apiKey = process.env.GROQ_API_KEY;
        if (!apiKey) {
            return res.status(500).json({
                error: "NVIDIA API key is missing. Add NVIDIA_API_KEY to your .env file and restart the server."
            });
        }

        const mimeType = detectImageMime(req.file.buffer);
        if (!mimeType) {
            return res.status(400).json({
                error: "The uploaded file is not a valid JPG, PNG or WEBP image."
            });
        }

        const imageData = req.file.buffer.toString("base64");
        const imageDataUrl = `data:${mimeType};base64,${imageData}`;

        const prompt = `
You are Plant Doctor, a plant health assistant.

Examine the uploaded plant image.

Identify:
1. Plant name.
2. Whether the plant is Healthy or Unhealthy.
3. Disease or possible cause of the problem.
4. Precautions and treatment suggestions.

If the image does not clearly show a plant, say so.
Do not invent a disease when the evidence is unclear.

Return ONLY valid JSON in this exact format:
{
  "plantName": "Plant name",
  "condition": "Healthy or Unhealthy",
  "cause": "Explanation",
  "precautions": "Precautions and treatment"
}
`;

        const payload = {
            model: NVIDIA_MODEL,
            messages: [
                {
                    role: "user",
                    content: [
                        { type: "text", text: prompt },
                        {
                            type: "image_url",
                            image_url: { url: imageDataUrl }
                        }
                    ]
                }
            ],
            max_tokens: 8192,
            temperature: 0.6,
            top_p: 0.95,
            stream: false
        };

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), NVIDIA_TIMEOUT_MS);

        let nvidiaResponse;
        try {
            nvidiaResponse = await fetch(NVIDIA_API_URL, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${apiKey}`,
                    "Content-Type": "application/json",
                    Accept: "application/json"
                },
                body: JSON.stringify(payload),
                signal: controller.signal
            });
        } finally {
            clearTimeout(timeoutId);
        }

        const responseText = await nvidiaResponse.text();
        let nvidiaResult;
        try {
            nvidiaResult = JSON.parse(responseText);
        } catch (_error) {
            console.error(
                "NVIDIA returned a non-JSON response:",
                nvidiaResponse.status,
                responseText.slice(0, 500)
            );
            return res.status(502).json({
                error: "NVIDIA returned an unexpected response. Check the Express terminal output."
            });
        }

        if (!nvidiaResponse.ok) {
            const details =
                nvidiaResult?.detail ||
                nvidiaResult?.error?.message ||
                nvidiaResult?.error ||
                "NVIDIA API request failed.";

            console.error("NVIDIA API error:", nvidiaResponse.status, details);
            return res.status(502).json({
                error: "NVIDIA NIM API request failed.",
                details: typeof details === "string" ? details : JSON.stringify(details)
            });
        }

        const aiText = getAiText(nvidiaResult?.choices?.[0]?.message);
        const result = extractJsonObject(aiText);
        const requiredFields = ["plantName", "condition", "cause", "precautions"];

        for (const field of requiredFields) {
            if (result[field] === undefined || result[field] === null) {
                result[field] = "Not available";
            } else if (typeof result[field] !== "string") {
                result[field] = String(result[field]);
            }
        }

        return res.status(200).json({
            plantName: result.plantName,
            condition: result.condition,
            cause: result.cause,
            precautions: result.precautions
        });
    } catch (error) {
        console.error("Plant Doctor Express error:", error);

        if (error.name === "AbortError") {
            return res.status(504).json({
                error: "NVIDIA took too long to respond. Please try again."
            });
        }

        return res.status(502).json({
            error: "Could not analyze this image. Please try again.",
            details: error.message
        });
    }
});

// Return JSON errors for upload and server failures.
app.use((error, _req, res, _next) => {
    if (
        error instanceof multer.MulterError &&
        error.code === "LIMIT_FILE_SIZE"
    ) {
        return res.status(413).json({
            error: "Image is too large. Please upload an image smaller than 3 MB."
        });
    }

    if (error.code === "UNSUPPORTED_FILE_TYPE") {
        return res.status(400).json({ error: error.message });
    }

    console.error("Plant Doctor server error:", error);
    return res.status(500).json({ error: "Unexpected server error. Please try again." });
});

app.listen(PORT, () => {
    console.log(`Plant Doctor is running at http://localhost:${PORT}`);
});
