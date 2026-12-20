const plantImage = document.getElementById("plantImage");
const analyzeBtn = document.getElementById("analyzeBtn");
const plantName = document.getElementById("plantName");
const diseaseName = document.getElementById("diseaseName");
const cause = document.getElementById("cause");
const precautions = document.getElementById("precautions");
const imagePreview = document.getElementById("imagePreview");
const resetBtn = document.getElementById("resetBtn");

// Image selection, validation and preview
plantImage.addEventListener("change", function () {
    const selectedFile = plantImage.files[0];

    if (!selectedFile) {
        imagePreview.src = "";
        imagePreview.style.display = "none";
        return;
    }

    if (!selectedFile.type.startsWith("image/")) {
        alert("Please select a valid image file.");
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

    analyzeBtn.textContent = "Analyzing...";
    analyzeBtn.disabled = true;

    try {
        const formData = new FormData();
        formData.append("plantImage", selectedFile);

        const response = await fetch("http://127.0.0.1:5000/analyze", {
            method: "POST",
            body: formData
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
