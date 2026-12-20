const plantImage = document.getElementById("plantImage");
const analyzeBtn = document.getElementById("analyzeBtn");
const plantName = document.getElementById("plantName");
const diseaseName = document.getElementById("diseaseName");
const cause = document.getElementById("cause");
const precautions = document.getElementById("precautions");
const imagePreview = document.getElementById("imagePreview");
const resetBtn = document.getElementById("resetBtn");

// Vercel serves this API from the same project as the website.
const API_ENDPOINT = "/api/analyze";
const MAX_IMAGE_SIZE = 3 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

// Convert the selected image to Base64 for the Vercel API.
function imageToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = function () {
            const imageData = reader.result;
            if (typeof imageData !== "string") {
                reject(new Error("Could not read the selected image."));
                return;
            }

            resolve(imageData.split(",")[1]);
        };
        reader.onerror = function () {
            reject(new Error("Could not read the selected image."));
        };

        reader.readAsDataURL(file);
    });
}

// Image selection, validation and preview
plantImage.addEventListener("change", function () {
    const selectedFile = plantImage.files[0];

    if (!selectedFile) {
        imagePreview.src = "";
        imagePreview.style.display = "none";
        return;
    }

    if (!ALLOWED_IMAGE_TYPES.includes(selectedFile.type)) {
        alert("Please select a JPG, PNG or WEBP image.");
        plantImage.value = "";
        imagePreview.src = "";
        imagePreview.style.display = "none";
        return;
    }

    if (selectedFile.size > MAX_IMAGE_SIZE) {
        alert("Please select an image smaller than 3 MB.");
        plantImage.value = "";
        imagePreview.src = "";
        imagePreview.style.display = "none";
        return;
    }

    console.log("Valid image selected:", selectedFile.name);
    imagePreview.src = URL.createObjectURL(selectedFile);
    imagePreview.style.display = "block";
});

// Analyze button
analyzeBtn.addEventListener("click", async function () {
    const selectedFile = plantImage.files[0];

    if (!selectedFile) {
        alert("Please upload a plant image first!");
        return;
    }

    if (!ALLOWED_IMAGE_TYPES.includes(selectedFile.type)) {
        alert("Please upload a JPG, PNG or WEBP image.");
        return;
    }

    if (selectedFile.size > MAX_IMAGE_SIZE) {
        alert("Please select an image smaller than 3 MB.");
        return;
    }

    analyzeBtn.textContent = "Analyzing...";
    analyzeBtn.disabled = true;

    try {
        const imageBase64 = await imageToBase64(selectedFile);
        const response = await fetch(API_ENDPOINT, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ imageBase64: imageBase64 })
        });

        const responseText = await response.text();

        let result;

        try {
            result = JSON.parse(responseText);
        } catch {
            throw new Error("Server returned an invalid response.");
        }

        if (!response.ok) {
            console.log("Server Error Details:", result);
            throw new Error(result.details || result.error || "Server returned an error.");
        }

        const plant = result.plantName || "Not identified";
        const condition = result.condition || "Unknown";
        const reason = result.cause || "Not available";
        const careTips = Array.isArray(result.precautions)
            ? result.precautions.join(", ")
            : result.precautions || "Not available";

        plantName.textContent = "Plant Name: " + plant;
        diseaseName.textContent = "Detected Condition: " + condition;
        cause.textContent = "Possible Cause: " + reason;
        precautions.textContent = "Recommended Precautions: " + careTips;
    } catch (error) {
        console.log("Error:", error);
        alert(error.message || "Something went wrong. Please try again!");

    } finally {
        analyzeBtn.textContent = "Analyze Plant";
        analyzeBtn.disabled = false;
    }
});

// Reset functionality
resetBtn.addEventListener("click", function () {
    plantImage.value = "";
    imagePreview.src = "";
    imagePreview.style.display = "none";
    plantName.textContent = "Plant Name:";
    diseaseName.textContent = "Detected Condition:";
    cause.textContent = "Possible Cause:";
    precautions.textContent = "Recommended Precautions:";

    analyzeBtn.textContent = "Analyze Plant";
    analyzeBtn.disabled = false;
});

// Navigation buttons already present in index.html.
function scrollToSection(selector) {
    const section = document.querySelector(selector);
    if (section) {
        section.scrollIntoView({ behavior: "smooth" });
    }
}

document.getElementById("home").addEventListener("click", function () {
    scrollToSection(".home");
});

document.getElementById("working").addEventListener("click", function () {
    scrollToSection(".howItWorks");
});

document.getElementById("careTips").addEventListener("click", function () {
    scrollToSection(".plantCareTips");
});

document.getElementById("aboutUs").addEventListener("click", function () {
    scrollToSection(".aboutUs");
});

document.getElementById("tryBtn").addEventListener("click", function () {
    scrollToSection(".uploadSection");
});

document.getElementById("HowItWorks").addEventListener("click", function () {
    scrollToSection(".howItWorks .step1");
});
